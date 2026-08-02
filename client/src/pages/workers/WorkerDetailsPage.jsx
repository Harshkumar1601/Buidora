import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { workerService } from '../../services/workerService'
import { attendanceService } from '../../services/attendanceService'
import { useToast } from '../../context/ToastContext'
import { ArrowLeft, User as UserIcon, Phone, Mail, Calendar, Briefcase, Activity, CheckCircle, XCircle, Clock } from 'lucide-react'
import StatusBadge from '../../components/ui/StatusBadge'
import LoadingSpinner from '../../components/ui/LoadingSpinner'

const WorkerDetailsPage = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  
  const [worker, setWorker] = useState(null)
  const [attendance, setAttendance] = useState([])
  const [stats, setStats] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const fetchDetails = async () => {
      try {
        setIsLoading(true)
        const [workerRes, attRes] = await Promise.all([
          workerService.getWorkerById(id),
          attendanceService.getWorkerAttendance(id)
        ])
        setWorker(workerRes.data.data)
        setAttendance(attRes.data.data.records)
        setStats(attRes.data.data.stats)
      } catch (err) {
        toast.error('Failed to load worker details')
        console.error(err)
        navigate('/workers')
      } finally {
        setIsLoading(false)
      }
    }
    fetchDetails()
  }, [id, navigate, toast])

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <LoadingSpinner size="lg" text="Loading worker profile..." />
      </div>
    )
  }

  if (!worker) return null

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate(-1)}
          className="p-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-white">Worker Profile</h1>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Profile Card */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
            <div className="flex flex-col items-center text-center">
              <div className="h-24 w-24 rounded-full bg-slate-800 border-2 border-slate-700 flex items-center justify-center text-blue-400 text-2xl font-bold overflow-hidden mb-4">
                {worker.profileImage ? (
                  <img src={worker.profileImage} alt={worker.name} className="h-full w-full object-cover" />
                ) : (
                  (worker.name || 'W').charAt(0)
                )}
              </div>
              <h2 className="text-xl font-bold text-white">{worker.name}</h2>
              <div className="text-slate-400 font-mono text-sm mt-1">{worker.workerId || 'No ID Assigned'}</div>
              <div className="mt-3">
                <StatusBadge status={worker.isActive ? 'Active' : 'Inactive'} />
              </div>
            </div>

            <div className="mt-8 space-y-4">
              <div className="flex items-center gap-3 text-slate-300 text-sm">
                <Mail size={16} className="text-slate-500" />
                <span className="truncate">{worker.email}</span>
              </div>
              <div className="flex items-center gap-3 text-slate-300 text-sm">
                <Phone size={16} className="text-slate-500" />
                <span>{worker.phone || 'No phone provided'}</span>
              </div>
              <div className="flex items-center gap-3 text-slate-300 text-sm">
                <Calendar size={16} className="text-slate-500" />
                <span>Joined {new Date(worker.joiningDate).toLocaleDateString()}</span>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-800/50">
              <h3 className="text-sm font-medium text-slate-400 mb-3 uppercase tracking-wider">Skills & Trades</h3>
              <div className="flex flex-wrap gap-2">
                {worker.skills?.length > 0 ? (
                  worker.skills.map((skill, i) => (
                    <span key={i} className="px-3 py-1 bg-slate-800 border border-slate-700 rounded-full text-xs font-medium text-slate-300">
                      {skill}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-slate-500 italic">No skills listed</span>
                )}
              </div>
            </div>

            {worker.emergencyContact && (
              <div className="mt-8 pt-6 border-t border-slate-800/50">
                <h3 className="text-sm font-medium text-slate-400 mb-3 uppercase tracking-wider">Emergency Contact</h3>
                <div className="text-sm text-slate-300">
                  <div className="font-medium text-white">{worker.emergencyContact.name || 'N/A'}</div>
                  <div className="text-slate-400 text-xs mb-1">{worker.emergencyContact.relation || 'Relation unlisted'}</div>
                  <div className="flex items-center gap-2 mt-2 text-blue-400">
                    <Phone size={14} />
                    {worker.emergencyContact.phone || 'N/A'}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Stats & Projects */}
        <div className="lg:col-span-2 space-y-6">
          {/* Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <div className="text-slate-400 text-xs uppercase tracking-wider font-medium mb-1 flex items-center gap-2">
                <Activity size={14} className="text-blue-500" />
                Attendance
              </div>
              <div className="text-2xl font-bold text-white">{stats?.attendancePercentage || 0}%</div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <div className="text-slate-400 text-xs uppercase tracking-wider font-medium mb-1 flex items-center gap-2">
                <CheckCircle size={14} className="text-emerald-500" />
                Present
              </div>
              <div className="text-2xl font-bold text-white">{stats?.present || 0}</div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <div className="text-slate-400 text-xs uppercase tracking-wider font-medium mb-1 flex items-center gap-2">
                <XCircle size={14} className="text-red-500" />
                Absent
              </div>
              <div className="text-2xl font-bold text-white">{stats?.absent || 0}</div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <div className="text-slate-400 text-xs uppercase tracking-wider font-medium mb-1 flex items-center gap-2">
                <Clock size={14} className="text-amber-500" />
                Half / Leave
              </div>
              <div className="text-2xl font-bold text-white">{(stats?.halfDay || 0) + (stats?.leave || 0)}</div>
            </div>
          </div>

          {/* Assigned Projects */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <Briefcase className="text-blue-500" size={20} />
              Assigned Projects
            </h3>
            {worker.assignedProjects?.length > 0 ? (
              <div className="grid gap-3">
                {worker.assignedProjects.map(proj => (
                  <Link
                    key={proj._id}
                    to={`/projects/${proj._id}`}
                    className="block bg-slate-950 border border-slate-800 rounded-lg p-4 hover:border-blue-500/50 transition-colors group"
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="font-medium text-white group-hover:text-blue-400 transition-colors">
                          {proj.name}
                        </div>
                        <div className="text-xs text-slate-500 font-mono mt-1">
                          {proj.projectCode || 'NO-CODE'}
                        </div>
                      </div>
                      <StatusBadge status={proj.status} />
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 bg-slate-950 rounded-lg border border-slate-800 border-dashed">
                <p className="text-slate-500 text-sm">No projects currently assigned.</p>
              </div>
            )}
          </div>

          {/* Recent Attendance */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <Calendar className="text-blue-500" size={20} />
              Recent Attendance
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-slate-800/50 text-slate-400 uppercase text-xs">
                  <tr>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Project</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">In/Out</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {attendance.length > 0 ? (
                    attendance.slice(0, 10).map((record) => (
                      <tr key={record._id} className="hover:bg-slate-800/20">
                        <td className="px-4 py-3 font-medium text-white">
                          {new Date(record.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </td>
                        <td className="px-4 py-3 text-slate-400">
                          {record.project?.name || 'Unknown Project'}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex px-2 py-1 rounded text-xs font-medium border ${
                            record.status === 'Present' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                            record.status === 'Absent' ? 'bg-red-500/10 text-red-400 border-red-500/20' :
                            record.status === 'Half Day' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                            'bg-blue-500/10 text-blue-400 border-blue-500/20'
                          }`}>
                            {record.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-400 font-mono text-xs">
                          {record.checkIn ? new Date(record.checkIn).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '--'} 
                          {' - '} 
                          {record.checkOut ? new Date(record.checkOut).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '--'}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="4" className="px-4 py-8 text-center text-slate-500">
                        No attendance records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {attendance.length > 10 && (
              <div className="mt-4 text-center">
                <button className="text-sm text-blue-400 hover:text-blue-300 font-medium">
                  View Full History (Placeholder)
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default WorkerDetailsPage
