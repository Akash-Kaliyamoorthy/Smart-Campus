import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { supabase } from '../lib/supabase'
export default function Login() {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false)
  const nav = useNavigate()
  async function submit(e: any) {
    e.preventDefault(); setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) return toast.error(error.message)
    nav('/')
  }
  return (
    <div className="min-h-screen grid place-items-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-3">
        <h1 className="text-xl font-bold text-navy">Smart Campus</h1>
        <p className="text-xs text-slate-500">One card. One scan. Complete attendance management.</p>
        <input className="inp" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
        <input className="inp" type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required />
        <button className="btn w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  )
}
