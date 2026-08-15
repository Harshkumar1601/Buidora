import { useState, useEffect, useCallback } from 'react'
import { useDebounce } from '../../hooks/useDebounce'
import { Link } from 'react-router-dom'
import { workerService } from '../../services/workerService'
import { useToast } from '../../context/ToastContext'
import { Users, Search, Loader2, AlertCircle, Plus, Edit, Power, IndianRupee, HardHat } from 'lucide-react'
import StatusBadge from '../../components/ui/StatusBadge'
import WorkerFormModal from '../../components/workforce/WorkerFormModal'

const WORKER_ROLES = ['Mason', 'Carpenter', 'Electrician', 'Plumber', 'Painter', 'Laborer', 'Supervisor', 'Site Engineer', 'Welder', 'Other']

const WorkersPage = () => {
  const [workers, setWorkers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingWorker, setEditingWorker] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [togglingId, setTogglingId] = useState(null)
  const debouncedSearch = useDebounce(searchTerm, 500)
  const toast = useToast()

  const fetchWorkers = useCallback(async () => {
    try {
      setIsLoading(true)
      const res = await workerService.getWorkers({
        search: debouncedSearch,
        status: statusFilter,
        workerRole: roleFilter,
      })
      setWorkers(res.data.data)
    } catch (err) {
      toast.error(`Failed to load workforce: ${err.message || 'Unknown error'}`)
    } finally {
      setIsLoading(false)
    }
  }, [debouncedSearch, statusFilter, roleFilter, toast])

  useEffect(() => {
    fetchWorkers()
  }, [fetchWorkers])

  const handleWorkerCreated = (newWorker) => {
    setWorkers(prev => [newWorker, ...prev])
    setIsModalOpen(false)
  }

  const handleWorkerUpdated = (updatedWorker) => {
    setWorkers(prev => prev.map(w => w._id === updatedWorker._id ? updatedWorker : w))
    setEditingWorker(null)
  }

  const handleToggleStatus = async (worker) => {
    setTogglingId(worker._id)
    const newStatus = worker.isActive ? 'Inactive' : 'Active'
    try {
      await workerService.updateWorkerStatus(worker._id, newStatus)
      toast.success(`Worker ${newStatus === 'Active' ? 'activated' : 'deactivated'} successfully`)
      setWorkers(prev => prev.map(w => w._id === worker._id ? { ...w, isActive: newStatus === 'Active' } : w))
    } catch (err) {
      toast.error(`Failed to update worker status`)
    } finally {
      setTogglingId(null)
    }
  }

  const displayedWorkers = workers

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Users className="text-blue-500" />
            Workforce Directory
          </h1>
          <p className="text-slate-400 text-sm mt-1">Manage construction workers and view assignments</p>
        </div>
        <button
          onClick={() => { setEditingWorker(null); setIsModalOpen(true) }}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg px-5 py-2.5 text-sm transition-colors shadow-lg shadow-blue-600/20"
        >
          <Plus size={18} />
          Add Worker
        </button>
      </div>

      {/* Filters */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
          <input
            type="text"
            placeholder="Search by name, ID or email..."
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex gap-3 flex-wrap">
          <select
            className="bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <select
            className="bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="">All Roles</option>
            {WORKER_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-800/50 text-slate-400 uppercase text-xs">
              <tr>
                <th className="px-6 py-4 font-medium">Worker</th>
                <th className="px-6 py-4 font-medium">Role / Trade</th>
                <th className="px-6 py-4 font-medium">Phone</th>
                <th className="px-6 py-4 font-medium">Daily Wage</th>
                <th className="px-6 py-4 font-medium">Status</th>
                <th className="px-6 py-4 font-medium">Projects</th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {isLoading ? (
                <tr>
                  <td colSpan="7" className="px-6 py-10 text-center text-slate-500">
                    <Loader2 className="animate-spin mx-auto mb-2" size={24} />
                    Loading workforce...
                  </td>
                </tr>
              ) : displayedWorkers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-14 text-center">
                    <Users className="mx-auto mb-3 text-slate-600" size={36} />
                    <p className="text-slate-400 text-base font-medium">No workers found</p>
                    <p className="text-slate-600 text-sm mt-1">Try adjusting filters or add a new worker</p>
                  </td>
                </tr>
              ) : (
                displayedWorkers.map((worker) => (
                  <tr key={worker._id} className="hover:bg-slate-800/30 transition-colors group">
                    {/* Worker Name */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-gradient-to-br from-blue-500/20 to-slate-700 border border-slate-700 flex items-center justify-center text-blue-400 font-bold overflow-hidden shrink-0">
                          {worker.profileImage
                            ? <img src={worker.profileImage} alt={worker.name || 'Worker'} className="h-full w-full object-cover" />
                            : (worker?.name?.charAt(0) || 'W')}
                        </div>
                        <div>
                          <div className="font-medium text-white">{worker?.name || 'Unknown Worker'}</div>
                          <div className="text-xs text-slate-500 font-mono">{worker.workerId || worker.email || 'No ID'}</div>
                        </div>
                      </div>
                    </td>
                    {/* Role */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5">
                        <HardHat size={14} className="text-amber-400 shrink-0" />
                        <span className="text-slate-200">{worker.workerRole || <span className="text-slate-500 italic text-xs">Unspecified</span>}</span>
                      </div>
                    </td>
                    {/* Phone */}
                    <td className="px-6 py-4 text-slate-400">{worker.phone || <span className="italic text-slate-600 text-xs">—</span>}</td>
                    {/* Daily Wage */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1 text-emerald-400 font-medium">
                        <IndianRupee size={14} />
                        {worker.dailyWage > 0 ? worker.dailyWage.toLocaleString('en-IN') : <span className="text-slate-500 italic font-normal text-xs">N/A</span>}
                      </div>
                    </td>
                    {/* Status */}
                    <td className="px-6 py-4">
                      <StatusBadge status={worker.isActive ? 'Active' : 'Inactive'} />
                    </td>
                    {/* Projects */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1">
                        <span className="font-medium text-white">{worker.assignedProjectsCount ?? 0}</span>
                        <span className="text-slate-500 text-xs">assigned</span>
                      </div>
                    </td>
                    {/* Actions */}
                    <td className="px-6 py-4">
                      <div className="flex justify-end items-center gap-2">
                        <Link
                          to={`/workers/${worker._id}`}
                          className="inline-flex items-center justify-center px-3 py-1.5 text-xs font-medium bg-blue-600/10 text-blue-400 border border-blue-600/20 rounded hover:bg-blue-600 hover:text-white transition-colors"
                        >
                          View
                        </Link>
                        <button
                          onClick={() => { setEditingWorker(worker); setIsModalOpen(true) }}
                          title="Edit Worker"
                          className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700 rounded transition-colors"
                        >
                          <Edit size={15} />
                        </button>
                        <button
                          onClick={() => handleToggleStatus(worker)}
                          disabled={togglingId === worker._id}
                          title={worker.isActive ? 'Deactivate' : 'Activate'}
                          className={`p-1.5 rounded transition-colors ${worker.isActive
                            ? 'text-red-400 hover:text-white hover:bg-red-500/20'
                            : 'text-emerald-400 hover:text-white hover:bg-emerald-500/20'}`}
                        >
                          {togglingId === worker._id
                            ? <Loader2 size={15} className="animate-spin" />
                            : <Power size={15} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Summary */}
      {!isLoading && displayedWorkers.length > 0 && (
        <div className="text-slate-500 text-xs text-right">
          Showing {displayedWorkers.length} worker{displayedWorkers.length !== 1 ? 's' : ''}
          {(searchTerm || statusFilter || roleFilter) ? ' (filtered)' : ''}
        </div>
      )}

      {/* Modals */}
      {isModalOpen && (
        <WorkerFormModal
          onClose={() => { setIsModalOpen(false); setEditingWorker(null) }}
          onWorkerCreated={handleWorkerCreated}
          onWorkerUpdated={handleWorkerUpdated}
          initialData={editingWorker}
        />
      )}
    </div>
  )
}

export default WorkersPage
