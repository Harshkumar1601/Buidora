const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const { getAllWorkers, getWorkerById, createWorker, updateWorker, updateWorkerStatus } = require('../controllers/workerController');

// All workforce routes require authentication
router.use(protect);

// Get all workers (accessible to Admin, Project Manager, Foreman)
router.get('/', authorize('Admin', 'Project Manager', 'Foreman'), getAllWorkers);

// Create a new worker
router.post('/', authorize('Admin', 'Project Manager'), createWorker);

// Get single worker
router.get('/:id', getWorkerById);

// Update worker
router.put('/:id', authorize('Admin', 'Project Manager'), updateWorker);

// Toggle worker active/inactive status
router.patch('/:id/status', authorize('Admin', 'Project Manager'), updateWorkerStatus);

module.exports = router;
