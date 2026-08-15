import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import { projectService } from '../services/projectService'
import {
  FolderOpen,
  CheckSquare,
  DollarSign,
  TrendingUp,
  Activity,
  Plus,
  ClipboardList,
  Package,
  ChevronRight,
  Loader2,
  Calendar,
  HardHat,
  AlertTriangle,
} from 'lucide-react'

const ROLE_BADGE = {
  'Admin':           'bg-red-500/15 text-red-400 border border-red-500/30',
  'Project Manager': 'bg-blue-500/15 text-blue-400 border border-blue-500/30',
  'Foreman':         'bg-amber-500/15 text-amber-400 border border-amber-500/30',
  'Worker':          'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
}

const STATUS_COLORS = {
  'Planning':  'bg-slate-500/15 text-slate-400 border-slate-500/30',
  'Active':    'bg-blue-500/15 text-blue-400 border-blue-500/30',
  'On Hold':   'bg-amber-500/15 text-amber-400 border-amber-500/30',
  'Completed': 'bg-green-500/15 text-green-400 border-green-500/30',
  'Delayed':   'bg-red-500/15 text-red-400 border-red-500/30',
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
  const navigate = useNavigate()
  const [projectStats, setProjectStats] = useState(null)
  const [recentProjects, setRecentProjects] = useState([])
  const [statsLoading, setStatsLoading] = useState(true)
  const [projectsLoading, setProjectsLoading] = useState(true)

  useEffect(() => {
    api.get('/projects/stats')
      .then((res) => setProjectStats(res.data.data))
      .catch(() => {})
      .finally(() => setStatsLoading(false))

    projectService.getAll({ page: 1, limit: 5 })
      .then((res) => {
        const list = res.data?.data?.data || res.data?.data || []
        setRecentProjects(Array.isArray(list) ? list : [])
      })
      .catch(() => {})
      .finally(() => setProjectsLoading(false))
  }, [])

  const firstName = user?.name?.split(' ')[0] || 'there'
  const role = user?.role || 'Worker'
  const badgeClass = ROLE_BADGE[role] || ROLE_BADGE['Worker']

  const greetingText = () => {
    const h = new Date().getHours()
    if (h < 12) return 'Good morning'
    if (h < 17) return 'Good afternoon'
    return 'Good evening'
  }

  const canCreateProject = ['Admin', 'Project Manager'].includes(role)
  const canViewExpenses   = ['Admin', 'Project Manager'].includes(role)
  const canViewAttendance = ['Admin', 'Project Manager', 'Foreman'].includes(role)

  const stats = [
    { icon: FolderOpen,   label: 'Total Projects',     value: statsLoading ? '—' : (projectStats?.total ?? '—'),      color: 'bg-blue-600' },
    { icon: Activity,     label: 'Active Projects',    value: statsLoading ? '—' : (projectStats?.active ?? '—'),     color: 'bg-green-600' },
    { icon: CheckSquare,  label: 'Open Tasks',         value: statsLoading ? '—' : (projectStats ? (projectStats.tasksTodo + projectStats.tasksInProgress) : '—'), color: 'bg-amber-600' },
    { icon: AlertTriangle,label: 'Overdue Tasks',      value: statsLoading ? '—' : (projectStats?.tasksOverdue ?? '—'), color: 'bg-rose-600' },
    { icon: DollarSign,   label: 'Total Budget',       value: statsLoading ? '—' : (projectStats?.totalBudget !== undefined ? `₹${Math.round(projectStats.totalBudget).toLocaleString('en-IN')}` : '—'), color: 'bg-indigo-600' },
    { icon: DollarSign,   label: 'Total Expenses',     value: statsLoading ? '—' : (projectStats?.totalExpenses !== undefined ? `₹${Math.round(projectStats.totalExpenses).toLocaleString('en-IN')}` : '—'), color: 'bg-emerald-600' },
    { icon: DollarSign,   label: 'Remaining Budget',   value: statsLoading ? '—' : (projectStats?.remainingBudget !== undefined ? `₹${Math.round(projectStats.remainingBudget).toLocaleString('en-IN')}` : '—'), color: 'bg-teal-600' },
    { icon: TrendingUp,   label: 'Budget Utilization', value: statsLoading ? '—' : (projectStats?.budgetUtilization !== undefined ? `${projectStats.budgetUtilization}%` : '—'), color: 'bg-purple-600' },
  ]

  const quickActions = [
    canCreateProject  && { label: 'New Project',  icon: FolderOpen,   to: '/projects/new',  color: 'text-blue-400' },
    { label: 'All Tasks',    icon: CheckSquare,  to: '/tasks',         color: 'text-amber-400' },
    canViewAttendance && { label: 'Attendance',   icon: ClipboardList, to: '/attendance',    color: 'text-green-400' },
    canViewExpenses   && { label: 'Expenses',     icon: DollarSign,    to: '/expenses',      color: 'text-emerald-400' },
    { label: 'Inventory',    icon: Package,       to: '/inventory',    color: 'text-purple-400' },
    { label: 'Documents',    icon: ClipboardList, to: '/documents',    color: 'text-rose-400' },
  ].filter(Boolean)

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">
            {greetingText()}, {firstName}!
          </h1>
          <p className="text-slate-400 mt-1">
            Here's an overview of your construction operations today.
          </p>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          <span className={`text-xs font-semibold px-3 py-1.5 rounded-full ${badgeClass}`}>
            {role}
          </span>
          {canCreateProject && (
            <Link
              to="/projects/new"
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg px-4 py-2 text-sm transition-colors shadow-lg shadow-blue-600/20"
            >
              <Plus size={16} /> New Project
            </Link>
          )}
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

      {/* Quick Actions + Recent Projects */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Quick Actions */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-blue-500" />
            Quick Actions
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {quickActions.map((action) => (
              <Link
                key={action.to}
                to={action.to}
                className="flex items-center gap-3 px-3 py-3 rounded-lg bg-slate-800/50 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 transition-all group"
              >
                <action.icon size={16} className={action.color} />
                <span className="text-slate-300 text-sm font-medium group-hover:text-white transition-colors">{action.label}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* Recent Projects */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-white font-semibold flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-500" />
              Recent Projects
            </h3>
            <Link to="/projects" className="text-xs text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1 transition-colors">
              View all <ChevronRight size={12} />
            </Link>
          </div>

          {projectsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 size={20} className="animate-spin text-slate-600" />
            </div>
          ) : recentProjects.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 gap-3">
              <HardHat size={28} className="text-slate-700" />
              <p className="text-slate-500 text-sm text-center">No projects yet.</p>
              {canCreateProject && (
                <Link to="/projects/new" className="text-xs text-blue-400 hover:text-blue-300 font-medium">
                  + Create your first project
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {recentProjects.map((project) => (
                <Link
                  key={project._id}
                  to={`/projects/${project._id}`}
                  className="flex items-center justify-between p-3 rounded-lg bg-slate-800/40 hover:bg-slate-800 border border-transparent hover:border-slate-700 transition-all group"
                >
                  <div className="min-w-0">
                    <p className="text-white text-sm font-medium truncate group-hover:text-blue-300 transition-colors">{project.name}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      {project.projectCode && (
                        <span className="text-[10px] font-mono text-slate-500">{project.projectCode}</span>
                      )}
                      {project.expectedEndDate && (
                        <span className="text-[10px] text-slate-600 flex items-center gap-0.5">
                          <Calendar size={9} /> {new Date(project.expectedEndDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border flex-shrink-0 ml-2 ${STATUS_COLORS[project.status] || STATUS_COLORS['Planning']}`}>
                    {project.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  )
}

export default DashboardPage
