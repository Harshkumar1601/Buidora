import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import {
  LayoutDashboard,
  FolderOpen,
  CheckSquare,
  Users,
  ClipboardList,
  Package,
  DollarSign,
  FileText,
  Files,
  Bot,
  BarChart3,
  Bell,
  Settings,
  UserCircle,
  Shield,
  LogOut,
  HardHat,
  X,
} from 'lucide-react'

// ─── Role-based navigation config ────────────────────────────────────────────
const baseNav = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', roles: ['Admin', 'Project Manager', 'Foreman', 'Worker'] },
  { to: '/projects',  icon: FolderOpen,       label: 'Projects',  roles: ['Admin', 'Project Manager', 'Foreman', 'Worker'] },
  { to: '/tasks',     icon: CheckSquare,       label: 'Tasks',     roles: ['Admin', 'Project Manager', 'Foreman', 'Worker'] },
  { to: '/workers',   icon: HardHat,           label: 'Workers',   roles: ['Admin', 'Project Manager', 'Foreman'] },
  { to: '/attendance',icon: ClipboardList,     label: 'Attendance',roles: ['Admin', 'Project Manager', 'Foreman'] },
  { to: '/inventory', icon: Package,           label: 'Inventory', roles: ['Admin', 'Project Manager', 'Foreman'] },
  { to: '/expenses',  icon: DollarSign,        label: 'Expenses',  roles: ['Admin', 'Project Manager'] },
  { to: '/reports',   icon: FileText,          label: 'Daily Reports', roles: ['Admin', 'Project Manager', 'Foreman'] },
  { to: '/documents', icon: Files,             label: 'Documents', roles: ['Admin', 'Project Manager', 'Foreman'] },
]

const intelligenceNav = [
  { to: '/ai-assistant', icon: Bot,      label: 'Buildora AI',  roles: ['Admin', 'Project Manager'] },
  { to: '/analytics',    icon: BarChart3, label: 'Analytics',   roles: ['Admin', 'Project Manager'] },
  { to: '/notifications',icon: Bell,      label: 'Notifications',roles: ['Admin', 'Project Manager', 'Foreman', 'Worker'] },
]

const accountNav = [
  { to: '/profile',  icon: UserCircle, label: 'Profile',  roles: ['Admin', 'Project Manager', 'Foreman', 'Worker'] },
  { to: '/settings', icon: Settings,   label: 'Settings', roles: ['Admin', 'Project Manager', 'Foreman', 'Worker'] },
]

const adminNav = [
  { to: '/admin/users', icon: Shield, label: 'User Management', roles: ['Admin'] },
]

const ROLE_BADGE = {
  'Admin':           'bg-red-600/20 text-red-400 border-red-600/30',
  'Project Manager': 'bg-blue-600/20 text-blue-400 border-blue-600/30',
  'Foreman':         'bg-amber-600/20 text-amber-400 border-amber-600/30',
  'Worker':          'bg-emerald-600/20 text-emerald-400 border-emerald-600/30',
}

const NavSection = ({ title, items, userRole, onClose }) => {
  const visible = items.filter((i) => i.roles.includes(userRole))
  if (!visible.length) return null
  return (
    <>
      {title && (
        <div className="px-3 pt-4 pb-1">
          <p className="text-slate-500 text-[10px] font-semibold uppercase tracking-widest">{title}</p>
        </div>
      )}
      {visible.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={onClose}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium mb-0.5
            transition-colors duration-150
            ${isActive
              ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`
          }
        >
          <item.icon size={16} />
          {item.label}
        </NavLink>
      ))}
    </>
  )
}

const Sidebar = ({ isOpen, onClose }) => {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const role = user?.role || 'Worker'

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const initial = user?.name?.charAt(0)?.toUpperCase() || 'U'
  const badgeClass = ROLE_BADGE[role] || ROLE_BADGE['Worker']

  return (
    <aside
      className={`fixed top-0 left-0 h-full w-[260px] bg-slate-900 border-r border-slate-800
        flex flex-col z-30 transition-transform duration-300
        ${isOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}
    >
      {/* Logo */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-md shadow-blue-600/30">
            <HardHat size={18} className="text-white" />
          </div>
          <div>
            <h1 className="text-white font-bold text-lg leading-tight">Buildora</h1>
            <p className="text-slate-500 text-xs">Build Smarter.</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="lg:hidden text-slate-400 hover:text-white p-1 rounded"
          aria-label="Close menu"
        >
          <X size={18} />
        </button>
      </div>

      {/* User Info */}
      <div className="px-4 py-3 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-blue-600/20 border border-blue-600/30 flex items-center justify-center flex-shrink-0">
            <span className="text-blue-400 font-semibold text-sm">{initial}</span>
          </div>
          <div className="min-w-0">
            <p className="text-white text-sm font-medium truncate">{user?.name || 'User'}</p>
            <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full border mt-0.5 ${badgeClass}`}>
              {role}
            </span>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-3 px-2">
        <NavSection items={baseNav} userRole={role} onClose={onClose} />
        <NavSection title="Intelligence" items={intelligenceNav} userRole={role} onClose={onClose} />
        <NavSection title="Account" items={accountNav} userRole={role} onClose={onClose} />
        {role === 'Admin' && (
          <NavSection title="Administration" items={adminNav} userRole={role} onClose={onClose} />
        )}
      </nav>

      {/* Logout */}
      <div className="px-2 py-3 border-t border-slate-800">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium
            text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors duration-150"
        >
          <LogOut size={16} />
          Sign Out
        </button>
      </div>
    </aside>
  )
}

export default Sidebar
