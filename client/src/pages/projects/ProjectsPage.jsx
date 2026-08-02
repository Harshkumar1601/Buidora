import { useState, useEffect, useCallback } from 'react'
import { useDebounce } from '../../hooks/useDebounce'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { projectService } from '../../services/projectService'
import {
  FolderOpen, Plus, Search, Filter, Loader2, ChevronLeft, ChevronRight, MapPin, Calendar, CheckCircle
} from 'lucide-react'

const PROJECT_TYPES = ['All', 'Residential', 'Commercial', 'Industrial', 'Infrastructure', 'Renovation', 'Other']
const STATUSES = ['All', 'Planning', 'Active', 'On Hold', 'Completed', 'Delayed']

const STATUS_COLORS = {
  'Planning': 'bg-slate-500/15 text-slate-400 border-slate-500/30',
  'Active': 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  'On Hold': 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  'Completed': 'bg-green-500/15 text-green-400 border-green-500/30',
  'Delayed': 'bg-red-500/15 text-red-400 border-red-500/30',
}

const ProjectsPage = () => {
  const { user } = useAuth()
  const toast = useToast()

  const [projects, setProjects] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 500)
  const [typeFilter, setTypeFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')

  const limit = 9

  const fetchProjects = useCallback(async () => {
    setLoading(true)
    try {
      const params = {
        page,
        limit,
        ...(debouncedSearch && { search: debouncedSearch }),
        ...(typeFilter !== 'All' && { projectType: typeFilter }),
        ...(statusFilter !== 'All' && { status: statusFilter }),
      }
      const res = await projectService.getAll(params)
      const { data, pagination } = res.data.data
      setProjects(data)
      setTotal(pagination.total)
      setTotalPages(pagination.totalPages)
    } catch (err) {
      toast.error(`Failed to load projects: ${err.message || 'Unknown error'}`)
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [page, debouncedSearch, typeFilter, statusFilter])

  useEffect(() => {
    fetchProjects()
  }, [fetchProjects])

  const canCreate = ['Admin', 'Project Manager'].includes(user?.role)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <FolderOpen size={22} className="text-blue-400" /> Projects
          </h1>
          <p className="text-slate-400 mt-1">{total} project{total !== 1 ? 's' : ''} found</p>
        </div>
        {canCreate && (
          <Link
            to="/projects/new"
            className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg px-4 py-2.5 text-sm transition-colors shadow-lg shadow-blue-600/20"
          >
            <Plus size={16} /> New Project
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Search projects by name, client, or location..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg pl-9 pr-4 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <div className="flex gap-3">
          <div className="relative">
            <Filter size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <select
              value={typeFilter}
              onChange={(e) => { setTypeFilter(e.target.value); setPage(1) }}
              className="pl-9 pr-8 py-2.5 bg-slate-900 border border-slate-700 text-white rounded-lg text-sm focus:outline-none focus:border-blue-500 appearance-none"
            >
              {PROJECT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="relative">
            <Filter size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
              className="pl-9 pr-8 py-2.5 bg-slate-900 border border-slate-700 text-white rounded-lg text-sm focus:outline-none focus:border-blue-500 appearance-none"
            >
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 size={32} className="animate-spin text-blue-400" />
        </div>
      ) : projects.length === 0 ? (
        <div className="text-center py-20 bg-slate-900 border border-slate-800 rounded-xl">
          <FolderOpen size={48} className="text-slate-700 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-1">No projects found</h3>
          <p className="text-slate-400 text-sm">
            {search || typeFilter !== 'All' || statusFilter !== 'All'
              ? 'Try adjusting your search or filters.'
              : 'Get started by creating your first project.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {projects.map((p) => {
            const isOwner = p.projectManager?._id === user?._id
            return (
              <Link
                key={p._id}
                to={`/projects/${p._id}`}
                className="group block bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-xl overflow-hidden transition-all duration-200 hover:shadow-xl hover:shadow-black/20 hover:-translate-y-1"
              >
                <div className="p-5 border-b border-slate-800/60">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex gap-2 items-center">
                      <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${STATUS_COLORS[p.status] || STATUS_COLORS['Planning']}`}>
                        {p.status}
                      </span>
                      {p.projectCode && (
                        <span className="text-[10px] font-mono text-slate-400 bg-slate-800/50 px-1.5 py-0.5 rounded border border-slate-700/50">
                          {p.projectCode}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-medium text-slate-500 bg-slate-800 px-2 py-0.5 rounded-full">
                      {p.projectType}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white mb-1 group-hover:text-blue-400 transition-colors truncate">
                    {p.name}
                  </h3>
                  <p className="text-slate-400 text-sm truncate">{p.clientName}</p>
                </div>
                
                <div className="p-5 space-y-3 bg-slate-900/50">
                  <div className="flex items-center text-sm text-slate-300">
                    <MapPin size={14} className="text-slate-500 mr-2 flex-shrink-0" />
                    <span className="truncate">{p.location || 'Location not specified'}</span>
                  </div>
                  <div className="flex items-center text-sm text-slate-300">
                    <Calendar size={14} className="text-slate-500 mr-2 flex-shrink-0" />
                    <span className="truncate">
                      End: {new Date(p.expectedEndDate).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm text-slate-300">
                    <div className="flex items-center">
                      <CheckCircle size={14} className="text-slate-500 mr-2 flex-shrink-0" />
                      <span>Progress</span>
                    </div>
                    <span className="font-semibold text-white">{p.progressPercentage}%</span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-1.5 mt-1 overflow-hidden">
                    <div
                      className="bg-blue-500 h-1.5 rounded-full transition-all duration-500"
                      style={{ width: `${p.progressPercentage}%` }}
                    />
                  </div>
                </div>

                <div className="px-5 py-3 border-t border-slate-800/60 flex items-center justify-between bg-slate-900">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-blue-600/20 border border-blue-600/30 flex items-center justify-center flex-shrink-0">
                      <span className="text-blue-400 font-semibold text-[10px]">
                        {p.projectManager?.name?.charAt(0)?.toUpperCase()}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400 truncate">
                      {isOwner ? 'You (Manager)' : p.projectManager?.name}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-slate-300">
                    ${p.budget?.toLocaleString()}
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-4 border-t border-slate-800">
          <p className="text-slate-400 text-xs">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default ProjectsPage
