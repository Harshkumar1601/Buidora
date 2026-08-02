import { Link } from 'react-router-dom'
import { HardHat, Home } from 'lucide-react'

const NotFoundPage = () => (
  <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
    <div className="text-center">
      <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-6">
        <HardHat size={36} className="text-slate-500" />
      </div>
      <h1 className="text-6xl font-bold text-slate-600 mb-2">404</h1>
      <h2 className="text-2xl font-bold text-white mb-2">Page Not Found</h2>
      <p className="text-slate-400 mb-8 max-w-sm mx-auto">
        Looks like this construction site doesn't exist yet. Head back to the dashboard.
      </p>
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold
          rounded-lg px-6 py-3 text-sm transition-colors"
      >
        <Home size={16} />
        Back to Dashboard
      </Link>
    </div>
  </div>
)

export default NotFoundPage
