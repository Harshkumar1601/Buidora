import { useState, useEffect, useCallback } from 'react'
import { attendanceService } from '../../services/attendanceService'
import { projectService } from '../../services/projectService'
import { workerService } from '../../services/workerService'
import { useToast } from '../../context/ToastContext'
import {
  Calendar as CalendarIcon, Loader2, AlertCircle, CheckCircle2, XCircle, Clock,
  Save, History, ClipboardList, IndianRupee, Users, HardHat, Edit2, X
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

const statusOptions = ['Present', 'Absent', 'Half Day', 'Leave', 'Holiday']

const statusClass = {
  Present: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  Absent: 'bg-red-500/10 text-red-400 border-red-500/20',
  'Half Day': 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  Leave: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  Holiday: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  Unmarked: 'bg-slate-800 text-slate-500 border-slate-700',
}

const wageMultiplier = { Present: 1, 'Half Day': 0.5, Absent: 0, Leave: 0, Holiday: 0 }

const AttendancePage = () => {
  const { user } = useAuth()
  const toast = useToast()
  const [activeTab, setActiveTab] = useState('daily') // 'daily' | 'history'

  // --- Daily Tab ---
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [projects, setProjects] = useState([])
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [projectWorkforce, setProjectWorkforce] = useState([])
  const [existingRecords, setExistingRecords] = useState([])
  const [attendanceInputs, setAttendanceInputs] = useState({}) // { workerId: { status, overtime, notes } }
  const [isLoadingData, setIsLoadingData] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [summaryStats, setSummaryStats] = useState(null)

  // --- History Tab ---
  const [historyRecords, setHistoryRecords] = useState([])
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const [histFilters, setHistFilters] = useState({ startDate: '', endDate: '', projectId: '', status: '', workerId: '' })
  const [allWorkers, setAllWorkers] = useState([])
  const [editingRecord, setEditingRecord] = useState(null)
  const [editForm, setEditForm] = useState({ status: '', overtime: '0', notes: '' })
  const [isSavingEdit, setIsSavingEdit] = useState(false)

  const canModify = ['Admin', 'Project Manager', 'Foreman'].includes(user?.role)

  // Load projects
  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const res = await projectService.getAll()
        const list = res.data.data.data || res.data.data
        setProjects(list)
        if (list.length > 0) setSelectedProjectId(list[0]._id)
      } catch {
        toast.error('Failed to load projects')
      }
    }
    fetchProjects()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Load all workers for history filter dropdown
  useEffect(() => {
    const fetchWorkers = async () => {
      try {
        const res = await workerService.getWorkers({ status: 'Active' })
        setAllWorkers(Array.isArray(res.data.data) ? res.data.data : [])
      } catch {
        // non-critical — worker filter dropdown just won't populate
      }
    }
    fetchWorkers()
  }, [])

  const handleEditOpen = (record) => {
    setEditingRecord(record)
    setEditForm({
      status: record.status || '',
      overtime: String(record.overtime ?? 0),
      notes: record.notes || '',
    })
  }

  // Load workforce + attendance for selected project/date
  const loadAttendanceData = useCallback(async () => {
    if (!selectedProjectId || !date) return
    setIsLoadingData(true)
    try {
      const [wfRes, attRes] = await Promise.all([
        projectService.getWorkforce(selectedProjectId),
        attendanceService.getDailyAttendance({ projectId: selectedProjectId, date })
      ])
      const workers = wfRes.data.data
      const records = attRes.data.data
      setProjectWorkforce(workers)
      setExistingRecords(records)

      // Build inputs from existing records
      const inputs = {}
      workers.forEach(w => {
        const existing = records.find(r => r.worker?._id === w._id)
        inputs[w._id] = {
          status: existing?.status || '',
          overtime: existing?.overtime != null ? String(existing.overtime) : '0',
          notes: existing?.notes || '',
          recordId: existing?._id || null,
        }
      })
      setAttendanceInputs(inputs)

      // Summary
      const present = records.filter(r => r.status === 'Present').length
      const absent = records.filter(r => r.status === 'Absent').length
      const halfDay = records.filter(r => r.status === 'Half Day').length
      const leave = records.filter(r => r.status === 'Leave').length
      setSummaryStats({ total: workers.length, present, absent, halfDay, leave, unmarked: workers.length - records.length })
    } catch {
      toast.error('Failed to load attendance data')
    } finally {
      setIsLoadingData(false)
    }
  }, [selectedProjectId, date])

  useEffect(() => {
    loadAttendanceData()
  }, [loadAttendanceData])

  // Load history
  const loadHistory = useCallback(async () => {
    setIsLoadingHistory(true)
    try {
      const res = await attendanceService.getDailyAttendance(histFilters)
      setHistoryRecords(res.data.data)
    } catch {
      toast.error('Failed to load attendance history')
    } finally {
      setIsLoadingHistory(false)
    }
  }, [histFilters])

  useEffect(() => {
    if (activeTab === 'history') loadHistory()
  }, [activeTab, loadHistory])

  const handleInputChange = (workerId, field, value) => {
    setAttendanceInputs(prev => ({
      ...prev,
      [workerId]: { ...prev[workerId], [field]: value }
    }))
  }

  const handleBulkSave = async () => {
    const records = projectWorkforce
      .filter(w => attendanceInputs[w._id]?.status)
      .map(w => ({
        workerId: w._id,
        status: attendanceInputs[w._id].status,
        overtime: Number(attendanceInputs[w._id]?.overtime) || 0,
        notes: attendanceInputs[w._id]?.notes || '',
      }))

    if (records.length === 0) {
      toast.error('Please mark attendance for at least one worker')
      return
    }

    setIsSaving(true)
    try {
      await attendanceService.bulkSaveAttendance({
        project: selectedProjectId,
        date,
        records
      })
      toast.success(`Attendance saved successfully for ${records.length} worker(s)`)
      loadAttendanceData()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save attendance')
    } finally {
      setIsSaving(false)
    }
  }

  const handleEditSave = async () => {
    if (!editingRecord) return
    setIsSavingEdit(true)
    try {
      await attendanceService.updateAttendance(editingRecord._id, {
        status: editForm.status,
        overtime: Number(editForm.overtime) || 0,
        notes: editForm.notes,
      })
      toast.success('Attendance record updated successfully')
      setEditingRecord(null)
      loadHistory()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update attendance record')
    } finally {
      setIsSavingEdit(false)
    }
  }

  const calcWage = (worker, workerId) => {
    const status = attendanceInputs[workerId]?.status
    const overtime = Number(attendanceInputs[workerId]?.overtime) || 0
    const daily = worker.dailyWage || 0
    if (!status || !daily) return null
    const base = daily * (wageMultiplier[status] || 0)
    const ot = overtime * (daily / 8)
    return base + ot
  }

  const markedCount = Object.values(attendanceInputs).filter(v => v.status).length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <CalendarIcon className="text-blue-500" />
            Attendance Management
          </h1>
          <p className="text-slate-400 text-sm mt-1">Track daily workforce attendance with wage calculations</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-900 border border-slate-800 rounded-xl p-1 w-fit">
        <button
          onClick={() => setActiveTab('daily')}
          className={`flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'daily' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
          }`}
        >
          <ClipboardList size={16} /> Daily Attendance
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'history' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
          }`}
        >
          <History size={16} /> History
        </button>
      </div>

      {/* ======================== DAILY TAB ======================== */}
      {activeTab === 'daily' && (
        <div className="space-y-5">
          {/* Controls */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-400 mb-1">Project</label>
              <select
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
              >
                {projects.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
            </div>
            <div className="md:w-52">
              <label className="block text-xs font-medium text-slate-400 mb-1">Date</label>
              <input
                type="date"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500 [color-scheme:dark]"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>

          {/* Summary Cards */}
          {summaryStats && !isLoadingData && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
              {[
                { label: 'Total', value: summaryStats.total, icon: <Users size={14}/>, cls: 'text-slate-400' },
                { label: 'Present', value: summaryStats.present, icon: <CheckCircle2 size={14}/>, cls: 'text-emerald-400' },
                { label: 'Absent', value: summaryStats.absent, icon: <XCircle size={14}/>, cls: 'text-red-400' },
                { label: 'Half Day', value: summaryStats.halfDay, icon: <Clock size={14}/>, cls: 'text-amber-400' },
                { label: 'On Leave', value: summaryStats.leave, icon: <CalendarIcon size={14}/>, cls: 'text-blue-400' },
                { label: 'Unmarked', value: summaryStats.unmarked, icon: <AlertCircle size={14}/>, cls: 'text-slate-500' },
              ].map(s => (
                <div key={s.label} className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-center">
                  <div className={`flex items-center justify-center gap-1 text-xs uppercase tracking-wider mb-1 ${s.cls}`}>
                    {s.icon} {s.label}
                  </div>
                  <div className="text-xl font-bold text-white">{s.value}</div>
                </div>
              ))}
            </div>
          )}

          {/* Attendance Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            {canModify && (
              <div className="p-4 border-b border-slate-800 flex justify-between items-center">
                <span className="text-sm text-slate-400">
                  {markedCount > 0 ? `${markedCount} of ${projectWorkforce.length} marked` : 'Mark attendance for workers below'}
                </span>
                <button
                  onClick={handleBulkSave}
                  disabled={isSaving || markedCount === 0}
                  className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-600/40 text-white font-semibold rounded-lg px-5 py-2 text-sm transition-colors"
                >
                  {isSaving ? <><Loader2 size={15} className="animate-spin" /> Saving...</> : <><Save size={15} /> Save Attendance</>}
                </button>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-slate-800/50 text-slate-400 uppercase text-xs">
                  <tr>
                    <th className="px-6 py-4 font-medium">Worker</th>
                    <th className="px-6 py-4 font-medium">Role</th>
                    <th className="px-6 py-4 font-medium">Daily Wage</th>
                    <th className="px-6 py-4 font-medium">Status</th>
                    <th className="px-6 py-4 font-medium">Overtime (hrs)</th>
                    <th className="px-6 py-4 font-medium">Notes</th>
                    <th className="px-6 py-4 font-medium">Calculated Wage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {isLoadingData ? (
                    <tr>
                      <td colSpan="7" className="px-6 py-10 text-center text-slate-500">
                        <Loader2 className="animate-spin mx-auto mb-2" size={24} /> Loading attendance data...
                      </td>
                    </tr>
                  ) : projectWorkforce.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="px-6 py-14 text-center">
                        <Users className="mx-auto mb-3 text-slate-600" size={36} />
                        <p className="text-slate-400 text-base font-medium">No workers assigned to this project</p>
                        <p className="text-slate-600 text-sm mt-1">Go to Project Workforce to assign workers</p>
                      </td>
                    </tr>
                  ) : (
                    projectWorkforce.filter(w => w != null).map((worker) => {
                      const input = attendanceInputs[worker._id] || { status: '', overtime: '0', notes: '' }
                      const wage = calcWage(worker, worker._id)
                      return (
                        <tr key={worker._id} className="hover:bg-slate-800/20 transition-colors">
                          <td className="px-6 py-3">
                            <div className="flex items-center gap-3">
                              <div className="h-9 w-9 rounded-full bg-gradient-to-br from-blue-500/20 to-slate-700 border border-slate-700 flex items-center justify-center text-blue-400 font-bold text-sm shrink-0">
                                {worker?.name?.charAt(0) || 'W'}
                              </div>
                              <div>
                                <div className="font-medium text-white">{worker.name}</div>
                                <div className="text-xs text-slate-500 font-mono">{worker.workerId || ''}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-3">
                            <span className="flex items-center gap-1 text-amber-400 text-xs">
                              <HardHat size={13} />
                              {worker.workerRole || worker.role || '—'}
                            </span>
                          </td>
                          <td className="px-6 py-3 text-emerald-400 font-medium">
                            {worker.dailyWage > 0 ? `₹${worker.dailyWage.toLocaleString('en-IN')}` : '—'}
                          </td>
                          <td className="px-6 py-3">
                            {canModify ? (
                              <select
                                value={input.status}
                                onChange={e => handleInputChange(worker._id, 'status', e.target.value)}
                                className={`bg-slate-950 border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-blue-500 w-32 ${
                                  input.status ? 'border-slate-700 text-white' : 'border-slate-700 text-slate-500'
                                }`}
                              >
                                <option value="">Unmarked</option>
                                {statusOptions.map(s => <option key={s} value={s}>{s}</option>)}
                              </select>
                            ) : (
                              <span className={`inline-flex px-2 py-1 rounded text-xs font-medium border ${statusClass[input.status] || statusClass.Unmarked}`}>
                                {input.status || 'Unmarked'}
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-3">
                            {canModify ? (
                              <input
                                type="number" min="0" max="24" step="0.5"
                                value={input.overtime}
                                onChange={e => handleInputChange(worker._id, 'overtime', e.target.value)}
                                className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-blue-500 w-20"
                              />
                            ) : (
                              <span className="text-slate-400">{input.overtime || 0} hrs</span>
                            )}
                          </td>
                          <td className="px-6 py-3">
                            {canModify ? (
                              <input
                                type="text"
                                value={input.notes}
                                onChange={e => handleInputChange(worker._id, 'notes', e.target.value)}
                                placeholder="Optional..."
                                className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-blue-500 w-36"
                              />
                            ) : (
                              <span className="text-slate-400 text-xs">{input.notes || '—'}</span>
                            )}
                          </td>
                          <td className="px-6 py-3">
                            {wage != null ? (
                              <div className="flex items-center gap-1 font-semibold text-emerald-400">
                                <IndianRupee size={13} />
                                {wage.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                              </div>
                            ) : (
                              <span className="text-slate-600 text-xs">—</span>
                            )}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================== HISTORY TAB ======================== */}
      {activeTab === 'history' && (
        <div className="space-y-5">
          {/* History Filters */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">From Date</label>
              <input
                type="date"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 [color-scheme:dark]"
                value={histFilters.startDate}
                onChange={e => setHistFilters(p => ({ ...p, startDate: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">To Date</label>
              <input
                type="date"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 [color-scheme:dark]"
                value={histFilters.endDate}
                onChange={e => setHistFilters(p => ({ ...p, endDate: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Project</label>
              <select
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                value={histFilters.projectId}
                onChange={e => setHistFilters(p => ({ ...p, projectId: e.target.value }))}
              >
                <option value="">All Projects</option>
                {projects.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Worker</label>
              <select
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                value={histFilters.workerId}
                onChange={e => setHistFilters(p => ({ ...p, workerId: e.target.value }))}
              >
                <option value="">All Workers</option>
                {allWorkers.map(w => <option key={w._id} value={w._id}>{w.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Status</label>
              <select
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                value={histFilters.status}
                onChange={e => setHistFilters(p => ({ ...p, status: e.target.value }))}
              >
                <option value="">All Statuses</option>
                {statusOptions.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          {/* History Stats */}
          {historyRecords.length > 0 && !isLoadingHistory && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Total Records', value: historyRecords.length, cls: 'text-slate-400' },
                { label: 'Present', value: historyRecords.filter(r => r.status === 'Present').length, cls: 'text-emerald-400' },
                { label: 'Absent', value: historyRecords.filter(r => r.status === 'Absent').length, cls: 'text-red-400' },
                { label: 'Half Day / Leave', value: historyRecords.filter(r => r.status === 'Half Day' || r.status === 'Leave').length, cls: 'text-amber-400' },
              ].map(s => (
                <div key={s.label} className={`bg-slate-900 border border-slate-800 rounded-xl p-3 text-center`}>
                  <div className={`text-xs uppercase tracking-wider mb-1 ${s.cls}`}>{s.label}</div>
                  <div className="text-xl font-bold text-white">{s.value}</div>
                </div>
              ))}
            </div>
          )}

          {/* History Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-slate-800/50 text-slate-400 uppercase text-xs">
                  <tr>
                    <th className="px-6 py-4 font-medium">Date</th>
                    <th className="px-6 py-4 font-medium">Worker</th>
                    <th className="px-6 py-4 font-medium">Project</th>
                    <th className="px-6 py-4 font-medium">Status</th>
                    <th className="px-6 py-4 font-medium">Overtime</th>
                    <th className="px-6 py-4 font-medium">Wage Earned</th>
                    <th className="px-6 py-4 font-medium">Notes</th>
                    <th className="px-6 py-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {isLoadingHistory ? (
                    <tr>
                      <td colSpan="8" className="px-6 py-10 text-center text-slate-500">
                        <Loader2 className="animate-spin mx-auto mb-2" size={24} /> Loading history...
                      </td>
                    </tr>
                  ) : historyRecords.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="px-6 py-14 text-center">
                        <History className="mx-auto mb-3 text-slate-600" size={36} />
                        <p className="text-slate-400 text-base font-medium">No attendance records found</p>
                        <p className="text-slate-600 text-sm mt-1">Try adjusting the filters above</p>
                      </td>
                    </tr>
                  ) : (
                    historyRecords.map(record => (
                      <tr key={record._id} className="hover:bg-slate-800/20 transition-colors">
                        <td className="px-6 py-3 text-white font-medium whitespace-nowrap">
                          {new Date(record.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </td>
                        <td className="px-6 py-3">
                          <div className="font-medium text-white">{record.worker?.name || '—'}</div>
                          <div className="text-xs text-amber-400 flex items-center gap-1 mt-0.5">
                            <HardHat size={11} />
                            {record.worker?.workerRole || record.worker?.role || '—'}
                          </div>
                        </td>
                        <td className="px-6 py-3 text-slate-400 max-w-[160px] truncate">{record.project?.name || '—'}</td>
                        <td className="px-6 py-3">
                          <span className={`inline-flex px-2 py-1 rounded text-xs font-medium border ${statusClass[record.status] || statusClass.Unmarked}`}>
                            {record.status}
                          </span>
                        </td>
                        <td className="px-6 py-3 text-slate-400">
                          {record.overtime > 0 ? `${record.overtime} hrs` : '—'}
                        </td>
                        <td className="px-6 py-3 text-emerald-400 font-medium">
                          {record.calculatedWage > 0 ? `₹${record.calculatedWage.toLocaleString('en-IN')}` : '—'}
                        </td>
                        <td className="px-6 py-3 text-slate-400 text-xs max-w-[140px] truncate">
                          {record.notes || '\u2014'}
                        </td>
                        <td className="px-6 py-3 text-right">
                          {canModify && (
                            <button
                              onClick={() => handleEditOpen(record)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-800 text-slate-300 border border-slate-700 rounded-lg hover:bg-blue-600 hover:text-white hover:border-blue-600 transition-colors"
                            >
                              <Edit2 size={12} /> Edit
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Edit Attendance Record Modal */}
      {editingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-white">Edit Attendance Record</h2>
                <p className="text-slate-400 text-xs mt-0.5">
                  {new Date(editingRecord.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
              </div>
              <button
                onClick={() => setEditingRecord(null)}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Read-only info */}
            <div className="px-6 pt-5">
              <div className="grid grid-cols-2 gap-3 mb-5">
                <div className="bg-slate-800/50 rounded-lg p-3">
                  <div className="text-xs text-slate-400 uppercase tracking-wider mb-1">Worker</div>
                  <div className="text-sm font-medium text-white truncate">{editingRecord.worker?.name || '\u2014'}</div>
                </div>
                <div className="bg-slate-800/50 rounded-lg p-3">
                  <div className="text-xs text-slate-400 uppercase tracking-wider mb-1">Project</div>
                  <div className="text-sm font-medium text-white truncate">{editingRecord.project?.name || '\u2014'}</div>
                </div>
              </div>
            </div>

            {/* Editable fields */}
            <div className="px-6 pb-2 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Status</label>
                <select
                  value={editForm.status}
                  onChange={e => setEditForm(p => ({ ...p, status: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
                >
                  {statusOptions.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Overtime (hours)</label>
                <input
                  type="number" min="0" max="24" step="0.5"
                  value={editForm.overtime}
                  onChange={e => setEditForm(p => ({ ...p, overtime: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Notes</label>
                <input
                  type="text"
                  value={editForm.notes}
                  onChange={e => setEditForm(p => ({ ...p, notes: e.target.value }))}
                  placeholder="Optional note..."
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-5 flex justify-end gap-3 border-t border-slate-800 mt-5">
              <button
                onClick={() => setEditingRecord(null)}
                disabled={isSavingEdit}
                className="px-5 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleEditSave}
                disabled={isSavingEdit || !editForm.status}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-600/40 text-white font-semibold rounded-lg px-6 py-2.5 text-sm transition-colors shadow-lg shadow-blue-600/20"
              >
                {isSavingEdit
                  ? <><Loader2 size={15} className="animate-spin" /> Saving...</>
                  : <><Save size={15} /> Save Changes</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default AttendancePage
