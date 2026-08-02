import { useState, useEffect, useCallback } from 'react'
import { useDebounce } from '../../hooks/useDebounce'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { userService } from '../../services/otherServices'
import {
  Shield, Search, Plus, RefreshCw, Loader2, ChevronLeft, ChevronRight,
  ToggleLeft, ToggleRight, User, Mail, Phone, Lock, X
} from 'lucide-react'

const ROLES = ['Admin', 'Project Manager', 'Foreman', 'Worker']

const ROLE_BADGE = {
  'Admin':           'bg-red-500/15 text-red-400',
  'Project Manager': 'bg-blue-500/15 text-blue-400',
  'Foreman':         'bg-amber-500/15 text-amber-400',
  'Worker':          'bg-emerald-500/15 text-emerald-400',
}

// ─── Create User Modal ────────────────────────────────────────────────────────
const CreateUserModal = ({ onClose, onCreated }) => {
  const toast = useToast()
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', role: 'Worker' })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((p) => ({ ...p, [name]: value }))
    if (errors[name]) setErrors((p) => ({ ...p, [name]: '' }))
  }

  const validate = () => {
    const errs = {}
    if (!form.name.trim() || form.name.trim().length < 2) errs.name = 'Name required (min 2 chars)'
    if (!form.email.trim()) errs.email = 'Email required'
    if (!form.password || form.password.length < 6) errs.password = 'Password must be at least 6 characters'
    return errs
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }
    setLoading(true)
    try {
      await userService.create({ ...form, name: form.name.trim(), email: form.email.trim() })
      toast.success(`User "${form.name}" created successfully`)
      onCreated()
      onClose()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to create user')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <h2 className="text-white font-bold text-lg">Create New User</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded transition-colors">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {[
            { label: 'Full Name', name: 'name', icon: User,  type: 'text', placeholder: 'Jane Smith' },
            { label: 'Email',     name: 'email',icon: Mail,  type: 'email', placeholder: 'jane@company.com' },
            { label: 'Phone (optional)', name: 'phone', icon: Phone, type: 'tel', placeholder: '+1 (555) 000-0000' },
            { label: 'Password', name: 'password', icon: Lock, type: 'password', placeholder: 'Min. 6 characters' },
          ].map(({ label, name, icon: Icon, type, placeholder }) => (
            <div key={name}>
              <label className="block text-sm font-medium text-slate-300 mb-1">{label}</label>
              <div className="relative">
                <Icon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  name={name} type={type} value={form[name]} onChange={handleChange}
                  placeholder={placeholder} disabled={loading}
                  className={`w-full bg-slate-800 border text-white rounded-lg pl-9 pr-4 py-2.5 text-sm placeholder-slate-600
                    focus:outline-none focus:ring-1 transition-colors
                    ${errors[name] ? 'border-red-500 focus:ring-red-500' : 'border-slate-700 focus:border-blue-500 focus:ring-blue-500'}`}
                />
              </div>
              {errors[name] && <p className="text-red-400 text-xs mt-1">{errors[name]}</p>}
            </div>
          ))}

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Role</label>
            <select
              name="role" value={form.role} onChange={handleChange} disabled={loading}
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            >
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} disabled={loading}
              className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium rounded-lg py-2.5 text-sm transition-colors">
              Cancel
            </button>
            <button type="submit" id="create-user-submit" disabled={loading}
              className="flex-1 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-600/50 text-white font-semibold rounded-lg py-2.5 text-sm transition-colors flex items-center justify-center gap-2">
              {loading ? <><Loader2 size={14} className="animate-spin" /> Creating...</> : 'Create User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
const UsersAdminPage = () => {
  const { user: currentUser } = useAuth()
  const toast = useToast()

  const [users, setUsers]         = useState([])
  const [total, setTotal]         = useState(0)
  const [page, setPage]           = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading]     = useState(true)
  const [search, setSearch]       = useState('')
  const debouncedSearch = useDebounce(search, 500)
  const [roleFilter, setRoleFilter] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [actionLoading, setActionLoading] = useState(null) // userId being actioned

  const limit = 10

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page, limit, ...(debouncedSearch && { search: debouncedSearch }), ...(roleFilter && { role: roleFilter }) }
      const res = await userService.getAll(params)
      const { data, pagination } = res.data.data
      setUsers(data)
      setTotal(pagination.total)
      setTotalPages(pagination.totalPages)
    } catch {
      toast.error('Failed to load users')
    } finally {
      setLoading(false)
    }
  }, [page, debouncedSearch, roleFilter, toast]) // eslint-disable-line

  useEffect(() => { fetchUsers() }, [fetchUsers])

  const handleToggleActive = async (userId) => {
    setActionLoading(userId)
    try {
      const res = await userService.toggleActive(userId)
      toast.success(res.data.message)
      fetchUsers()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Action failed')
    } finally {
      setActionLoading(null)
    }
  }

  const handleRoleChange = async (userId, newRole) => {
    setActionLoading(userId)
    try {
      await userService.update(userId, { role: newRole })
      toast.success('Role updated')
      fetchUsers()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update role')
    } finally {
      setActionLoading(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Shield size={22} className="text-red-400" /> User Management
          </h1>
          <p className="text-slate-400 mt-1">{total} registered user{total !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetchUsers} title="Refresh" className="p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
          <button onClick={() => setShowModal(true)} id="create-user-btn"
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg px-4 py-2.5 text-sm transition-colors shadow-lg shadow-blue-600/20">
            <Plus size={16} /> Create User
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text" placeholder="Search name or email..."
            value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg pl-9 pr-4 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <select
          value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(1) }}
          className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-blue-500"
        >
          <option value="">All Roles</option>
          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={28} className="animate-spin text-blue-400" />
          </div>
        ) : users.length === 0 ? (
          <div className="text-center py-16">
            <Shield size={40} className="text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400">No users found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-left">
                  <th className="px-5 py-3.5 text-slate-400 font-medium text-xs uppercase tracking-wide">User</th>
                  <th className="px-5 py-3.5 text-slate-400 font-medium text-xs uppercase tracking-wide">Role</th>
                  <th className="px-5 py-3.5 text-slate-400 font-medium text-xs uppercase tracking-wide">Status</th>
                  <th className="px-5 py-3.5 text-slate-400 font-medium text-xs uppercase tracking-wide">Joined</th>
                  <th className="px-5 py-3.5 text-slate-400 font-medium text-xs uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = u._id === currentUser?._id
                  const isActioning = actionLoading === u._id
                  return (
                    <tr key={u._id} className="border-b border-slate-800/60 hover:bg-slate-800/30 transition-colors">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-blue-600/20 border border-blue-600/30 flex items-center justify-center flex-shrink-0">
                            <span className="text-blue-400 font-semibold text-xs">
                              {u.name?.charAt(0)?.toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <p className="text-white font-medium">{u.name} {isSelf && <span className="text-slate-500 text-xs">(you)</span>}</p>
                            <p className="text-slate-400 text-xs">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <select
                          value={u.role}
                          disabled={isSelf || isActioning}
                          onChange={(e) => handleRoleChange(u._id, e.target.value)}
                          className={`text-xs font-semibold px-2 py-1 rounded-lg border-0 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer transition-colors
                            disabled:cursor-not-allowed ${ROLE_BADGE[u.role] || ''} bg-transparent`}
                        >
                          {ROLES.map((r) => <option key={r} value={r} className="bg-slate-800 text-white">{r}</option>)}
                        </select>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${u.isActive ? 'bg-green-500/15 text-green-400' : 'bg-red-500/15 text-red-400'}`}>
                          {u.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-400 text-xs">
                        {new Date(u.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </td>
                      <td className="px-5 py-4">
                        <button
                          onClick={() => handleToggleActive(u._id)}
                          disabled={isSelf || isActioning}
                          title={u.isActive ? 'Deactivate user' : 'Activate user'}
                          className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors
                            disabled:opacity-40 disabled:cursor-not-allowed
                            ${u.isActive ? 'text-red-400 hover:bg-red-500/10' : 'text-green-400 hover:bg-green-500/10'}`}
                        >
                          {isActioning
                            ? <Loader2 size={13} className="animate-spin" />
                            : u.isActive ? <><ToggleRight size={14} /> Deactivate</> : <><ToggleLeft size={14} /> Activate</>
                          }
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-4 border-t border-slate-800">
            <p className="text-slate-400 text-xs">
              Page {page} of {totalPages} · {total} total users
            </p>
            <div className="flex gap-2">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                <ChevronLeft size={16} />
              </button>
              <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {showModal && <CreateUserModal onClose={() => setShowModal(false)} onCreated={fetchUsers} />}
    </div>
  )
}

export default UsersAdminPage
