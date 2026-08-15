import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useToast } from '../../context/ToastContext'
import { projectService } from '../../services/projectService'
import { ChevronLeft, Save, Loader2, Calendar, MapPin, Building, DollarSign, AlignLeft } from 'lucide-react'

const PROJECT_TYPES = ['Residential', 'Commercial', 'Industrial', 'Infrastructure', 'Renovation', 'Other']

const ProjectCreatePage = () => {
  const navigate = useNavigate()
  const toast = useToast()

  const [form, setForm] = useState({
    name: '',
    clientName: '',
    clientEmail: '',
    clientPhone: '',
    projectType: 'Commercial',
    budget: '',
    startDate: '',
    expectedEndDate: '',
    description: '',
    location: '',
  })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((p) => ({ ...p, [name]: value }))
    if (errors[name]) setErrors((p) => ({ ...p, [name]: '' }))
  }

  const validate = () => {
    const errs = {}
    if (!form.name.trim()) errs.name = 'Project name is required'
    if (!form.clientName.trim()) errs.clientName = 'Client name is required'
    if (!form.budget || Number(form.budget) < 0) errs.budget = 'Valid budget is required'
    if (!form.startDate) errs.startDate = 'Start date is required'
    if (!form.expectedEndDate) errs.expectedEndDate = 'Expected end date is required'
    if (form.clientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.clientEmail)) {
      errs.clientEmail = 'Please enter a valid email address'
    }
    if (form.startDate && form.expectedEndDate && new Date(form.expectedEndDate) < new Date(form.startDate)) {
      errs.expectedEndDate = 'End date cannot be before start date'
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

    setLoading(true)
    try {
      const payload = { ...form, budget: Number(form.budget) };
      if (!payload.clientEmail) delete payload.clientEmail;
      if (!payload.clientPhone) delete payload.clientPhone;
      
      const res = await projectService.create(payload)
      toast.success('Project created successfully')
      navigate(`/projects/${res.data.data._id}`)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to create project')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          to="/projects"
          className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <ChevronLeft size={20} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-white">Create New Project</h1>
          <p className="text-slate-400 mt-1">Set up a new construction project and assign initial details.</p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-6 md:p-8 space-y-6">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Project Name */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Project Name <span className="text-red-400">*</span></label>
              <div className="relative">
                <Building size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text" name="name" value={form.name} onChange={handleChange} disabled={loading}
                  placeholder="e.g. Downtown Office Complex"
                  className={`w-full bg-slate-800 border text-white rounded-lg pl-9 pr-4 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:ring-1 transition-colors ${errors.name ? 'border-red-500 focus:ring-red-500' : 'border-slate-700 focus:border-blue-500 focus:ring-blue-500'}`}
                />
              </div>
              {errors.name && <p className="text-red-400 text-xs mt-1">{errors.name}</p>}
            </div>

            {/* Client Name */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Client Name <span className="text-red-400">*</span></label>
              <input
                type="text" name="clientName" value={form.clientName} onChange={handleChange} disabled={loading}
                placeholder="Acme Corp"
                className={`w-full bg-slate-800 border text-white rounded-lg px-4 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:ring-1 transition-colors ${errors.clientName ? 'border-red-500 focus:ring-red-500' : 'border-slate-700 focus:border-blue-500 focus:ring-blue-500'}`}
              />
              {errors.clientName && <p className="text-red-400 text-xs mt-1">{errors.clientName}</p>}
            </div>

            {/* Client Email */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Client Email</label>
              <input
                type="email" name="clientEmail" value={form.clientEmail} onChange={handleChange} disabled={loading}
                placeholder="client@example.com"
                className={`w-full bg-slate-800 border text-white rounded-lg px-4 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:ring-1 transition-colors ${errors.clientEmail ? 'border-red-500 focus:ring-red-500' : 'border-slate-700 focus:border-blue-500 focus:ring-blue-500'}`}
              />
              {errors.clientEmail && <p className="text-red-400 text-xs mt-1">{errors.clientEmail}</p>}
            </div>

            {/* Client Phone */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Client Phone</label>
              <input
                type="tel" name="clientPhone" value={form.clientPhone} onChange={handleChange} disabled={loading}
                placeholder="+1 (555) 000-0000"
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
              />
            </div>

            {/* Project Type */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Project Type <span className="text-red-400">*</span></label>
              <select
                name="projectType" value={form.projectType} onChange={handleChange} disabled={loading}
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              >
                {PROJECT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>

            {/* Location */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Location</label>
              <div className="relative">
                <MapPin size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text" name="location" value={form.location} onChange={handleChange} disabled={loading}
                  placeholder="123 Construction Blvd, City"
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg pl-9 pr-4 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Start Date */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Start Date <span className="text-red-400">*</span></label>
              <div className="relative">
                <Calendar size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="date" name="startDate" value={form.startDate} onChange={handleChange} disabled={loading}
                  className={`w-full bg-slate-800 border text-white rounded-lg pl-9 pr-4 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:ring-1 transition-colors [color-scheme:dark] ${errors.startDate ? 'border-red-500 focus:ring-red-500' : 'border-slate-700 focus:border-blue-500 focus:ring-blue-500'}`}
                />
              </div>
              {errors.startDate && <p className="text-red-400 text-xs mt-1">{errors.startDate}</p>}
            </div>

            {/* Expected End Date */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Expected End Date <span className="text-red-400">*</span></label>
              <div className="relative">
                <Calendar size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="date" name="expectedEndDate" value={form.expectedEndDate} onChange={handleChange} disabled={loading}
                  className={`w-full bg-slate-800 border text-white rounded-lg pl-9 pr-4 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:ring-1 transition-colors [color-scheme:dark] ${errors.expectedEndDate ? 'border-red-500 focus:ring-red-500' : 'border-slate-700 focus:border-blue-500 focus:ring-blue-500'}`}
                />
              </div>
              {errors.expectedEndDate && <p className="text-red-400 text-xs mt-1">{errors.expectedEndDate}</p>}
            </div>

            {/* Budget */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Estimated Budget ($) <span className="text-red-400">*</span></label>
              <div className="relative">
                <DollarSign size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="number" min="0" step="1000" name="budget" value={form.budget} onChange={handleChange} disabled={loading}
                  placeholder="250000"
                  className={`w-full bg-slate-800 border text-white rounded-lg pl-9 pr-4 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:ring-1 transition-colors ${errors.budget ? 'border-red-500 focus:ring-red-500' : 'border-slate-700 focus:border-blue-500 focus:ring-blue-500'}`}
                />
              </div>
              {errors.budget && <p className="text-red-400 text-xs mt-1">{errors.budget}</p>}
            </div>

            {/* Description */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Project Description</label>
              <div className="relative">
                <AlignLeft size={16} className="absolute left-3 top-3 text-slate-500" />
                <textarea
                  name="description" value={form.description} onChange={handleChange} disabled={loading}
                  placeholder="Enter project details and scope..."
                  rows={4}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg pl-9 pr-4 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 resize-none"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="bg-slate-800/50 px-6 md:px-8 py-4 border-t border-slate-800 flex items-center justify-end gap-3">
          <Link
            to="/projects"
            className="px-5 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-600/50 text-white font-semibold rounded-lg px-6 py-2.5 text-sm transition-colors shadow-lg shadow-blue-600/20"
          >
            {loading ? <><Loader2 size={16} className="animate-spin" /> Creating...</> : <><Save size={16} /> Create Project</>}
          </button>
        </div>
      </form>
    </div>
  )
}

export default ProjectCreatePage
