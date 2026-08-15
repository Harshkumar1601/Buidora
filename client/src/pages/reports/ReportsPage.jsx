import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { projectService } from '../../services/projectService'
import api from '../../services/api'
import {
  FolderOpen, Calendar, ChevronRight, HardHat, DollarSign,
  Package, CheckSquare, Clock, ShieldAlert, Sparkles, Loader2,
  AlertCircle, User, FileText, ArrowRight
} from 'lucide-react'

const ReportsPage = () => {
  const [projectsList, setProjectsList] = useState([])
  const [selectedProject, setSelectedProject] = useState('all')
  const [selectedDate, setSelectedDate] = useState(() => {
    return new Date().toISOString().split('T')[0]
  })

  const [reportData, setReportData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Load Projects dropdown list
  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const res = await projectService.getAll()
        const list = res.data.data.data || res.data.data || []
        setProjectsList(list)
      } catch (err) {
        console.error('Failed to load projects list', err)
      }
    }
    fetchProjects()
  }, [])

  // Load Daily Site Report details
  const loadDailyReport = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.get('/reports/daily', {
        params: {
          projectId: selectedProject,
          date: selectedDate
        }
      })
      setReportData(res.data.data)
    } catch (err) {
      console.error('Failed to load daily report', err)
      setError(err?.response?.data?.message || 'Failed to compile daily report.')
    } finally {
      setLoading(false)
    }
  }, [selectedProject, selectedDate])

  useEffect(() => {
    loadDailyReport()
  }, [loadDailyReport])

  const formatCurrency = (val) => {
    return `₹${Math.round(val || 0).toLocaleString('en-IN')}`
  }

  const getAttendanceStatusBadge = (status) => {
    switch (status) {
      case 'Present':
        return <span className="bg-green-500/10 text-green-400 border border-green-500/20 px-2 py-0.5 rounded text-[10px] font-bold">PRESENT</span>
      case 'Absent':
        return <span className="bg-red-500/10 text-red-400 border border-red-500/20 px-2 py-0.5 rounded text-[10px] font-bold">ABSENT</span>
      case 'Half Day':
        return <span className="bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded text-[10px] font-bold">HALF DAY</span>
      case 'Leave':
        return <span className="bg-slate-800 text-slate-400 border border-slate-700 px-2 py-0.5 rounded text-[10px] font-bold">LEAVE</span>
      default:
        return <span className="bg-slate-800 text-slate-400 px-2 py-0.5 rounded text-[10px] font-bold">{status.toUpperCase()}</span>
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <FileText className="text-blue-500" /> Daily Site Report Logs
          </h1>
          <p className="text-slate-400 mt-1">Review operational log events, expenses, inventory, and attendance records on any given day.</p>
        </div>

        {/* Filters Panel */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Project dropdown selection */}
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm">
            <FolderOpen size={16} className="text-slate-400" />
            <select
              className="bg-transparent text-white focus:outline-none border-none pr-6 cursor-pointer font-medium"
              value={selectedProject}
              onChange={e => setSelectedProject(e.target.value)}
            >
              <option value="all" className="bg-slate-900">All Projects (Portfolio)</option>
              {projectsList.map(p => (
                <option key={p._id} value={p._id} className="bg-slate-900">
                  {p.name} ({p.projectCode})
                </option>
              ))}
            </select>
          </div>

          {/* Calendar single date select */}
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm">
            <Calendar size={16} className="text-slate-400" />
            <input
              type="date"
              className="bg-transparent text-white focus:outline-none border-none [color-scheme:dark] cursor-pointer font-semibold"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col justify-center items-center py-40 text-slate-500 text-sm">
          <Loader2 className="animate-spin text-blue-500 mb-2" size={32} />
          Compiling daily site activities...
        </div>
      ) : error ? (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-6 rounded-2xl text-center space-y-4">
          <AlertCircle size={32} className="mx-auto" />
          <p className="font-semibold text-lg">{error}</p>
          <button
            onClick={loadDailyReport}
            className="px-5 py-2.5 rounded-lg bg-red-600 text-white font-bold hover:bg-red-500 transition-colors"
          >
            Retry Loading
          </button>
        </div>
      ) : !reportData ? (
        <div className="bg-slate-900 border border-slate-800 p-20 rounded-2xl text-center text-slate-500 text-sm">
          <FolderOpen size={40} className="mx-auto mb-2 opacity-50" />
          No report resolved for this date.
        </div>
      ) : (
        <div className="space-y-8">
          
          {/* Daily stats summary cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            
            {/* KPI 1: Expenses incurred today */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Expenses Today</span>
                <p className="text-xl font-black text-white">{formatCurrency(reportData.stats.totalExpenses)}</p>
              </div>
              <div className="p-3 bg-red-500/10 text-red-400 border border-red-500/20 rounded-lg">
                <DollarSign size={18} />
              </div>
            </div>

            {/* KPI 2: Workforce Present today */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Attendance Today</span>
                <p className="text-xl font-black text-white">{reportData.stats.workersPresent} Workers</p>
              </div>
              <div className="p-3 bg-green-500/10 text-green-400 border border-green-500/20 rounded-lg">
                <HardHat size={18} />
              </div>
            </div>

            {/* KPI 3: Materials Logged today */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-505 font-bold uppercase tracking-wider">Materials Logged</span>
                <p className="text-xl font-black text-white">{reportData.stats.materialsCount} items</p>
              </div>
              <div className="p-3 bg-purple-500/10 text-purple-400 border border-purple-500/20 rounded-lg">
                <Package size={18} />
              </div>
            </div>

            {/* KPI 4: Active Tasks today */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-505 font-bold uppercase tracking-wider">Scheduled Tasks</span>
                <p className="text-xl font-black text-white">{reportData.stats.tasksCount} active</p>
              </div>
              <div className="p-3 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-lg">
                <CheckSquare size={18} />
              </div>
            </div>

          </div>

          {/* If everything is empty today */}
          {reportData.attendance.length === 0 &&
           reportData.expenses.length === 0 &&
           reportData.materials.length === 0 &&
           reportData.tasks.length === 0 && (
            <div className="bg-slate-905 border border-slate-850 p-20 rounded-2xl text-center text-slate-500 space-y-3">
              <ShieldAlert size={48} className="mx-auto text-slate-700" />
              <h3 className="text-white font-semibold">No operational log data for this date</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                No attendance rosters, financial expenses, material receipts, or active task milestones were logged for this date. Select another date from the calendar.
              </p>
            </div>
          )}

          {/* 1. Daily Attendance table */}
          {reportData.attendance.length > 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
              <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/20 flex items-center justify-between">
                <h3 className="text-white font-semibold text-sm flex items-center gap-2">
                  <HardHat size={16} className="text-green-400" /> Daily Attendance Logs
                </h3>
                <span className="text-[10px] text-slate-500 font-mono">Count: {reportData.attendance.length}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-950/40 text-slate-500 font-mono text-[9px] uppercase tracking-wider border-b border-slate-800">
                    <tr>
                      <th className="pl-6 py-3 font-bold">Worker</th>
                      <th className="py-3 font-bold">Trade / Role</th>
                      <th className="py-3 font-bold">Status</th>
                      <th className="py-3 font-bold">Check In / Out</th>
                      <th className="py-3 font-bold">Wage Incurred</th>
                      <th className="py-3 pr-6 font-bold">Roster Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-850 text-slate-300">
                    {reportData.attendance.map(att => (
                      <tr key={att._id} className="hover:bg-slate-850/10 transition-colors">
                        <td className="pl-6 py-3 font-bold text-white flex items-center gap-2">
                          <User size={12} className="text-slate-500" />
                          {att.worker?.name || 'Unknown Worker'}
                        </td>
                        <td className="py-3 text-slate-400">{att.worker?.workerRole || 'Helper'}</td>
                        <td className="py-3">{getAttendanceStatusBadge(att.status)}</td>
                        <td className="py-3 font-mono">
                          {att.checkIn ? new Date(att.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'} 
                          {' → '} 
                          {att.checkOut ? new Date(att.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                        </td>
                        <td className="py-3 font-semibold">{formatCurrency(att.calculatedWage || att.worker?.dailyWage)}</td>
                        <td className="py-3 pr-6 text-slate-400 italic truncate max-w-xs">{att.notes || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 2. Daily Expenses table */}
          {reportData.expenses.length > 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
              <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/20 flex items-center justify-between">
                <h3 className="text-white font-semibold text-sm flex items-center gap-2">
                  <DollarSign size={16} className="text-red-400" /> Expenses Paid Today
                </h3>
                <span className="text-[10px] text-red-400 font-bold">Total: {formatCurrency(reportData.stats.totalExpenses)}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-950/40 text-slate-500 font-mono text-[9px] uppercase tracking-wider border-b border-slate-800">
                    <tr>
                      <th className="pl-6 py-3 font-bold">Description</th>
                      <th className="py-3 font-bold">Project</th>
                      <th className="py-3 font-bold">Category</th>
                      <th className="py-3 font-bold">Amount</th>
                      <th className="py-3 font-bold">Method</th>
                      <th className="py-3 pr-6 font-bold">Log Submitter</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-850 text-slate-300">
                    {reportData.expenses.map(exp => (
                      <tr key={exp._id} className="hover:bg-slate-850/10 transition-colors">
                        <td className="pl-6 py-3 font-bold text-white">{exp.description}</td>
                        <td className="py-3 text-slate-400">{exp.project?.name}</td>
                        <td className="py-3">
                          <span className="bg-slate-800 text-slate-300 px-2 py-0.5 rounded text-[10px] font-medium border border-slate-700">
                            {exp.category}
                          </span>
                        </td>
                        <td className="py-3 font-bold text-white">{formatCurrency(exp.amount)}</td>
                        <td className="py-3 text-slate-400">{exp.paymentMethod || 'Other'}</td>
                        <td className="py-3 pr-6 text-slate-400">{exp.createdBy?.name || 'Admin'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. Daily Materials Received table */}
          {reportData.materials.length > 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
              <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/20 flex items-center justify-between">
                <h3 className="text-white font-semibold text-sm flex items-center gap-2">
                  <Package size={16} className="text-purple-400" /> Materials Received Today
                </h3>
                <span className="text-[10px] text-slate-500 font-mono">Items: {reportData.materials.length}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-950/40 text-slate-500 font-mono text-[9px] uppercase tracking-wider border-b border-slate-800">
                    <tr>
                      <th className="pl-6 py-3 font-bold">Material Name</th>
                      <th className="py-3 font-bold">Project</th>
                      <th className="py-3 font-bold">Quantity</th>
                      <th className="py-3 font-bold">Unit Cost</th>
                      <th className="py-3 font-bold">Total Cost</th>
                      <th className="py-3 pr-6 font-bold">Supplier</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-850 text-slate-300">
                    {reportData.materials.map(mat => (
                      <tr key={mat._id} className="hover:bg-slate-850/10 transition-colors">
                        <td className="pl-6 py-3 font-bold text-white">{mat.name}</td>
                        <td className="py-3 text-slate-400">{mat.project?.name}</td>
                        <td className="py-3 font-mono font-bold text-white">{mat.quantity} {mat.unit}</td>
                        <td className="py-3 text-slate-400">{formatCurrency(mat.unitCost)}</td>
                        <td className="py-3 font-bold text-white">{formatCurrency(mat.totalCost)}</td>
                        <td className="py-3 pr-6 text-slate-400">{mat.supplier || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4. Daily Scheduled Tasks table */}
          {reportData.tasks.length > 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
              <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/20 flex items-center justify-between">
                <h3 className="text-white font-semibold text-sm flex items-center gap-2">
                  <CheckSquare size={16} className="text-blue-400" /> Active Milestones Scheduled
                </h3>
                <span className="text-[10px] text-slate-500 font-mono">Tasks: {reportData.tasks.length}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-950/40 text-slate-500 font-mono text-[9px] uppercase tracking-wider border-b border-slate-800">
                    <tr>
                      <th className="pl-6 py-3 font-bold">Task Title</th>
                      <th className="py-3 font-bold">Project</th>
                      <th className="py-3 font-bold">Status</th>
                      <th className="py-3 font-bold">Progress</th>
                      <th className="py-3 font-bold">Assignee</th>
                      <th className="py-3 pr-6 font-bold">Timeline Deadline</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-850 text-slate-300">
                    {reportData.tasks.map(t => (
                      <tr key={t._id} className="hover:bg-slate-850/10 transition-colors">
                        <td className="pl-6 py-3 font-bold text-white">
                          <Link to={`/projects/${t.project?._id}/tasks/${t._id}`} className="hover:text-blue-400 hover:underline">
                            {t.title}
                          </Link>
                        </td>
                        <td className="py-3 text-slate-400">{t.project?.name}</td>
                        <td className="py-3">
                          <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${
                            t.status === 'completed' ? 'bg-green-500/10 text-green-400 border-green-500/20' :
                            t.status === 'in_progress' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                            'bg-slate-800 text-slate-400 border-slate-700'
                          }`}>
                            {t.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white">{t.progress || 0}%</span>
                            <div className="w-12 bg-slate-800 rounded-full h-1">
                              <div className="bg-blue-500 h-1 rounded-full" style={{ width: `${t.progress || 0}%` }} />
                            </div>
                          </div>
                        </td>
                        <td className="py-3 text-slate-400">{t.assignedTo?.name || 'Unassigned'}</td>
                        <td className="py-3 pr-6 font-mono text-slate-500">
                          {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>
      )}

    </div>
  )
}

export default ReportsPage
