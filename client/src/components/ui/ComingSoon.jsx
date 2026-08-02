import { Construction } from 'lucide-react'

/**
 * ComingSoon - placeholder for pages being implemented in later phases
 */
const ComingSoon = ({ title, phase, description }) => (
  <div className="space-y-4">
    <div>
      <h1 className="text-2xl font-bold text-white">{title}</h1>
      <p className="text-slate-400 mt-1">{description}</p>
    </div>
    <div className="flex items-center gap-3 p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl">
      <Construction size={20} className="text-amber-400 flex-shrink-0" />
      <p className="text-amber-300 text-sm">
        This module will be fully implemented in <strong className="text-amber-200">{phase}</strong>.
        The route, service layer, and API endpoint are already configured.
      </p>
    </div>
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 min-h-[300px] flex items-center justify-center">
      <div className="text-center">
        <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
          <Construction size={28} className="text-slate-600" />
        </div>
        <p className="text-slate-400 text-sm">Content will appear here after implementation</p>
      </div>
    </div>
  </div>
)

export default ComingSoon
