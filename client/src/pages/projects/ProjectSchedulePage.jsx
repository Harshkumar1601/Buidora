import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { taskService } from '../../services/taskService'
import { projectService } from '../../services/projectService'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'
import {
  FolderOpen, Calendar, Search, ChevronLeft, Plus, Lock, CheckCircle,
  Loader2, AlertTriangle, User, Play, Clock, HelpCircle, Sparkles
} from 'lucide-react'

const ProjectSchedulePage = () => {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { user } = useAuth()
  const taskRefs = useRef({})

  // Project List
  const [projects, setProjects] = useState([])
  const [selectedProjectId, setSelectedProjectId] = useState(projectId || '')
  const [project, setProject] = useState(null)

  // Schedule data
  const [tasks, setTasks] = useState([])
  const [stats, setStats] = useState(null)
  const [health, setHealth] = useState('ON TRACK')
  const [loading, setLoading] = useState(true)

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterPriority, setFilterPriority] = useState('')
  const [filterAssignee, setFilterAssignee] = useState('')
  const [filterOverdueOnly, setFilterOverdueOnly] = useState(false)
  const [filterUpcomingOnly, setFilterUpcomingOnly] = useState(false)
  const [highlightedTaskId, setHighlightedTaskId] = useState(null)

  // Load Projects on mount
  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const res = await projectService.getAll()
        const list = res.data.data.data || res.data.data || []
        setProjects(list)
        if (!selectedProjectId && list.length > 0) {
          setSelectedProjectId(list[0]._id)
        }
      } catch (err) {
        toast.error('Failed to load projects')
      }
    }
    fetchProjects()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Sync selected project ID with navigation url params
  useEffect(() => {
    if (selectedProjectId && selectedProjectId !== projectId) {
      navigate(`/projects/${selectedProjectId}/schedule`, { replace: true })
    }
  }, [selectedProjectId, projectId, navigate])

  // Load Schedule Data
  const loadSchedule = useCallback(async () => {
    if (!selectedProjectId) return
    setLoading(true)
    try {
      const [projRes, schedRes] = await Promise.all([
        projectService.getById(selectedProjectId),
        taskService.getProjectSchedule(selectedProjectId)
      ])
      
      setProject(projRes.data.data)
      const data = schedRes.data.data
      setTasks(data.tasks || [])
      setStats(data.stats || null)
      setHealth(data.health || 'ON TRACK')
    } catch (err) {
      toast.error('Failed to load project schedule')
    } finally {
      setLoading(false)
    }
  }, [selectedProjectId, toast])

  useEffect(() => {
    loadSchedule()
  }, [loadSchedule])

  // Local Midnight Date Normalization to avoid timezone shifting
  const parseDateToMidnight = (dateInput) => {
    if (!dateInput) return null
    const d = new Date(dateInput)
    if (isNaN(d.getTime())) return null
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  }

  // Get timeline boundaries based on project dates and task dates (with 1 day buffer)
  const getTimelineBounds = () => {
    let minDate = project ? parseDateToMidnight(project.startDate) : null
    let maxDate = project ? parseDateToMidnight(project.expectedEndDate) : null
    
    if (!minDate) minDate = Date.now()
    if (!maxDate) maxDate = minDate + 30 * 24 * 60 * 65 * 1000

    tasks.forEach(t => {
      const start = parseDateToMidnight(t.startDate)
      const due = parseDateToMidnight(t.dueDate)
      if (start && start < minDate) minDate = start
      if (due && due > maxDate) maxDate = due
    })

    const oneDay = 24 * 60 * 60 * 1000
    return {
      start: minDate - 1 * oneDay,
      end: maxDate + 1 * oneDay
    }
  }

  const bounds = getTimelineBounds()
  const totalDuration = bounds.end - bounds.start

  // Position visual timeline task bar relative to bounds
  const calculateTimelinePosition = (taskStart, taskDue) => {
    if (totalDuration <= 0) return { left: 0, width: 100 }

    const start = parseDateToMidnight(taskStart) || bounds.start
    const due = parseDateToMidnight(taskDue) || bounds.end

    const relativeStart = Math.max(bounds.start, Math.min(bounds.end, start))
    const relativeDue = Math.max(bounds.start, Math.min(bounds.end, due))

    const left = ((relativeStart - bounds.start) / totalDuration) * 100
    const width = Math.max(2, ((relativeDue - relativeStart) / totalDuration) * 100)

    return { left, width }
  }

  // Today indicator alignment
  const getTodayLeftPercent = () => {
    const today = parseDateToMidnight(new Date())
    if (totalDuration <= 0) return null
    if (today < bounds.start || today > bounds.end) return null
    return ((today - bounds.start) / totalDuration) * 100
  }

  const getDurationDays = (start, due) => {
    const s = parseDateToMidnight(start)
    const d = parseDateToMidnight(due)
    if (!s || !d) return null
    const diff = d - s
    if (diff < 0) return 0
    return Math.ceil(diff / (1000 * 60 * 60 * 24)) + 1
  }

  const isTaskOverdue = (t) => {
    const due = parseDateToMidnight(t.dueDate)
    const today = parseDateToMidnight(new Date())
    const isFinished = t.scheduleStatus === 'COMPLETED' || t.status === 'completed' || t.status === 'cancelled'
    return !isFinished && due && due < today
  }

  // Filter & Sort Tasks
  const getFilteredTasks = () => {
    const today = parseDateToMidnight(new Date())
    const nextWeek = today + 7 * 24 * 60 * 60 * 1000

    const list = tasks.filter(t => {
      // Search
      if (searchTerm) {
        const query = searchTerm.toLowerCase()
        const matchTitle = t.title.toLowerCase().includes(query)
        const matchDesc = (t.description || '').toLowerCase().includes(query)
        if (!matchTitle && !matchDesc) return false
      }

      // Status
      if (filterStatus) {
        const taskSchedStatus = (t.scheduleStatus || '').toLowerCase().replace(' ', '_')
        const filterVal = filterStatus.toLowerCase()
        if (taskSchedStatus !== filterVal && t.status !== filterStatus) return false
      }

      // Priority
      if (filterPriority && t.priority !== filterPriority) return false

      // Assignee
      if (filterAssignee && (t.assignedTo?._id || '') !== filterAssignee) return false

      // Overdue
      if (filterOverdueOnly) {
        if (!isTaskOverdue(t)) return false
      }

      // Upcoming (next 7 days)
      if (filterUpcomingOnly) {
        const due = parseDateToMidnight(t.dueDate)
        const isFinished = t.scheduleStatus === 'COMPLETED' || t.status === 'completed' || t.status === 'cancelled'
        const isUpcoming = !isFinished && due && due >= today && due <= nextWeek
        if (!isUpcoming) return false
      }

      return true
    })

    // Order logically by earliest startDate, then by earliest dueDate
    return list.sort((a, b) => {
      const startA = parseDateToMidnight(a.startDate) || 0
      const startB = parseDateToMidnight(b.startDate) || 0
      if (startA !== startB) return startA - startB
      const dueA = parseDateToMidnight(a.dueDate) || 0
      const dueB = parseDateToMidnight(b.dueDate) || 0
      return dueA - dueB
    })
  }

  const getTeamMembers = () => {
    const members = []
    if (project?.projectManager) {
      members.push(project.projectManager)
    }
    if (project?.assignedWorkers) {
      project.assignedWorkers.forEach(w => {
        if (w && !members.some(m => m._id === w._id)) {
          members.push(w)
        }
      })
    }
    return members
  }

  const scrollToTask = (id) => {
    setHighlightedTaskId(id)
    setTimeout(() => setHighlightedTaskId(null), 3000)
    const ref = taskRefs.current[id]
    if (ref) {
      ref.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }

  const filteredTasks = getFilteredTasks()
  const todayLeft = getTodayLeftPercent()

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to={`/projects/${selectedProjectId}`}
            className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <ChevronLeft size={20} />
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                <Calendar className="text-blue-500" /> Project Schedule & Gantt
              </h1>
              <span className={`text-[10px] font-extrabold uppercase tracking-wide px-2.5 py-1 rounded border ${
                health === 'ON TRACK' ? 'bg-green-500/10 text-green-400 border-green-500/20' :
                health === 'AT RISK' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                'bg-red-500/10 text-red-400 border-red-500/20'
              }`}>
                {health}
              </span>
            </div>
            <p className="text-slate-400 mt-1">Manage project milestone timelines, dependencies, and path health metrics.</p>
          </div>
        </div>
        <div className="flex items-center gap-3 self-start md:self-auto">
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm shrink-0">
            <FolderOpen size={16} className="text-slate-400" />
            <select
              className="bg-transparent text-white focus:outline-none border-none pr-6 cursor-pointer"
              value={selectedProjectId}
              onChange={e => setSelectedProjectId(e.target.value)}
            >
              {projects.map(p => (
                <option key={p._id} value={p._id} className="bg-slate-900">
                  {p.name} ({p.projectCode})
                </option>
              ))}
            </select>
          </div>
          {['Admin', 'Project Manager', 'Foreman'].includes(user?.role) && (
            <Link
              to={`/projects/${selectedProjectId}/tasks/new`}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg px-4 py-2 text-sm transition-colors shadow-lg shadow-blue-600/20"
            >
              <Plus size={16} /> Create Task
            </Link>
          )}
        </div>
      </div>

      {/* Summary Stats Grid (8 Required Metrics) */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {/* Card 1: Project Volume & Average Progress */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between h-28">
            <div className="flex justify-between items-center">
              <span className="text-slate-500 text-xs font-bold uppercase tracking-wider">Project Volume</span>
              <span className="text-2xl font-black text-white">{stats.totalTasks}</span>
            </div>
            <div className="flex justify-between items-center pt-2.5 border-t border-slate-800">
              <span className="text-slate-400 text-xs font-semibold">Avg Progress</span>
              <span className="text-sm font-black text-blue-400">{stats.averageProgress}%</span>
            </div>
          </div>

          {/* Card 2: In Progress & Completed */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between h-28">
            <div className="flex justify-between items-center">
              <span className="text-blue-505 text-xs font-bold uppercase tracking-wider text-blue-400">In Progress</span>
              <span className="text-2xl font-black text-blue-400">{stats.inProgress}</span>
            </div>
            <div className="flex justify-between items-center pt-2.5 border-t border-slate-800">
              <span className="text-green-505 text-xs font-bold uppercase tracking-wider text-green-400">Completed</span>
              <span className="text-sm font-black text-green-400">{stats.completed}</span>
            </div>
          </div>

          {/* Card 3: Ready & Blocked */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between h-28">
            <div className="flex justify-between items-center">
              <span className="text-indigo-400 text-xs font-bold uppercase tracking-wider">Ready</span>
              <span className="text-2xl font-black text-indigo-400">{stats.ready}</span>
            </div>
            <div className="flex justify-between items-center pt-2.5 border-t border-slate-800">
              <span className="text-amber-500 text-xs font-bold uppercase tracking-wider">Blocked</span>
              <span className="text-sm font-black text-amber-500">{stats.blocked}</span>
            </div>
          </div>

          {/* Card 4: Overdue & Upcoming */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between h-28">
            <div className="flex justify-between items-center">
              <span className={`text-xs font-bold uppercase tracking-wider ${stats.overdue > 0 ? 'text-red-400' : 'text-slate-500'}`}>Overdue</span>
              <span className={`text-2xl font-black ${stats.overdue > 0 ? 'text-red-400 animate-pulse' : 'text-slate-500'}`}>{stats.overdue}</span>
            </div>
            <div className="flex justify-between items-center pt-2.5 border-t border-slate-800">
              <span className="text-slate-400 text-xs font-bold uppercase tracking-wider">Upcoming (7d)</span>
              <span className="text-sm font-black text-white">{stats.upcoming}</span>
            </div>
          </div>
        </div>
      )}

      {/* Filters Panel */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-3 items-center">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Search task name..."
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>

        <select
          className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-blue-500 font-medium animate-none"
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="ready">Ready (Unblocked)</option>
          <option value="blocked">Blocked</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="on_hold">On Hold</option>
        </select>

        <select
          className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-blue-500 font-medium"
          value={filterPriority}
          onChange={e => setFilterPriority(e.target.value)}
        >
          <option value="">All Priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>

        <select
          className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-blue-500 font-medium"
          value={filterAssignee}
          onChange={e => setFilterAssignee(e.target.value)}
        >
          <option value="">All Assignees</option>
          {getTeamMembers().map(m => (
            <option key={m._id} value={m._id}>{m.name}</option>
          ))}
        </select>

        <div className="flex flex-col gap-1 pl-2">
          <label className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Alert Filters</label>
          <div className="flex gap-4">
            <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={filterOverdueOnly}
                onChange={e => setFilterOverdueOnly(e.target.checked)}
                className="w-3.5 h-3.5 text-blue-600 bg-slate-950 border-slate-800 rounded focus:ring-0"
              />
              Overdue
            </label>
            <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={filterUpcomingOnly}
                onChange={e => setFilterUpcomingOnly(e.target.checked)}
                className="w-3.5 h-3.5 text-blue-600 bg-slate-950 border-slate-800 rounded focus:ring-0"
              />
              Upcoming
            </label>
          </div>
        </div>

        <button
          onClick={() => {
            setSearchTerm('')
            setFilterStatus('')
            setFilterPriority('')
            setFilterAssignee('')
            setFilterOverdueOnly(false)
            setFilterUpcomingOnly(false)
          }}
          className="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-medium rounded-lg py-2 text-xs transition-colors"
        >
          Reset Filters
        </button>
      </div>

      {/* Gantt Chart Panel */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-800 flex justify-between items-center bg-slate-950/20">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-blue-400" />
            <h2 className="text-white font-semibold text-sm">Gantt Visual Timeline</h2>
          </div>
          {project && (
            <span className="text-[10px] text-slate-400 font-mono">
              Timeline bounds: {new Date(bounds.start).toLocaleDateString()} to {new Date(bounds.end).toLocaleDateString()}
            </span>
          )}
        </div>

        {loading ? (
          <div className="flex flex-col justify-center items-center py-20 text-slate-500 text-sm">
            <Loader2 className="animate-spin text-blue-500 mb-2" size={24} />
            Loading project schedule...
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="text-center py-20 text-slate-500 text-sm flex flex-col items-center">
            <Calendar size={36} className="text-slate-700 mb-2" />
            No tasks scheduled for this project match your criteria.
          </div>
        ) : (
          <div className="overflow-x-auto relative">
            
            {/* Timeline Matrix */}
            <div className="min-w-[900px] divide-y divide-slate-850 relative">
              
              {/* Today vertical line overlay */}
              {todayLeft !== null && (
                <div
                  className="absolute top-0 bottom-0 border-l-2 border-red-500 z-20 pointer-events-none"
                  style={{ left: `calc(320px + (100% - 340px) * (${todayLeft} / 100))` }}
                >
                  <span className="absolute top-1.5 -left-4.5 bg-red-600 text-white text-[8px] font-black px-1 rounded uppercase tracking-wider shadow">
                    Today
                  </span>
                </div>
              )}

              {/* Scale Header */}
              <div className="flex bg-slate-950/40 text-slate-500 font-mono text-[9px] uppercase tracking-wider py-3">
                <div className="w-[320px] pl-6 border-r border-slate-850 font-bold">Task Schedule & Dependencies</div>
                <div className="flex-1 relative flex justify-between px-5 font-bold">
                  <span>Start</span>
                  <span>Timeline Progression Scale</span>
                  <span>End</span>
                </div>
              </div>

              {/* Rows mapping */}
              {filteredTasks.map(t => {
                const pos = calculateTimelinePosition(t.startDate, t.dueDate)
                const duration = getDurationDays(t.startDate, t.dueDate)
                const overdue = isTaskOverdue(t)
                const blockers = (t.dependencies || []).filter(dep => dep && dep.status !== 'completed' && dep.progress !== 100)
                const isBlocked = blockers.length > 0
                const isHighlighted = highlightedTaskId === t._id

                return (
                  <div
                    key={t._id}
                    ref={el => { taskRefs.current[t._id] = el }}
                    className={`flex hover:bg-slate-850/30 transition-all duration-300 py-3.5 items-center ${
                      isHighlighted ? 'bg-blue-600/10 border-y border-blue-500/20' : ''
                    }`}
                  >
                    {/* Left Pane details */}
                    <div className="w-[320px] pl-6 pr-4 border-r border-slate-850 shrink-0 space-y-1.5">
                      <div className="flex items-start justify-between gap-1.5">
                        <Link
                          to={`/projects/${selectedProjectId}/tasks/${t._id}`}
                          className="text-white font-medium text-xs hover:text-blue-400 hover:underline transition-colors truncate block max-w-[210px]"
                        >
                          {t.title}
                        </Link>
                        
                        {/* Status workflow tag */}
                        <span className={`text-[8px] font-extrabold px-1.5 py-0.5 rounded tracking-wide uppercase shrink-0 ${
                          t.scheduleStatus === 'COMPLETED' ? 'bg-green-600/10 border border-green-600/20 text-green-400' :
                          t.scheduleStatus === 'BLOCKED' ? 'bg-red-600/10 border border-red-600/20 text-red-400 animate-pulse' :
                          t.scheduleStatus === 'READY' ? 'bg-indigo-600/10 border border-indigo-600/20 text-indigo-400' :
                          t.scheduleStatus === 'ON_HOLD' ? 'bg-amber-600/10 border border-amber-600/20 text-amber-400' :
                          'bg-blue-600/10 border border-blue-600/20 text-blue-400'
                        }`}>
                          {t.scheduleStatus || t.status}
                        </span>
                      </div>

                      <div className="text-[10px] text-slate-500 flex gap-2 items-center">
                        <span className="font-mono">
                          {t.startDate ? new Date(t.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '—'}
                          {' to '}
                          {t.dueDate ? new Date(t.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '—'}
                        </span>
                        {duration !== null && <span>({duration} days)</span>}
                      </div>

                      {/* Dependency clickable tag list */}
                      {t.dependencies && t.dependencies.length > 0 && (
                        <div className="flex flex-wrap gap-1 items-center">
                          <span className="text-[9px] text-slate-500 font-semibold mr-1">Prereqs:</span>
                          {t.dependencies.map(dep => {
                            if (!dep) return null
                            const isDepCompleted = dep.status === 'completed' || dep.progress === 100
                            return (
                              <button
                                key={dep._id}
                                onClick={() => scrollToTask(dep._id)}
                                className={`flex items-center gap-0.5 text-[9px] font-medium px-1.5 py-0.5 rounded transition-all cursor-pointer ${
                                  isDepCompleted ? 'bg-green-950 text-green-400 hover:bg-green-900' : 'bg-red-950 text-red-400 hover:bg-red-900'
                                }`}
                              >
                                {isDepCompleted ? '✓' : '🔒'} {dep.title}
                              </button>
                            )
                          })}
                        </div>
                      )}

                      {/* Blocker alert warning */}
                      {isBlocked && (
                        <div className="flex items-center gap-1 text-[9px] text-red-400 font-semibold">
                          <AlertTriangle size={10} />
                          <span>Blocked by: {blockers.map(b => b.title).join(', ')}</span>
                        </div>
                      )}

                      {/* Assignee line */}
                      {t.assignedTo && (
                        <div className="text-[10px] text-slate-500 flex items-center gap-1">
                          <User size={10} /> {t.assignedTo.name}
                        </div>
                      )}
                    </div>

                    {/* Gantt bar container */}
                    <div className="flex-1 px-5 relative h-9 flex items-center">
                      
                      {/* Scale quarter column markers */}
                      <div className="absolute inset-0 flex justify-between px-5 pointer-events-none opacity-10">
                        <div className="border-l border-slate-600 h-full" />
                        <div className="border-l border-slate-600 h-full" />
                        <div className="border-l border-slate-600 h-full" />
                        <div className="border-l border-slate-600 h-full" />
                      </div>

                      {/* Task duration bar wrapper */}
                      <div
                        className={`absolute h-5 rounded-md flex items-center justify-between overflow-hidden shadow-md group transition-all duration-300 ${
                          t.scheduleStatus === 'COMPLETED' ? 'border border-green-500/50 bg-green-950/20' :
                          t.scheduleStatus === 'BLOCKED' ? 'border border-red-500/30 bg-red-950/20' :
                          t.scheduleStatus === 'READY' ? 'border-2 border-indigo-500/80 bg-indigo-950/30' :
                          overdue ? 'border border-red-500 bg-red-950/20 animate-pulse' :
                          'border border-blue-500/50 bg-blue-950/20'
                        }`}
                        style={{
                          left: `${pos.left}%`,
                          width: `${pos.width}%`,
                          minWidth: '40px'
                        }}
                      >
                        {/* Progress fill color block */}
                        {t.scheduleStatus === 'BLOCKED' ? (
                          <div
                            className="h-full absolute left-0 top-0 opacity-20 w-full"
                            style={{
                              backgroundImage: 'linear-gradient(45deg, #ef4444 25%, transparent 25%, transparent 50%, #ef4444 50%, #ef4444 75%, transparent 75%, transparent)',
                              backgroundSize: '12px 12px'
                            }}
                          />
                        ) : (
                          <div
                            className={`h-full absolute left-0 top-0 opacity-30 ${
                              t.scheduleStatus === 'COMPLETED' ? 'bg-green-500' :
                              overdue ? 'bg-red-500' :
                              t.scheduleStatus === 'READY' ? 'bg-indigo-500' :
                              'bg-blue-500'
                            }`}
                            style={{ width: `${t.progress || 0}%` }}
                          />
                        )}

                        {/* Progress visual percent and labels */}
                        <div className="text-[9px] font-bold text-white z-10 px-2 truncate flex items-center gap-1.5 w-full justify-between select-none">
                          <span>{t.progress}%</span>
                          {t.scheduleStatus === 'BLOCKED' && <Lock size={8} className="text-red-400" />}
                          {t.scheduleStatus === 'COMPLETED' && <CheckCircle size={8} className="text-green-400" />}
                        </div>
                      </div>

                    </div>
                  </div>
                )
              })}

            </div>
          </div>
        )}
      </div>

    </div>
  )
}

export default ProjectSchedulePage
