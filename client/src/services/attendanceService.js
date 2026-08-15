import api from './api'

export const attendanceService = {
  // Get daily attendance across all or specific projects
  getDailyAttendance: (filters = {}) => {
    const params = new URLSearchParams()
    if (filters?.date) params.append('date', filters.date)
    if (filters?.projectId) params.append('projectId', filters.projectId)
    if (filters?.workerId) params.append('workerId', filters.workerId)
    if (filters?.status) params.append('status', filters.status)
    if (filters?.startDate) params.append('startDate', filters.startDate)
    if (filters?.endDate) params.append('endDate', filters.endDate)
    return api.get(`/attendance?${params.toString()}`)
  },

  // Get attendance history for a specific worker
  getWorkerAttendance: (workerId) => api.get(`/attendance/worker/${workerId}`),

  // Mark attendance for a single worker (Create or Update by worker+project+date)
  markAttendance: (data) => api.post('/attendance', data),

  // Bulk save attendance for entire project workforce
  bulkSaveAttendance: (data) => api.post('/attendance/bulk', data),

  // Update a specific attendance record by ID
  updateAttendance: (id, data) => api.put(`/attendance/${id}`, data),

  // Check-in
  checkIn: (id, data = {}) => api.patch(`/attendance/${id}/check-in`, data),

  // Check-out
  checkOut: (id, data = {}) => api.patch(`/attendance/${id}/check-out`, data),

  // Get today's summary stats
  getSummary: () => api.get('/attendance/summary'),
}
