import { useState, useEffect, useRef } from 'react'
import { Menu, Bell, Search, AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { notificationService } from '../../services/otherServices'

const Navbar = ({ onMenuClick }) => {
  const { user } = useAuth()
  const navigate = useNavigate()
  const dropdownRef = useRef(null)

  const [unreadCount, setUnreadCount] = useState(0)
  const [notifications, setNotifications] = useState([])
  const [dropdownOpen, setDropdownOpen] = useState(false)

  // Fetch unread count & notifications
  const loadNotifications = async () => {
    try {
      const [countRes, listRes] = await Promise.all([
        notificationService.getUnreadCount(),
        notificationService.getAll()
      ])
      setUnreadCount(countRes.data.data.count)
      setNotifications((listRes.data.data || []).slice(0, 5))
    } catch (err) {
      console.error('Failed to load notifications in Navbar', err)
    }
  }

  useEffect(() => {
    loadNotifications()
    // Poll for notifications every 30 seconds for pseudo real-time updates
    const interval = setInterval(loadNotifications, 30000)
    return () => clearInterval(interval)
  }, [])

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleMarkAllRead = async (e) => {
    e.stopPropagation()
    try {
      await notificationService.markAllRead()
      setUnreadCount(0)
      // Update local state
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })))
    } catch (err) {
      console.error('Failed to mark all as read', err)
    }
  }

  const handleNotificationClick = async (notif) => {
    setDropdownOpen(false)
    try {
      if (!notif.isRead) {
        await notificationService.markRead(notif._id)
        setUnreadCount(prev => Math.max(0, prev - 1))
      }
      
      // Determine redirection link
      if (notif.link) {
        navigate(notif.link)
      } else if (notif.relatedProject) {
        navigate(`/projects/${notif.relatedProject._id || notif.relatedProject}`)
      } else {
        navigate('/notifications')
      }
    } catch (err) {
      console.error('Failed to handle notification click', err)
      navigate('/notifications')
    }
  }

  const getSeverityIcon = (severity) => {
    switch (severity) {
      case 'CRITICAL':
        return <AlertCircle className="text-red-500 shrink-0" size={15} />
      case 'WARNING':
        return <AlertTriangle className="text-amber-500 shrink-0" size={15} />
      case 'SUCCESS':
        return <CheckCircle2 className="text-green-500 shrink-0" size={15} />
      default:
        return <Info className="text-blue-500 shrink-0" size={15} />
    }
  }

  const formatTimeAgo = (dateInput) => {
    const diff = Date.now() - new Date(dateInput).getTime()
    const minutes = Math.floor(diff / 60000)
    if (minutes < 1) return 'Just now'
    if (minutes < 60) return `${minutes}m ago`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `${hours}h ago`
    const days = Math.floor(hours / 24)
    return `${days}d ago`
  }

  return (
    <header className="h-16 bg-slate-900 border-b border-slate-800 flex items-center px-4 md:px-6 gap-4 sticky top-0 z-20">
      {/* Mobile menu toggle */}
      <button
        onClick={onMenuClick}
        className="lg:hidden text-slate-400 hover:text-white p-2 rounded-lg hover:bg-slate-800 transition-colors"
        aria-label="Open menu"
      >
        <Menu size={20} />
      </button>

      {/* Global search */}
      <form
        className="hidden md:flex items-center gap-2 flex-1 max-w-xs bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 focus-within:border-blue-500 transition-colors"
        onSubmit={(e) => {
          e.preventDefault()
          const val = e.target.querySelector('input').value.trim()
          navigate(val ? `/projects?search=${encodeURIComponent(val)}` : '/projects')
        }}
      >
        <Search size={14} className="text-slate-500 flex-shrink-0" />
        <input
          type="text"
          placeholder="Search projects..."
          className="bg-transparent text-sm text-slate-300 placeholder-slate-600 outline-none w-full"
        />
      </form>

      <div className="flex-1" />

      {/* Right section */}
      <div className="flex items-center gap-2 relative">
        
        {/* Notifications Bell Container */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className={`relative text-slate-400 hover:text-white p-2 rounded-lg hover:bg-slate-800 transition-colors focus:outline-none cursor-pointer ${
              dropdownOpen ? 'text-white bg-slate-800' : ''
            }`}
            aria-label="Notifications"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[14px] h-3.5 bg-blue-600 text-white rounded-full flex items-center justify-center text-[8px] font-black px-0.5 border border-slate-900">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown Panel */}
          {dropdownOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-slate-905 border border-slate-800 rounded-xl shadow-2xl overflow-hidden z-30 flex flex-col max-h-[420px]">
              
              {/* Dropdown Header */}
              <div className="px-4 py-3 border-b border-slate-800 bg-slate-950/40 flex justify-between items-center shrink-0">
                <span className="text-xs font-bold text-white uppercase tracking-wider">Alerts & Warnings</span>
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    className="text-[10px] text-blue-400 hover:text-blue-300 transition-colors font-bold uppercase cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              {/* Notification List Body */}
              <div className="overflow-y-auto divide-y divide-slate-850 max-h-72">
                {notifications.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500 font-medium">
                    No notifications yet.
                  </div>
                ) : (
                  notifications.map(n => (
                    <div
                      key={n._id}
                      onClick={() => handleNotificationClick(n)}
                      className={`px-4 py-3 hover:bg-slate-800/40 transition-colors cursor-pointer flex gap-3 items-start ${
                        !n.isRead ? 'bg-blue-600/5 border-l-2 border-blue-500' : ''
                      }`}
                    >
                      {getSeverityIcon(n.severity)}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className={`text-xs text-white truncate ${!n.isRead ? 'font-bold' : 'font-medium'}`}>
                          {n.title}
                        </p>
                        <p className="text-[11px] text-slate-400 line-clamp-2 leading-tight">
                          {n.message}
                        </p>
                        <span className="text-[9px] text-slate-500 block pt-0.5 font-mono">
                          {formatTimeAgo(n.createdAt)}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Dropdown Footer */}
              <Link
                to="/notifications"
                onClick={() => setDropdownOpen(false)}
                className="px-4 py-2.5 border-t border-slate-800 text-center text-[10px] text-blue-400 hover:text-blue-300 font-bold uppercase tracking-wider bg-slate-950/20 block hover:bg-slate-950/45 transition-all"
              >
                View all notifications
              </Link>

            </div>
          )}
        </div>

        {/* Divider */}
        <div className="w-px h-6 bg-slate-800" />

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
