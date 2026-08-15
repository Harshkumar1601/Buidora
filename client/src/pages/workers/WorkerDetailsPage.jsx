import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { workerService } from '../../services/workerService'
import { attendanceService } from '../../services/attendanceService'
import { useToast } from '../../context/ToastContext'
import {
  ArrowLeft, User as UserIcon, Phone, Mail, Calendar, Briefcase,
  Activity, CheckCircle, XCircle, Clock, IndianRupee, HardHat,
  MapPin, Edit, Power, Loader2, FileText, CheckSquare
} from 'lucide-react'
import StatusBadge from '../../components/ui/StatusBadge'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import WorkerFormModal from '../../components/workforce/WorkerFormModal'

const StatCard = ({ icon, label, value, color }) => (
  <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
    <div className={`text-xs uppercase tracking-wider font-medium mb-2 flex items-center gap-2 ${color || 'text-slate-400'}`}>
      {icon}
      {label}
    </div>
    <div className="text-2xl font-bold text-white">{value}</div>
  </div>
)

const statusBadgeClass = (status) => {
  if (status === 'Present') return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
  if (status === 'Absent') return 'bg-red-500/10 text-red-400 border-red-500/20'
  if (status === 'Half Day') return 'bg-amber-500/10 text-amber-400 border-amber-500/20'
  return 'bg-blue-500/10 text-blue-400 border-blue-500/20'
}

const WorkerDetailsPage = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  
  const [worker, setWorker] = useState(null)
  const [attendance, setAttendance] = useState([])
  const [stats, setStats] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [isTogglingStatus, setIsTogglingStatus] = useState(false)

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
      navigate('/workers')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchDetails()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const handleToggleStatus = async () => {
    setIsTogglingStatus(true)
    const newStatus = worker.isActive ? 'Inactive' : 'Active'
    try {
      await workerService.updateWorkerStatus(worker._id, newStatus)
      toast.success(`Worker ${newStatus === 'Active' ? 'activated' : 'deactivated'}`)
      setWorker(prev => ({ ...prev, isActive: newStatus === 'Active' }))
    } catch {
      toast.error('Failed to update worker status')
    } finally {
      setIsTogglingStatus(false)
    }
  }

  const handleWorkerUpdated = (updated) => {
    setWorker(prev => ({ ...prev, ...updated }))
    setIsEditModalOpen(false)
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <LoadingSpinner size="lg" text="Loading worker profile..." />
      </div>
    )
  }

  if (!worker) return null

  const totalEarnings = stats?.totalEarnings || 0

  return (
    <div className="space-y-6">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate(-1)}
            className="p-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white">Worker Profile</h1>
            <p className="text-slate-400 text-sm">{worker.workerId || 'No ID assigned'}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setIsEditModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-slate-800 border border-slate-700 text-slate-300 hover:text-white rounded-lg text-sm transition-colors"
          >
            <Edit size={15} /> Edit
          </button>
          <button
            onClick={handleToggleStatus}
            disabled={isTogglingStatus}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors border ${
              worker.isActive
                ? 'bg-red-500/10 border-red-500/20 text-red-400 hover:bg-red-500 hover:text-white'
                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-white'
            }`}
          >
            {isTogglingStatus ? <Loader2 size={15} className="animate-spin" /> : <Power size={15} />}
            {worker.isActive ? 'Deactivate' : 'Activate'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Profile Card */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
            <div className="flex flex-col items-center text-center">
              <div className="h-24 w-24 rounded-full bg-gradient-to-br from-blue-500/30 to-slate-700 border-2 border-blue-500/30 flex items-center justify-center text-blue-400 text-3xl font-bold overflow-hidden mb-4">
                {worker.profileImage
                  ? <img src={worker.profileImage} alt={worker.name} className="h-full w-full object-cover" />
                  : (worker.name || 'W').charAt(0)}
              </div>
              <h2 className="text-xl font-bold text-white">{worker.name}</h2>
              {worker.workerRole && (
                <div className="flex items-center gap-1 text-amber-400 text-sm mt-1">
                  <HardHat size={14} />
                  <span>{worker.workerRole}</span>
                </div>
              )}
              <div className="mt-3">
                <StatusBadge status={worker.isActive ? 'Active' : 'Inactive'} />
              </div>
            </div>

            {/* Daily Wage highlight */}
            {worker.dailyWage > 0 && (
              <div className="mt-6 bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3 text-center">
                <div className="text-xs text-emerald-400 uppercase tracking-wider">Daily Wage</div>
                <div className="text-xl font-bold text-emerald-400 flex items-center justify-center gap-1 mt-1">
                  <IndianRupee size={18} />
                  {worker.dailyWage.toLocaleString('en-IN')}
                </div>
              </div>
            )}

            {/* Info rows */}
            <div className="mt-6 space-y-3">
              {worker.phone && (
                <div className="flex items-center gap-3 text-slate-300 text-sm">
                  <Phone size={15} className="text-slate-500 shrink-0" />
                  <span>{worker.phone}</span>
                </div>
              )}
              {worker.email && (
                <div className="flex items-center gap-3 text-slate-300 text-sm">
                  <Mail size={15} className="text-slate-500 shrink-0" />
                  <span className="truncate">{worker.email}</span>
                </div>
              )}
              {worker.address && (
                <div className="flex items-center gap-3 text-slate-300 text-sm">
                  <MapPin size={15} className="text-slate-500 shrink-0" />
                  <span>{worker.address}</span>
                </div>
              )}
              <div className="flex items-center gap-3 text-slate-300 text-sm">
                <Calendar size={15} className="text-slate-500 shrink-0" />
                <span>Joined {new Date(worker.joiningDate).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}</span>
              </div>
            </div>

            {/* Skills */}
            {worker.skills?.length > 0 && (
              <div className="mt-6 pt-5 border-t border-slate-800/60">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Skills & Trades</h3>
                <div className="flex flex-wrap gap-2">
                  {worker.skills.map((skill, i) => (
                    <span key={i} className="px-3 py-1 bg-slate-800 border border-slate-700 rounded-full text-xs font-medium text-slate-300">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Emergency Contact */}
            {(worker.emergencyContact?.name || worker.emergencyContact?.phone) && (
              <div className="mt-6 pt-5 border-t border-slate-800/60">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Emergency Contact</h3>
                <div className="text-sm text-slate-300 space-y-1">
                  {worker.emergencyContact.name && <div className="font-medium text-white">{worker.emergencyContact.name}</div>}
                  {worker.emergencyContact.relation && <div className="text-slate-400 text-xs">{worker.emergencyContact.relation}</div>}
                  {worker.emergencyContact.phone && (
                    <div className="flex items-center gap-2 text-blue-400 mt-1">
                      <Phone size={13} />
                      {worker.emergencyContact.phone}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Notes */}
            {worker.notes && (
              <div className="mt-6 pt-5 border-t border-slate-800/60">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                  <FileText size={12} /> Notes
                </h3>
                <p className="text-sm text-slate-400">{worker.notes}</p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <StatCard
              icon={<Activity size={14} />}
              label="Attendance Rate"
              value={`${stats?.attendancePercentage || 0}%`}
              color="text-blue-400"
            />
            <StatCard
              icon={<CheckCircle size={14} />}
              label="Days Present"
              value={stats?.present || 0}
              color="text-emerald-400"
            />
            <StatCard
              icon={<XCircle size={14} />}
              label="Days Absent"
              value={stats?.absent || 0}
              color="text-red-400"
            />
            <StatCard
              icon={<Clock size={14} />}
              label="Half Day / Leave"
              value={(stats?.halfDay || 0) + (stats?.leave || 0)}
              color="text-amber-400"
            />
            <StatCard
              icon={<Clock size={14} />}
              label="Total Overtime"
              value={`${stats?.totalOvertime || 0} hrs`}
              color="text-purple-400"
            />
            <StatCard
              icon={<IndianRupee size={14} />}
              label="Total Earnings"
              value={`₹${totalEarnings.toLocaleString('en-IN')}`}
              color="text-emerald-400"
            />
          </div>

          {/* Assigned Projects */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <Briefcase className="text-blue-500" size={20} />
              Assigned Projects ({worker.assignedProjects?.length || 0})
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
                        <div className="font-medium text-white group-hover:text-blue-400 transition-colors">{proj.name}</div>
                        <div className="text-xs text-slate-500 font-mono mt-1">{proj.projectCode || 'NO-CODE'}</div>
                      </div>
                      <StatusBadge status={proj.status} />
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 bg-slate-950 rounded-lg border border-dashed border-slate-800">
                <Briefcase className="mx-auto mb-2 text-slate-600" size={28} />
                <p className="text-slate-500 text-sm">Not assigned to any projects yet.</p>
              </div>
            )}
          </div>

          {/* Assigned Tasks */}
          {worker.assignedTasks?.length > 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
              <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <CheckSquare className="text-blue-500" size={20} />
                Assigned Tasks ({worker.assignedTasks.length})
              </h3>
              <div className="space-y-2">
                {worker.assignedTasks.map(task => (
                  <div key={task._id} className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-lg p-3">
                    <div>
                      <div className="font-medium text-white text-sm">{task.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{task.project?.name || '—'}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      {task.priority && (
                        <span className={`text-xs px-2 py-0.5 rounded border font-medium ${
                          task.priority === 'urgent' ? 'text-red-400 border-red-500/20 bg-red-500/10' :
                          task.priority === 'high' ? 'text-orange-400 border-orange-500/20 bg-orange-500/10' :
                          task.priority === 'medium' ? 'text-amber-400 border-amber-500/20 bg-amber-500/10' :
                          'text-slate-400 border-slate-700 bg-slate-800'
                        }`}>{task.priority}</span>
                      )}
                      <span className={`text-xs px-2 py-0.5 rounded border ${
                        task.status === 'completed' ? 'text-emerald-400 border-emerald-500/20 bg-emerald-500/10' :
                        task.status === 'in_progress' ? 'text-blue-400 border-blue-500/20 bg-blue-500/10' :
                        task.status === 'on_hold' ? 'text-amber-400 border-amber-500/20 bg-amber-500/10' :
                        'text-slate-400 border-slate-700 bg-slate-800'
                      }`}>{task.status?.replace('_', ' ')}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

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
                    <th className="px-4 py-3 font-medium">Overtime</th>
                    <th className="px-4 py-3 font-medium">Wage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {attendance.length > 0 ? (
                    attendance.slice(0, 10).map((record) => (
                      <tr key={record._id} className="hover:bg-slate-800/20">
                        <td className="px-4 py-3 font-medium text-white whitespace-nowrap">
                          {new Date(record.date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </td>
                        <td className="px-4 py-3 text-slate-400 max-w-[140px] truncate">
                          {record.project?.name || '—'}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex px-2 py-1 rounded text-xs font-medium border ${statusBadgeClass(record.status)}`}>
                            {record.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-400">
                          {record.overtime > 0 ? `${record.overtime} hrs` : '—'}
                        </td>
                        <td className="px-4 py-3 text-emerald-400 font-medium">
                          {record.calculatedWage > 0 ? `₹${record.calculatedWage.toLocaleString('en-IN')}` : '—'}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="px-4 py-10 text-center text-slate-500">
                        <Calendar className="mx-auto mb-2 text-slate-600" size={24} />
                        No attendance records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      {isEditModalOpen && (
        <WorkerFormModal
          onClose={() => setIsEditModalOpen(false)}
          onWorkerUpdated={handleWorkerUpdated}
          initialData={worker}
        />
      )}
    </div>
  )
}

export default WorkerDetailsPage
