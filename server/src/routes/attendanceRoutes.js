const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getDailyAttendance,
  getWorkerAttendance,
  markAttendance,
  checkInWorker,
  checkOutWorker
} = require('../controllers/attendanceController');

// All attendance routes require authentication
router.use(protect);

// Get daily attendance across all or specific projects
// Accessible to Admin, Project Manager, Foreman, Contractor
router.get('/', authorize('Admin', 'Project Manager', 'Foreman', 'Contractor'), getDailyAttendance);

// Get attendance for a specific worker (Workers can view their own)
router.get('/worker/:workerId', getWorkerAttendance);

// Mark attendance (Create or Update)
// Accessible to Admin, Project Manager, Foreman, Contractor
router.post('/', authorize('Admin', 'Project Manager', 'Foreman', 'Contractor'), markAttendance);

// Check-in
router.patch('/:id/check-in', authorize('Admin', 'Project Manager', 'Foreman', 'Contractor'), checkInWorker);

// Check-out
router.patch('/:id/check-out', authorize('Admin', 'Project Manager', 'Foreman', 'Contractor'), checkOutWorker);

module.exports = router;
