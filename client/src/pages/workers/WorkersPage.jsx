import { useState, useEffect } from 'react'
import { useDebounce } from '../../hooks/useDebounce'
import { Link } from 'react-router-dom'
import { workerService } from '../../services/workerService'
import { useToast } from '../../context/ToastContext'
import { Users, Search, Filter, Loader2, AlertCircle, Plus } from 'lucide-react'
import StatusBadge from '../../components/ui/StatusBadge'
import WorkerFormModal from '../../components/workforce/WorkerFormModal'

const WorkersPage = () => {
  const [workers, setWorkers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [skillFilter, setSkillFilter] = useState('')
  const debouncedSearch = useDebounce(searchTerm, 500)
  const toast = useToast()

  const fetchWorkers = async () => {
    try {
      setIsLoading(true)
      const res = await workerService.getWorkers({
        search: debouncedSearch,
        status: statusFilter,
        skill: skillFilter
      })
      setWorkers(res.data.data)
    } catch (err) {
      toast.error(`Failed to load workforce data: ${err.message || 'Unknown error'}`)
      console.error(err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchWorkers()
  }, [debouncedSearch, statusFilter, skillFilter])

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Users className="text-blue-500" />
            Workforce Directory
          </h1>
          <p className="text-slate-400 text-sm mt-1">Manage construction workers and view assignments</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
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
            placeholder="Search by name, ID, or email..."
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex gap-4">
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
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value)}
          >
            <option value="">All Skills</option>
            <option value="Mason">Mason</option>
            <option value="Electrician">Electrician</option>
            <option value="Plumber">Plumber</option>
            <option value="Carpenter">Carpenter</option>
            <option value="Painter">Painter</option>
            <option value="Welder">Welder</option>
            <option value="General Labor">General Labor</option>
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
                <th className="px-6 py-4 font-medium">Worker ID</th>
                <th className="px-6 py-4 font-medium">Skills/Trades</th>
                <th className="px-6 py-4 font-medium">Status</th>
                <th className="px-6 py-4 font-medium">Projects</th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {isLoading ? (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center text-slate-500">
                    <Loader2 className="animate-spin mx-auto mb-2" size={24} />
                    Loading workforce...
                  </td>
                </tr>
              ) : workers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center">
                    <AlertCircle className="mx-auto mb-3 text-slate-500" size={32} />
                    <p className="text-slate-400 text-base">No workers found.</p>
                  </td>
                </tr>
              ) : (
                workers.filter(w => w != null).map((worker) => (
                  <tr key={worker._id} className="hover:bg-slate-800/30 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-blue-400 font-bold overflow-hidden">
                          {worker.profileImage ? (
                            <img src={worker.profileImage} alt={worker.name || 'Worker'} className="h-full w-full object-cover" />
                          ) : (
                            worker?.name?.charAt(0) || 'W'
                          )}
                        </div>
                        <div>
                          <div className="font-medium text-white">{worker?.name || 'Unknown Worker'}</div>
                          <div className="text-xs text-slate-500">{worker.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-mono text-slate-400">{worker.workerId || 'N/A'}</td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1">
                        {worker.skills?.length > 0 ? (
                          worker.skills.map((skill, i) => (
                            <span key={i} className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-800 text-slate-300 border border-slate-700">
                              {skill}
                            </span>
                          ))
                        ) : (
                          <span className="text-slate-600 text-xs italic">Unspecified</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={worker.isActive ? 'Active' : 'Inactive'} />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1">
                        <span className="font-medium text-white">{worker.assignedProjectsCount}</span>
                        <span className="text-slate-500 text-xs">assigned</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        to={`/workers/${worker._id}`}
                        className="inline-flex items-center justify-center px-3 py-1.5 text-xs font-medium bg-blue-600/10 text-blue-400 border border-blue-600/20 rounded hover:bg-blue-600 hover:text-white transition-colors"
                      >
                        View Profile
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <WorkerFormModal
          onClose={() => setIsModalOpen(false)}
          onWorkerCreated={(newWorker) => {
            setWorkers(prev => [newWorker, ...prev])
          }}
        />
      )}
    </div>
  )
}

export default WorkersPage
