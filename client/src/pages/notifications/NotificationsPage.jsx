import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { notificationService } from '../../services/otherServices'
import { useToast } from '../../context/ToastContext'
import {
  Bell, CheckSquare, Search, Trash2, CheckCircle2, AlertCircle,
  AlertTriangle, Info, Loader2, Sparkles, FolderOpen, ArrowRight
} from 'lucide-react'

const NotificationsPage = () => {
  const toast = useToast()
  const navigate = useNavigate()

  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all') // 'all', 'unread', 'read'
  const [searchTerm, setSearchTerm] = useState('')

  // Load all notifications
  const loadNotifications = useCallback(async () => {
    setLoading(true)
    try {
      const res = await notificationService.getAll()
      setNotifications(res.data.data || [])
    } catch (err) {
      toast.error('Failed to load notifications')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    loadNotifications()
  }, [loadNotifications])

  // Mark specific notification as read
  const handleMarkRead = async (id) => {
    try {
      await notificationService.markRead(id)
      setNotifications(prev =>
        prev.map(n => (n._id === id ? { ...n, isRead: true, readAt: new Date().toISOString() } : n))
      )
      toast.success('Notification marked as read')
    } catch (err) {
      toast.error('Failed to update notification')
      console.error(err)
    }
  }

  // Mark all notifications as read
  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead()
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })))
      toast.success('All notifications marked as read')
    } catch (err) {
      toast.error('Failed to update notifications')
      console.error(err)
    }
  }

  // Delete notification
  const handleDelete = async (id, e) => {
    e.stopPropagation()
    try {
      await notificationService.delete(id)
      setNotifications(prev => prev.filter(n => n._id !== id))
      toast.success('Notification deleted')
    } catch (err) {
      toast.error('Failed to delete notification')
      console.error(err)
    }
  }

  // Handle clicking notification details - redirects to entity details
  const handleNotificationClick = async (notif) => {
    try {
      if (!notif.isRead) {
        await notificationService.markRead(notif._id)
        setNotifications(prev =>
          prev.map(n => (n._id === notif._id ? { ...n, isRead: true } : n))
        )
      }

      // Route mapping logic based on link or entities
      if (notif.link) {
        navigate(notif.link)
      } else if (notif.relatedProject) {
        navigate(`/projects/${notif.relatedProject._id || notif.relatedProject}`)
      } else {
        toast.info('No destination link for this alert.')
      }
    } catch (err) {
      console.error('Redirection error:', err)
      navigate('/dashboard')
    }
  }

  const getSeverityStyle = (severity) => {
    switch (severity) {
      case 'CRITICAL':
        return {
          bg: 'bg-red-500/10 border-red-500/20 text-red-400',
          icon: <AlertCircle className="text-red-500 shrink-0" size={18} />
        }
      case 'WARNING':
        return {
          bg: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
          icon: <AlertTriangle className="text-amber-500 shrink-0" size={18} />
        }
      case 'SUCCESS':
        return {
          bg: 'bg-green-500/10 border-green-500/20 text-green-400',
          icon: <CheckCircle2 className="text-green-500 shrink-0" size={18} />
        }
      default:
        return {
          bg: 'bg-blue-500/10 border-blue-500/20 text-blue-400',
          icon: <Info className="text-blue-500 shrink-0" size={18} />
        }
    }
  }

  const formatDateTime = (dateInput) => {
    return new Date(dateInput).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  // Filter & Search logic
  const getFilteredNotifications = () => {
    return notifications.filter(n => {
      // 1. Read/Unread Filter
      if (filter === 'unread' && n.isRead) return false
      if (filter === 'read' && !n.isRead) return false

      // 2. Search Filter
      if (searchTerm) {
        const query = searchTerm.toLowerCase()
        const matchTitle = n.title.toLowerCase().includes(query)
        const matchMsg = n.message.toLowerCase().includes(query)
        if (!matchTitle && !matchMsg) return false
      }

      return true
    })
  }

  const filteredNotifs = getFilteredNotifications()
  const unreadCount = notifications.filter(n => !n.isRead).length

  return (
    <div className="space-y-6">
      {/* Header controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Bell className="text-blue-500" /> Notifications Notification Center
          </h1>
          <p className="text-slate-400 mt-1">Review alerts, warnings, budget status warnings, and timeline risks.</p>
        </div>
        
        {unreadCount > 0 && (
          <button
            onClick={handleMarkAllRead}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-550 text-white font-bold px-4 py-2 rounded-lg text-xs transition-colors cursor-pointer self-start md:self-auto"
          >
            Mark All as Read
          </button>
        )}
      </div>

      {/* Filter and search panels */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Toggle tabs */}
        <div className="flex bg-slate-950 p-1 rounded-lg border border-slate-850 shrink-0 w-full md:w-auto">
          {['all', 'unread', 'read'].map(tab => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`flex-1 md:flex-initial px-4 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                filter === tab ? 'bg-blue-600 text-white shadow' : 'text-slate-500 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Search alerts by title or message..."
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Alerts body container */}
      {loading ? (
        <div className="flex flex-col justify-center items-center py-40 text-slate-500 text-sm">
          <Loader2 className="animate-spin text-blue-500 mb-2" size={32} />
          Loading notifications roster...
        </div>
      ) : filteredNotifs.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl py-20 text-center text-slate-500 text-sm flex flex-col items-center justify-center space-y-3">
          <FolderOpen size={48} className="text-slate-700" />
          <h3 className="text-white font-semibold">No notifications found</h3>
          <p className="text-xs text-slate-500 max-w-xs leading-normal">
            {filter === 'unread' 
              ? 'You have zero unread notifications at this time.' 
              : 'You have no alerts logged matching your query.'
            }
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNotifs.map(n => {
            const style = getSeverityStyle(n.severity)
            return (
              <div
                key={n._id}
                onClick={() => handleNotificationClick(n)}
                className={`bg-slate-900 border hover:border-slate-700 transition-all rounded-xl p-4 flex items-start gap-4 cursor-pointer relative ${
                  !n.isRead ? 'border-l-4 border-l-blue-500 border-slate-800' : 'border-slate-850'
                }`}
              >
                {/* Status Dot for unread */}
                {!n.isRead && (
                  <span className="absolute top-4 right-4 w-2 h-2 bg-blue-500 rounded-full animate-ping" />
                )}

                <div className={`p-2 rounded-lg border ${style.bg} shrink-0`}>
                  {style.icon}
                </div>

                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-white text-xs">{n.title}</h3>
                    <span className="text-[9px] font-bold tracking-wide uppercase px-2 py-0.5 rounded-full bg-slate-950 border border-slate-800 text-slate-400">
                      {n.severity}
                    </span>
                  </div>
                  
                  <p className="text-slate-300 text-xs leading-normal max-w-3xl">
                    {n.message}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1.5 text-[9px] text-slate-500 font-semibold uppercase tracking-wider">
                    <span className="font-mono">{formatDateTime(n.createdAt)}</span>
                    {n.relatedProject && (
                      <span className="flex items-center gap-1">
                        📁 Project: {n.relatedProject.name || 'View'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions column */}
                <div className="flex items-center gap-2 self-center shrink-0 pl-4 border-l border-slate-850">
                  {!n.isRead && (
                    <button
                      onClick={(e) => { e.stopPropagation(); handleMarkRead(n._id); }}
                      className="p-2 rounded-lg bg-blue-500/10 hover:bg-blue-500/25 border border-blue-500/20 text-blue-400 transition-all text-[10px] font-bold uppercase tracking-wider cursor-pointer"
                    >
                      Read
                    </button>
                  )}
                  <button
                    onClick={(e) => handleDelete(n._id, e)}
                    className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 transition-all cursor-pointer"
                    title="Delete Notification"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default NotificationsPage
