/**
 * ProgressBar component
 * Usage: <ProgressBar value={75} max={100} color="blue" />
 */
const colorMap = {
  blue: 'bg-blue-500',
  green: 'bg-green-500',
  amber: 'bg-amber-500',
  red: 'bg-red-500',
  purple: 'bg-purple-500',
}

const ProgressBar = ({ value = 0, max = 100, color = 'blue', showLabel = false, className = '' }) => {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100))

  // Auto-select color based on percentage if color not specified
  const getAutoColor = () => {
    if (percentage >= 100) return colorMap.green
    if (percentage >= 70) return colorMap.blue
    if (percentage >= 40) return colorMap.amber
    return colorMap.red
  }

  const barColor = color === 'auto' ? getAutoColor() : (colorMap[color] || colorMap.blue)

  return (
    <div className={`w-full ${className}`}>
      <div className="w-full bg-slate-700 rounded-full h-2 overflow-hidden">
        <div
          className={`${barColor} h-2 rounded-full transition-all duration-500 ease-out`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      {showLabel && (
        <p className="text-xs text-slate-400 mt-1 text-right">{Math.round(percentage)}%</p>
      )}
    </div>
  )
}

export default ProgressBar
