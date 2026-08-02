import { useState, useEffect } from 'react'
import { attendanceService } from '../../services/attendanceService'
import { projectService } from '../../services/projectService'
import { useToast } from '../../context/ToastContext'
import { Calendar as CalendarIcon, Filter, Loader2, AlertCircle, Clock, Check, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

const AttendancePage = () => {
  const { user } = useAuth()
  const toast = useToast()
  
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [projects, setProjects] = useState([])
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [attendanceRecords, setAttendanceRecords] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  
  // To handle marking attendance for the whole project workforce
  const [projectWorkforce, setProjectWorkforce] = useState([])

  useEffect(() => {
    // Fetch projects the user has access to
    const fetchProjects = async () => {
      try {
        const res = await projectService.getAll()
        const fetchedProjects = res.data.data.data || res.data.data // handle paginated vs unpaginated
        setProjects(fetchedProjects)
        if (fetchedProjects.length > 0) {
          setSelectedProjectId(fetchedProjects[0]._id)
        }
      } catch (err) {
        toast.error(`Failed to load projects: ${err.message || 'Unknown error'}`)
        console.error(err)
      }
    }
    fetchProjects()
  }, [])

  useEffect(() => {
    if (!selectedProjectId || !date) return

    const fetchAttendanceData = async () => {
      try {
        setIsLoading(true)
        
        // Fetch project workforce
        const wfRes = await projectService.getWorkforce(selectedProjectId)
        const workers = wfRes.data.data
        setProjectWorkforce(workers)

        // Fetch attendance for this project and date
        const attRes = await attendanceService.getDailyAttendance({
          projectId: selectedProjectId,
          date: date
        })
        setAttendanceRecords(attRes.data.data)
        
      } catch (err) {
        toast.error('Failed to load attendance data')
        console.error(err)
      } finally {
        setIsLoading(false)
      }
    }

    fetchAttendanceData()
  }, [selectedProjectId, date])

  const handleMarkAttendance = async (workerId, status) => {
    try {
      const res = await attendanceService.markAttendance({
        worker: workerId,
        project: selectedProjectId,
        date: date,
        status: status
      })
      
      // Update local state
      setAttendanceRecords(prev => {
        const existingIndex = prev.findIndex(r => r.worker._id === workerId)
        if (existingIndex >= 0) {
          const newArr = [...prev]
          newArr[existingIndex] = res.data.data
          return newArr
        }
        return [...prev, res.data.data]
      })
      
      toast.success(`Marked as ${status}`)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to mark attendance')
    }
  }

  const handleCheckInOut = async (recordId, action) => {
    try {
      const res = await (action === 'in' 
        ? attendanceService.checkIn(recordId) 
        : attendanceService.checkOut(recordId)
      )
      
      // Update local state
      setAttendanceRecords(prev => 
        prev.map(r => r._id === recordId ? res.data.data : r)
      )
      
      toast.success(`Checked ${action} successfully`)
    } catch (err) {
      toast.error(err.response?.data?.error || `Failed to check ${action}`)
    }
  }

  // Merge workforce with existing attendance records for the view
  const displayData = projectWorkforce
    .filter(worker => worker != null)
    .map(worker => {
      const record = attendanceRecords.find(r => r?.worker?._id === worker._id)
      return {
        worker,
        record
      }
    })

  // Can the current user modify attendance? (Admin, PM, Foreman, Contractor)
  const canModify = ['Admin', 'Project Manager', 'Foreman', 'Contractor'].includes(user?.role)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <CalendarIcon className="text-blue-500" />
            Daily Attendance
          </h1>
          <p className="text-slate-400 text-sm mt-1">Track and manage project workforce attendance</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row gap-4">
        <div className="flex-1">
          <label className="block text-xs font-medium text-slate-400 mb-1">Project</label>
          <select
            className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
          >
            {projects.map(p => (
              <option key={p._id} value={p._id}>{p.name}</option>
            ))}
          </select>
        </div>
        <div className="md:w-48">
          <label className="block text-xs font-medium text-slate-400 mb-1">Date</label>
          <input
            type="date"
            className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500 [color-scheme:dark]"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-800/50 text-slate-400 uppercase text-xs">
              <tr>
                <th className="px-6 py-4 font-medium">Worker</th>
                <th className="px-6 py-4 font-medium">Status</th>
                <th className="px-6 py-4 font-medium">Check In</th>
                <th className="px-6 py-4 font-medium">Check Out</th>
                {canModify && <th className="px-6 py-4 font-medium text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {isLoading ? (
                <tr>
                  <td colSpan={canModify ? 5 : 4} className="px-6 py-8 text-center text-slate-500">
                    <Loader2 className="animate-spin mx-auto mb-2" size={24} />
                    Loading attendance data...
                  </td>
                </tr>
              ) : displayData.length === 0 ? (
                <tr>
                  <td colSpan={canModify ? 5 : 4} className="px-6 py-12 text-center">
                    <AlertCircle className="mx-auto mb-3 text-slate-500" size={32} />
                    <p className="text-slate-400 text-base">No workers assigned to this project.</p>
                  </td>
                </tr>
              ) : (
                displayData.map(({ worker, record }) => (
                  <tr key={worker._id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-slate-800 flex items-center justify-center text-blue-400 font-bold overflow-hidden">
                          {worker.profileImage ? (
                            <img src={worker.profileImage} alt={worker.name || 'Worker'} className="h-full w-full object-cover" />
                          ) : (
                            worker?.name?.charAt(0) || 'W'
                          )}
                        </div>
                        <div>
                          <div className="font-medium text-white">{worker?.name || 'Unknown Worker'}</div>
                          <div className="text-xs text-slate-500 font-mono">{worker?.workerId || 'NO-ID'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {record ? (
                         <span className={`inline-flex px-2 py-1 rounded text-xs font-medium border ${
                          record.status === 'Present' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                          record.status === 'Absent' ? 'bg-red-500/10 text-red-400 border-red-500/20' :
                          record.status === 'Half Day' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                          'bg-blue-500/10 text-blue-400 border-blue-500/20'
                        }`}>
                          {record.status}
                        </span>
                      ) : (
                        <span className="text-slate-500 italic text-xs">Unmarked</span>
                      )}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-400">
                      {record?.checkIn ? new Date(record.checkIn).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '--'}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-400">
                      {record?.checkOut ? new Date(record.checkOut).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '--'}
                    </td>
                    {canModify && (
                      <td className="px-6 py-4">
                        <div className="flex justify-end items-center gap-2">
                          {!record || (record.status !== 'Present' && record.status !== 'Half Day') ? (
                            <>
                              <button
                                onClick={() => handleMarkAttendance(worker._id, 'Present')}
                                className="p-1.5 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500 hover:text-white rounded transition-colors"
                                title="Mark Present"
                              >
                                <Check size={16} />
                              </button>
                              <button
                                onClick={() => handleMarkAttendance(worker._id, 'Absent')}
                                className="p-1.5 bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white rounded transition-colors"
                                title="Mark Absent"
                              >
                                <X size={16} />
                              </button>
                              <select 
                                onChange={(e) => {
                                  if(e.target.value) handleMarkAttendance(worker._id, e.target.value)
                                  e.target.value = ""
                                }}
                                className="bg-slate-950 border border-slate-700 rounded p-1 text-xs text-slate-300 w-[70px] focus:outline-none"
                              >
                                <option value="">More...</option>
                                <option value="Half Day">Half Day</option>
                                <option value="Leave">Leave</option>
                                <option value="Holiday">Holiday</option>
                              </select>
                            </>
                          ) : (
                            <>
                              {/* Timing Controls if Present/Half Day */}
                              {!record.checkIn ? (
                                <button
                                  onClick={() => handleCheckInOut(record._id, 'in')}
                                  className="px-2 py-1 text-xs bg-blue-600/20 text-blue-400 hover:bg-blue-600 hover:text-white rounded transition-colors flex items-center gap-1 border border-blue-600/30"
                                >
                                  <Clock size={12} /> Check In
                                </button>
                              ) : !record.checkOut ? (
                                <button
                                  onClick={() => handleCheckInOut(record._id, 'out')}
                                  className="px-2 py-1 text-xs bg-amber-500/20 text-amber-400 hover:bg-amber-500 hover:text-white rounded transition-colors flex items-center gap-1 border border-amber-500/30"
                                >
                                  <Clock size={12} /> Check Out
                                </button>
                              ) : (
                                <span className="text-xs text-emerald-500 font-medium bg-emerald-500/10 px-2 py-1 rounded border border-emerald-500/20">
                                  Completed
                                </span>
                              )}
                              {/* Override to absent just in case */}
                              <button
                                onClick={() => handleMarkAttendance(worker._id, 'Absent')}
                                className="p-1 text-slate-500 hover:text-red-400 transition-colors ml-1"
                                title="Change to Absent"
                              >
                                <X size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default AttendancePage
