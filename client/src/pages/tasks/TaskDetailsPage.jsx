import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { taskService } from '../../services/taskService'
import { projectService } from '../../services/projectService'
import { ChevronLeft, Save, Loader2, Calendar, FileText, LayoutList, Trash2 } from 'lucide-react'

const CATEGORIES = [
  'Planning', 'Site Preparation', 'Excavation', 'Foundation', 
  'Structural', 'Masonry', 'Electrical', 'Plumbing', 'HVAC', 
  'Flooring', 'Painting', 'Finishing', 'Inspection', 'Other'
]

const TaskDetailsPage = () => {
  const { projectId, taskId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { user } = useAuth()

  const [task, setTask] = useState(null)
  const [project, setProject] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})

  const [form, setForm] = useState({
    title: '', description: '', category: '', priority: '',
    status: '', progress: 0, startDate: '', dueDate: '', assignedTo: '',
    dependencies: []
  })

  const [projectTasks, setProjectTasks] = useState([])

  const fetchData = useCallback(async () => {
    try {
      const [projRes, taskRes, tasksRes] = await Promise.all([
        projectService.getById(projectId),
        taskService.getById(taskId),
        taskService.getProjectTasks(projectId)
      ])
      
      const p = projRes.data.data
      const t = taskRes.data.data
      
      setProject(p)
      setTask(t)
      setProjectTasks(tasksRes.data.data || [])

      const formatForInput = (isoString) => isoString ? new Date(isoString).toISOString().split('T')[0] : ''

      setForm({
        title: t.title,
        description: t.description || '',
        category: t.category,
        priority: t.priority,
        status: t.status,
        progress: t.progress,
        startDate: formatForInput(t.startDate),
        dueDate: formatForInput(t.dueDate),
        assignedTo: t.assignedTo?._id || '',
        dependencies: t.dependencies ? t.dependencies.map(d => d._id || d) : []
      })
    } catch (err) {
      toast.error('Failed to load task details')
      navigate(`/projects/${projectId}/tasks`)
    } finally {
      setLoading(false)
    }
  }, [projectId, taskId, navigate, toast])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm(p => ({ ...p, [name]: value }))
    if (errors[name]) setErrors(p => ({ ...p, [name]: '' }))
  }

  const validate = () => {
    const errs = {}
    if (!form.title.trim()) errs.title = 'Title is required'
    if (form.progress < 0 || form.progress > 100) errs.progress = 'Progress must be 0-100'
    if (form.startDate && form.dueDate && new Date(form.dueDate) < new Date(form.startDate)) {
      errs.dueDate = 'Due date cannot be before start date'
    }
    return errs
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      return
    }

    setSaving(true)
    try {
      const dataToSubmit = {
        ...form,
        progress: Number(form.progress),
        assignedTo: form.assignedTo === '' ? null : form.assignedTo,
        dependencies: form.dependencies
      }
      
      await taskService.update(taskId, dataToSubmit)
      toast.success('Task updated successfully')
      fetchData()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update task')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to permanently delete this task?')) return
    try {
      await taskService.delete(taskId)
      toast.success('Task deleted')
      navigate(`/projects/${projectId}/tasks`)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to delete task')
    }
  }

  if (loading) {
    return <div className="flex justify-center py-20"><Loader2 size={32} className="animate-spin text-blue-400" /></div>
  }

  const assignees = []
  if (project?.projectManager) assignees.push(project.projectManager)
  if (project?.assignedWorkers) assignees.push(...project.assignedWorkers)

  // Permissions logic mapped identically to the backend rules
  const isFullEditor = user?.role === 'Admin' || (user?.role === 'Project Manager' && project.projectManager?._id === user?._id)
  const isForemanPartial = user?.role === 'Foreman' && project.assignedWorkers.some(w => w._id === user?._id)
  
  const isAssignedToTask = task.assignedTo?._id === user?._id
  const isWorkerPartial = user?.role === 'Worker' && isAssignedToTask

  const canEditCore = isFullEditor || isForemanPartial
  const canEditStatusProgress = canEditCore || isWorkerPartial
  const canDelete = isFullEditor

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            to={`/projects/${projectId}/tasks`}
            className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <ChevronLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-white">Task Details</h1>
            <p className="text-slate-400 mt-1">{task.title}</p>
          </div>
        </div>
        
        {canDelete && (
          <button
            type="button"
            onClick={handleDelete}
            className="flex items-center gap-2 text-slate-400 hover:text-red-400 font-semibold rounded-lg px-4 py-2 text-sm transition-colors"
          >
            <Trash2 size={16} /> Delete
          </button>
        )}
      </div>

      {/* Blocked by Prerequisites Warning */}
      {(() => {
        const blockedBy = task?.dependencies?.filter(dep => dep.status !== 'completed') || []
        const isBlocked = blockedBy.length > 0
        if (!isBlocked) return null;
        return (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex gap-3 text-red-400">
            <span className="mt-0.5">⚠️</span>
            <div>
              <p className="font-semibold text-sm">Task Blocked by Prerequisites</p>
              <p className="text-xs text-red-400/80 mt-1 leading-relaxed">
                This task cannot proceed until the following prerequisite tasks are completed: 
                <span className="font-bold ml-1">{blockedBy.map(b => b.title).join(', ')}</span>
              </p>
            </div>
          </div>
        )
      })()}

      {/* Dependency Status Information Panel */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
        <h3 className="text-white text-xs font-bold uppercase tracking-wider text-slate-400">Dependency Status</h3>
        <div className="space-y-2 text-xs">
          <div className="flex justify-between py-1.5 border-b border-slate-850">
            <span className="text-slate-500 font-medium">Dependencies</span>
            <span className="text-white font-medium">
              {task?.dependencies && task.dependencies.length > 0 ? (
                task.dependencies.map(d => d.title).join(', ')
              ) : (
                'None'
              )}
            </span>
          </div>
          
          <div className="flex justify-between items-center py-1.5">
            <span className="text-slate-500 font-medium">Workflow Status</span>
            {(() => {
              const validDeps = (task?.dependencies || []).filter(d => d !== null);
              if (validDeps.length === 0) {
                return <span className="text-slate-400">No prerequisites</span>;
              }
              const blockers = validDeps.filter(d => d.status !== 'completed' && d.progress !== 100);
              if (blockers.length > 0) {
                return (
                  <span className="flex items-center gap-1 bg-red-500/10 text-red-400 border border-red-500/20 px-2 py-0.5 rounded text-[10px] font-bold uppercase">
                    🔒 Blocked by: {blockers.map(b => b.title).join(', ')}
                  </span>
                );
              }
              return (
                <span className="flex items-center gap-1 bg-green-500/10 text-green-400 border border-green-500/20 px-2 py-0.5 rounded text-[10px] font-bold uppercase">
                  🟢 Ready
                </span>
              );
            })()}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-6 md:p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Title */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Task Title {canEditCore && <span className="text-red-400">*</span>}</label>
              <div className="relative">
                <FileText size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text" name="title" value={form.title} onChange={handleChange} disabled={saving || !canEditCore}
                  className={`w-full ${!canEditCore ? 'bg-slate-800/50 text-slate-500' : 'bg-slate-800 text-white'} border rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:ring-1 ${errors.title ? 'border-red-500' : 'border-slate-700 focus:border-blue-500'}`}
                />
              </div>
              {errors.title && <p className="text-red-400 text-xs mt-1">{errors.title}</p>}
            </div>

            {/* Category */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Category {canEditCore && <span className="text-red-400">*</span>}</label>
              <div className="relative">
                <LayoutList size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <select
                  name="category" value={form.category} onChange={handleChange} disabled={saving || !canEditCore}
                  className={`w-full ${!canEditCore ? 'bg-slate-800/50 text-slate-500 appearance-none' : 'bg-slate-800 text-white'} border border-slate-700 rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:border-blue-500`}
                >
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>

            {/* Priority */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Priority {canEditCore && <span className="text-red-400">*</span>}</label>
              <select
                name="priority" value={form.priority} onChange={handleChange} disabled={saving || !canEditCore}
                className={`w-full ${!canEditCore ? 'bg-slate-800/50 text-slate-500 appearance-none' : 'bg-slate-800 text-white'} border border-slate-700 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500`}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            {/* Status */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Status {canEditStatusProgress && <span className="text-red-400">*</span>}</label>
              <select
                name="status" value={form.status} onChange={handleChange} disabled={saving || !canEditStatusProgress}
                className={`w-full ${!canEditStatusProgress ? 'bg-slate-800/50 text-slate-500 appearance-none' : 'bg-slate-800 text-white'} border border-slate-700 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500`}
              >
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="on_hold">On Hold</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            {/* Assignee */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Assignee</label>
              <select
                name="assignedTo" value={form.assignedTo} onChange={handleChange} disabled={saving || !canEditCore}
                className={`w-full ${!canEditCore ? 'bg-slate-800/50 text-slate-500 appearance-none' : 'bg-slate-800 text-white'} border border-slate-700 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500`}
              >
                <option value="">-- Unassigned --</option>
                {assignees.map(u => (
                  <option key={u._id} value={u._id}>{u.name} ({u.role})</option>
                ))}
              </select>
            </div>

            {/* Start Date */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Start Date</label>
              <div className="relative">
                <Calendar size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="date" name="startDate" value={form.startDate} onChange={handleChange} disabled={saving || !canEditCore}
                  className={`w-full ${!canEditCore ? 'bg-slate-800/50 text-slate-500' : 'bg-slate-800 text-white'} border border-slate-700 rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 [color-scheme:dark]`}
                />
              </div>
            </div>

            {/* Due Date */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Due Date</label>
              <div className="relative">
                <Calendar size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="date" name="dueDate" value={form.dueDate} onChange={handleChange} disabled={saving || !canEditCore}
                  className={`w-full ${!canEditCore ? 'bg-slate-800/50 text-slate-500' : 'bg-slate-800 text-white'} border rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none [color-scheme:dark] ${errors.dueDate ? 'border-red-500' : 'border-slate-700 focus:border-blue-500'}`}
                />
              </div>
              {errors.dueDate && <p className="text-red-400 text-xs mt-1">{errors.dueDate}</p>}
            </div>

            {/* Progress */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Progress ({form.progress}%)</label>
              <div className="flex items-center gap-4">
                <input
                  type="range" min="0" max="100" step="5" name="progress" value={form.progress} onChange={handleChange} disabled={saving || !canEditStatusProgress}
                  className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                />
              </div>
              {errors.progress && <p className="text-red-400 text-xs mt-1">{errors.progress}</p>}
            </div>

            {/* Dependencies */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Task Dependencies / Prerequisites</label>
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 max-h-40 overflow-y-auto space-y-2">
                {projectTasks.length === 0 || projectTasks.filter(t => t._id !== taskId).length === 0 ? (
                  <p className="text-slate-500 text-xs py-1">No other tasks available in this project.</p>
                ) : (
                  projectTasks.filter(t => t._id !== taskId).map(t => {
                    const isChecked = form.dependencies.includes(t._id)
                    return (
                      <label key={t._id} className="flex items-start gap-2.5 text-xs text-slate-300 hover:text-white cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={saving || !canEditCore}
                          onChange={e => {
                            if (e.target.checked) {
                              setForm(p => ({ ...p, dependencies: [...p.dependencies, t._id] }))
                            } else {
                              setForm(p => ({ ...p, dependencies: p.dependencies.filter(id => id !== t._id) }))
                            }
                          }}
                          className="mt-0.5 w-3.5 h-3.5 text-blue-600 bg-slate-800 border-slate-700 rounded focus:ring-0 focus:ring-offset-0 disabled:opacity-50"
                        />
                        <div>
                          <span className="font-medium text-white">{t.title}</span>
                          <span className="text-[10px] text-slate-500 ml-2">({t.status})</span>
                        </div>
                      </label>
                    )
                  })
                )}
              </div>
              <span className="text-[10px] text-slate-500 block mt-1.5">
                Select any prerequisite tasks that must be Completed before this task can start. Leaving all unchecked means No dependency.
              </span>
            </div>

            {/* Description */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Task Description</label>
              <textarea
                name="description" value={form.description} onChange={handleChange} disabled={saving || !canEditCore}
                rows={4} placeholder="Details, requirements, or instructions..."
                className={`w-full ${!canEditCore ? 'bg-slate-800/50 text-slate-500' : 'bg-slate-800 text-white'} border border-slate-700 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 resize-none`}
              />
            </div>

          </div>
        </div>
        
        {canEditStatusProgress && (
          <div className="bg-slate-800/50 px-6 md:px-8 py-4 border-t border-slate-800 flex items-center justify-end gap-3">
            <Link
              to={`/projects/${projectId}/tasks`}
              className="px-5 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            >
              Cancel
            </Link>
            <button
              type="submit" disabled={saving}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-600/50 text-white font-semibold rounded-lg px-6 py-2.5 text-sm transition-colors shadow-lg shadow-blue-600/20"
            >
              {saving ? <><Loader2 size={16} className="animate-spin" /> Saving...</> : <><Save size={16} /> Save Changes</>}
            </button>
          </div>
        )}
      </form>
    </div>
  )
}

export default TaskDetailsPage
