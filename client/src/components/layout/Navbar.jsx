import { Menu, Bell, Search, HardHat } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

const Navbar = ({ onMenuClick }) => {
  const { user } = useAuth()

  return (
    <header className="h-16 bg-slate-900 border-b border-slate-800 flex items-center px-4 md:px-6 gap-4 sticky top-0 z-10">
      {/* Mobile menu toggle */}
      <button
        onClick={onMenuClick}
        className="lg:hidden text-slate-400 hover:text-white p-2 rounded-lg hover:bg-slate-800 transition-colors"
        aria-label="Open menu"
      >
        <Menu size={20} />
      </button>

      {/* Search bar (decorative in Phase 1) */}
      <div className="hidden md:flex items-center gap-2 flex-1 max-w-xs bg-slate-800 border border-slate-700 rounded-lg px-3 py-2">
        <Search size={14} className="text-slate-500" />
        <input
          type="text"
          placeholder="Search projects, tasks..."
          className="bg-transparent text-sm text-slate-300 placeholder-slate-600 outline-none w-full"
          readOnly
        />
      </div>

      <div className="flex-1" />

      {/* Right section */}
      <div className="flex items-center gap-2">
        {/* Notifications */}
        <Link
          to="/notifications"
          className="relative text-slate-400 hover:text-white p-2 rounded-lg hover:bg-slate-800 transition-colors"
          aria-label="Notifications"
        >
          <Bell size={18} />
          {/* Unread badge - will be data-driven in Phase 6 */}
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-blue-500 rounded-full" />
        </Link>

        {/* Divider */}
        <div className="w-px h-6 bg-slate-700" />

        {/* User avatar */}
        <Link to="/profile" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <div className="w-8 h-8 rounded-full bg-blue-600/20 border border-blue-600/30 flex items-center justify-center">
            <span className="text-blue-400 font-semibold text-sm">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </span>
          </div>
          <div className="hidden md:block">
            <p className="text-white text-sm font-medium leading-tight">{user?.name || 'User'}</p>
            <p className="text-slate-500 text-xs">{user?.role}</p>
          </div>
        </Link>
      </div>
    </header>
  )
}

export default Navbar
