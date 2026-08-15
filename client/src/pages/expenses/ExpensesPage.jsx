import { useState, useEffect, useCallback, useRef } from 'react'
import { expenseService } from '../../services/otherServices'
import { projectService } from '../../services/projectService'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'
import {
  FolderOpen, DollarSign, AlertCircle, Plus, Edit2, Trash2, Search,
  Calendar, CreditCard, User, Tag, PlusCircle, X, Loader2, ArrowUpDown
} from 'lucide-react'

const CATEGORIES = [
  'Materials',
  'Labour',
  'Equipment',
  'Transportation',
  'Subcontractor',
  'Utilities',
  'Safety',
  'Permits',
  'Miscellaneous',
]

const PAYMENT_METHODS = ['UPI', 'Cash', 'Cheque', 'Bank Transfer', 'Card', 'Other']

const ExpensesPage = () => {
  const { user } = useAuth()
  const toast = useToast()

  // Project Selection
  const [projects, setProjects] = useState([])
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [selectedProject, setSelectedProject] = useState(null)

  // Expense List & States
  const [expenses, setExpenses] = useState([])
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(false)

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [filterCategory, setFilterCategory] = useState('')
  const [filterPaymentMethod, setFilterPaymentMethod] = useState('')
  const [filterVendor, setFilterVendor] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [sortBy, setSortBy] = useState('date')
  const [sortOrder, setSortOrder] = useState('desc')

  // Modals
  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [currentExpense, setCurrentExpense] = useState(null)
  const [modalLoading, setModalLoading] = useState(false)

  // Forms
  const [form, setForm] = useState({
    description: '',
    amount: '',
    category: '',
    date: new Date().toISOString().split('T')[0],
    vendor: '',
    paymentMethod: 'UPI',
    receiptNumber: '',
    notes: '',
    receipt: null,
  })

  // Budget Alert Notification Ref to prevent duplicate toasts on render
  const alertsShownRef = useRef({ projectId: '', u75: false, u90: false, u100: false })

  const isEditor = ['Admin', 'Project Manager', 'Foreman'].includes(user?.role)
  const isStrictEditor = ['Admin', 'Project Manager'].includes(user?.role)

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm)
    }, 500)
    return () => clearTimeout(timer)
  }, [searchTerm])

  // Load Projects
  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const res = await projectService.getAll()
        const list = res.data.data.data || res.data.data || []
        setProjects(list)
        if (list.length > 0) {
          setSelectedProjectId(list[0]._id)
        }
      } catch (err) {
        toast.error('Failed to load projects')
      }
    }
    fetchProjects()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Sync selected project details
  useEffect(() => {
    if (selectedProjectId) {
      const proj = projects.find(p => p._id === selectedProjectId)
      setSelectedProject(proj || null)
      // Reset alerts ref when project changes
      alertsShownRef.current = { projectId: selectedProjectId, u75: false, u90: false, u100: false }
    }
  }, [selectedProjectId, projects])

  // Load Expenses and Financial Summary
  const loadData = useCallback(async () => {
    if (!selectedProjectId) return
    setLoading(true)
    try {
      const params = {
        projectId: selectedProjectId,
        category: filterCategory || undefined,
        paymentMethod: filterPaymentMethod || undefined,
        vendor: filterVendor || undefined,
        search: debouncedSearch || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        sortBy,
        sortOrder,
      }
      
      const [sumRes, expRes] = await Promise.all([
        expenseService.getSummary(selectedProjectId),
        expenseService.getAll(params)
      ])

      const summaryData = sumRes.data.data
      setSummary(summaryData)
      setExpenses(expRes.data.data || [])

      // Budget warnings logic
      const uPercent = summaryData.utilizationPercentage || 0
      const currentRef = alertsShownRef.current
      if (currentRef.projectId === selectedProjectId) {
        if (uPercent >= 100 && !currentRef.u100) {
          toast.error(`Project is over budget! Utilization is ${uPercent}%`)
          currentRef.u100 = true
        } else if (uPercent >= 90 && uPercent < 100 && !currentRef.u90) {
          toast.warning(`Project is approaching budget limit. Utilization: ${uPercent}%`)
          currentRef.u90 = true
        } else if (uPercent >= 75 && uPercent < 90 && !currentRef.u75) {
          toast.warning(`Budget usage is high. Utilization: ${uPercent}%`)
          currentRef.u75 = true
        }
      }
    } catch (err) {
      toast.error('Failed to load expense records')
    } finally {
      setLoading(false)
    }
  }, [selectedProjectId, filterCategory, filterPaymentMethod, filterVendor, debouncedSearch, startDate, endDate, sortBy, sortOrder, toast])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Handlers
  const handleOpenAdd = () => {
    setForm({
      description: '',
      amount: '',
      category: CATEGORIES[0],
      date: new Date().toISOString().split('T')[0],
      vendor: '',
      paymentMethod: PAYMENT_METHODS[0],
      receiptNumber: '',
      notes: '',
      receipt: null,
    })
    setShowAddModal(true)
  }

  const handleOpenEdit = (expense) => {
    setCurrentExpense(expense)
    setForm({
      description: expense.description || '',
      amount: expense.amount || '',
      category: expense.category || CATEGORIES[0],
      date: expense.date ? new Date(expense.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      vendor: expense.vendor || '',
      paymentMethod: expense.paymentMethod || PAYMENT_METHODS[0],
      receiptNumber: expense.receiptNumber || '',
      notes: expense.notes || '',
      receipt: null,
    })
    setShowEditModal(true)
  }

  const handleAddSubmit = async (e) => {
    e.preventDefault()
    if (!form.description.trim() || !form.amount || !form.category) {
      toast.error('Please fill in all required fields.')
      return
    }

    if (Number(form.amount) <= 0) {
      toast.error('Amount must be greater than 0.')
      return
    }

    setModalLoading(true)
    const formData = new FormData()
    formData.append('project', selectedProjectId)
    formData.append('description', form.description.trim())
    formData.append('amount', Number(form.amount))
    formData.append('category', form.category)
    formData.append('date', form.date)
    formData.append('vendor', form.vendor.trim())
    formData.append('paymentMethod', form.paymentMethod)
    formData.append('receiptNumber', form.receiptNumber.trim())
    formData.append('notes', form.notes.trim())
    if (form.receipt) {
      formData.append('receipt', form.receipt)
    }

    try {
      await expenseService.create(formData)
      toast.success('Expense recorded successfully')
      setShowAddModal(false)
      loadData()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to record expense')
    } finally {
      setModalLoading(false)
    }
  }

  const handleEditSubmit = async (e) => {
    e.preventDefault()
    if (!form.description.trim() || !form.amount || !form.category) {
      toast.error('Please fill in all required fields.')
      return
    }

    if (Number(form.amount) <= 0) {
      toast.error('Amount must be greater than 0.')
      return
    }

    setModalLoading(true)
    const formData = new FormData()
    formData.append('description', form.description.trim())
    formData.append('amount', Number(form.amount))
    formData.append('category', form.category)
    formData.append('date', form.date)
    formData.append('vendor', form.vendor.trim())
    formData.append('paymentMethod', form.paymentMethod)
    formData.append('receiptNumber', form.receiptNumber.trim())
    formData.append('notes', form.notes.trim())
    if (form.receipt) {
      formData.append('receipt', form.receipt)
    }

    try {
      await expenseService.update(currentExpense._id, formData)
      toast.success('Expense updated successfully')
      setShowEditModal(false)
      loadData()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update expense')
    } finally {
      setModalLoading(false)
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this expense record?')) return
    try {
      await expenseService.delete(id)
      toast.success('Expense record deleted')
      loadData()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to delete expense record')
    }
  }

  const resetFilters = () => {
    setSearchTerm('')
    setDebouncedSearch('')
    setFilterCategory('')
    setFilterPaymentMethod('')
    setFilterVendor('')
    setStartDate('')
    setEndDate('')
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <DollarSign className="text-blue-500" /> Expense Management
          </h1>
          <p className="text-slate-400 mt-1">Track project expenditures, budget utilization, and payment history.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm shrink-0">
            <FolderOpen size={16} className="text-slate-400" />
            <select
              className="bg-transparent text-white focus:outline-none border-none pr-6 cursor-pointer"
              value={selectedProjectId}
              onChange={e => setSelectedProjectId(e.target.value)}
            >
              {projects.map(p => (
                <option key={p._id} value={p._id} className="bg-slate-900">
                  {p.name} ({p.projectCode})
                </option>
              ))}
            </select>
          </div>
          {isEditor && (
            <button
              onClick={handleOpenAdd}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg px-4 py-2 text-sm transition-colors shadow-lg shadow-blue-600/20"
            >
              <Plus size={16} /> Record Expense
            </button>
          )}
        </div>
      </div>

      {/* Financial Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Project Budget</p>
            <p className="text-white text-2xl font-bold mt-2">₹{(summary.budget || 0).toLocaleString('en-IN')}</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Actual Cost</p>
            <p className="text-white text-2xl font-bold mt-2 text-emerald-400">₹{(summary.actualCost || 0).toLocaleString('en-IN')}</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Remaining Budget</p>
            <p className={`text-2xl font-bold mt-2 ${summary.remainingBudget >= 0 ? 'text-white' : 'text-red-400'}`}>
              {summary.remainingBudget < 0 ? '-' : ''}₹{Math.abs(summary.remainingBudget || 0).toLocaleString('en-IN')}
            </p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
            <div className="flex justify-between items-center">
              <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Utilization</p>
              <span className={`text-xs font-bold ${summary.utilizationPercentage >= 100 ? 'text-red-400' : summary.utilizationPercentage >= 75 ? 'text-amber-400' : 'text-blue-400'}`}>
                {summary.utilizationPercentage || 0}%
              </span>
            </div>
            <div className="w-full bg-slate-800 rounded-full h-2 mt-3 overflow-hidden">
              <div
                className={`h-2 rounded-full transition-all duration-500 ${
                  summary.utilizationPercentage >= 100 ? 'bg-red-500' : summary.utilizationPercentage >= 75 ? 'bg-amber-500' : 'bg-blue-500'
                }`}
                style={{ width: `${Math.min(summary.utilizationPercentage || 0, 100)}%` }}
              />
            </div>
            {summary.remainingBudget < 0 && (
              <span className="text-[10px] font-bold text-red-500 uppercase tracking-widest mt-2 block animate-pulse">
                ⚠️ OVER BUDGET
              </span>
            )}
          </div>
        </div>
      )}

      {/* Filters Panel */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Search details..."
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>

        <select
          className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-blue-500"
          value={filterCategory}
          onChange={e => setFilterCategory(e.target.value)}
        >
          <option value="">All Categories</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>

        <select
          className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-blue-500"
          value={filterPaymentMethod}
          onChange={e => setFilterPaymentMethod(e.target.value)}
        >
          <option value="">All Payment Methods</option>
          {PAYMENT_METHODS.map(p => <option key={p} value={p}>{p}</option>)}
        </select>

        <div>
          <input
            type="date"
            placeholder="Start Date"
            className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-blue-500 [color-scheme:dark]"
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
          />
        </div>

        <div>
          <input
            type="date"
            placeholder="End Date"
            className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-blue-500 [color-scheme:dark]"
            value={endDate}
            onChange={e => setEndDate(e.target.value)}
          />
        </div>

        <button
          onClick={resetFilters}
          className="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-medium rounded-lg py-2 text-xs transition-colors"
        >
          Reset Filters
        </button>
      </div>

      {/* Expense List Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-800 flex justify-between items-center">
          <h2 className="text-white font-semibold text-sm">Project Expense Logs</h2>
          <div className="flex items-center gap-3">
            <span className="text-slate-500 text-xs font-medium">Sort:</span>
            <button
              onClick={() => {
                setSortBy('date')
                setSortOrder(p => p === 'desc' ? 'asc' : 'desc')
              }}
              className={`text-xs flex items-center gap-1 font-semibold ${sortBy === 'date' ? 'text-blue-400' : 'text-slate-400'}`}
            >
              Date <ArrowUpDown size={10} />
            </button>
            <button
              onClick={() => {
                setSortBy('amount')
                setSortOrder(p => p === 'desc' ? 'asc' : 'desc')
              }}
              className={`text-xs flex items-center gap-1 font-semibold ${sortBy === 'amount' ? 'text-blue-400' : 'text-slate-400'}`}
            >
              Amount <ArrowUpDown size={10} />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex flex-col justify-center items-center py-20 text-slate-500 text-sm">
              <Loader2 className="animate-spin text-blue-500 mb-2" size={24} />
              Loading expenses...
            </div>
          ) : expenses.length === 0 ? (
            <div className="text-center py-20 text-slate-500 text-sm flex flex-col items-center">
              <DollarSign size={36} className="text-slate-700 mb-2" />
              No expenses recorded for this project.
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Description</th>
                  <th className="px-6 py-4">Category</th>
                  <th className="px-6 py-4">Vendor</th>
                  <th className="px-6 py-4">Amount</th>
                  <th className="px-6 py-4">Payment</th>
                  <th className="px-6 py-4">Created By</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40">
                {expenses.map(exp => (
                  <tr key={exp._id} className="hover:bg-slate-800/25 transition-colors">
                    <td className="px-6 py-4 text-slate-300 font-medium">
                      {exp.date ? new Date(exp.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <div className="text-white font-medium">{exp.description}</div>
                        {exp.receiptUrl && (
                          <button
                            onClick={() => window.open(exp.receiptUrl, '_blank')}
                            className="text-[9px] font-bold text-blue-400 bg-blue-500/10 hover:bg-blue-500/20 px-1.5 py-0.5 rounded border border-blue-500/20 shrink-0 cursor-pointer"
                          >
                            View Receipt
                          </button>
                        )}
                      </div>
                      {exp.receiptNumber && <div className="text-[10px] text-slate-500 font-mono mt-0.5">Receipt: {exp.receiptNumber}</div>}
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-slate-300 font-semibold tracking-wide text-[10px]">
                        {exp.category}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-400">{exp.vendor || '—'}</td>
                    <td className="px-6 py-4 text-emerald-400 font-bold">₹{exp.amount.toLocaleString('en-IN')}</td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800/40 border border-slate-800 text-slate-400">
                        <CreditCard size={10} /> {exp.paymentMethod || 'Other'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="flex items-center gap-1.5 text-slate-400">
                        <User size={10} /> {exp.createdBy?.name || 'Unknown'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {isStrictEditor && (
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenEdit(exp)}
                            className="p-2 bg-slate-850 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors"
                            title="Edit"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            onClick={() => handleDelete(exp._id)}
                            className="p-2 bg-slate-850 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-red-400 transition-colors"
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Add / Edit Expense Modal */}
      {(showAddModal || showEditModal) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <PlusCircle className="text-blue-500" />
                {showAddModal ? 'Record Expense' : 'Edit Expense'}
              </h2>
              <button
                onClick={() => {
                  setShowAddModal(false)
                  setShowEditModal(false)
                }}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={showAddModal ? handleAddSubmit : handleEditSubmit} className="p-6 space-y-4 overflow-y-auto max-h-[70vh]">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Project <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  disabled
                  value={selectedProject ? `${selectedProject.name} (${selectedProject.projectCode})` : 'No project selected'}
                  className="w-full bg-slate-950 border border-slate-850 text-slate-500 rounded-lg px-4 py-2.5 text-xs focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Category <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={form.category}
                    onChange={e => setForm(p => ({ ...p, category: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                    required
                  >
                    {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Amount (₹) <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">₹</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      placeholder="e.g. 25000"
                      value={form.amount}
                      onChange={e => setForm(p => ({ ...p, amount: e.target.value }))}
                      className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg pl-8 pr-4 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Description / Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="What was this expense for?"
                  value={form.description}
                  onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Expense Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={e => setForm(p => ({ ...p, date: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500 [color-scheme:dark]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Payment Method
                  </label>
                  <select
                    value={form.paymentMethod}
                    onChange={e => setForm(p => ({ ...p, paymentMethod: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                  >
                    {PAYMENT_METHODS.map(pay => <option key={pay} value={pay}>{pay}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Vendor / Supplier
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Ultratech Cement"
                    value={form.vendor}
                    onChange={e => setForm(p => ({ ...p, vendor: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Receipt / Invoice #
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. REC-99214"
                    value={form.receiptNumber}
                    onChange={e => setForm(p => ({ ...p, receiptNumber: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {showEditModal && currentExpense?.receiptUrl && (
                <div className="text-xs text-slate-400 bg-slate-950 p-2.5 border border-slate-850 rounded-lg flex items-center justify-between">
                  <span className="truncate max-w-[250px]">Current receipt file is attached</span>
                  <button
                    type="button"
                    onClick={() => window.open(currentExpense.receiptUrl, '_blank')}
                    className="text-blue-400 hover:text-blue-300 font-bold uppercase text-[10px] cursor-pointer"
                  >
                    Open Receipt
                  </button>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  {showEditModal && currentExpense?.receiptUrl ? 'Replace Receipt / Invoice' : 'Upload Receipt / Invoice'}
                </label>
                <input
                  type="file"
                  onChange={e => {
                    const file = e.target.files[0];
                    if (file) {
                      if (file.size > 10 * 1024 * 1024) {
                        toast.error('File size exceeds 10MB limit.');
                        e.target.value = null;
                        return;
                      }
                      setForm(prev => ({ ...prev, receipt: file }));
                    }
                  }}
                  className="w-full bg-slate-800 border border-slate-700 text-slate-350 rounded-lg px-4 py-2 text-xs focus:outline-none focus:border-blue-500 file:mr-4 file:py-1 file:px-2 file:rounded file:border-0 file:text-[10px] file:font-semibold file:bg-blue-600/15 file:text-blue-400 file:cursor-pointer hover:file:bg-blue-600/25"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Notes
                </label>
                <textarea
                  placeholder="Additional notes about this expenditure..."
                  value={form.notes}
                  onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500 h-20 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800 mt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false)
                    setShowEditModal(false)
                  }}
                  disabled={modalLoading}
                  className="px-5 py-2.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-600/40 text-white font-semibold rounded-lg px-6 py-2.5 text-xs transition-colors shadow-lg shadow-blue-600/20"
                >
                  {modalLoading ? (
                    <>
                      <Loader2 size={12} className="animate-spin" /> Saving...
                    </>
                  ) : (
                    'Record Transaction'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default ExpensesPage
