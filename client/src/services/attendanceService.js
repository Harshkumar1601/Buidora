import api from './api'

export const attendanceService = {
  // Get daily attendance across all or specific projects
  getDailyAttendance: (filters) => {
    const params = new URLSearchParams()
    if (filters?.date) params.append('date', filters.date)
    if (filters?.projectId) params.append('projectId', filters.projectId)
    if (filters?.workerId) params.append('workerId', filters.workerId)
    if (filters?.status) params.append('status', filters.status)
    
    return api.get(`/attendance?${params.toString()}`)
  },

  // Get attendance history for a specific worker
  getWorkerAttendance: (workerId) => api.get(`/attendance/worker/${workerId}`),

  // Mark attendance (Create or Update)
  markAttendance: (data) => api.post('/attendance', data),

  // Check-in
  checkIn: (id, data = {}) => api.patch(`/attendance/${id}/check-in`, data),

  // Check-out
  checkOut: (id, data = {}) => api.patch(`/attendance/${id}/check-out`, data),
}
