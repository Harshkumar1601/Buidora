import api from './api'

export const workerService = {
  // Get all workers (with optional filters)
  getWorkers: (params = {}) => {
    // Remove empty params to avoid cluttering the query string
    const filtered = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined));
    const query = new URLSearchParams(filtered).toString();
    return api.get(`/workforce?${query}`)
  },
  
  // Create a new worker
  createWorker: (data) => api.post('/workforce', data),
  
  // Get a single worker by ID
  getWorkerById: (id) => api.get(`/workforce/${id}`),
  
  // Update an existing worker
  updateWorker: (id, data) => api.put(`/workforce/${id}`, data),
  
  // Toggle worker active/inactive
  updateWorkerStatus: (id, status) => api.patch(`/workforce/${id}/status`, { status }),
}
