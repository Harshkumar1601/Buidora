import api from './api';

export const taskService = {
  // Get all tasks for a project
  getProjectTasks: (projectId, params = {}) => {
    return api.get(`/projects/${projectId}/tasks`, { params });
  },

  // Get project schedule stats and Gantt chart tasks
  getProjectSchedule: (projectId) => {
    return api.get(`/tasks/project/${projectId}/schedule`);
  },

  // Get single task by ID
  getById: (id) => {
    return api.get(`/tasks/${id}`);
  },

  // Create task for a project
  create: (projectId, data) => {
    return api.post(`/projects/${projectId}/tasks`, data);
  },

  // Update full task
  update: (id, data) => {
    return api.put(`/tasks/${id}`, data);
  },

  // Partial updates (using PATCH per user request but mapped to update in backend)
  updateStatus: (id, status) => {
    return api.patch(`/tasks/${id}/status`, { status });
  },

  updateProgress: (id, progressPercentage) => {
    // using progress as the backend field name
    return api.patch(`/tasks/${id}/progress`, { progress: progressPercentage });
  },

  updateAssignee: (id, assignedTo) => {
    return api.patch(`/tasks/${id}/assign`, { assignedTo });
  },

  // Delete task
  delete: (id) => {
    return api.delete(`/tasks/${id}`);
  },
};
