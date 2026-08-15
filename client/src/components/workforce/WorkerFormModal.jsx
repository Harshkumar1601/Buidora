import { useState, useEffect } from 'react'
import { X, Loader2, Save, User, Phone, Mail, DollarSign, Briefcase, Calendar, MapPin, AlertCircle } from 'lucide-react'
import { workerService } from '../../services/workerService'
import { useToast } from '../../context/ToastContext'

const WORKER_ROLES = ['Mason', 'Carpenter', 'Electrician', 'Plumber', 'Painter', 'Laborer', 'Supervisor', 'Site Engineer', 'Welder', 'Other']

const defaultForm = {
  name: '',
  email: '',
  phone: '',
  workerRole: '',
  dailyWage: '',
  joiningDate: new Date().toISOString().split('T')[0],
  skills: '',
  address: '',
  notes: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  emergencyContactRelation: '',
  status: 'Active',
}

const WorkerFormModal = ({ onClose, onWorkerCreated, onWorkerUpdated, initialData }) => {
  const isEditMode = !!initialData
  const [form, setForm] = useState(defaultForm)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const toast = useToast()

  useEffect(() => {
    if (initialData) {
      setForm({
        name: initialData.name || '',
        email: initialData.email || '',
        phone: initialData.phone || '',
        workerRole: initialData.workerRole || '',
        dailyWage: initialData.dailyWage !== undefined ? String(initialData.dailyWage) : '',
        joiningDate: initialData.joiningDate ? new Date(initialData.joiningDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
        skills: Array.isArray(initialData.skills) ? initialData.skills.join(', ') : (initialData.skills || ''),
        address: initialData.address || '',
        notes: initialData.notes || '',
        emergencyContactName: initialData.emergencyContact?.name || '',
        emergencyContactPhone: initialData.emergencyContact?.phone || '',
        emergencyContactRelation: initialData.emergencyContact?.relation || '',
        status: initialData.isActive ? 'Active' : 'Inactive',
      })
    }
  }, [initialData])

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm(p => ({ ...p, [name]: value }))
    if (errors[name]) setErrors(p => ({ ...p, [name]: '' }))
  }

  const validate = () => {
    const newErrors = {}
    if (!form.name.trim()) newErrors.name = 'Full name is required'
    if (form.phone && !/^[0-9+\-\s()]{7,15}$/.test(form.phone.trim())) newErrors.phone = 'Enter a valid phone number'
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) newErrors.email = 'Enter a valid email address'
    if (!form.workerRole) newErrors.workerRole = 'Worker role is required'
    if (!form.dailyWage || isNaN(Number(form.dailyWage)) || Number(form.dailyWage) < 0) newErrors.dailyWage = 'Enter a valid daily wage'
    if (!form.joiningDate) newErrors.joiningDate = 'Joining date is required'
    return newErrors
  }

  const buildPayload = () => ({
    name: form.name.trim(),
    email: form.email.trim() || undefined,
    phone: form.phone.trim() || undefined,
    workerRole: form.workerRole,
    dailyWage: Number(form.dailyWage),
    joiningDate: form.joiningDate,
    skills: form.skills.split(',').map(s => s.trim()).filter(Boolean),
    address: form.address.trim() || undefined,
    notes: form.notes.trim() || undefined,
    status: form.status,
    emergencyContact: (form.emergencyContactName || form.emergencyContactPhone)
      ? {
          name: form.emergencyContactName.trim() || undefined,
          phone: form.emergencyContactPhone.trim() || undefined,
          relation: form.emergencyContactRelation.trim() || undefined,
        }
      : undefined,
  })

  const handleSubmit = async (e) => {
    e.preventDefault()
    const validationErrors = validate()
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }
    setSaving(true)
    try {
      const payload = buildPayload()
      if (isEditMode) {
        const res = await workerService.updateWorker(initialData._id, payload)
        toast.success('Worker updated successfully')
        onWorkerUpdated && onWorkerUpdated(res.data.data)
      } else {
        const res = await workerService.createWorker(payload)
        toast.success('Worker added successfully')
        onWorkerCreated && onWorkerCreated(res.data.data)
      }
      onClose()
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.response?.data?.error || `Failed to ${isEditMode ? 'update' : 'add'} worker`)
    } finally {
      setSaving(false)
    }
  }

  const inputClass = (fieldName) =>
    `w-full bg-slate-800 border ${errors[fieldName] ? 'border-red-500' : 'border-slate-700'} text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 transition-colors`

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-800 bg-slate-900">
          <div>
            <h2 className="text-xl font-bold text-white">{isEditMode ? 'Edit Worker' : 'Add New Worker'}</h2>
            <p className="text-slate-400 text-sm mt-0.5">{isEditMode ? 'Update worker information' : 'Create a new worker profile'}</p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors">
            <X size={20} />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto flex-1">
          <form id="worker-form" onSubmit={handleSubmit} className="space-y-6">
            {/* --- Personal Info --- */}
            <div>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                <User size={13} /> Personal Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">Full Name <span className="text-red-400">*</span></label>
                  <input type="text" name="name" value={form.name} onChange={handleChange} disabled={saving}
                    placeholder="e.g. Rajesh Kumar"
                    className={inputClass('name')} />
                  {errors.name && <p className="text-red-400 text-xs mt-1 flex items-center gap-1"><AlertCircle size={12}/>{errors.name}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    <span className="flex items-center gap-1"><Phone size={13}/> Phone Number <span className="text-red-400">*</span></span>
                  </label>
                  <input type="text" name="phone" value={form.phone} onChange={handleChange} disabled={saving}
                    placeholder="e.g. 9876543210"
                    className={inputClass('phone')} />
                  {errors.phone && <p className="text-red-400 text-xs mt-1 flex items-center gap-1"><AlertCircle size={12}/>{errors.phone}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    <span className="flex items-center gap-1"><Mail size={13}/> Email <span className="text-slate-500 text-xs font-normal">(optional)</span></span>
                  </label>
                  <input type="email" name="email" value={form.email} onChange={handleChange} disabled={saving}
                    placeholder="worker@email.com"
                    className={inputClass('email')} />
                  {errors.email && <p className="text-red-400 text-xs mt-1 flex items-center gap-1"><AlertCircle size={12}/>{errors.email}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    <span className="flex items-center gap-1"><MapPin size={13}/> Address</span>
                  </label>
                  <input type="text" name="address" value={form.address} onChange={handleChange} disabled={saving}
                    placeholder="Street, City"
                    className={inputClass('address')} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    <span className="flex items-center gap-1"><Calendar size={13}/> Joining Date <span className="text-red-400">*</span></span>
                  </label>
                  <input type="date" name="joiningDate" value={form.joiningDate} onChange={handleChange} disabled={saving}
                    className={`${inputClass('joiningDate')} [color-scheme:dark]`} />
                  {errors.joiningDate && <p className="text-red-400 text-xs mt-1 flex items-center gap-1"><AlertCircle size={12}/>{errors.joiningDate}</p>}
                </div>
              </div>
            </div>

            {/* Divider */}
            <div className="border-t border-slate-800" />

            {/* --- Work Info --- */}
            <div>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                <Briefcase size={13} /> Work Details
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">Worker Role / Trade <span className="text-red-400">*</span></label>
                  <select name="workerRole" value={form.workerRole} onChange={handleChange} disabled={saving}
                    className={inputClass('workerRole')}>
                    <option value="">Select role...</option>
                    {WORKER_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                  {errors.workerRole && <p className="text-red-400 text-xs mt-1 flex items-center gap-1"><AlertCircle size={12}/>{errors.workerRole}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    <span className="flex items-center gap-1"><DollarSign size={13}/> Daily Wage (₹) <span className="text-red-400">*</span></span>
                  </label>
                  <input type="number" name="dailyWage" value={form.dailyWage} onChange={handleChange} disabled={saving}
                    placeholder="e.g. 800" min="0" step="1"
                    className={inputClass('dailyWage')} />
                  {errors.dailyWage && <p className="text-red-400 text-xs mt-1 flex items-center gap-1"><AlertCircle size={12}/>{errors.dailyWage}</p>}
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">Skills (comma separated)</label>
                  <input type="text" name="skills" value={form.skills} onChange={handleChange} disabled={saving}
                    placeholder="e.g. Brick laying, Plastering, Shuttering"
                    className={inputClass('skills')} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">Status</label>
                  <select name="status" value={form.status} onChange={handleChange} disabled={saving}
                    className={inputClass('status')}>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">Notes</label>
                  <input type="text" name="notes" value={form.notes} onChange={handleChange} disabled={saving}
                    placeholder="Any additional notes..."
                    className={inputClass('notes')} />
                </div>
              </div>
            </div>

            {/* Divider */}
            <div className="border-t border-slate-800" />

            {/* --- Emergency Contact --- */}
            <div>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                <Phone size={13} /> Emergency Contact <span className="text-slate-600 font-normal normal-case">(optional)</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">Contact Name</label>
                  <input type="text" name="emergencyContactName" value={form.emergencyContactName} onChange={handleChange} disabled={saving}
                    placeholder="Full Name"
                    className={inputClass('emergencyContactName')} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">Phone</label>
                  <input type="text" name="emergencyContactPhone" value={form.emergencyContactPhone} onChange={handleChange} disabled={saving}
                    placeholder="Phone Number"
                    className={inputClass('emergencyContactPhone')} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">Relation</label>
                  <input type="text" name="emergencyContactRelation" value={form.emergencyContactRelation} onChange={handleChange} disabled={saving}
                    placeholder="e.g. Spouse, Father"
                    className={inputClass('emergencyContactRelation')} />
                </div>
              </div>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-slate-800 flex justify-end gap-3 bg-slate-800/30">
          <button onClick={onClose} disabled={saving}
            className="px-5 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors">
            Cancel
          </button>
          <button form="worker-form" type="submit" disabled={saving}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-600/50 text-white font-semibold rounded-lg px-6 py-2.5 text-sm transition-colors shadow-lg shadow-blue-600/20">
            {saving
              ? <><Loader2 size={16} className="animate-spin" />{isEditMode ? 'Updating...' : 'Adding...'}</>
              : <><Save size={16} />{isEditMode ? 'Save Changes' : 'Add Worker'}</>}
          </button>
        </div>
      </div>
    </div>
  )
}

export default WorkerFormModal
