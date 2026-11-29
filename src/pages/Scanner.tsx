import { useEffect, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { toast } from 'sonner'
import { supabase } from '../lib/supabase'
const MSG: any = { already_marked: 'Attendance Already Marked', wrong_class: 'Student is not in this class', invalid_qr: 'Invalid QR code', invalid: 'Invalid QR code', student_inactive: 'Student is inactive', invalid_session: 'Session is not valid', unauthorized: 'Not authorized' }
export default function Scanner() {
  const [assign, setAssign] = useState<any[]>([]); const [classId, setClassId] = useState(''); const [sessionId, setSessionId] = useState('')
  const [running, setRunning] = useState(false); const [res, setRes] = useState<any>(null); const [reg, setReg] = useState('')
  const sc = useRef<Html5Qrcode | null>(null); const sid = useRef('')
  useEffect(() => {
    supabase.from('teacher_assignments').select('teacher_id, class_id, classes(name)').then(({ data }) => {
      const m = new Map(); (data || []).forEach((a: any) => m.set(a.class_id, a)); setAssign([...m.values()])
    })
    return () => { stop() }
  }, [])
  async function startSession() {
    const a = assign.find(x => x.class_id === classId); if (!a) return toast.error('Select a class')
    const today = new Date().toISOString().slice(0, 10)
    const { data: ex } = await supabase.from('attendance_sessions').select('id').eq('class_id', classId).eq('teacher_id', a.teacher_id).eq('session_date', today).eq('status', 'open').limit(1)
    if (ex?.length) { setSessionId(ex[0].id); sid.current = ex[0].id; return }
    const { data, error } = await supabase.from('attendance_sessions').insert({ class_id: classId, teacher_id: a.teacher_id }).select('id').single()
    if (error) return toast.error(error.message)
    setSessionId(data.id); sid.current = data.id
  }
  async function stop() { try { if (sc.current?.isScanning) await sc.current.stop() } catch {} setRunning(false) }
  async function verify(token: string) {
    const { data } = await supabase.rpc('verify_student_for_session', { p_qr_token: token, p_session_id: sid.current })
    if (!data?.ok) return toast.error(MSG[data?.code] || 'Verification failed')
    setRes({ token, ...data })
  }
  async function start() {
    const s = new Html5Qrcode('reader'); sc.current = s
    try {
      await s.start({ facingMode: 'environment' }, { fps: 10, qrbox: 250 }, async txt => { await stop(); verify(txt.split('/').pop()!) }, () => {})
      setRunning(true)
    } catch { toast.error('Camera permission denied or unavailable. Use manual search below.') }
  }
  async function manual(e: any) {
    e.preventDefault()
    const { data } = await supabase.from('students').select('qr_token').eq('register_number', reg.trim()).maybeSingle()
    data ? verify(data.qr_token) : toast.error('Student not found in your classes')
  }
  async function mark() {
    const { data } = await supabase.rpc('mark_attendance', { p_qr_token: res.token, p_session_id: sid.current })
    data?.ok ? toast.success(`${data.student.name} marked PRESENT at ${new Date(data.marked_at).toLocaleTimeString()}`) : toast.error(MSG[data?.code] || 'Failed')
    setRes(null)
  }
  if (!sessionId) return (
    <div className="card space-y-3 max-w-md mx-auto"><h2 className="font-bold">Select class</h2>
      <select className="inp" value={classId} onChange={e => setClassId(e.target.value)}><option value="">Choose…</option>{assign.map(a => <option key={a.class_id} value={a.class_id}>{a.classes?.name}</option>)}</select>
      {!assign.length && <p className="text-sm text-slate-500">No classes assigned yet.</p>}
      <button className="btn w-full" onClick={startSession}>Start session</button></div>)
  return (
    <div className="max-w-md mx-auto space-y-3">
      {!res && !running && <button className="btn w-full py-4 text-lg" onClick={start}>START QR SCANNER</button>}
      {running && <button className="btn w-full bg-red-600" onClick={stop}>Stop scanner</button>}
      <div id="reader" />
      {res && (
        <div className="card space-y-2 text-center"><p className="text-green-600 font-bold">Student Verified Successfully</p>
          {res.student.photo_url && <img src={res.student.photo_url} className="mx-auto h-24 rounded-lg" />}
          <p className="font-semibold">{res.student.name}</p><p className="text-sm">{res.student.register_number} · Year {res.student.year} · Sec {res.student.section}</p>
          {res.already_marked ? <p className="text-orange-600 font-semibold">Attendance Already Marked</p> : <button className="btn w-full py-3" onClick={mark}>MARK PRESENT</button>}
          <button className="underline text-sm" onClick={() => setRes(null)}>Cancel</button></div>)}
      <form onSubmit={manual} className="card flex gap-2"><input className="inp" placeholder="Manual: register number" value={reg} onChange={e => setReg(e.target.value)} /><button className="btn">Find</button></form>
    </div>
  )
}
