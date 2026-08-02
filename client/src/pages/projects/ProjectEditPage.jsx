import { useState, useEffect } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { projectService } from '../../services/projectService'
import { ChevronLeft, Save, Loader2, Calendar, MapPin, Building, DollarSign, AlignLeft, CheckCircle } from 'lucide-react'

const PROJECT_TYPES = ['Residential', 'Commercial', 'Industrial', 'Infrastructure', 'Renovation', 'Other']
const STATUSES = ['Planning', 'Active', 'On Hold', 'Completed', 'Delayed']

const ProjectEditPage = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { user } = useAuth()

  const [form, setForm] = useState({
    name: '', clientName: '', clientEmail: '', clientPhone: '', projectType: '', budget: '',
    startDate: '', expectedEndDate: '', description: '', location: '',
    status: '', progressPercentage: 0
  })
  
  const [project, setProject] = useState(null)
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Foreman can only edit status/progress, so we need to know role permissions
  const [isPartialEditor, setIsPartialEditor] = useState(false)

  useEffect(() => {
    const fetchProject = async () => {
      try {
        const res = await projectService.getById(id)
        const p = res.data.data
        setProject(p)
        
        // Date formatting for input type="date"
        const formatForInput = (isoString) => isoString ? new Date(isoString).toISOString().split('T')[0] : ''

        setForm({
          name: p.name || '',
          clientName: p.clientName || '',
          clientEmail: p.clientEmail || '',
          clientPhone: p.clientPhone || '',
          projectType: p.projectType || 'Commercial',
          budget: p.budget || '',
          startDate: formatForInput(p.startDate),
          expectedEndDate: formatForInput(p.expectedEndDate),
          description: p.description || '',
          location: p.location || '',
          status: p.status || 'Planning',
          progressPercentage: p.progressPercentage || 0
        })

        // Check if user is a Foreman partial editor
        const isFull = user?.role === 'Admin' || (user?.role === 'Project Manager' && p.projectManager._id === user._id)
        const isPartial = user?.role === 'Foreman' && p.assignedWorkers.some(w => w._id === user._id)
        
        if (isPartial && !isFull) {
          setIsPartialEditor(true)
        } else if (!isFull) {
          toast.error('You do not have permission to edit this project')
          navigate(`/projects/${id}`)
        }
      } catch (err) {
        toast.error('Failed to load project details')
        navigate('/projects')
      } finally {
        setLoading(false)
      }
    }
    fetchProject()
  }, [id, user, navigate, toast])

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((p) => ({ ...p, [name]: value }))
    if (errors[name]) setErrors((p) => ({ ...p, [name]: '' }))
  }

  const validate = () => {
    const errs = {}
    if (!isPartialEditor) {
      if (!form.name.trim()) errs.name = 'Project name is required'
      if (!form.clientName.trim()) errs.clientName = 'Client name is required'
      if (!form.budget || Number(form.budget) < 0) errs.budget = 'Valid budget is required'
      if (!form.startDate) errs.startDate = 'Start date is required'
      if (!form.expectedEndDate) errs.expectedEndDate = 'Expected end date is required'
      
      if (form.startDate && form.expectedEndDate && new Date(form.expectedEndDate) < new Date(form.startDate)) {
        errs.expectedEndDate = 'End date cannot be before start date'
      }
    }
    if (form.progressPercentage < 0 || form.progressPercentage > 100) {
      errs.progressPercentage = 'Progress must be between 0 and 100'
    }
    return errs
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      return
    }

    setSaving(true)
    try {
      const updateData = isPartialEditor ? {
        status: form.status,
        progressPercentage: Number(form.progressPercentage)
      } : {
        ...form,
        budget: Number(form.budget),
        progressPercentage: Number(form.progressPercentage)
      }
      
      if (!isPartialEditor) {
        if (!updateData.clientEmail) delete updateData.clientEmail;
        if (!updateData.clientPhone) delete updateData.clientPhone;
      }

      await projectService.update(id, updateData)
      toast.success('Project updated successfully')
      navigate(`/projects/${id}`)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update project')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={32} className="animate-spin text-blue-400" />
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link
          to={`/projects/${id}`}
          className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <ChevronLeft size={20} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-white">Edit Project</h1>
          <p className="text-slate-400 mt-1">{project?.name}</p>
        </div>
      </div>

      {isPartialEditor && (
        <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4 flex gap-3">
          <div className="text-blue-400 mt-0.5">ℹ️</div>
          <div>
            <p className="text-blue-300 font-medium text-sm">Limited Access</p>
            <p className="text-blue-400/70 text-xs mt-0.5">As a Foreman, you can only update the project's status and progress percentage.</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-6 md:p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Status & Progress (Editable by all permitted roles) */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Project Status</label>
              <select
                name="status" value={form.status} onChange={handleChange} disabled={saving}
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              >
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Progress (%)</label>
              <div className="relative">
                <CheckCircle size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="number" min="0" max="100" name="progressPercentage" value={form.progressPercentage} onChange={handleChange} disabled={saving}
                  className={`w-full bg-slate-800 border text-white rounded-lg pl-9 pr-4 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:ring-1 transition-colors ${errors.progressPercentage ? 'border-red-500 focus:ring-red-500' : 'border-slate-700 focus:border-blue-500 focus:ring-blue-500'}`}
                />
              </div>
              {errors.progressPercentage && <p className="text-red-400 text-xs mt-1">{errors.progressPercentage}</p>}
            </div>

            {/* Core details (Readonly for Foreman) */}
            {project?.projectCode && (
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Project Code</label>
                <div className="relative">
                  <Building size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text" value={project.projectCode} disabled
                    className="w-full bg-slate-800/50 text-slate-500 border border-slate-700 rounded-lg pl-9 pr-4 py-2.5 text-sm cursor-not-allowed"
                  />
                </div>
              </div>
            )}

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Project Name <span className="text-red-400">*</span></label>
              <div className="relative">
                <Building size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text" name="name" value={form.name} onChange={handleChange} disabled={saving || isPartialEditor}
                  className={`w-full ${isPartialEditor ? 'bg-slate-800/50 text-slate-500' : 'bg-slate-800 text-white'} border rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:ring-1 transition-colors ${errors.name ? 'border-red-500 focus:ring-red-500' : 'border-slate-700 focus:border-blue-500'}`}
                />
              </div>
              {errors.name && <p className="text-red-400 text-xs mt-1">{errors.name}</p>}
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Client Name <span className="text-red-400">*</span></label>
              <input
                type="text" name="clientName" value={form.clientName} onChange={handleChange} disabled={saving || isPartialEditor}
                className={`w-full ${isPartialEditor ? 'bg-slate-800/50 text-slate-500' : 'bg-slate-800 text-white'} border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-1 transition-colors ${errors.clientName ? 'border-red-500 focus:ring-red-500' : 'border-slate-700 focus:border-blue-500'}`}
              />
              {errors.clientName && <p className="text-red-400 text-xs mt-1">{errors.clientName}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Client Email</label>
              <input
                type="email" name="clientEmail" value={form.clientEmail} onChange={handleChange} disabled={saving || isPartialEditor}
                placeholder="client@example.com"
                className={`w-full ${isPartialEditor ? 'bg-slate-800/50 text-slate-500' : 'bg-slate-800 text-white'} border border-slate-700 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 transition-colors`}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Client Phone</label>
              <input
                type="tel" name="clientPhone" value={form.clientPhone} onChange={handleChange} disabled={saving || isPartialEditor}
                placeholder="+1 (555) 000-0000"
                className={`w-full ${isPartialEditor ? 'bg-slate-800/50 text-slate-500' : 'bg-slate-800 text-white'} border border-slate-700 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 transition-colors`}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Project Type <span className="text-red-400">*</span></label>
              <select
                name="projectType" value={form.projectType} onChange={handleChange} disabled={saving || isPartialEditor}
                className={`w-full ${isPartialEditor ? 'bg-slate-800/50 text-slate-500' : 'bg-slate-800 text-white'} border border-slate-700 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-1`}
              >
                {PROJECT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Location</label>
              <div className="relative">
                <MapPin size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text" name="location" value={form.location} onChange={handleChange} disabled={saving || isPartialEditor}
                  className={`w-full ${isPartialEditor ? 'bg-slate-800/50 text-slate-500' : 'bg-slate-800 text-white'} border border-slate-700 rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-1`}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Start Date <span className="text-red-400">*</span></label>
              <div className="relative">
                <Calendar size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="date" name="startDate" value={form.startDate} onChange={handleChange} disabled={saving || isPartialEditor}
                  className={`w-full ${isPartialEditor ? 'bg-slate-800/50 text-slate-500' : 'bg-slate-800 text-white'} border rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:ring-1 transition-colors [color-scheme:dark] ${errors.startDate ? 'border-red-500' : 'border-slate-700 focus:border-blue-500'}`}
                />
              </div>
              {errors.startDate && <p className="text-red-400 text-xs mt-1">{errors.startDate}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Expected End Date <span className="text-red-400">*</span></label>
              <div className="relative">
                <Calendar size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="date" name="expectedEndDate" value={form.expectedEndDate} onChange={handleChange} disabled={saving || isPartialEditor}
                  className={`w-full ${isPartialEditor ? 'bg-slate-800/50 text-slate-500' : 'bg-slate-800 text-white'} border rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:ring-1 transition-colors [color-scheme:dark] ${errors.expectedEndDate ? 'border-red-500' : 'border-slate-700 focus:border-blue-500'}`}
                />
              </div>
              {errors.expectedEndDate && <p className="text-red-400 text-xs mt-1">{errors.expectedEndDate}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Estimated Budget ($) <span className="text-red-400">*</span></label>
              <div className="relative">
                <DollarSign size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="number" min="0" step="1000" name="budget" value={form.budget} onChange={handleChange} disabled={saving || isPartialEditor}
                  className={`w-full ${isPartialEditor ? 'bg-slate-800/50 text-slate-500' : 'bg-slate-800 text-white'} border rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:ring-1 transition-colors ${errors.budget ? 'border-red-500' : 'border-slate-700 focus:border-blue-500'}`}
                />
              </div>
              {errors.budget && <p className="text-red-400 text-xs mt-1">{errors.budget}</p>}
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Project Description</label>
              <div className="relative">
                <AlignLeft size={16} className="absolute left-3 top-3 text-slate-500" />
                <textarea
                  name="description" value={form.description} onChange={handleChange} disabled={saving || isPartialEditor}
                  rows={4}
                  className={`w-full ${isPartialEditor ? 'bg-slate-800/50 text-slate-500' : 'bg-slate-800 text-white'} border border-slate-700 rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 resize-none`}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="bg-slate-800/50 px-6 md:px-8 py-4 border-t border-slate-800 flex items-center justify-end gap-3">
          <Link
            to={`/projects/${id}`}
            className="px-5 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-600/50 text-white font-semibold rounded-lg px-6 py-2.5 text-sm transition-colors shadow-lg shadow-blue-600/20"
          >
            {saving ? <><Loader2 size={16} className="animate-spin" /> Saving...</> : <><Save size={16} /> Save Changes</>}
          </button>
        </div>
      </form>
    </div>
  )
}

export default ProjectEditPage
