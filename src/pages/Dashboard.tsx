import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
export default function Dashboard() {
  const [c, setC] = useState<any>(null)
  useEffect(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0)
    const n = (q: any) => q.then((r: any) => r.count ?? 0)
    Promise.all([
      n(supabase.from('students').select('*', { count: 'exact', head: true }).is('deleted_at', null)),
      n(supabase.from('teachers').select('*', { count: 'exact', head: true })),
      n(supabase.from('classes').select('*', { count: 'exact', head: true })),
      n(supabase.from('attendance').select('*', { count: 'exact', head: true }).eq('status', 'present').gte('marked_at', today.toISOString())),
    ]).then(([students, teachers, classes, present]) => setC({ students, teachers, classes, present, absent: Math.max(students - present, 0) }))
  }, [])
  if (!c) return <p>Loading…</p>
  const pct = c.students ? Math.round((c.present / c.students) * 100) : 0
  const items = [['Total Students', c.students], ['Total Teachers', c.teachers], ['Total Classes', c.classes], ['Present Today', c.present], ['Absent Today', c.absent], ['Attendance Today', pct + '%']]
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
      {items.map(([k, v]) => <div key={k as string} className="card"><p className="text-sm text-slate-500">{k}</p><p className="text-2xl font-bold text-navy">{v}</p></div>)}
    </div>
  )
}
