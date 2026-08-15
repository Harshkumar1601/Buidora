import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useToast } from '../../context/ToastContext'
import { taskService } from '../../services/taskService'
import { projectService } from '../../services/projectService'
import { ChevronLeft, Save, Loader2, Calendar, FileText, LayoutList } from 'lucide-react'

const CATEGORIES = [
  'Planning', 'Site Preparation', 'Excavation', 'Foundation', 
  'Structural', 'Masonry', 'Electrical', 'Plumbing', 'HVAC', 
  'Flooring', 'Painting', 'Finishing', 'Inspection', 'Other'
]

const TaskCreatePage = () => {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()

  const [project, setProject] = useState(null)
  const [loadingProject, setLoadingProject] = useState(true)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Other',
    priority: 'medium',
    status: 'todo',
    progress: 0,
    startDate: '',
    dueDate: '',
    assignedTo: '',
    dependencies: []
  })

  const [projectTasks, setProjectTasks] = useState([])

  useEffect(() => {
    const fetchProject = async () => {
      try {
        const [pRes, tRes] = await Promise.all([
          projectService.getById(projectId),
          taskService.getProjectTasks(projectId)
        ])
        setProject(pRes.data.data)
        setProjectTasks(tRes.data.data || [])
      } catch (err) {
        toast.error('Project not found')
        navigate('/projects')
      } finally {
        setLoadingProject(false)
      }
    }
    fetchProject()
  }, [projectId, navigate, toast])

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
        assignedTo: form.assignedTo === '' ? null : form.assignedTo
      }
      
      const res = await taskService.create(projectId, dataToSubmit)
      toast.success('Task created successfully')
      navigate(`/projects/${projectId}/tasks/${res.data.data._id}`)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to create task')
    } finally {
      setSaving(false)
    }
  }

  if (loadingProject) {
    return <div className="flex justify-center py-20"><Loader2 size={32} className="animate-spin text-blue-400" /></div>
  }

  // Get eligible assignees (Project Manager + Assigned Workers)
  const assignees = []
  if (project?.projectManager) assignees.push(project.projectManager)
  if (project?.assignedWorkers) assignees.push(...project.assignedWorkers)

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          to={`/projects/${projectId}/tasks`}
          className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <ChevronLeft size={20} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-white">Create New Task</h1>
          <p className="text-slate-400 mt-1">For project: {project?.name}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-6 md:p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Title */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Task Title <span className="text-red-400">*</span></label>
              <div className="relative">
                <FileText size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text" name="title" value={form.title} onChange={handleChange} disabled={saving}
                  placeholder="e.g. Install first floor plumbing"
                  className={`w-full bg-slate-800 border text-white rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:ring-1 ${errors.title ? 'border-red-500 focus:ring-red-500' : 'border-slate-700 focus:border-blue-500 focus:ring-blue-500'}`}
                />
              </div>
              {errors.title && <p className="text-red-400 text-xs mt-1">{errors.title}</p>}
            </div>

            {/* Category */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Category <span className="text-red-400">*</span></label>
              <div className="relative">
                <LayoutList size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <select
                  name="category" value={form.category} onChange={handleChange} disabled={saving}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
                >
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>

            {/* Priority */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Priority <span className="text-red-400">*</span></label>
              <select
                name="priority" value={form.priority} onChange={handleChange} disabled={saving}
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            {/* Status */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Status <span className="text-red-400">*</span></label>
              <select
                name="status" value={form.status} onChange={handleChange} disabled={saving}
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
              >
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="on_hold">On Hold</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            {/* Assignee */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Assignee</label>
              <select
                name="assignedTo" value={form.assignedTo} onChange={handleChange} disabled={saving}
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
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
                  type="date" name="startDate" value={form.startDate} onChange={handleChange} disabled={saving}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 [color-scheme:dark]"
                />
              </div>
            </div>

            {/* Due Date */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Due Date</label>
              <div className="relative">
                <Calendar size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="date" name="dueDate" value={form.dueDate} onChange={handleChange} disabled={saving}
                  className={`w-full bg-slate-800 border text-white rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none [color-scheme:dark] ${errors.dueDate ? 'border-red-500' : 'border-slate-700 focus:border-blue-500'}`}
                />
              </div>
              {errors.dueDate && <p className="text-red-400 text-xs mt-1">{errors.dueDate}</p>}
            </div>

            {/* Progress */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Progress (%)</label>
              <input
                type="number" min="0" max="100" name="progress" value={form.progress} onChange={handleChange} disabled={saving}
                className={`w-full bg-slate-800 border text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none ${errors.progress ? 'border-red-500' : 'border-slate-700 focus:border-blue-500'}`}
              />
              {errors.progress && <p className="text-red-400 text-xs mt-1">{errors.progress}</p>}
            </div>

            {/* Dependencies */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Task Dependencies / Prerequisites</label>
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 max-h-40 overflow-y-auto space-y-2">
                {projectTasks.length === 0 ? (
                  <p className="text-slate-500 text-xs py-1">No other tasks available in this project.</p>
                ) : (
                  projectTasks.map(t => {
                    const isChecked = form.dependencies.includes(t._id)
                    return (
                      <label key={t._id} className="flex items-start gap-2.5 text-xs text-slate-300 hover:text-white cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={e => {
                            if (e.target.checked) {
                              setForm(p => ({ ...p, dependencies: [...p.dependencies, t._id] }))
                            } else {
                              setForm(p => ({ ...p, dependencies: p.dependencies.filter(id => id !== t._id) }))
                            }
                          }}
                          className="mt-0.5 w-3.5 h-3.5 text-blue-600 bg-slate-800 border-slate-700 rounded focus:ring-0 focus:ring-offset-0"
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
                name="description" value={form.description} onChange={handleChange} disabled={saving}
                rows={4} placeholder="Details, requirements, or instructions..."
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 resize-none"
              />
            </div>

          </div>
        </div>
        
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
            {saving ? <><Loader2 size={16} className="animate-spin" /> Creating...</> : <><Save size={16} /> Create Task</>}
          </button>
        </div>
      </form>
    </div>
  )
}

export default TaskCreatePage
