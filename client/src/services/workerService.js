import api from './api'

export const workerService = {
  // Get all workers (with optional filters)
  getWorkers: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return api.get(`/workforce?${query}`)
  },
  
  // Create a new worker
  createWorker: (data) => api.post('/workforce', data),
  
  // Get a single worker by ID
  getWorkerById: (id) => api.get(`/workforce/${id}`),
}
