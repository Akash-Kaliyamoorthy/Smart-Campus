import { Link } from 'react-router-dom'
import { LayoutDashboard, Users, ScanLine, LogOut } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
export default function Layout({ children }: any) {
  const { profile } = useAuth()
  const admin = profile?.role === 'admin'
  return (
    <div className="min-h-screen">
      <header className="bg-navy text-white flex flex-wrap items-center gap-4 px-4 py-3">
        <b className="mr-auto">Smart Campus</b>
        {admin && <Link className="flex gap-1" to="/admin"><LayoutDashboard size={18} />Dashboard</Link>}
        {admin && <Link className="flex gap-1" to="/admin/students"><Users size={18} />Students</Link>}
        {!admin && <Link className="flex gap-1" to="/scan"><ScanLine size={18} />Scanner</Link>}
        <button className="flex gap-1" onClick={() => supabase.auth.signOut()}><LogOut size={18} />Logout</button>
      </header>
      <main className="mx-auto max-w-5xl p-4">{children}</main>
    </div>
  )
}
