import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { projectService } from '../../services/projectService'
import { taskService } from '../../services/taskService'
import { workerService } from '../../services/workerService'
import { expenseService, documentService, notificationService } from '../../services/otherServices'
import {
  ChevronLeft, Edit2, Archive, Loader2, MapPin, Calendar, Building, DollarSign,
  CheckCircle, Users, Plus, X, Trash2, Shield, User, Mail, Search, FileText, Activity, Clock
} from 'lucide-react'

const STATUS_COLORS = {
  'Planning': 'bg-slate-500/15 text-slate-400 border-slate-500/30',
  'Active': 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  'On Hold': 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  'Completed': 'bg-green-500/15 text-green-400 border-green-500/30',
  'Delayed': 'bg-red-500/15 text-red-400 border-red-500/30',
}

const ROLE_BADGE = {
  'Admin':           'bg-red-500/15 text-red-400',
  'Project Manager': 'bg-blue-500/15 text-blue-400',
  'Foreman':         'bg-amber-500/15 text-amber-400',
  'Worker':          'bg-emerald-500/15 text-emerald-400',
}

const ProjectDetailsPage = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const toast = useToast()

  const [project, setProject] = useState(null)
  const [attendanceStats, setAttendanceStats] = useState(null)
  const [financialSummary, setFinancialSummary] = useState(null)
  const [projectDocuments, setProjectDocuments] = useState([])
  const [scheduleSummary, setScheduleSummary] = useState(null)
  const [activities, setActivities] = useState([])
  const [loading, setLoading] = useState(true)

  // Member Modal
  const [showMemberModal, setShowMemberModal] = useState(false)
  const [allUsers, setAllUsers] = useState([])
  const [memberLoading, setMemberLoading] = useState(false)
  const [memberSearch, setMemberSearch] = useState('')

  const fetchProject = useCallback(async () => {
    try {
      setLoading(true)
      
      const [res, statsRes, financialRes, docsRes, scheduleRes, activityRes] = await Promise.allSettled([
        projectService.getById(id),
        projectService.getAttendanceStats(id),
        expenseService.getSummary(id),
        documentService.getAll({ projectId: id }),
        taskService.getProjectSchedule(id),
        notificationService.getProjectActivity(id)
      ])

      if (res.status === 'fulfilled') {
        setProject(res.value.data.data)
      } else {
        throw new Error('Project not found')
      }

      if (statsRes.status === 'fulfilled') {
        setAttendanceStats(statsRes.value.data.data.stats)
      } else {
        console.error('Failed to load attendance stats', statsRes.reason)
      }

      if (financialRes.status === 'fulfilled') {
        setFinancialSummary(financialRes.value.data.data)
      } else {
        console.error('Failed to load project financial stats', financialRes.reason)
      }

      if (docsRes.status === 'fulfilled') {
        setProjectDocuments(docsRes.value.data.data.slice(0, 5) || [])
      } else {
        console.error('Failed to load project documents', docsRes.reason)
      }

      if (scheduleRes.status === 'fulfilled') {
        setScheduleSummary(scheduleRes.value.data.data)
      } else {
        console.error('Failed to load project schedule summary', scheduleRes.reason)
      }

      if (activityRes.status === 'fulfilled') {
        setActivities(activityRes.value.data.data || [])
      } else {
        console.error('Failed to load project activity feed', activityRes.reason)
      }

    } catch (err) {
      toast.error('Project not found or access denied')
      navigate('/projects')
    } finally {
      setLoading(false)
    }
  }, [id, navigate, toast])

  useEffect(() => {
    fetchProject()
  }, [fetchProject])

  const handleArchive = async () => {
    if (!window.confirm(`Are you sure you want to ${project.isActive ? 'archive' : 'unarchive'} this project?`)) return
    try {
      await projectService.archive(id)
      toast.success(`Project ${project.isActive ? 'archived' : 'unarchived'}`)
      fetchProject()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to archive project')
    }
  }

  const handleRemoveMember = async (userId) => {
    if (!window.confirm('Remove this worker from the project?')) return
    try {
      await projectService.removeWorker(id, userId)
      toast.success('Worker removed from project')
      fetchProject()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to remove worker')
    }
  }

  const openMemberModal = async () => {
    setShowMemberModal(true)
    setMemberLoading(true)
    try {
      const res = await workerService.getWorkers({ limit: 100 })
      // workerService returns an array directly if unpaginated or data.data if paginated depending on controller
      const workers = res.data.data.data || res.data.data || []
      setAllUsers(Array.isArray(workers) ? workers : [])
    } catch (err) {
      console.error(err)
      toast.error('Failed to load available workers')
    } finally {
      setMemberLoading(false)
    }
  }

  const handleAddMember = async (userId) => {
    try {
      await projectService.addWorker(id, userId)
      toast.success('Worker assigned to project')
      fetchProject()
      setShowMemberModal(false)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to assign worker')
    }
  }

  if (loading) {
    return <div className="flex justify-center py-20"><Loader2 size={32} className="animate-spin text-blue-400" /></div>
  }
  if (!project) return null

  const isFullEditor = user?.role === 'Admin' || (user?.role === 'Project Manager' && project.projectManager?._id === user?._id)
  const isPartialEditor = user?.role === 'Foreman' && project.assignedWorkers.some(w => w._id === user?._id)
  const canEdit = isFullEditor || isPartialEditor

  const unassignedUsers = (Array.isArray(allUsers) ? allUsers : []).filter(u => {
    if (!u) return false;
    const pmId = project.projectManager?._id;
    const isPm = pmId && u._id === pmId;
    
    const isAssigned = project.assignedWorkers?.some(w => w && w._id === u._id);
    
    const searchLower = (memberSearch || '').toLowerCase();
    const nameStr = u.name || '';
    const emailStr = u.email || '';
    
    const nameMatch = nameStr.toLowerCase().includes(searchLower);
    const emailMatch = emailStr.toLowerCase().includes(searchLower);

    return !isPm && !isAssigned && (nameMatch || emailMatch);
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <Link to="/projects" className="mt-1 p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
            <ChevronLeft size={20} />
          </Link>
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-2xl font-bold text-white">{project.name}</h1>
              {project.projectCode && (
                <span className="text-xs font-mono bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2 py-0.5 rounded">
                  {project.projectCode}
                </span>
              )}
              {!project.isActive && (
                <span className="bg-slate-500/20 text-slate-400 text-xs font-bold px-2 py-0.5 rounded-full border border-slate-500/30">
                  ARCHIVED
                </span>
              )}
            </div>
            <p className="text-slate-400 flex items-center gap-2">
              <Building size={14} /> {project.clientName}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-2 self-start pl-14 md:pl-0">
          {isFullEditor && (
            <button
              onClick={handleArchive}
              className={`flex items-center gap-2 font-semibold rounded-lg px-4 py-2 text-sm transition-colors
                ${project.isActive ? 'bg-slate-900 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800' : 'bg-green-600 hover:bg-green-500 text-white shadow-lg shadow-green-600/20'}`}
            >
              <Archive size={16} /> {project.isActive ? 'Archive' : 'Unarchive'}
            </button>
          )}
          {canEdit && (
            <Link
              to={`/projects/${project._id}/edit`}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg px-4 py-2 text-sm transition-colors shadow-lg shadow-blue-600/20"
            >
              <Edit2 size={16} /> Edit
            </Link>
          )}
        </div>
      </div>

      <div className="flex items-center gap-6 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2 border-b-2 border-blue-500 pb-2 text-blue-400 font-medium cursor-pointer">
          Overview
        </div>
        <Link to={`/projects/${project._id}/tasks`} className="flex items-center gap-2 pb-2 text-slate-400 font-medium hover:text-white transition-colors">
          Tasks
        </Link>
        <Link to={`/projects/${project._id}/schedule`} className="flex items-center gap-2 pb-2 text-slate-400 font-medium hover:text-white transition-colors">
          Schedule
        </Link>
        <Link to={`/documents?projectId=${project._id}`} className="flex items-center gap-2 pb-2 text-slate-400 font-medium hover:text-white transition-colors">
          Documents
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Details & Overview */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Progress Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
            <div className="flex items-start justify-between mb-4">
              <h2 className="text-white font-semibold flex items-center gap-2">
                <CheckCircle size={18} className="text-blue-400" /> Project Status
              </h2>
              <span className={`text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full border ${STATUS_COLORS[project.status] || STATUS_COLORS['Planning']}`}>
                {project.status}
              </span>
            </div>
            
            <div className="mb-2 flex justify-between items-end">
              <span className="text-slate-400 text-sm">Overall Progress</span>
              <span className="text-2xl font-bold text-white">{project.progressPercentage}%</span>
            </div>
            <div className="w-full bg-slate-800 rounded-full h-3 mb-4 overflow-hidden">
              <div className="bg-blue-500 h-3 rounded-full transition-all duration-500 relative" style={{ width: `${project.progressPercentage}%` }}>
                <div className="absolute inset-0 bg-white/20" style={{ backgroundImage: 'linear-gradient(45deg,rgba(255,255,255,.15) 25%,transparent 25%,transparent 50%,rgba(255,255,255,.15) 50%,rgba(255,255,255,.15) 75%,transparent 75%,transparent)', backgroundSize: '1rem 1rem' }} />
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4 mt-6">
              <div className="bg-slate-800/50 rounded-lg p-3">
                <span className="text-slate-500 text-xs font-medium block mb-1">Start Date</span>
                <span className="text-white font-semibold text-sm">{new Date(project.startDate).toLocaleDateString()}</span>
              </div>
              <div className="bg-slate-800/50 rounded-lg p-3">
                <span className="text-slate-500 text-xs font-medium block mb-1">Expected End Date</span>
                <span className="text-white font-semibold text-sm">{new Date(project.expectedEndDate).toLocaleDateString()}</span>
              </div>
            </div>
          </div>

          {/* Project Schedule Summary Card */}
          {scheduleSummary && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-white font-semibold flex items-center gap-2">
                  <Calendar size={18} className="text-blue-400" /> Schedule Status
                </h2>
                <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded border ${
                  scheduleSummary.health === 'ON TRACK' ? 'bg-green-500/10 text-green-400 border-green-500/20' :
                  scheduleSummary.health === 'AT RISK' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                  'bg-red-500/10 text-red-400 border-red-500/20'
                }`}>
                  {scheduleSummary.health}
                </span>
              </div>
              
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="bg-slate-950 border border-slate-850 p-2.5 rounded-lg text-center">
                  <p className="text-slate-500 text-[9px] uppercase font-bold tracking-wider">Total</p>
                  <p className="text-base font-black text-white mt-0.5">{scheduleSummary.stats.totalTasks}</p>
                </div>
                <div className="bg-slate-950 border border-slate-850 p-2.5 rounded-lg text-center">
                  <p className="text-green-500 text-[9px] uppercase font-bold tracking-wider">Completed</p>
                  <p className="text-base font-black text-green-400 mt-0.5">{scheduleSummary.stats.completed}</p>
                </div>
                <div className="bg-slate-950 border border-slate-850 p-2.5 rounded-lg text-center">
                  <p className="text-blue-500 text-[9px] uppercase font-bold tracking-wider">Active</p>
                  <p className="text-base font-black text-blue-400 mt-0.5">{scheduleSummary.stats.inProgress}</p>
                </div>
                
                <div className="bg-slate-950 border border-slate-850 p-2.5 rounded-lg text-center">
                  <p className="text-indigo-400 text-[9px] uppercase font-bold tracking-wider">Ready</p>
                  <p className="text-base font-black text-indigo-400 mt-0.5">{scheduleSummary.stats.ready || 0}</p>
                </div>
                <div className="bg-slate-950 border border-slate-850 p-2.5 rounded-lg text-center">
                  <p className="text-amber-500 text-[9px] uppercase font-bold tracking-wider">Blocked</p>
                  <p className="text-base font-black text-amber-500 mt-0.5">{scheduleSummary.stats.blocked || 0}</p>
                </div>
                <div className="bg-slate-950 border border-slate-850 p-2.5 rounded-lg text-center">
                  <p className={`text-[9px] uppercase font-bold tracking-wider ${scheduleSummary.stats.overdue > 0 ? 'text-red-400' : 'text-slate-500'}`}>Overdue</p>
                  <p className={`text-base font-black mt-0.5 ${scheduleSummary.stats.overdue > 0 ? 'text-red-400 animate-pulse' : 'text-slate-500'}`}>
                    {scheduleSummary.stats.overdue}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs p-3 bg-slate-950 border border-slate-850 rounded-lg">
                <span className="text-slate-400 font-medium">Average Progress</span>
                <span className="font-bold text-white">{scheduleSummary.stats.averageProgress}%</span>
              </div>

              {scheduleSummary.stats.upcoming > 0 && (
                <div className="mt-3 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg p-2.5 text-[10px] leading-normal font-semibold uppercase tracking-wide text-center">
                  ⏰ {scheduleSummary.stats.upcoming} Upcoming tasks due within 7 days
                </div>
              )}

              <div className="mt-4 pt-3 border-t border-slate-800 text-center">
                <Link to={`/projects/${id}/schedule`} className="text-xs text-blue-400 hover:text-blue-300 transition-colors font-medium">
                  View Full Schedule & Gantt Timeline
                </Link>
              </div>
            </div>
          )}

          {/* Details Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
            <h2 className="text-white font-semibold mb-5">Project Details</h2>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <Building size={16} className="text-slate-500 mt-1" />
                <div>
                  <p className="text-slate-400 text-xs font-medium">Type & Client</p>
                  <p className="text-white text-sm mt-0.5">{project.projectType} • {project.clientName}</p>
                  {(project.clientEmail || project.clientPhone) && (
                    <div className="mt-1 text-xs text-slate-400 space-y-0.5">
                      {project.clientEmail && <p>{project.clientEmail}</p>}
                      {project.clientPhone && <p>{project.clientPhone}</p>}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin size={16} className="text-slate-500 mt-1" />
                <div>
                  <p className="text-slate-400 text-xs font-medium">Location</p>
                  <p className="text-white text-sm mt-0.5">{project.location || 'Not specified'}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-slate-500 mt-0.5 font-bold text-sm">₹</span>
                <div>
                  <p className="text-slate-400 text-xs font-medium">Budget</p>
                  <p className="text-white text-sm mt-0.5">₹{project.budget?.toLocaleString('en-IN')}</p>
                </div>
              </div>
              {project.description && (
                <div className="pt-4 border-t border-slate-800">
                  <p className="text-slate-400 text-xs font-medium mb-2">Description</p>
                  <p className="text-slate-300 text-sm whitespace-pre-wrap leading-relaxed">{project.description}</p>
                </div>
              )}
            </div>
          </div>

          {/* Project Activity Feed Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
            <h2 className="text-white font-semibold flex items-center gap-2 mb-4">
              <Activity size={18} className="text-blue-400" /> Recent Project Activity
            </h2>
            <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1">
              {activities.length === 0 ? (
                <p className="text-slate-500 text-xs text-center py-4">No recent activity logged for this project.</p>
              ) : (
                activities.map(act => (
                  <div key={act._id} className="flex gap-3 items-start border-l border-slate-800 pl-3 pb-3 relative">
                    {/* Timestamp Dot */}
                    <span className="w-2.5 h-2.5 bg-blue-500/20 border-2 border-blue-500 rounded-full absolute -left-[6px] top-1 bg-slate-900" />
                    
                    <div className="flex-1 min-w-0 text-xs">
                      <div className="flex justify-between items-center text-[10px] text-slate-500 font-semibold mb-0.5">
                        <span className="uppercase font-bold text-blue-400">{act.action}</span>
                        <span className="font-mono">{new Date(act.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <p className="text-slate-300 leading-normal">{act.description}</p>
                      {act.user && (
                        <p className="text-[10px] text-slate-500 mt-1 flex items-center gap-1">
                          <User size={8} /> logged by {act.user.name} ({act.user.role})
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Members & Workforce */}
        <div className="space-y-6">
          
          {/* Workforce Summary */}
          {attendanceStats && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
              <h2 className="text-white font-semibold flex items-center gap-2 mb-4">
                <Users size={18} className="text-blue-400" /> Workforce Summary (Today)
              </h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg text-center">
                  <p className="text-slate-400 text-xs uppercase tracking-wider font-medium mb-1">Total Workers</p>
                  <p className="text-xl font-bold text-white">{attendanceStats.totalWorkers}</p>
                </div>
                <div className="bg-emerald-500/10 border border-emerald-500/20 p-3 rounded-lg text-center">
                  <p className="text-emerald-400 text-xs uppercase tracking-wider font-medium mb-1">Present</p>
                  <p className="text-xl font-bold text-emerald-400">{attendanceStats.presentToday}</p>
                </div>
                <div className="bg-red-500/10 border border-red-500/20 p-3 rounded-lg text-center">
                  <p className="text-red-400 text-xs uppercase tracking-wider font-medium mb-1">Absent</p>
                  <p className="text-xl font-bold text-red-400">{attendanceStats.absentToday}</p>
                </div>
                <div className="bg-blue-500/10 border border-blue-500/20 p-3 rounded-lg text-center">
                  <p className="text-blue-400 text-xs uppercase tracking-wider font-medium mb-1">Attendance</p>
                  <p className="text-xl font-bold text-blue-400">{attendanceStats.attendancePercentage}%</p>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-slate-800 text-center">
                <Link to="/attendance" className="text-sm text-blue-400 hover:text-blue-300 transition-colors font-medium">
                  Manage Attendance
                </Link>
              </div>
            </div>
          )}

          {/* Project Financial Summary */}
          {financialSummary && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
              <h2 className="text-white font-semibold flex items-center gap-2 mb-4">
                <DollarSign size={18} className="text-blue-400" /> Project Financials
              </h2>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-950 border border-slate-805 p-3 rounded-lg text-center">
                    <p className="text-slate-400 text-[10px] uppercase tracking-wider font-semibold mb-1">Budget</p>
                    <p className="text-base font-bold text-white">₹{(financialSummary.budget || 0).toLocaleString('en-IN')}</p>
                  </div>
                  <div className="bg-slate-950 border border-slate-805 p-3 rounded-lg text-center">
                    <p className="text-slate-400 text-[10px] uppercase tracking-wider font-semibold mb-1">Actual Cost</p>
                    <p className="text-base font-bold text-emerald-400">₹{(financialSummary.actualCost || 0).toLocaleString('en-IN')}</p>
                  </div>
                </div>

                <div className="p-3 bg-slate-950 border border-slate-805 rounded-lg flex justify-between items-center text-xs">
                  <span className="text-slate-400 font-medium">Remaining Budget</span>
                  <span className={`font-bold ${financialSummary.remainingBudget >= 0 ? 'text-white' : 'text-red-400'}`}>
                    {financialSummary.remainingBudget < 0 ? '-' : ''}₹{Math.abs(financialSummary.remainingBudget || 0).toLocaleString('en-IN')}
                  </span>
                </div>

                <div>
                  <div className="flex justify-between items-center text-xs mb-1.5">
                    <span className="text-slate-400 font-medium">Budget Utilization</span>
                    <span className={`font-bold ${
                      financialSummary.utilizationPercentage >= 100 ? 'text-red-400' : financialSummary.utilizationPercentage >= 75 ? 'text-amber-400' : 'text-blue-400'
                    }`}>
                      {financialSummary.utilizationPercentage || 0}%
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-2 rounded-full transition-all duration-500 ${
                        financialSummary.utilizationPercentage >= 100 ? 'bg-red-500' : financialSummary.utilizationPercentage >= 75 ? 'bg-amber-500' : 'bg-blue-500'
                      }`}
                      style={{ width: `${Math.min(financialSummary.utilizationPercentage || 0, 100)}%` }}
                    />
                  </div>
                </div>

                {financialSummary.remainingBudget < 0 && (
                  <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-2.5 flex items-center gap-2 text-red-400">
                    <AlertTriangle size={15} className="shrink-0" />
                    <div className="text-[10px] leading-normal font-bold uppercase tracking-wide">
                      Over Budget by ₹{Math.abs(financialSummary.remainingBudget).toLocaleString('en-IN')}
                    </div>
                  </div>
                )}
                {financialSummary.remainingBudget >= 0 && financialSummary.utilizationPercentage >= 90 && (
                  <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-2.5 flex items-center gap-2 text-amber-400">
                    <AlertTriangle size={15} className="shrink-0" />
                    <div className="text-[10px] leading-normal font-bold uppercase tracking-wide">
                      Approaching Budget Limit
                    </div>
                  </div>
                )}
                {financialSummary.remainingBudget >= 0 && financialSummary.utilizationPercentage >= 75 && financialSummary.utilizationPercentage < 90 && (
                  <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-2.5 flex items-center gap-2 text-amber-400">
                    <AlertTriangle size={15} className="shrink-0" />
                    <div className="text-[10px] leading-normal font-bold uppercase tracking-wide">
                      Budget usage is high
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-800 text-center">
                  <Link to="/expenses" className="text-xs text-blue-400 hover:text-blue-300 transition-colors font-medium">
                    Manage Expenses
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* Project Documents Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
            <h2 className="text-white font-semibold flex items-center gap-2 mb-4">
              <FileText size={18} className="text-blue-400" /> Recent Documents
            </h2>
            <div className="space-y-3">
              {projectDocuments.length === 0 ? (
                <p className="text-slate-500 text-xs text-center py-4">No documents uploaded for this project.</p>
              ) : (
                projectDocuments.map(doc => (
                  <div key={doc._id} className="flex items-center justify-between p-2.5 bg-slate-950 border border-slate-805 rounded-lg text-xs">
                    <div className="min-w-0 flex-1 pr-2">
                      <div className="text-white font-medium truncate">{doc.name}</div>
                      <div className="text-[10px] text-slate-500 flex gap-2 items-center mt-0.5">
                        <span className="font-bold uppercase text-[9px]">{doc.fileType || 'file'}</span>
                        <span>•</span>
                        <span>{doc.category}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => window.open(doc.fileUrl, '_blank')}
                      className="text-blue-400 hover:text-blue-300 font-semibold text-[11px] shrink-0"
                    >
                      View
                    </button>
                  </div>
                ))
              )}
              <div className="pt-3 border-t border-slate-800 text-center">
                <Link to={`/documents?projectId=${id}`} className="text-xs text-blue-400 hover:text-blue-300 transition-colors font-medium">
                  View All Documents
                </Link>
              </div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-white font-semibold flex items-center gap-2">
                <Users size={18} className="text-blue-400" /> Project Workforce
              </h2>
              {isFullEditor && (
                <button onClick={openMemberModal} className="p-1.5 rounded-lg bg-blue-600/20 text-blue-400 hover:bg-blue-600 hover:text-white transition-colors">
                  <Plus size={16} />
                </button>
              )}
            </div>

            <div className="space-y-4">
              {/* Manager */}
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-800/50 border border-blue-500/20">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center">
                    <span className="text-white font-bold text-xs">{project.projectManager?.name?.charAt(0)}</span>
                  </div>
                  <div>
                    <p className="text-white text-sm font-medium">{project.projectManager?.name}</p>
                    <p className="text-blue-400 text-xs font-medium">Project Manager</p>
                  </div>
                </div>
                <Shield size={16} className="text-blue-400" />
              </div>

              {/* Workers */}
              {project.assignedWorkers?.filter(w => w != null).map(w => (
                <div key={w._id} className="flex items-center justify-between p-3 rounded-lg bg-slate-800/30 border border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center">
                      <span className="text-slate-300 font-bold text-xs">{w?.name?.charAt(0) || '?'}</span>
                    </div>
                    <div>
                      <p className="text-white text-sm font-medium">{w?.name || 'Unknown'}</p>
                      <p className="text-slate-500 text-xs">{w?.role || 'Unknown'}</p>
                    </div>
                  </div>
                  {isFullEditor && (
                    <button onClick={() => handleRemoveMember(w._id)} className="p-1.5 text-slate-500 hover:text-red-400 transition-colors">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}

              {project.assignedWorkers?.length === 0 && (
                <p className="text-slate-500 text-sm text-center py-4">No workforce assigned yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Add Member Modal */}
      {showMemberModal && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md shadow-2xl flex flex-col max-h-[80vh]">
            <div className="flex items-center justify-between p-6 border-b border-slate-800">
              <h2 className="text-white font-bold text-lg">Assign Worker</h2>
              <button onClick={() => setShowMemberModal(false)} className="text-slate-400 hover:text-white transition-colors">
                <X size={18} />
              </button>
            </div>
            
            <div className="p-6 border-b border-slate-800">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text" placeholder="Search by name or email..." value={memberSearch} onChange={e => setMemberSearch(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="overflow-y-auto p-2 flex-1">
              {memberLoading ? (
                <div className="flex justify-center py-10"><Loader2 size={24} className="animate-spin text-blue-400" /></div>
              ) : unassignedUsers.length === 0 ? (
                <div className="text-center py-10 text-slate-500 text-sm">No available users found.</div>
              ) : (
                <div className="space-y-1">
                  {unassignedUsers.map(u => (
                    <div key={u._id} className="flex items-center justify-between p-3 hover:bg-slate-800 rounded-xl transition-colors group">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center group-hover:border-slate-600">
                          <User size={14} className="text-slate-400" />
                        </div>
                        <div>
                          <p className="text-white text-sm font-medium">{u.name}</p>
                          <div className="flex gap-2 items-center mt-0.5">
                            <span className="text-slate-500 text-[10px]"><Mail size={10} className="inline mr-1"/>{u.email}</span>
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-sm ${ROLE_BADGE[u.role] || ''}`}>{u.role}</span>
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => handleAddMember(u._id)}
                        className="opacity-0 group-hover:opacity-100 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                      >
                        Assign
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ProjectDetailsPage
