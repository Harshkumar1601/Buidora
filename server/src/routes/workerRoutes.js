const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const { getAllWorkers, getWorkerById, createWorker } = require('../controllers/workerController');

// All workforce routes require authentication
router.use(protect);

// Get all workers (accessible to Admin, Project Manager, Foreman, Contractor)
router.get('/', authorize('Admin', 'Project Manager', 'Foreman', 'Contractor'), getAllWorkers);

// Create a new worker
router.post('/', authorize('Admin', 'Project Manager', 'Contractor'), createWorker);

// Get single worker
router.get('/:id', getWorkerById);

module.exports = router;
