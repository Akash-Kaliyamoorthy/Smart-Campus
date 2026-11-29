-- SMART CAMPUS: schema + RLS + secure attendance RPC
create extension if not exists pgcrypto;

create type user_role as enum ('admin','teacher');
create type record_status as enum ('active','inactive','archived');
create type attendance_status as enum ('present','absent','late','on_duty','leave');

-- ===== TABLES =====
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text,
  role user_role not null default 'teacher',
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  code text not null unique
);

create table classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  department_id uuid not null references departments(id),
  academic_year text not null,
  year int not null check (year between 1 and 4),
  semester int check (semester between 1 and 8),
  section text not null,
  archived boolean not null default false,
  unique (department_id, academic_year, year, section)
);

create table subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  subject_code text not null unique,
  class_id uuid not null references classes(id)
);

create table students (
  id uuid primary key default gen_random_uuid(),
  student_code text unique not null default ('STU-' || upper(encode(gen_random_bytes(4),'hex'))),
  register_number text unique not null,
  admission_number text unique not null,
  full_name text not null,
  photo_url text,
  date_of_birth date not null,
  gender text not null check (gender in ('male','female','other')),
  email text,
  phone text,
  parent_name text not null,
  parent_phone text not null,
  department_id uuid not null references departments(id),
  class_id uuid references classes(id),
  year int not null,
  semester int,
  section text not null,
  blood_group text,
  address text,
  admission_date date,
  qr_token text unique not null default encode(gen_random_bytes(24),'hex'),
  status record_status not null default 'active',
  deleted_at timestamptz,            -- soft delete keeps attendance history
  created_at timestamptz not null default now()
);

create table teachers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references profiles(id) on delete set null,
  teacher_code text unique not null,
  full_name text not null,
  photo_url text,
  email text unique not null,
  phone text,
  department_id uuid references departments(id),
  designation text,
  status record_status not null default 'active',
  created_at timestamptz not null default now()
);

create table teacher_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references teachers(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  subject_id uuid references subjects(id) on delete cascade,
  unique (teacher_id, class_id, subject_id)
);

create table attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes(id),
  subject_id uuid references subjects(id),
  teacher_id uuid not null references teachers(id),
  session_date date not null default current_date,
  start_time time,
  end_time time,
  status text not null default 'open' check (status in ('open','closed'))
);

create table attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id),
  session_id uuid not null references attendance_sessions(id),
  teacher_id uuid not null references teachers(id),
  status attendance_status not null default 'present',
  marked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (student_id, session_id)    -- blocks duplicate attendance
);

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id),
  action text not null,
  entity text,
  entity_id uuid,
  details jsonb,
  created_at timestamptz not null default now()
);

-- ===== INDEXES =====
create index on students (class_id);
create index on students (department_id, year, section);
create index on students (full_name);
create index on teacher_assignments (teacher_id);
create index on teacher_assignments (class_id);
create index on attendance_sessions (class_id, session_date);
create index on attendance (session_id);
create index on attendance (student_id, marked_at);

-- ===== AUTH HELPERS (server-trusted) =====
-- Role comes from profiles (only admins/service role can write it), never from the browser.
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and is_active);
$$;

create or replace function my_teacher_id() returns uuid
language sql stable security definer set search_path = public as $$
  select t.id from teachers t join profiles p on p.id = t.profile_id
  where p.id = auth.uid() and p.is_active and t.status = 'active';
$$;

create or replace function teaches_class(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from teacher_assignments where teacher_id = my_teacher_id() and class_id = c);
$$;

-- New auth user -> profile. Role is read from app_metadata, which only the
-- service role (Edge Function / seed script) can set. Defaults to teacher.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, role)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'full_name', new.email),
          coalesce((new.raw_app_meta_data->>'role')::user_role, 'teacher'));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ===== ROW LEVEL SECURITY =====
alter table profiles enable row level security;
alter table departments enable row level security;
alter table classes enable row level security;
alter table subjects enable row level security;
alter table students enable row level security;
alter table teachers enable row level security;
alter table teacher_assignments enable row level security;
alter table attendance_sessions enable row level security;
alter table attendance enable row level security;
alter table audit_logs enable row level security;

-- profiles: self-read, admin full. Users cannot edit their own role.
create policy profiles_read on profiles for select using (id = auth.uid() or is_admin());
create policy profiles_admin on profiles for all using (is_admin()) with check (is_admin());

-- reference data: any signed-in user reads; admin writes
create policy dept_read on departments for select to authenticated using (true);
create policy dept_admin on departments for all using (is_admin()) with check (is_admin());

create policy classes_read on classes for select using (is_admin() or teaches_class(id));
create policy classes_admin on classes for all using (is_admin()) with check (is_admin());

create policy subjects_read on subjects for select using (is_admin() or teaches_class(class_id));
create policy subjects_admin on subjects for all using (is_admin()) with check (is_admin());

-- students: teachers see only students in their classes; no teacher writes
create policy students_read on students for select
  using (is_admin() or (deleted_at is null and teaches_class(class_id)));
create policy students_admin on students for all using (is_admin()) with check (is_admin());

create policy teachers_read on teachers for select using (is_admin() or id = my_teacher_id());
create policy teachers_admin on teachers for all using (is_admin()) with check (is_admin());

create policy assign_read on teacher_assignments for select
  using (is_admin() or teacher_id = my_teacher_id());
create policy assign_admin on teacher_assignments for all using (is_admin()) with check (is_admin());

create policy sessions_read on attendance_sessions for select
  using (is_admin() or teacher_id = my_teacher_id());
create policy sessions_admin on attendance_sessions for all using (is_admin()) with check (is_admin());
create policy sessions_teacher_insert on attendance_sessions for insert
  with check (teacher_id = my_teacher_id() and teaches_class(class_id));

-- attendance: teachers READ their classes; writes only via mark_attendance()
create policy att_read on attendance for select
  using (is_admin() or exists (
    select 1 from attendance_sessions s where s.id = session_id and teaches_class(s.class_id)));
create policy att_admin on attendance for all using (is_admin()) with check (is_admin());

create policy audit_admin on audit_logs for select using (is_admin());

-- ===== SECURE ATTENDANCE RPC =====
-- Verifies teacher, session ownership, class membership, then inserts with server time.
create or replace function mark_attendance(p_qr_token text, p_session_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_teacher uuid := my_teacher_id();
  v_session attendance_sessions%rowtype;
  v_student students%rowtype;
  v_new attendance%rowtype;
begin
  if v_teacher is null then
    return jsonb_build_object('ok', false, 'code', 'unauthorized');
  end if;

  select * into v_session from attendance_sessions
   where id = p_session_id and teacher_id = v_teacher and status = 'open';
  if not found then
    return jsonb_build_object('ok', false, 'code', 'invalid_session');
  end if;

  select * into v_student from students
   where qr_token = p_qr_token and deleted_at is null;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'invalid_qr');
  end if;
  if v_student.status <> 'active' then
    return jsonb_build_object('ok', false, 'code', 'student_inactive');
  end if;
  if v_student.class_id is distinct from v_session.class_id then
    return jsonb_build_object('ok', false, 'code', 'wrong_class');
  end if;

  insert into attendance (student_id, session_id, teacher_id, status)
  values (v_student.id, p_session_id, v_teacher, 'present')
  on conflict (student_id, session_id) do nothing
  returning * into v_new;

  if v_new.id is null then
    return jsonb_build_object('ok', false, 'code', 'already_marked');
  end if;

  insert into audit_logs (actor_id, action, entity, entity_id)
  values (auth.uid(), 'mark_attendance', 'attendance', v_new.id);

  return jsonb_build_object('ok', true, 'code', 'marked', 'marked_at', v_new.marked_at,
    'student', jsonb_build_object('id', v_student.id, 'name', v_student.full_name,
      'register_number', v_student.register_number, 'photo_url', v_student.photo_url,
      'year', v_student.year, 'section', v_student.section));
end $$;

-- Scanner preview (no write): same checks, returns student card data
create or replace function verify_student_for_session(p_qr_token text, p_session_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_teacher uuid := my_teacher_id();
  v_session attendance_sessions%rowtype;
  v_student students%rowtype;
begin
  if v_teacher is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  select * into v_session from attendance_sessions where id = p_session_id and teacher_id = v_teacher;
  select * into v_student from students where qr_token = p_qr_token and deleted_at is null;
  if v_session.id is null or v_student.id is null then
    return jsonb_build_object('ok', false, 'code', 'invalid');
  end if;
  if v_student.class_id is distinct from v_session.class_id then
    return jsonb_build_object('ok', false, 'code', 'wrong_class');
  end if;
  return jsonb_build_object('ok', true,
    'already_marked', exists (select 1 from attendance where student_id = v_student.id and session_id = p_session_id),
    'student', jsonb_build_object('id', v_student.id, 'name', v_student.full_name,
      'register_number', v_student.register_number, 'photo_url', v_student.photo_url,
      'year', v_student.year, 'section', v_student.section, 'status', v_student.status));
end $$;

-- Public /verify/:token page: restricted info only, anon-callable
create or replace function public_verify(p_qr_token text)
returns jsonb language sql security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('valid', true, 'name', full_name,
           'register_number', register_number, 'status', status)
         from students where qr_token = p_qr_token and deleted_at is null), jsonb_build_object('valid', false));
$$;
grant execute on function public_verify(text) to anon, authenticated;
grant execute on function mark_attendance(text, uuid), verify_student_for_session(text, uuid) to authenticated;

-- NOTE: Seed the two accounts with a server-side script using the service-role key
-- (admin.createUser with app_metadata: { role: 'admin' } for principal@gmail.com).
-- Keep demo data in a separate seed file, never in this migration.
