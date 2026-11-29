import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
export default function Verify() {
  const { token } = useParams(); const [r, setR] = useState<any>(null)
  useEffect(() => { supabase.rpc('public_verify', { p_qr_token: token }).then(x => setR(x.data)) }, [token])
  if (!r) return <p className="p-6">Checking…</p>
  return <div className="min-h-screen grid place-items-center p-4"><div className="card text-center">{r.valid ? <><p className="text-green-600 font-bold">Valid student ID</p><p>{r.name}</p><p className="text-sm text-slate-500">{r.register_number}</p></> : <p className="text-red-600 font-bold">Invalid ID</p>}</div></div>
}
