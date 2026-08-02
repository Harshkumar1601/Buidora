import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import {
  FolderOpen,
  CheckSquare,
  Users,
  DollarSign,
  AlertTriangle,
  TrendingUp,
  HardHat,
  Activity,
  Wifi,
  WifiOff,
  Clock,
} from 'lucide-react'

const ROLE_BADGE = {
  'Admin':           'bg-red-500/15 text-red-400 border border-red-500/30',
  'Project Manager': 'bg-blue-500/15 text-blue-400 border border-blue-500/30',
  'Foreman':         'bg-amber-500/15 text-amber-400 border border-amber-500/30',
  'Worker':          'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
}

const StatCard = ({ icon: Icon, label, value, color, subtitle }) => (
  <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 hover:border-slate-700 transition-all duration-200 hover:shadow-lg hover:shadow-black/20">
    <div className="flex items-start justify-between">
      <div className="min-w-0">
        <p className="text-slate-400 text-sm font-medium">{label}</p>
        <p className="text-white text-3xl font-bold mt-1">{value}</p>
        {subtitle && <p className="text-slate-500 text-xs mt-1">{subtitle}</p>}
      </div>
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${color}`}>
        <Icon size={20} className="text-white" />
      </div>
    </div>
  </div>
)

const DashboardPage = () => {
  const { user } = useAuth()
  const [apiStatus, setApiStatus] = useState('checking')
  const [projectStats, setProjectStats] = useState(null)

  useEffect(() => {
    api.get('/health')
      .then(() => setApiStatus('online'))
      .catch(() => setApiStatus('offline'))
      
    // Fetch project stats
    api.get('/projects/stats')
      .then((res) => setProjectStats(res.data.data))
      .catch((err) => console.error('Failed to load project stats', err))
  }, [])

  const firstName = user?.name?.split(' ')[0] || 'there'
  const role = user?.role || 'Worker'
  const badgeClass = ROLE_BADGE[role] || ROLE_BADGE['Worker']

  const greetingEmoji = () => {
    const h = new Date().getHours()
    if (h < 12) return '☀️'
    if (h < 17) return '🏗️'
    return '🌙'
  }

  const stats = [
    { icon: FolderOpen,    label: 'Total Projects',  value: projectStats?.total ?? '—', color: 'bg-blue-600' },
    { icon: Activity,      label: 'Active Projects', value: projectStats?.active ?? '—', color: 'bg-green-600' },
    { icon: TrendingUp,    label: 'Completed',       value: projectStats?.completed ?? '—', color: 'bg-teal-600' },
    { icon: HardHat,       label: 'Delayed Projects',value: projectStats?.delayed ?? '—', color: 'bg-red-600' },
    { icon: CheckSquare,   label: 'Open Tasks',      value: projectStats ? (projectStats.tasksTodo + projectStats.tasksInProgress) : '—', color: 'bg-amber-600' },
    { icon: Activity,      label: 'Overdue Tasks',   value: projectStats?.tasksOverdue ?? '—', color: 'bg-rose-600' },
    { icon: Users,         label: 'Total Workers',   value: '—', color: 'bg-purple-600', subtitle: 'Phase 5 data' },
    { icon: AlertTriangle, label: 'Low Stock Items', value: '—', color: 'bg-orange-600', subtitle: 'Phase 6 data' },
  ]

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">
            {greetingEmoji()} Good to see you, {firstName}!
          </h1>
          <p className="text-slate-400 mt-1">
            Here's an overview of your construction operations today.
          </p>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          {/* Role badge */}
          <span className={`text-xs font-semibold px-3 py-1.5 rounded-full ${badgeClass}`}>
            {role}
          </span>
          {/* API status */}
          <div className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full border
            ${apiStatus === 'online'
              ? 'bg-green-500/10 text-green-400 border-green-500/20'
              : apiStatus === 'offline'
              ? 'bg-red-500/10 text-red-400 border-red-500/20'
              : 'bg-slate-700 text-slate-400 border-slate-600'
            }`}>
            {apiStatus === 'online' && <><Wifi size={12} /> API Online</>}
            {apiStatus === 'offline' && <><WifiOff size={12} /> API Offline</>}
            {apiStatus === 'checking' && <><Clock size={12} /> Checking...</>}
          </div>
        </div>
      </div>

      {/* Phase 4 notice */}
      <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex gap-3">
        <div className="text-amber-400 mt-0.5 flex-shrink-0">📋</div>
        <div>
          <p className="text-amber-300 font-medium text-sm">Phase 4 Active — Task Management Available</p>
          <p className="text-amber-400/70 text-xs mt-0.5">
            You are authenticated as <span className="text-amber-300 font-medium">{user?.email}</span> with role <span className="text-amber-300 font-medium">{role}</span>.
            Role-based task management and Kanban boards are fully functional.
          </p>
        </div>
      </div>

      {/* Stats Grid */}
      <div>
        <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3">
          Platform Overview
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((s) => (
            <StatCard key={s.label} {...s} />
          ))}
        </div>
      </div>

      {/* Info cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Backend Status */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${apiStatus === 'online' ? 'bg-green-500' : 'bg-red-500'}`} />
            Backend API Status
          </h3>
          <div className="space-y-2">
            {[
              { route: 'GET /api/health',             status: 'Active',  color: 'text-green-400' },
              { route: 'POST /api/auth/login',         status: 'Active',  color: 'text-green-400' },
              { route: 'GET /api/auth/me',             status: 'Active',  color: 'text-green-400' },
              { route: 'GET /api/users (Admin only)',  status: 'Active',  color: 'text-green-400' },
              { route: 'GET /api/projects',            status: 'Active',  color: 'text-green-400' },
              { route: 'GET /api/tasks',               status: 'Active', color: 'text-green-400' },
            ].map((r) => (
              <div key={r.route} className="flex items-center justify-between text-sm">
                <code className="text-slate-300 text-xs">{r.route}</code>
                <span className={`text-xs font-medium ${r.color}`}>{r.status}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Development Phases */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-blue-500" />
            Development Phases
          </h3>
          <div className="space-y-2">
            {[
              { phase: 'Phase 1 – Architecture & Foundation', status: '✅ Complete' },
              { phase: 'Phase 2 – Authentication & RBAC',     status: '✅ Complete' },
              { phase: 'Phase 3 – Project Management',        status: '✅ Complete' },
              { phase: 'Phase 4 – Task & Worker Mgmt',        status: '✅ Complete' },
              { phase: 'Phase 5 – Attendance',                status: '→ Next' },
              { phase: 'Phase 6 – Materials & Expenses',      status: 'Upcoming' },
            ].map((p) => (
              <div key={p.phase} className="flex items-center justify-between text-sm">
                <span className="text-slate-300 text-xs">{p.phase}</span>
                <span className={`text-xs font-medium ${p.status.startsWith('✅') ? 'text-green-400' : p.status.startsWith('→') ? 'text-blue-400' : 'text-slate-500'}`}>
                  {p.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default DashboardPage
