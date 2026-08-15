import { useState, useEffect, useCallback } from 'react'
import { documentService } from '../../services/otherServices'
import { projectService } from '../../services/projectService'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'
import {
  FolderOpen, Files, Search, PlusCircle, Edit2, Trash2,
  Calendar, Layers, User, Plus, X, Loader2, Eye, Download, FileText
} from 'lucide-react'

const CATEGORIES = [
  'Contract',
  'Drawing',
  'Blueprint',
  'Estimate',
  'Invoice',
  'Permit',
  'Safety',
  'Report',
  'Photo',
  'Other'
]

const DocumentsPage = () => {
  const { user } = useAuth()
  const toast = useToast()

  // Project selection
  const [projects, setProjects] = useState([])
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [selectedProject, setSelectedProject] = useState(null)

  // Document list states
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(false)

  // Filters & search
  const [searchTerm, setSearchTerm] = useState('')
  const [filterCategory, setFilterCategory] = useState('')
  const [sortBy, setSortBy] = useState('createdAt')
  const [sortOrder, setSortOrder] = useState('desc')

  // Modals
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [currentDocument, setCurrentDocument] = useState(null)
  const [modalLoading, setModalLoading] = useState(false)

  // Upload Form state
  const [uploadForm, setUploadForm] = useState({
    name: '',
    category: 'Contract',
    description: '',
    file: null,
  })

  // Edit Form state
  const [editForm, setEditForm] = useState({
    name: '',
    category: 'Contract',
    description: '',
  })

  // Load Projects
  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const res = await projectService.getAll()
        const list = res.data.data.data || res.data.data || []
        setProjects(list)
        
        // Auto-select project from query parameters if present
        const urlParams = new URLSearchParams(window.location.search)
        const paramProjectId = urlParams.get('projectId')
        
        if (paramProjectId && list.some(p => p._id === paramProjectId)) {
          setSelectedProjectId(paramProjectId)
        } else if (list.length > 0) {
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

  // Load Documents
  const loadDocuments = useCallback(async () => {
    if (!selectedProjectId) return
    setLoading(true)
    try {
      const params = {
        projectId: selectedProjectId,
        category: filterCategory || undefined,
        search: searchTerm || undefined,
        sortBy: sortBy === 'name' ? 'name' : 'createdAt',
        sortOrder: sortOrder || 'desc',
      }
      const res = await documentService.getAll(params)
      setDocuments(res.data.data || [])
    } catch (err) {
      toast.error('Failed to load project documents')
    } finally {
      setLoading(false)
    }
  }, [selectedProjectId, searchTerm, filterCategory, sortBy, sortOrder, toast])

  useEffect(() => {
    loadDocuments()
  }, [loadDocuments])

  // Form helper handlers
  const handleOpenUpload = () => {
    setUploadForm({
      name: '',
      category: CATEGORIES[0],
      description: '',
      file: null,
    })
    setShowUploadModal(true)
  }

  const handleOpenEdit = (doc) => {
    setCurrentDocument(doc)
    setEditForm({
      name: doc.name || '',
      category: doc.category || CATEGORIES[0],
      description: doc.description || '',
    })
    setShowEditModal(true)
  }

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      // Validate file size (10MB limit)
      if (file.size > 10 * 1024 * 1024) {
        toast.error('File size exceeds the allowed 10MB limit.')
        e.target.value = null
        return
      }
      setUploadForm(prev => ({ ...prev, file }))
      // Pre-fill name field if empty
      if (!uploadForm.name) {
        const defaultName = file.name.substring(0, file.name.lastIndexOf('.')) || file.name
        setUploadForm(prev => ({ ...prev, name: defaultName }))
      }
    }
  }

  const handleUploadSubmit = async (e) => {
    e.preventDefault()
    if (!uploadForm.name.trim() || !uploadForm.category || !uploadForm.file) {
      toast.error('Please fill in all required fields and choose a file.')
      return
    }

    setModalLoading(true)
    const formData = new FormData()
    formData.append('project', selectedProjectId)
    formData.append('name', uploadForm.name)
    formData.append('category', uploadForm.category)
    formData.append('description', uploadForm.description)
    formData.append('file', uploadForm.file)

    try {
      await documentService.upload(formData)
      toast.success('Document uploaded successfully')
      setShowUploadModal(false)
      loadDocuments()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Unsupported file type or upload error.')
    } finally {
      setModalLoading(false)
    }
  }

  const handleEditSubmit = async (e) => {
    e.preventDefault()
    if (!editForm.name.trim() || !editForm.category) {
      toast.error('Please fill in all required fields.')
      return
    }

    setModalLoading(true)
    try {
      await documentService.update(currentDocument._id, editForm)
      toast.success('Document metadata updated')
      setShowEditModal(false)
      loadDocuments()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update metadata')
    } finally {
      setModalLoading(false)
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this document? This will remove the file from storage.')) return
    try {
      await documentService.delete(id)
      toast.success('Document deleted')
      loadDocuments()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to delete document')
    }
  }

  const formatBytes = (bytes, decimals = 2) => {
    if (!bytes) return '0 Bytes'
    const k = 1024
    const dm = decimals < 0 ? 0 : decimals
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i]
  }

  const handleDownload = (doc) => {
    // Standard download behaviour: open in a new browser window or force download link
    const link = document.createElement('a')
    link.href = doc.fileUrl
    link.setAttribute('download', doc.fileName)
    link.setAttribute('target', '_blank')
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Files className="text-blue-500" /> Project Documents
          </h1>
          <p className="text-slate-400 mt-1">Upload, search, organize, and view design specs, contracts, blueprints, and estimates.</p>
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
          <button
            onClick={handleOpenUpload}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg px-4 py-2 text-sm transition-colors shadow-lg shadow-blue-600/20"
          >
            <Plus size={16} /> Upload Document
          </button>
        </div>
      </div>

      {/* Filter and Search Panel */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 items-center">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Search documents..."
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
          value={sortBy}
          onChange={e => setSortBy(e.target.value)}
        >
          <option value="createdAt">Sort by Date</option>
          <option value="name">Sort by Name</option>
        </select>

        <select
          className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-blue-500"
          value={sortOrder}
          onChange={e => setSortOrder(e.target.value)}
        >
          <option value="desc">Descending</option>
          <option value="asc">Ascending</option>
        </select>
      </div>

      {/* Documents Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex flex-col justify-center items-center py-20 text-slate-500 text-sm">
              <Loader2 className="animate-spin text-blue-500 mb-2" size={24} />
              Loading documents...
            </div>
          ) : documents.length === 0 ? (
            <div className="text-center py-20 text-slate-500 text-sm flex flex-col items-center">
              <Files size={36} className="text-slate-700 mb-2" />
              <p className="font-semibold text-slate-400">No documents uploaded for this project yet.</p>
              <button
                onClick={handleOpenUpload}
                className="mt-4 flex items-center gap-1.5 bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 border border-blue-500/20 px-4 py-2 rounded-lg text-xs font-semibold"
              >
                <Plus size={14} /> Upload First File
              </button>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                  <th className="px-6 py-4">Document Name</th>
                  <th className="px-6 py-4">Category</th>
                  <th className="px-6 py-4">File Info</th>
                  <th className="px-6 py-4">Uploaded By</th>
                  <th className="px-6 py-4">Upload Date</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40">
                {documents.map(doc => (
                  <tr key={doc._id} className="hover:bg-slate-800/25 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-start gap-3">
                        <FileText size={18} className="text-blue-400 shrink-0 mt-0.5" />
                        <div>
                          <div className="text-white font-medium">{doc.name}</div>
                          {doc.description && <div className="text-[10px] text-slate-500 mt-0.5">{doc.description}</div>}
                          <div className="text-[9px] font-mono text-slate-600 mt-1 max-w-[200px] truncate">{doc.fileName}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 border border-slate-700 text-slate-300">
                        {doc.category}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-white uppercase font-bold text-[10px]">{doc.fileType || '—'}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{formatBytes(doc.fileSize)}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1 text-slate-400">
                        <User size={12} /> {doc.uploadedBy?.name || 'Unknown'}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-400">
                      {new Date(doc.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => window.open(doc.fileUrl, '_blank')}
                          className="p-2 bg-slate-850 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors"
                          title="View / Preview"
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          onClick={() => handleDownload(doc)}
                          className="p-2 bg-slate-850 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors"
                          title="Download"
                        >
                          <Download size={13} />
                        </button>
                        {/* Edit metadata allowed for admin, PM or the uploader */}
                        {(user.role === 'Admin' || user.role === 'Project Manager' || doc.uploadedBy?._id === user._id) && (
                          <>
                            <button
                              onClick={() => handleOpenEdit(doc)}
                              className="p-2 bg-slate-850 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors"
                              title="Edit Details"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={() => handleDelete(doc._id)}
                              className="p-2 bg-slate-850 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-red-400 transition-colors"
                              title="Delete File"
                            >
                              <Trash2 size={13} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Upload Document Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <PlusCircle className="text-blue-500" /> Upload Document
              </h2>
              <button
                onClick={() => setShowUploadModal(false)}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Project
                </label>
                <input
                  type="text"
                  disabled
                  value={selectedProject ? `${selectedProject.name} (${selectedProject.projectCode})` : 'No project selected'}
                  className="w-full bg-slate-950 border border-slate-850 text-slate-500 rounded-lg px-4 py-2.5 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Category <span className="text-red-500">*</span>
                </label>
                <select
                  value={uploadForm.category}
                  onChange={e => setUploadForm(p => ({ ...p, category: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                  required
                >
                  {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Document Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Layout Specifications"
                  value={uploadForm.name}
                  onChange={e => setUploadForm(p => ({ ...p, name: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Description
                </label>
                <input
                  type="text"
                  placeholder="Provide a brief context or notes..."
                  value={uploadForm.description}
                  onChange={e => setUploadForm(p => ({ ...p, description: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Choose File <span className="text-red-500">*</span>
                </label>
                <input
                  type="file"
                  required
                  onChange={handleFileChange}
                  className="w-full bg-slate-800 border border-slate-700 text-slate-300 rounded-lg px-4 py-2 text-xs focus:outline-none focus:border-blue-500 file:mr-4 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-[10px] file:font-semibold file:bg-blue-600/10 file:text-blue-400 file:cursor-pointer hover:file:bg-blue-600/20"
                />
                <span className="text-[10px] text-slate-500 block mt-1.5">Allowed formats: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, CSV, JPG, PNG, WEBP (Max 10MB)</span>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800 mt-4">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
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
                      <Loader2 size={12} className="animate-spin" /> Uploading...
                    </>
                  ) : (
                    'Upload File'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Document Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Edit2 className="text-blue-500" size={18} /> Edit Document Details
              </h2>
              <button
                onClick={() => setShowEditModal(false)}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Category <span className="text-red-500">*</span>
                </label>
                <select
                  value={editForm.category}
                  onChange={e => setEditForm(p => ({ ...p, category: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                  required
                >
                  {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Document Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Layout specifications"
                  value={editForm.name}
                  onChange={e => setEditForm(p => ({ ...p, name: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Description
                </label>
                <textarea
                  placeholder="Provide a brief context or notes..."
                  value={editForm.description}
                  onChange={e => setEditForm(p => ({ ...p, description: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-blue-500 h-24 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800 mt-4">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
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
                    'Save Details'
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

export default DocumentsPage
