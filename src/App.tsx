import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './lib/auth'
import Layout from './pages/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Students from './pages/Students'
import Scanner from './pages/Scanner'
import Verify from './pages/Verify'
function Guard({ role, children }: any) {
  const { session, profile, loading } = useAuth()
  if (loading) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />
  if (!profile?.is_active || (role && profile.role !== role)) return <p className="p-6">Unauthorized access</p>
  return <Layout>{children}</Layout>
}
function Home() {
  const { profile, session, loading } = useAuth()
  if (loading) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />
  return <Navigate to={profile?.role === 'admin' ? '/admin' : '/scan'} replace />
}
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/verify/:token" element={<Verify />} />
      <Route path="/admin" element={<Guard role="admin"><Dashboard /></Guard>} />
      <Route path="/admin/students" element={<Guard role="admin"><Students /></Guard>} />
      <Route path="/scan" element={<Guard role="teacher"><Scanner /></Guard>} />
    </Routes>
  )
}
