// Run locally: npm run seed  (needs .env.seed). Creates the 2 accounts + DEMO data.
import { createClient } from '@supabase/supabase-js'
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_PASSWORD, TEACHER_PASSWORD } = process.env
const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const mk = async (email, password, role, full_name) => {
  const { data, error } = await sb.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { role }, user_metadata: { full_name } })
  if (error) throw error; return data.user
}
const check = r => { if (r.error) throw r.error; return r.data }
await mk('principal@gmail.com', ADMIN_PASSWORD, 'admin', 'Principal')
const tu = await mk('teacher1@gmail.com', TEACHER_PASSWORD, 'teacher', 'Mr. Rajesh')
const depts = check(await sb.from('departments').insert([{ name: 'Computer Science', code: 'CSE' }, { name: 'Electronics', code: 'ECE' }, { name: 'Information Technology', code: 'IT' }]).select())
const d = c => depts.find(x => x.code === c).id
const cls = check(await sb.from('classes').insert([
  { name: 'B.E. CSE – III Year – A', department_id: d('CSE'), academic_year: '2026-27', year: 3, semester: 5, section: 'A' },
  { name: 'B.E. ECE – II Year – B', department_id: d('ECE'), academic_year: '2026-27', year: 2, semester: 3, section: 'B' },
  { name: 'B.Tech IT – I Year – A', department_id: d('IT'), academic_year: '2026-27', year: 1, semester: 1, section: 'A' }]).select())
const t = check(await sb.from('teachers').insert({ profile_id: tu.id, teacher_code: 'T001', full_name: 'Mr. Rajesh', email: 'teacher1@gmail.com', department_id: d('CSE'), designation: 'Assistant Professor' }).select().single())
check(await sb.from('teacher_assignments').insert({ teacher_id: t.id, class_id: cls[0].id }))
const S = [['Arun Kumar', 'KCE001', 'CSE', 0, 3, 'A'], ['Priya S', 'KCE002', 'CSE', 0, 3, 'A'], ['Vignesh R', 'KCE003', 'ECE', 1, 2, 'B'], ['Divya M', 'KCE004', 'CSE', 0, 3, 'A'], ['Karthik S', 'KCE005', 'IT', 2, 1, 'A']]
check(await sb.from('students').insert(S.map(([n, r, dc, ci, y, s], i) => ({ full_name: n, register_number: r, admission_number: 'ADM' + (i + 1), date_of_birth: '2005-01-01', gender: 'male', parent_name: 'Guardian', parent_phone: '9999999999', department_id: d(dc), class_id: cls[ci].id, year: y, section: s }))))
console.log('Seed complete. Remove demo data before real use.')
