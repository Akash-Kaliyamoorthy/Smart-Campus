import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { toast } from 'sonner'
import { supabase } from '../lib/supabase'
const empty = { full_name: '', register_number: '', admission_number: '', date_of_birth: '', gender: 'male', parent_name: '', parent_phone: '', department_id: '', class_id: '', year: 1, section: 'A' }
export default function Students() {
  const [rows, setRows] = useState<any[]>([]); const [q, setQ] = useState(''); const [form, setForm] = useState<any>(null)
  const [depts, setDepts] = useState<any[]>([]); const [classes, setClasses] = useState<any[]>([]); const [qr, setQr] = useState<any>(null)
  async function load() {
    let query = supabase.from('students').select('*, departments(code)').is('deleted_at', null).order('created_at', { ascending: false }).limit(50)
    if (q) query = query.or(`full_name.ilike.%${q}%,register_number.ilike.%${q}%`)
    const { data } = await query; setRows(data || [])
  }
  useEffect(() => { load() }, [q])
  useEffect(() => { supabase.from('departments').select('*').then(r => setDepts(r.data || [])); supabase.from('classes').select('*').then(r => setClasses(r.data || [])) }, [])
  async function save(e: any) {
    e.preventDefault()
    const { error } = await supabase.from('students').insert({ ...form, class_id: form.class_id || null, year: +form.year })
    if (error) return toast.error(error.code === '23505' ? 'Register/admission number already exists' : error.message)
    toast.success('Student added'); setForm(null); load()
  }
  async function remove(s: any) {
    if (!confirm(`Archive ${s.full_name}? Attendance history is kept.`)) return
    const { error } = await supabase.from('students').update({ deleted_at: new Date().toISOString(), status: 'archived' }).eq('id', s.id)
    error ? toast.error(error.message) : (toast.success('Student archived'), load())
  }
  const set = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value })
  return (
    <div className="space-y-3">
      <div className="flex gap-2"><input className="inp" placeholder="Search name or register no." value={q} onChange={e => setQ(e.target.value)} /><button className="btn whitespace-nowrap" onClick={() => setForm({ ...empty })}>+ Add</button></div>
      {form && (
        <form onSubmit={save} className="card grid grid-cols-2 gap-2">
          <input className="inp col-span-2" placeholder="Full name" required value={form.full_name} onChange={set('full_name')} />
          <input className="inp" placeholder="Register no." required value={form.register_number} onChange={set('register_number')} />
          <input className="inp" placeholder="Admission no." required value={form.admission_number} onChange={set('admission_number')} />
          <input className="inp" type="date" required value={form.date_of_birth} onChange={set('date_of_birth')} />
          <select className="inp" value={form.gender} onChange={set('gender')}><option>male</option><option>female</option><option>other</option></select>
          <input className="inp" placeholder="Parent name" required value={form.parent_name} onChange={set('parent_name')} />
          <input className="inp" placeholder="Parent phone" required value={form.parent_phone} onChange={set('parent_phone')} />
          <select className="inp" required value={form.department_id} onChange={set('department_id')}><option value="">Department</option>{depts.map(d => <option key={d.id} value={d.id}>{d.code}</option>)}</select>
          <select className="inp" value={form.class_id} onChange={set('class_id')}><option value="">Class</option>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <input className="inp" type="number" min={1} max={4} value={form.year} onChange={set('year')} />
          <input className="inp" placeholder="Section" required value={form.section} onChange={set('section')} />
          <button className="btn col-span-2">Save student</button>
        </form>
      )}
      {qr && (
        <div className="card text-center space-y-2"><b>{qr.full_name}</b><div className="flex justify-center"><QRCodeSVG value={`${location.origin}/verify/${qr.qr_token}`} size={180} /></div><button className="btn" onClick={() => window.print()}>Print</button> <button className="underline" onClick={() => setQr(null)}>Close</button></div>
      )}
      <div className="card overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th>Name</th><th>Reg No</th><th>Dept</th><th>Yr</th><th>Sec</th><th></th></tr></thead>
        <tbody>{rows.map(s => <tr key={s.id} className="border-t"><td className="py-2">{s.full_name}</td><td>{s.register_number}</td><td>{s.departments?.code}</td><td>{s.year}</td><td>{s.section}</td>
          <td className="text-right space-x-2"><button className="underline" onClick={() => setQr(s)}>QR</button><button className="text-red-600 underline" onClick={() => remove(s)}>Delete</button></td></tr>)}
          {!rows.length && <tr><td colSpan={6} className="py-6 text-center text-slate-400">No students yet</td></tr>}</tbody></table></div>
    </div>
  )
}
