import { useState, useEffect, useCallback } from 'react'
import { useDebounce } from '../../hooks/useDebounce'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { taskService } from '../../services/taskService'
import { projectService } from '../../services/projectService'
import {
  ChevronLeft, Plus, Loader2, LayoutGrid, List, Search,
  Filter, Calendar, CheckCircle2, Clock, AlertCircle
} from 'lucide-react'

// Kanban Board Component
const KanbanBoard = ({ tasks, onStatusChange, canEdit }) => {
  const columns = [
    { id: 'todo', title: 'To Do', color: 'bg-slate-500/20 text-slate-400 border-slate-500/30' },
    { id: 'in_progress', title: 'In Progress', color: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
    { id: 'on_hold', title: 'On Hold', color: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
    { id: 'completed', title: 'Completed', color: 'bg-green-500/20 text-green-400 border-green-500/30' },
  ]

  const getPriorityColor = (p) => {
    switch(p) {
      case 'urgent': return 'text-rose-400 bg-rose-500/10'
      case 'high': return 'text-orange-400 bg-orange-500/10'
      case 'medium': return 'text-blue-400 bg-blue-500/10'
      default: return 'text-slate-400 bg-slate-500/10'
    }
  }

  const handleDragStart = (e, taskId) => {
    e.dataTransfer.setData('taskId', taskId)
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }

  const handleDrop = (e, statusId) => {
    e.preventDefault()
    const taskId = e.dataTransfer.getData('taskId')
    if (taskId) {
      // Find current task to prevent unnecessary updates
      const task = tasks.find(t => t._id === taskId)
      if (task && task.status !== statusId) {
        onStatusChange(taskId, statusId)
      }
    }
  }

  return (
    <div className="flex gap-4 overflow-x-auto pb-4 items-start min-h-[60vh]">
      {columns.map(col => {
        const colTasks = tasks.filter(t => t.status === col.id)
        return (
          <div 
            key={col.id} 
            className="min-w-[300px] w-[300px] flex flex-col gap-3"
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, col.id)}
          >
            <div className={`px-3 py-2 rounded-lg border font-semibold flex items-center justify-between ${col.color}`}>
              <span>{col.title}</span>
              <span className="bg-black/20 px-2 py-0.5 rounded-full text-xs">{colTasks.length}</span>
            </div>
            
            <div className="flex flex-col gap-3 min-h-[100px] bg-slate-900/50 rounded-xl p-2 border border-slate-800 transition-colors hover:bg-slate-800/30">
              {colTasks.length === 0 && (
                <div className="text-center text-slate-500 text-sm py-8 pointer-events-none">No tasks here</div>
              )}
              {colTasks.map(task => (
                <div 
                  key={task._id} 
                  draggable={canEdit}
                  onDragStart={(e) => handleDragStart(e, task._id)}
                  className={`bg-slate-800 border border-slate-700 rounded-xl p-4 shadow-sm hover:border-slate-500 transition-colors group ${canEdit ? 'cursor-grab active:cursor-grabbing' : ''}`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${getPriorityColor(task.priority)}`}>
                      {task.priority}
                    </span>
                    {task.isOverdue && <span className="text-[10px] font-bold text-red-400 bg-red-500/10 px-2 py-0.5 rounded border border-red-500/20">OVERDUE</span>}
                  </div>
                  
                  <Link to={`/projects/${task.project}/tasks/${task._id}`} className="block">
                    <h4 className="text-white font-medium text-sm mb-1 leading-snug group-hover:text-blue-400 transition-colors">{task.title}</h4>
                  </Link>
                  
                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex -space-x-2">
                      {task.assignedTo ? (
                        <div className="w-6 h-6 rounded-full bg-blue-600 border border-slate-800 flex items-center justify-center text-[10px] font-bold text-white" title={task.assignedTo.name}>
                          {task.assignedTo.name.charAt(0)}
                        </div>
                      ) : (
                        <div className="w-6 h-6 rounded-full bg-slate-700 border border-slate-800 flex items-center justify-center" title="Unassigned">
                          <AlertCircle size={12} className="text-slate-400" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}


const ProjectTasksPage = () => {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const toast = useToast()

  const [project, setProject] = useState(null)
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState('kanban') // 'kanban' | 'list'

  const [filters, setFilters] = useState({
    search: '',
    status: '',
    priority: '',
    category: ''
  })
  
  const debouncedSearch = useDebounce(filters.search, 500)

  const fetchProjectAndTasks = useCallback(async () => {
    try {
      const activeFilters = { ...filters, search: debouncedSearch }
      const [projRes, tasksRes] = await Promise.all([
        projectService.getById(projectId),
        taskService.getProjectTasks(projectId, activeFilters)
      ])
      setProject(projRes.data.data)
      setTasks(tasksRes.data.data)
    } catch (err) {
      toast.error('Failed to load tasks')
      navigate('/projects')
    } finally {
      setLoading(false)
    }
  }, [projectId, debouncedSearch, filters.status, filters.priority, filters.category, navigate, toast])

  useEffect(() => {
    fetchProjectAndTasks()
  }, [fetchProjectAndTasks])

  const handleFilterChange = (e) => {
    const { name, value } = e.target
    setFilters(prev => ({ ...prev, [name]: value }))
  }

  const handleStatusChange = async (taskId, newStatus) => {
    try {
      await taskService.updateStatus(taskId, newStatus)
      // Optimistic update
      setTasks(prev => prev.map(t => t._id === taskId ? { ...t, status: newStatus, progress: newStatus === 'completed' ? 100 : t.progress } : t))
      toast.success('Task status updated')
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update status')
      fetchProjectAndTasks() // Revert
    }
  }

  if (loading) {
    return <div className="flex justify-center py-20"><Loader2 size={32} className="animate-spin text-blue-400" /></div>
  }

  if (!project) return null

  const isFullEditor = user?.role === 'Admin' || (user?.role === 'Project Manager' && project.projectManager?._id === user?._id)
  const isPartialEditor = user?.role === 'Foreman' && project.assignedWorkers.some(w => w._id === user?._id)
  const canCreate = isFullEditor || isPartialEditor
  
  // Notice we allow Workers to view the tasks page, they just can't create them.

  return (
    <div className="space-y-6">
      {/* Navigation & Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <Link to={`/projects/${project._id}`} className="mt-1 p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
            <ChevronLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-white">Project Tasks</h1>
            <p className="text-slate-400">{project.name}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex bg-slate-900 rounded-lg p-1 border border-slate-800">
            <button
              type="button"
              onClick={() => setView('kanban')}
              className={`p-1.5 rounded-md transition-colors ${view === 'kanban' ? 'bg-slate-700 text-white shadow' : 'text-slate-400 hover:text-white'}`}
            >
              <LayoutGrid size={18} />
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              className={`p-1.5 rounded-md transition-colors ${view === 'list' ? 'bg-slate-700 text-white shadow' : 'text-slate-400 hover:text-white'}`}
            >
              <List size={18} />
            </button>
          </div>

          {canCreate && (
            <Link
              to={`/projects/${project._id}/tasks/new`}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg px-4 py-2 text-sm transition-colors shadow-lg shadow-blue-600/20"
            >
              <Plus size={16} /> New Task
            </Link>
          )}
        </div>
      </div>

      {/* Internal Tabs */}
      <div className="flex items-center gap-6 border-b border-slate-800 pb-2">
        <Link to={`/projects/${project._id}`} className="flex items-center gap-2 pb-2 text-slate-400 font-medium hover:text-white transition-colors">
          Overview
        </Link>
        <div className="flex items-center gap-2 border-b-2 border-blue-500 pb-2 text-blue-400 font-medium cursor-pointer">
          Tasks
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap gap-4 items-center">
        <div className="flex-1 min-w-[200px] relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text" name="search" value={filters.search} onChange={handleFilterChange}
            placeholder="Search tasks..."
            className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-blue-500 focus:ring-1"
          />
        </div>
        
        <select name="status" value={filters.status} onChange={handleFilterChange} className="bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500">
          <option value="">All Statuses</option>
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="on_hold">On Hold</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <select name="priority" value={filters.priority} onChange={handleFilterChange} className="bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500">
          <option value="">All Priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
      </div>

      {/* Main Content */}
      {view === 'kanban' ? (
        <KanbanBoard tasks={tasks} onStatusChange={handleStatusChange} canEdit={true} />
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-800/50 border-b border-slate-700 text-slate-400 text-xs uppercase tracking-wider">
                  <th className="p-4 font-medium">Task</th>
                  <th className="p-4 font-medium">Priority</th>
                  <th className="p-4 font-medium">Status</th>
                  <th className="p-4 font-medium">Assignee</th>
                  <th className="p-4 font-medium">Due Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {tasks.length === 0 && (
                  <tr>
                    <td colSpan="5" className="p-8 text-center text-slate-500">No tasks found.</td>
                  </tr>
                )}
                {tasks.map(task => (
                  <tr key={task._id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="p-4">
                      <Link to={`/projects/${project._id}/tasks/${task._id}`} className="text-white font-medium hover:text-blue-400 transition-colors">
                        {task.title}
                      </Link>
                      <p className="text-xs text-slate-500 mt-1">{task.category}</p>
                    </td>
                    <td className="p-4">
                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                        task.priority === 'urgent' ? 'text-rose-400 bg-rose-500/10' :
                        task.priority === 'high' ? 'text-orange-400 bg-orange-500/10' :
                        task.priority === 'medium' ? 'text-blue-400 bg-blue-500/10' :
                        'text-slate-400 bg-slate-500/10'
                      }`}>
                        {task.priority}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                        task.status === 'completed' ? 'text-green-400 bg-green-500/10' :
                        task.status === 'in_progress' ? 'text-blue-400 bg-blue-500/10' :
                        task.status === 'todo' ? 'text-slate-400 bg-slate-500/10' :
                        'text-amber-400 bg-amber-500/10'
                      }`}>
                        {task.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="p-4">
                      {task.assignedTo ? (
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center text-[10px] font-bold text-white">
                            {task.assignedTo.name.charAt(0)}
                          </div>
                          <span className="text-sm text-slate-300">{task.assignedTo.name}</span>
                        </div>
                      ) : (
                        <span className="text-sm text-slate-500">Unassigned</span>
                      )}
                    </td>
                    <td className="p-4">
                      <div className="flex flex-col gap-1">
                        <span className="text-sm text-slate-300">{task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'N/A'}</span>
                        {task.isOverdue && <span className="text-[10px] font-bold text-red-400">OVERDUE</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

export default ProjectTasksPage
