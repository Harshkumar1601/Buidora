/**
 * StatusBadge - colored pill badge for status/priority values
 * Usage: <StatusBadge status="Active" />
 */
const statusConfig = {
  // Project status
  Active: 'bg-green-500/15 text-green-400 border border-green-500/30',
  Planning: 'bg-blue-500/15 text-blue-400 border border-blue-500/30',
  'On Hold': 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
  Completed: 'bg-slate-500/15 text-slate-400 border border-slate-500/30',
  Delayed: 'bg-red-500/15 text-red-400 border border-red-500/30',
  // Task status
  Todo: 'bg-slate-500/15 text-slate-400 border border-slate-500/30',
  'In Progress': 'bg-blue-500/15 text-blue-400 border border-blue-500/30',
  Blocked: 'bg-red-500/15 text-red-400 border border-red-500/30',
  // Priority
  Low: 'bg-green-500/15 text-green-400 border border-green-500/30',
  Medium: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
  High: 'bg-orange-500/15 text-orange-400 border border-orange-500/30',
  Critical: 'bg-red-500/15 text-red-400 border border-red-500/30',
  // Worker status
  'On Leave': 'bg-purple-500/15 text-purple-400 border border-purple-500/30',
  Inactive: 'bg-slate-500/15 text-slate-400 border border-slate-500/30',
  // Attendance
  Present: 'bg-green-500/15 text-green-400 border border-green-500/30',
  Absent: 'bg-red-500/15 text-red-400 border border-red-500/30',
  'Half Day': 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
  Leave: 'bg-purple-500/15 text-purple-400 border border-purple-500/30',
}

const StatusBadge = ({ status, className = '' }) => {
  const styles = statusConfig[status] || 'bg-slate-500/15 text-slate-400 border border-slate-500/30'
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${styles} ${className}`}
    >
      {status}
    </span>
  )
}

export default StatusBadge
