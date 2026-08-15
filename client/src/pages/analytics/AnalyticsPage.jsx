import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { projectService } from '../../services/projectService'
import { useToast } from '../../context/ToastContext'
import api from '../../services/api'
import {
  FolderOpen, Calendar, Search, ArrowUpDown, Download,
  Loader2, CheckSquare, DollarSign, TrendingUp, Package,
  HardHat, ShieldAlert, Sparkles
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts'

// HSL tailored color palette for charts matching dark glassmorphism design
const COLORS = ['#3b82f6', '#10b981', '#6366f1', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6']

const AnalyticsPage = () => {
  const toast = useToast()
  const [projectsList, setProjectsList] = useState([])
  const [selectedProject, setSelectedProject] = useState('all')
  const [dateRange, setDateRange] = useState('last_30')
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')

  // Report Data
  const [reportData, setReportData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Search & Sort for Projects Table
  const [searchTerm, setSearchTerm] = useState('')
  const [sortBy, setSortBy] = useState('name')
  const [sortOrder, setSortOrder] = useState('asc')

  // Load Projects for dropdown selector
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

  // Calculate Dates for Query
  const getDateParams = useCallback(() => {
    const today = new Date()
    let start = null
    let end = today

    switch (dateRange) {
      case 'today':
        start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
        break
      case 'last_7':
        start = new Date()
        start.setDate(today.getDate() - 7)
        break
      case 'last_30':
        start = new Date()
        start.setDate(today.getDate() - 30)
        break
      case 'this_month':
        start = new Date(today.getFullYear(), today.getMonth(), 1)
        break
      case 'last_3_months':
        start = new Date()
        start.setMonth(today.getMonth() - 3)
        break
      case 'custom':
        if (customStart) start = new Date(customStart)
        if (customEnd) end = new Date(customEnd)
        break
      default:
        start = null
        end = null
    }

    return {
      startDate: start ? start.toISOString() : undefined,
      endDate: end ? end.toISOString() : undefined
    }
  }, [dateRange, customStart, customEnd])

  // Fetch Report Data from backend
  const fetchReportData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = getDateParams()
      let res
      if (selectedProject === 'all') {
        res = await api.get('/reports/overview', { params })
      } else {
        res = await api.get(`/reports/project/${selectedProject}`, { params })
      }
      setReportData(res.data.data)
    } catch (err) {
      console.error('Failed to fetch analytics report', err)
      setError(err?.response?.data?.message || 'Failed to compile reports. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [selectedProject, getDateParams])

  useEffect(() => {
    fetchReportData()
  }, [fetchReportData])

  // CSV Export for Project Summary table
  const handleExportCSV = () => {
    if (!reportData || !reportData.projectsSummary) {
      toast.error('No project summary data available to export.')
      return
    }

    const headers = [
      'Project Name', 'Project Code', 'Budget', 'Actual Cost', 
      'Remaining Budget', 'Budget Utilization %', 'Total Tasks', 
      'Completed Tasks', 'Overdue Tasks', 'Average Progress %', 'Schedule Status'
    ]

    const rows = reportData.projectsSummary.map(p => [
      p.name,
      p.projectCode || '—',
      p.budget,
      p.actualCost,
      p.remaining,
      p.utilization.toFixed(2),
      p.tasks,
      p.completed,
      p.overdue,
      p.progress,
      p.scheduleStatus
    ])

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(","))].join("\n")
      
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `Buildora_Projects_Report_${new Date().toISOString().split('T')[0]}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success('Projects summary report exported successfully as CSV.')
  }

  // Handle table sorting
  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(field)
      setSortOrder('asc')
    }
  }

  // Get Sorted/Filtered projects summary list
  const getSortedSummaryList = () => {
    if (!reportData || !reportData.projectsSummary) return []

    const list = reportData.projectsSummary.filter(p => {
      const q = searchTerm.toLowerCase()
      return p.name.toLowerCase().includes(q) || (p.projectCode || '').toLowerCase().includes(q)
    })

    return list.sort((a, b) => {
      let valA = a[sortBy]
      let valB = b[sortBy]

      if (typeof valA === 'string') {
        valA = valA.toLowerCase()
        valB = valB.toLowerCase()
      }

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1
      return 0
    })
  }

  // Currency Formatter
  const formatCurrency = (val) => {
    return `₹${Math.round(val || 0).toLocaleString('en-IN')}`
  }

  // Budget alert colors based on Utilization thresholds
  const getBudgetUtilizationStyle = (utilVal) => {
    if (utilVal >= 100) return 'text-red-400 font-extrabold animate-pulse'
    if (utilVal >= 90) return 'text-rose-400 font-bold'
    if (utilVal >= 75) return 'text-amber-400 font-bold'
    return 'text-green-400 font-medium'
  }

  const getBudgetStatusBadge = (utilVal) => {
    if (utilVal >= 100) return <span className="bg-red-500/10 text-red-500 border border-red-500/20 px-2 py-0.5 rounded text-[9px] font-black tracking-wide uppercase">OVER BUDGET</span>
    if (utilVal >= 90) return <span className="bg-rose-500/10 text-rose-400 border border-rose-500/20 px-2 py-0.5 rounded text-[9px] font-bold tracking-wide uppercase">CRITICAL</span>
    if (utilVal >= 75) return <span className="bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded text-[9px] font-bold tracking-wide uppercase">WARNING</span>
    return <span className="bg-green-500/10 text-green-400 border border-green-500/20 px-2 py-0.5 rounded text-[9px] font-medium tracking-wide uppercase">NORMAL</span>
  }

  // Build Recharts data series from Category/Trend objects
  const getExpensesByCategoryData = () => {
    if (!reportData || !reportData.expensesByCategory || reportData.expensesByCategory.length === 0) return []
    return reportData.expensesByCategory.map(item => ({
      name: item._id || 'Uncategorized',
      value: item.total || 0
    }))
  }

  const getCostTrendData = () => {
    if (!reportData || !reportData.costTrend || reportData.costTrend.length === 0) return []
    return reportData.costTrend.map(item => ({
      name: item._id,
      amount: item.total
    }))
  }

  const getTaskStatusData = () => {
    if (!reportData || !reportData.tasksByStatus) return []
    const s = reportData.tasksByStatus
    return [
      { name: 'Completed', value: s.completed || 0 },
      { name: 'In Progress', value: s.inProgress || 0 },
      { name: 'Ready', value: s.ready || 0 },
      { name: 'Blocked', value: s.blocked || 0 },
      { name: 'On Hold', value: s.onHold || 0 },
      { name: 'Cancelled', value: s.cancelled || 0 }
    ].filter(item => item.value > 0)
  }

  const getWorkforceByTradeData = () => {
    if (!reportData || !reportData.workforceByTrade || reportData.workforceByTrade.length === 0) return []
    return reportData.workforceByTrade.map(item => ({
      name: item._id,
      value: item.count
    }))
  }

  const getMaterialInventoryData = () => {
    if (!reportData) return []
    const categories = reportData.materialsByCategory || reportData.materialInventory?.materialsByCategory || []
    return categories.map(item => ({
      name: item._id || 'Other',
      value: item.totalCost || 0
    }))
  }

  const sortedSummary = getSortedSummaryList()

  return (
    <div className="space-y-6">
      {/* Header controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            📈 Analytics Dashboard
          </h1>
          <p className="text-slate-400 mt-1">Operational budget utilization, cost trends, and project KPIs overview.</p>
        </div>
        
        {/* Filters Panel with Styled select options */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Project select */}
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm">
            <FolderOpen size={16} className="text-slate-400" />
            <select
              className="bg-transparent text-white focus:outline-none border-none pr-6 cursor-pointer font-medium"
              value={selectedProject}
              onChange={e => setSelectedProject(e.target.value)}
            >
              <option value="all" className="bg-slate-900 text-white">All Projects (Portfolio)</option>
              {projectsList.map(p => (
                <option key={p._id} value={p._id} className="bg-slate-900 text-white">
                  {p.name} ({p.projectCode})
                </option>
              ))}
            </select>
          </div>

          {/* Date range select - Styled with dark theme backgrounds to avoid white default popups */}
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm">
            <Calendar size={16} className="text-slate-400" />
            <select
              className="bg-transparent text-white focus:outline-none border-none pr-6 cursor-pointer font-medium"
              value={dateRange}
              onChange={e => setDateRange(e.target.value)}
            >
              <option value="all" className="bg-slate-900 text-white">All Time</option>
              <option value="today" className="bg-slate-900 text-white">Today</option>
              <option value="last_7" className="bg-slate-900 text-white">Last 7 Days</option>
              <option value="last_30" className="bg-slate-900 text-white">Last 30 Days</option>
              <option value="this_month" className="bg-slate-900 text-white">This Month</option>
              <option value="last_3_months" className="bg-slate-900 text-white">Last 3 Months</option>
              <option value="custom" className="bg-slate-900 text-white">Custom Range</option>
            </select>
          </div>
          
          {/* Custom Date inputs */}
          {dateRange === 'custom' && (
            <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs">
              <input
                type="date"
                className="bg-transparent text-white focus:outline-none border-none [color-scheme:dark] w-28"
                value={customStart}
                onChange={e => setCustomStart(e.target.value)}
              />
              <span className="text-slate-500">—</span>
              <input
                type="date"
                className="bg-transparent text-white focus:outline-none border-none [color-scheme:dark] w-28"
                value={customEnd}
                onChange={e => setCustomEnd(e.target.value)}
              />
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col justify-center items-center py-40 text-slate-500 text-sm">
          <Loader2 className="animate-spin text-blue-500 mb-2" size={32} />
          Compiling portfolio analytics data...
        </div>
      ) : error ? (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-6 rounded-2xl text-center space-y-4">
          <ShieldAlert size={32} className="mx-auto" />
          <p className="font-semibold text-lg">{error}</p>
          <button
            onClick={fetchReportData}
            className="px-5 py-2.5 rounded-lg bg-red-600 text-white font-bold hover:bg-red-500 transition-colors"
          >
            Retry Loading
          </button>
        </div>
      ) : !reportData ? (
        <div className="bg-slate-900 border border-slate-800 p-20 rounded-2xl text-center text-slate-500 text-sm">
          <FolderOpen size={40} className="mx-auto mb-2 opacity-50" />
          No analytics data resolved for the selected parameters.
        </div>
      ) : (
        <div className="space-y-6">
          
          {/* KPI Dashboard Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            
            {/* KPI 1: Projects volume */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4.5">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-slate-500 text-[10px] font-bold uppercase tracking-wider">Accessible Projects</p>
                  <p className="text-2xl font-black text-white mt-1.5">{reportData.stats.totalProjects || 0}</p>
                </div>
                <div className="p-2 rounded bg-blue-600/15 text-blue-400 border border-blue-600/20">
                  <FolderOpen size={16} />
                </div>
              </div>
              <div className="mt-2.5 pt-2 border-t border-slate-850 flex justify-between text-[10px] text-slate-400 font-medium">
                <span>Active: {reportData.stats.activeProjects || 0}</span>
                <span>Completed: {reportData.stats.completedProjects || 0}</span>
              </div>
            </div>

            {/* KPI 2: Financial actual costs */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4.5">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-slate-500 text-[10px] font-bold uppercase tracking-wider">Actual Costs</p>
                  <p className="text-2xl font-black text-white mt-1.5">{formatCurrency(reportData.stats.actualCost)}</p>
                </div>
                <div className="p-2 rounded bg-emerald-600/15 text-emerald-400 border border-emerald-600/20">
                  <DollarSign size={16} />
                </div>
              </div>
              <div className="mt-2.5 pt-2 border-t border-slate-850 flex justify-between text-[10px] text-slate-400 font-medium">
                <span>Total Budget: {formatCurrency(reportData.stats.totalBudget)}</span>
              </div>
            </div>

            {/* KPI 3: Remaining & Utilization */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4.5">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-slate-550 text-[10px] font-bold uppercase tracking-wider">Remaining Budget</p>
                  <p className="text-2xl font-black text-white mt-1.5">{formatCurrency(reportData.stats.remainingBudget)}</p>
                </div>
                <div className="p-2 rounded bg-indigo-600/15 text-indigo-400 border border-indigo-600/20">
                  <TrendingUp size={16} />
                </div>
              </div>
              <div className="mt-2.5 pt-2 border-t border-slate-850 flex justify-between items-center text-[10px]">
                <span className="text-slate-400 font-medium">Utilized: <strong className={getBudgetUtilizationStyle(reportData.stats.budgetUtilization)}>{reportData.stats.budgetUtilization.toFixed(1)}%</strong></span>
                {getBudgetStatusBadge(reportData.stats.budgetUtilization)}
              </div>
            </div>

            {/* KPI 4: Tasks completions */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4.5">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-slate-550 text-[10px] font-bold uppercase tracking-wider">Task Management</p>
                  <p className="text-2xl font-black text-white mt-1.5">{reportData.stats.totalTasks || 0}</p>
                </div>
                <div className="p-2 rounded bg-amber-600/15 text-amber-400 border border-amber-600/20">
                  <CheckSquare size={16} />
                </div>
              </div>
              <div className="mt-2.5 pt-2 border-t border-slate-850 flex justify-between text-[10px] text-slate-400 font-medium">
                <span>Done: {reportData.stats.completedTasks || 0}</span>
                <span className={reportData.stats.overdueTasks > 0 ? 'text-red-400 font-bold' : ''}>Overdue: {reportData.stats.overdueTasks || 0}</span>
              </div>
            </div>

          </div>

          {/* Budget vs Actual Performance Bar Section */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 animate-none">
            <h2 className="text-white font-semibold text-sm mb-3">Budget Utilization Comparison</h2>
            <div className="space-y-4">
              <div className="flex justify-between items-center text-xs font-semibold">
                <span className="text-slate-400">Total Budget ({formatCurrency(reportData.stats.totalBudget)})</span>
                <span className="text-white">Actual Spend ({formatCurrency(reportData.stats.actualCost)})</span>
              </div>
              <div className="w-full bg-slate-850 h-5 rounded-lg overflow-hidden border border-slate-800 relative">
                <div
                  className={`h-full rounded-lg opacity-80 ${
                    reportData.stats.budgetUtilization >= 100 ? 'bg-red-500' :
                    reportData.stats.budgetUtilization >= 90 ? 'bg-rose-500' :
                    reportData.stats.budgetUtilization >= 75 ? 'bg-amber-500' :
                    'bg-blue-500'
                  }`}
                  style={{ width: `${Math.min(100, reportData.stats.budgetUtilization)}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[10px] font-black text-white z-10 drop-shadow">
                  {reportData.stats.budgetUtilization.toFixed(1)}% Used
                </span>
              </div>
            </div>
          </div>

          {/* Main Charts Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Chart 1: Cost over time */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <h2 className="text-white font-semibold text-sm mb-4">Cost Over Time (Expense Trend)</h2>
              <div className="h-64">
                {getCostTrendData().length === 0 ? (
                  <div className="flex items-center justify-center h-full text-slate-550 text-xs">
                    No expense trend logged for the selected period.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={getCostTrendData()}>
                      <defs>
                        <linearGradient id="colorCost" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4}/>
                          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="name" stroke="#64748b" fontSize={9} />
                      <YAxis stroke="#64748b" fontSize={9} />
                      <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b' }} labelStyle={{ color: '#94a3b8' }} />
                      <Area type="monotone" dataKey="amount" stroke="#3b82f6" fillOpacity={1} fill="url(#colorCost)" name="Amount" />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Chart 2: Expenses by Category */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <h2 className="text-white font-semibold text-sm mb-4">Expenses by Category Distribution</h2>
              <div className="h-64 flex flex-col md:flex-row items-center justify-center">
                {getExpensesByCategoryData().length === 0 ? (
                  <div className="text-slate-550 text-xs">No expense breakdown logged for this period.</div>
                ) : (
                  <>
                    <div className="w-full md:w-1/2 h-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={getExpensesByCategoryData()}
                            cx="50%" cy="50%"
                            innerRadius={50} outerRadius={80}
                            paddingAngle={2}
                            dataKey="value"
                          >
                            {getExpensesByCategoryData().map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(value) => formatCurrency(value)} contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="w-full md:w-1/2 overflow-y-auto max-h-56 space-y-1.5 text-xs text-slate-300">
                      {getExpensesByCategoryData().map((item, idx) => (
                        <div key={item.name} className="flex justify-between items-center">
                          <span className="flex items-center gap-2 font-medium">
                            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                            {item.name}
                          </span>
                          <span className="font-bold text-white">{formatCurrency(item.value)}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Chart 3: Tasks status distribution */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <h2 className="text-white font-semibold text-sm mb-4">Task Status Distribution</h2>
              <div className="h-64 flex flex-col md:flex-row items-center justify-center">
                {getTaskStatusData().length === 0 ? (
                  <div className="text-slate-550 text-xs">No tasks logged for this project.</div>
                ) : (
                  <>
                    <div className="w-full md:w-1/2 h-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={getTaskStatusData()}
                            cx="50%" cy="50%"
                            innerRadius={50} outerRadius={80}
                            paddingAngle={2}
                            dataKey="value"
                          >
                            {getTaskStatusData().map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[(index + 2) % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="w-full md:w-1/2 space-y-1.5 text-xs text-slate-300">
                      {getTaskStatusData().map((item, idx) => (
                        <div key={item.name} className="flex justify-between items-center">
                          <span className="flex items-center gap-2 font-medium">
                            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[(idx + 2) % COLORS.length] }} />
                            {item.name}
                          </span>
                          <span className="font-bold text-white">{item.value} Tasks</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Chart 4: Materials inventory cost category */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <h2 className="text-white font-semibold text-sm mb-4">Material Cost by Category</h2>
              <div className="h-64">
                {getMaterialInventoryData().length === 0 ? (
                  <div className="flex items-center justify-center h-full text-slate-555 text-xs">
                    No material stock categories logged.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={getMaterialInventoryData()}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="name" stroke="#64748b" fontSize={9} />
                      <YAxis stroke="#64748b" fontSize={9} />
                      <Tooltip formatter={(value) => formatCurrency(value)} contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b' }} />
                      <Bar dataKey="value" fill="#8b5cf6" radius={[4, 4, 0, 0]} name="Value" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

          </div>

          {/* Project Summary Table Panel */}
          {selectedProject === 'all' && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
              <div className="px-5 py-4 border-b border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-950/20">
                <h2 className="text-white font-semibold text-sm flex items-center gap-2">
                  <FolderOpen size={16} className="text-blue-400" /> Project Summary Portfolio Table
                </h2>
                
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      placeholder="Search project name..."
                      className="bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                      value={searchTerm}
                      onChange={e => setSearchTerm(e.target.value)}
                    />
                  </div>
                  <button
                    onClick={handleExportCSV}
                    className="flex items-center gap-1.5 bg-slate-805 hover:bg-slate-800 text-white font-bold border border-slate-700 px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer"
                  >
                    <Download size={12} /> Export CSV
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-950/40 text-slate-400 font-mono text-[9px] uppercase tracking-wider border-b border-slate-800">
                    <tr>
                      <th className="pl-6 py-3 font-bold">Project</th>
                      <th className="py-3 font-bold cursor-pointer" onClick={() => handleSort('budget')}>
                        Budget <ArrowUpDown size={10} className="inline ml-1" />
                      </th>
                      <th className="py-3 font-bold cursor-pointer" onClick={() => handleSort('actualCost')}>
                        Actual Cost <ArrowUpDown size={10} className="inline ml-1" />
                      </th>
                      <th className="py-3 font-bold">Remaining</th>
                      <th className="py-3 font-bold cursor-pointer" onClick={() => handleSort('utilization')}>
                        Utilization <ArrowUpDown size={10} className="inline ml-1" />
                      </th>
                      <th className="py-3 font-bold">Tasks (Done/Overdue)</th>
                      <th className="py-3 font-bold cursor-pointer" onClick={() => handleSort('progress')}>
                        Progress <ArrowUpDown size={10} className="inline ml-1" />
                      </th>
                      <th className="py-3 pr-6 font-bold">Schedule Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-850 text-slate-300">
                    {sortedSummary.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center py-10 text-slate-500 text-xs">
                          No projects matched the query.
                        </td>
                      </tr>
                    ) : (
                      sortedSummary.map(p => (
                        <tr key={p._id} className="hover:bg-slate-850/20 transition-all duration-200">
                          <td className="pl-6 py-3.5">
                            <Link to={`/projects/${p._id}`} className="text-white font-bold hover:text-blue-400 hover:underline">
                              {p.name}
                            </Link>
                            <span className="text-[10px] text-slate-505 block mt-0.5">{p.projectCode || '—'}</span>
                          </td>
                          <td className="py-3.5 font-semibold">{formatCurrency(p.budget)}</td>
                          <td className="py-3.5 font-semibold">{formatCurrency(p.actualCost)}</td>
                          <td className="py-3.5 font-semibold text-slate-400">{formatCurrency(p.remaining)}</td>
                          <td className="py-3.5 font-semibold">
                            <span className={getBudgetUtilizationStyle(p.utilization)}>
                              {p.utilization.toFixed(1)}%
                            </span>
                          </td>
                          <td className="py-3.5">
                            <span className="font-semibold text-white">{p.tasks}</span>
                            <span className="text-[10px] text-slate-505 block mt-0.5">
                              ({p.completed} Completed / <span className={p.overdue > 0 ? 'text-red-400 font-bold' : 'text-slate-500'}>{p.overdue} Overdue</span>)
                            </span>
                          </td>
                          <td className="py-3.5">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-white">{p.progress}%</span>
                              <div className="w-16 bg-slate-800 rounded-full h-1.5 overflow-hidden">
                                <div className="bg-blue-500 h-1.5 rounded-full" style={{ width: `${p.progress}%` }} />
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 pr-6">
                            <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${
                              p.scheduleStatus === 'ON TRACK' ? 'bg-green-500/10 text-green-400 border-green-500/20' :
                              p.scheduleStatus === 'AT RISK' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                              'bg-red-500/10 text-red-400 border-red-500/20'
                            }`}>
                              {p.scheduleStatus}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Project Details Drill-down Scorecard */}
          {selectedProject !== 'all' && reportData.project && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
              <h2 className="text-white font-semibold text-sm">Project Health Scorecard: {reportData.project.name}</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-slate-950 border border-slate-850 p-3 rounded-lg">
                  <span className="text-slate-500 text-[10px] font-bold uppercase block mb-1">Timeline Progress</span>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-black text-white">{reportData.project.progressPercentage}%</span>
                    <div className="flex-1 bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div className="bg-blue-500 h-2 rounded-full" style={{ width: `${reportData.project.progressPercentage}%` }} />
                    </div>
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-855 p-3 rounded-lg">
                  <span className="text-slate-500 text-[10px] font-bold uppercase block mb-1">Financial State</span>
                  <div className="flex justify-between items-center mt-1">
                    <span className="text-sm font-black text-white">{reportData.stats.budgetUtilization.toFixed(1)}% Spent</span>
                    {getBudgetStatusBadge(reportData.stats.budgetUtilization)}
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-855 p-3 rounded-lg">
                  <span className="text-slate-505 text-[10px] font-bold uppercase block mb-1">Task Completion Rate</span>
                  <div className="flex justify-between items-center mt-1">
                    <span className="text-sm font-black text-white">
                      {reportData.stats.totalTasks > 0 
                        ? `${Math.round((reportData.stats.completedTasks / reportData.stats.totalTasks) * 100)}%` 
                        : '0%'
                      }
                    </span>
                    <span className="text-[10px] text-slate-500">({reportData.stats.completedTasks} of {reportData.stats.totalTasks})</span>
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-855 p-3 rounded-lg">
                  <span className="text-slate-505 text-[10px] font-bold uppercase block mb-1">Attendance Performance</span>
                  <div className="flex justify-between items-center mt-1">
                    <span className="text-sm font-black text-indigo-400">{reportData.stats.attendanceRate ? `${reportData.stats.attendanceRate.toFixed(1)}%` : '0%'}</span>
                    <span className="text-[10px] text-slate-500">Present rate</span>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      )}

    </div>
  )
}

export default AnalyticsPage
