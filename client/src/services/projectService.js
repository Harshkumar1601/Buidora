import api from './api'

export const projectService = {
  getAll: (params) => api.get('/projects', { params }),
  getStats: () => api.get('/projects/stats'),
  getById: (id) => api.get(`/projects/${id}`),
  create: (data) => api.post('/projects', data),
  update: (id, data) => api.put(`/projects/${id}`, data),
  delete: (id) => api.delete(`/projects/${id}`),
  archive: (id) => api.patch(`/projects/${id}/archive`),
  addMember: (id, data) => api.post(`/projects/${id}/members`, data),
  removeMember: (id, userId) => api.delete(`/projects/${id}/members/${userId}`),
  
  // Phase 5 Workforce & Attendance additions
  getWorkforce: (id) => api.get(`/projects/${id}/workforce`),
  addWorker: (id, workerId) => api.post(`/projects/${id}/workforce`, { workerId }),
  removeWorker: (id, workerId) => api.delete(`/projects/${id}/workforce/${workerId}`),
  getAttendanceStats: (id, date) => api.get(`/projects/${id}/attendance`, { params: { date } }),
}
