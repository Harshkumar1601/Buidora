import { useState } from 'react'
import { X, Loader2, Save } from 'lucide-react'
import { workerService } from '../../services/workerService'
import { useToast } from '../../context/ToastContext'

const WorkerFormModal = ({ onClose, onWorkerCreated }) => {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'Worker',
    skills: '',
    joiningDate: new Date().toISOString().split('T')[0],
    status: 'Active'
  })
  const [saving, setSaving] = useState(false)
  const toast = useToast()

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm(p => ({ ...p, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await workerService.createWorker({
        ...form,
        skills: form.skills.split(',').map(s => s.trim()).filter(Boolean)
      })
      toast.success('Worker added successfully')
      onWorkerCreated(res.data.data)
      onClose()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to add worker')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <h2 className="text-xl font-bold text-white">Add Worker</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto">
          <form id="worker-form" onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Name <span className="text-red-400">*</span></label>
              <input
                type="text" required name="name" value={form.name} onChange={handleChange} disabled={saving}
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Email <span className="text-red-400">*</span></label>
              <input
                type="email" required name="email" value={form.email} onChange={handleChange} disabled={saving}
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Phone</label>
              <input
                type="text" name="phone" value={form.phone} onChange={handleChange} disabled={saving}
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Role</label>
                <select
                  name="role" value={form.role} onChange={handleChange} disabled={saving}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
                >
                  <option value="Worker">Worker</option>
                  <option value="Foreman">Foreman</option>
                  <option value="Contractor">Contractor</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Status</label>
                <select
                  name="status" value={form.status} onChange={handleChange} disabled={saving}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Skills (comma separated)</label>
              <input
                type="text" name="skills" value={form.skills} onChange={handleChange} disabled={saving}
                placeholder="e.g. Electrician, Plumber"
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Joining Date</label>
              <input
                type="date" name="joiningDate" value={form.joiningDate} onChange={handleChange} disabled={saving}
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 [color-scheme:dark]"
              />
            </div>
          </form>
        </div>

        <div className="p-6 border-t border-slate-800 flex justify-end gap-3 bg-slate-800/30">
          <button
            onClick={onClose} disabled={saving}
            className="px-5 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>
          <button
            form="worker-form" type="submit" disabled={saving}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-600/50 text-white font-semibold rounded-lg px-6 py-2.5 text-sm transition-colors shadow-lg shadow-blue-600/20"
          >
            {saving ? <><Loader2 size={16} className="animate-spin" /> Adding...</> : <><Save size={16} /> Add Worker</>}
          </button>
        </div>
      </div>
    </div>
  )
}

export default WorkerFormModal
