import { useState, useEffect, useCallback } from 'react'
import { materialService } from '../../services/materialService'
import { projectService } from '../../services/projectService'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'
import {
  FolderOpen, Package, Search, PlusCircle, Edit2, Trash2,
  Calendar, Layers, User, Plus, X, Loader2, AlertTriangle, CheckCircle2
} from 'lucide-react'

const CATEGORIES = ['Concrete', 'Steel', 'Lumber', 'Electrical', 'Plumbing', 'Finishing', 'Safety', 'Other']

const InventoryPage = () => {
  const { user } = useAuth()
  const toast = useToast()

  // Project Selection
  const [projects, setProjects] = useState([])
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [selectedProject, setSelectedProject] = useState(null)

  // Material List & States
  const [materials, setMaterials] = useState([])
  const [loading, setLoading] = useState(false)

  // Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [filterCategory, setFilterCategory] = useState('')
  const [filterSupplier, setFilterSupplier] = useState('')
  const [filterLowStock, setFilterLowStock] = useState(false)

  // Modals
  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [currentMaterial, setCurrentMaterial] = useState(null)
  const [modalLoading, setModalLoading] = useState(false)

  // Form State
  const [form, setForm] = useState({
    name: '',
    category: 'Other',
    quantity: '',
    unit: '',
    unitCost: '',
    supplier: '',
    purchaseDate: new Date().toISOString().split('T')[0],
    minimumStock: '10',
    notes: '',
  })

  const isEditor = ['Admin', 'Project Manager', 'Foreman'].includes(user?.role)
  const isStrictEditor = ['Admin', 'Project Manager'].includes(user?.role)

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
    }
  }, [selectedProjectId, projects])

  // Load Materials
  const loadMaterials = useCallback(async () => {
    if (!selectedProjectId) return
    setLoading(true)
    try {
      const params = {
        projectId: selectedProjectId,
        search: searchTerm || undefined,
        category: filterCategory || undefined,
        supplier: filterSupplier || undefined,
        lowStock: filterLowStock ? 'true' : undefined
      }
      const res = await materialService.getAll(params)
      setMaterials(res.data.data || [])
    } catch (err) {
      toast.error('Failed to load project inventory')
    } finally {
      setLoading(false)
    }
  }, [selectedProjectId, searchTerm, filterCategory, filterSupplier, filterLowStock, toast])

  useEffect(() => {
    loadMaterials()
  }, [loadMaterials])

  // Actions
  const handleOpenAdd = () => {
    setForm({
      name: '',
      category: 'Other',
      quantity: '',
      unit: '',
      unitCost: '',
      supplier: '',
      purchaseDate: new Date().toISOString().split('T')[0],
      minimumStock: '10',
      notes: '',
    })
    setShowAddModal(true)
  }

  const handleOpenEdit = (material) => {
    setCurrentMaterial(material)
    setForm({
      name: material.name || '',
      category: material.category || 'Other',
      quantity: material.quantity || '',
      unit: material.unit || '',
      unitCost: material.unitCost || '',
      supplier: material.supplier || '',
      purchaseDate: material.purchaseDate ? new Date(material.purchaseDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      minimumStock: material.minimumStock !== undefined ? String(material.minimumStock) : '0',
      notes: material.notes || '',
    })
    setShowEditModal(true)
  }

  const handleAddSubmit = async (e) => {
    e.preventDefault()
    if (!form.name.trim() || !form.quantity || !form.unit || !form.unitCost) {
      toast.error('Please fill in all required fields.')
      return
    }

    if (Number(form.quantity) <= 0) {
      toast.error('Quantity must be greater than 0.')
      return
    }

    if (Number(form.unitCost) < 0) {
      toast.error('Unit cost cannot be negative.')
      return
    }

    setModalLoading(true)
    try {
      await materialService.create({
        project: selectedProjectId,
        ...form,
        quantity: Number(form.quantity),
        unitCost: Number(form.unitCost),
        minimumStock: Number(form.minimumStock) || 0
      })
      toast.success('Material logged to inventory successfully')
      setShowAddModal(false)
      loadMaterials()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to log material')
    } finally {
      setModalLoading(false)
    }
  }

  const handleEditSubmit = async (e) => {
    e.preventDefault()
    if (!form.name.trim() || !form.quantity || !form.unit || !form.unitCost) {
      toast.error('Please fill in all required fields.')
      return
    }

    if (Number(form.quantity) <= 0) {
      toast.error('Quantity must be greater than 0.')
      return
    }

    if (Number(form.unitCost) < 0) {
      toast.error('Unit cost cannot be negative.')
      return
    }

    setModalLoading(true)
    try {
      await materialService.update(currentMaterial._id, {
        ...form,
        quantity: Number(form.quantity),
        unitCost: Number(form.unitCost),
        minimumStock: Number(form.minimumStock) || 0
      })
      toast.success('Material details updated successfully')
      setShowEditModal(false)
      loadMaterials()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update material')
    } finally {
      setModalLoading(false)
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this material record?')) return
    try {
      await materialService.delete(id)
      toast.success('Material record deleted')
      loadMaterials()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to delete material')
    }
  }

  const resetFilters = () => {
    setSearchTerm('')
    setFilterCategory('')
    setFilterSupplier('')
    setFilterLowStock(false)
  }

  // Stock values helper
  const totalCostPreview = (Number(form.quantity) || 0) * (Number(form.unitCost) || 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Package className="text-blue-500" /> Material Inventory
          </h1>
          <p className="text-slate-400 mt-1">Manage construction materials, track quantity levels, and monitor unit expenditures.</p>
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
              <Plus size={16} /> Log Material
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 items-center">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Search name or supplier..."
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

        <input
          type="text"
          placeholder="Supplier Name..."
          className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
          value={filterSupplier}
          onChange={e => setFilterSupplier(e.target.value)}
        />

        <div className="flex items-center gap-2 pl-2">
          <input
            type="checkbox"
            id="lowStockCheck"
            className="w-3.5 h-3.5 rounded border-slate-800 bg-slate-950 text-blue-600 focus:ring-0 focus:ring-offset-0 cursor-pointer"
            checked={filterLowStock}
            onChange={e => setFilterLowStock(e.target.checked)}
          />
          <label htmlFor="lowStockCheck" className="text-xs text-slate-400 cursor-pointer select-none flex items-center gap-1.5">
            <AlertTriangle size={13} className="text-amber-500" /> Low Stock Warning
          </label>
        </div>

        <button
          onClick={resetFilters}
          className="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-medium rounded-lg py-2 text-xs transition-colors"
        >
          Reset Filters
        </button>
      </div>

      {/* Materials Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-800">
          <h2 className="text-white font-semibold text-sm">Material Inventory List</h2>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex flex-col justify-center items-center py-20 text-slate-500 text-sm">
              <Loader2 className="animate-spin text-blue-500 mb-2" size={24} />
              Loading materials...
            </div>
          ) : materials.length === 0 ? (
            <div className="text-center py-20 text-slate-500 text-sm flex flex-col items-center">
              <Package size={36} className="text-slate-700 mb-2" />
              No materials logged in this project inventory.
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                  <th className="px-6 py-4">Material</th>
                  <th className="px-6 py-4">Category</th>
                  <th className="px-6 py-4">Quantity Level</th>
                  <th className="px-6 py-4">Unit Cost</th>
                  <th className="px-6 py-4">Total Cost</th>
                  <th className="px-6 py-4">Supplier</th>
                  <th className="px-6 py-4">Purchase Date</th>
                  <th className="px-6 py-4">Stock Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40">
                {materials.map(mat => {
                  const isLow = mat.minimumStock > 0 && mat.quantity <= mat.minimumStock
                  return (
                    <tr key={mat._id} className="hover:bg-slate-800/25 transition-colors">
                      <td className="px-6 py-4">
                        <div className="text-white font-medium">{mat.name}</div>
                        {mat.notes && <div className="text-[10px] text-slate-500 max-w-xs truncate mt-0.5">{mat.notes}</div>}
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 border border-slate-700 text-slate-300">
                          {mat.category}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-white font-medium">
                        {mat.quantity} {mat.unit}
                      </td>
                      <td className="px-6 py-4 text-slate-400">₹{mat.unitCost.toLocaleString('en-IN')}</td>
                      <td className="px-6 py-4 text-white font-bold">₹{(mat.totalCost || (mat.quantity * mat.unitCost)).toLocaleString('en-IN')}</td>
                      <td className="px-6 py-4 text-slate-400">{mat.supplier || '—'}</td>
                      <td className="px-6 py-4 text-slate-400">
                        {mat.purchaseDate ? new Date(mat.purchaseDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                      </td>
                      <td className="px-6 py-4">
                        {isLow ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold bg-red-500/10 border border-red-500/20 text-red-400">
                            <AlertTriangle size={10} /> LOW STOCK
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold bg-green-500/10 border border-green-500/20 text-green-400">
                            <CheckCircle2 size={10} /> HEALTHY
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        {isStrictEditor && (
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenEdit(mat)}
                              className="p-2 bg-slate-850 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors"
                              title="Edit"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={() => handleDelete(mat._id)}
                              className="p-2 bg-slate-850 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-red-400 transition-colors"
                              title="Delete"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Add / Edit Material Modal */}
      {(showAddModal || showEditModal) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <PlusCircle className="text-blue-500" />
                {showAddModal ? 'Log Inventory Material' : 'Edit Material Record'}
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
                    Material Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Cement OPC"
                    value={form.name}
                    onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Quantity <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    placeholder="100"
                    value={form.quantity}
                    onChange={e => setForm(p => ({ ...p, quantity: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Unit <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. bags, kg, tons"
                    value={form.unit}
                    onChange={e => setForm(p => ({ ...p, unit: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Unit Cost (₹) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    placeholder="400"
                    value={form.unitCost}
                    onChange={e => setForm(p => ({ ...p, unitCost: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Purchase Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={form.purchaseDate}
                    onChange={e => setForm(p => ({ ...p, purchaseDate: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500 [color-scheme:dark]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Min Stock Alarm Limit
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="10"
                    value={form.minimumStock}
                    onChange={e => setForm(p => ({ ...p, minimumStock: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Supplier / Merchant
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. ABC Suppliers Ltd"
                    value={form.supplier}
                    onChange={e => setForm(p => ({ ...p, supplier: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Estimated Total Cost
                  </label>
                  <div className="w-full bg-slate-950 border border-slate-850 rounded-lg px-4 py-2.5 text-xs text-slate-400 font-bold">
                    ₹{totalCostPreview.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Notes
                </label>
                <textarea
                  placeholder="Notes about quality, batch number, placement in warehouse..."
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
                    'Record Inventory'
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

export default InventoryPage
