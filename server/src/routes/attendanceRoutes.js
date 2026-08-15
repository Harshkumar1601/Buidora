const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getDailyAttendance,
  getWorkerAttendance,
  markAttendance,
  bulkMarkAttendance,
  updateAttendance,
  checkInWorker,
  checkOutWorker,
  getAttendanceSummary
} = require('../controllers/attendanceController');

// All attendance routes require authentication
router.use(protect);

// Summary (dashboard stats for today)
router.get('/summary', authorize('Admin', 'Project Manager', 'Foreman'), getAttendanceSummary);

// Get daily attendance across all or specific projects
router.get('/', authorize('Admin', 'Project Manager', 'Foreman'), getDailyAttendance);

// Get attendance for a specific worker (Workers can view their own)
router.get('/worker/:workerId', getWorkerAttendance);

// Mark attendance (Create or Update by worker+project+date)
router.post('/', authorize('Admin', 'Project Manager', 'Foreman'), markAttendance);

// Bulk save attendance for entire project workforce
router.post('/bulk', authorize('Admin', 'Project Manager', 'Foreman'), bulkMarkAttendance);

// Update a specific attendance record by ID
router.put('/:id', authorize('Admin', 'Project Manager', 'Foreman'), updateAttendance);

// Check-in
router.patch('/:id/check-in', authorize('Admin', 'Project Manager', 'Foreman'), checkInWorker);

// Check-out
router.patch('/:id/check-out', authorize('Admin', 'Project Manager', 'Foreman'), checkOutWorker);

module.exports = router;
