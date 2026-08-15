import api from './api'

export const expenseService = {
  getAll: (params) => api.get('/expenses', { params }),
  getById: (id) => api.get(`/expenses/${id}`),
  create: (data) => api.post('/expenses', data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  update: (id, data) => api.put(`/expenses/${id}`, data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  delete: (id) => api.delete(`/expenses/${id}`),
  getSummary: (projectId) => api.get(`/expenses/summary/${projectId}`),
}

export const reportService = {
  getAll: (params) => api.get('/reports', { params }),
  getById: (id) => api.get(`/reports/${id}`),
  create: (data) => api.post('/reports', data),
  update: (id, data) => api.put(`/reports/${id}`, data),
}

export const documentService = {
  getAll: (params) => api.get('/documents', { params }),
  upload: (formData) =>
    api.post('/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  update: (id, data) => api.put(`/documents/${id}`, data),
  delete: (id) => api.delete(`/documents/${id}`),
}

export const notificationService = {
  getAll: (params) => api.get('/notifications', { params }),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
  getUnreadCount: () => api.get('/notifications/unread-count'),
  delete: (id) => api.delete(`/notifications/${id}`),
  getProjectActivity: (projectId) => api.get(`/notifications/activity/${projectId}`),
}

export const analyticsService = {
  getDashboard: () => api.get('/analytics/dashboard'),
  getProjectStats: () => api.get('/analytics/projects'),
  getExpenseStats: (params) => api.get('/analytics/expenses', { params }),
  getAttendanceStats: (params) => api.get('/analytics/attendance', { params }),
}

export const aiService = {
  sendMessage: (data) => api.post('/ai/chat', data),
  getConversations: () => api.get('/ai/conversations'),
  getConversation: (id) => api.get(`/ai/conversations/${id}`),
  analyzeProject: (projectId) => api.post(`/ai/analyze/${projectId}`),
}

export const userService = {
  getAll: (params) => api.get('/users', { params }),
  getById: (id) => api.get(`/users/${id}`),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}/role`, data),       // role update
  toggleActive: (id) => api.patch(`/users/${id}/toggle-active`),
}
