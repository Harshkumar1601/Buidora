const Attendance = require('../models/Attendance');
const User = require('../models/User');
const Project = require('../models/Project');
const { sendSuccess, sendError, sendNotFound, sendValidationError, sendForbidden } = require('../utils/apiResponse');
const { asyncHandler } = require('../middleware/errorMiddleware');
const mongoose = require('mongoose');

/**
 * @desc    Get daily attendance with filters
 * @route   GET /api/attendance
 * @access  Private
 */
const getDailyAttendance = asyncHandler(async (req, res) => {
  const { date, projectId, workerId, status } = req.query;
  
  const query = {};

  if (date) {
    // Exact date match (ensure it's normalized to midnight)
    const targetDate = new Date(date);
    targetDate.setUTCHours(0, 0, 0, 0);
    query.date = targetDate;
  }

  if (projectId) query.project = projectId;
  if (workerId) query.worker = workerId;
  if (status) query.status = status;

  const records = await Attendance.find(query)
    .populate('worker', 'name workerId role profileImage skills')
    .populate('project', 'name projectCode')
    .sort({ date: -1, createdAt: -1 });

  return sendSuccess(res, 'Attendance retrieved successfully', records);
});

/**
 * @desc    Get attendance for a specific worker
 * @route   GET /api/attendance/worker/:workerId
 * @access  Private
 */
const getWorkerAttendance = asyncHandler(async (req, res) => {
  const { workerId } = req.params;
  
  // Authorization: workers can only view their own attendance unless they have higher privileges
  if (req.user.role === 'Worker' && req.user._id.toString() !== workerId) {
    return sendForbidden(res, 'You can only view your own attendance records');
  }

  const records = await Attendance.find({ worker: workerId })
    .populate('project', 'name projectCode')
    .sort({ date: -1 });

  // Calculate statistics
  const stats = {
    totalWorkingDays: records.length,
    present: 0,
    absent: 0,
    halfDay: 0,
    leave: 0,
    holiday: 0,
    attendancePercentage: 0
  };

  records.forEach(record => {
    if (record.status === 'Present') stats.present++;
    else if (record.status === 'Absent') stats.absent++;
    else if (record.status === 'Half Day') stats.halfDay++;
    else if (record.status === 'Leave') stats.leave++;
    else if (record.status === 'Holiday') stats.holiday++;
  });

  const workableDays = stats.totalWorkingDays - stats.holiday - stats.leave;
  if (workableDays > 0) {
    stats.attendancePercentage = Math.round(((stats.present + (stats.halfDay * 0.5)) / workableDays) * 100);
  }

  return sendSuccess(res, 'Worker attendance retrieved successfully', { records, stats });
});

/**
 * @desc    Get attendance for a specific project
 * @route   GET /api/projects/:projectId/attendance
 * @access  Private
 */
const getProjectAttendanceStats = asyncHandler(async (req, res) => {
  const projectId = req.params.projectId || req.params.id;
  const { date } = req.query;

  const project = await Project.findById(projectId);
  if (!project) {
    return sendNotFound(res, 'Project not found');
  }

  // Find attendance for the project on a specific date (default to today)
  const targetDate = date ? new Date(date) : new Date();
  targetDate.setUTCHours(0, 0, 0, 0);

  const records = await Attendance.find({
    project: projectId,
    date: targetDate
  }).populate('worker', 'name workerId profileImage skills');

  // Compute stats
  const totalWorkers = project.assignedWorkers.length;
  const stats = {
    totalWorkers,
    presentToday: 0,
    absentToday: 0,
    onLeave: 0,
    halfDay: 0,
    attendancePercentage: 0
  };

  records.forEach(record => {
    if (record.status === 'Present') stats.presentToday++;
    else if (record.status === 'Absent') stats.absentToday++;
    else if (record.status === 'Leave') stats.onLeave++;
    else if (record.status === 'Half Day') stats.halfDay++;
  });

  if (totalWorkers > 0) {
    stats.attendancePercentage = Math.round(((stats.presentToday + (stats.halfDay * 0.5)) / totalWorkers) * 100);
  }

  return sendSuccess(res, 'Project attendance stats retrieved successfully', { records, stats });
});

/**
 * @desc    Mark attendance (Create or Update)
 * @route   POST /api/attendance
 * @access  Private
 */
const markAttendance = asyncHandler(async (req, res) => {
  const { worker, project, date, status, checkIn, checkOut, notes } = req.body;

  if (!worker || !project || !date || !status) {
    return sendValidationError(res, 'Worker, project, date, and status are required');
  }

  const targetDate = new Date(date);
  targetDate.setUTCHours(0, 0, 0, 0);

  // Check if worker belongs to project
  const proj = await Project.findById(project);
  if (!proj) return sendNotFound(res, 'Project not found');
  
  if (!proj.assignedWorkers.includes(worker)) {
    return sendValidationError(res, 'Worker is not assigned to this project');
  }

  // Check for existing record
  let attendance = await Attendance.findOne({
    worker,
    project,
    date: targetDate
  });

  if (attendance) {
    // Update existing
    attendance.status = status;
    if (checkIn !== undefined) attendance.checkIn = checkIn;
    if (checkOut !== undefined) attendance.checkOut = checkOut;
    if (notes !== undefined) attendance.notes = notes;
    attendance.recordedBy = req.user._id;
  } else {
    // Create new
    attendance = new Attendance({
      worker,
      project,
      date: targetDate,
      status,
      checkIn,
      checkOut,
      notes,
      recordedBy: req.user._id
    });
  }

  // Validate check-out is after check-in
  if (attendance.checkIn && attendance.checkOut) {
    if (new Date(attendance.checkOut) <= new Date(attendance.checkIn)) {
      return sendValidationError(res, 'Check-out time must be after check-in time');
    }
  }

  await attendance.save();

  // Populate references before sending back
  await attendance.populate('worker', 'name workerId');
  
  return sendSuccess(res, 'Attendance marked successfully', attendance, attendance.isNew ? 201 : 200);
});

/**
 * @desc    Check-in worker
 * @route   PATCH /api/attendance/:id/check-in
 * @access  Private
 */
const checkInWorker = asyncHandler(async (req, res) => {
  const attendance = await Attendance.findById(req.params.id);
  if (!attendance) return sendNotFound(res, 'Attendance record not found');
  
  if (attendance.checkIn) {
    return sendValidationError(res, 'Worker is already checked in for this record');
  }

  attendance.checkIn = req.body.checkIn || new Date();
  attendance.status = 'Present'; // Implicitly present if checking in
  attendance.recordedBy = req.user._id;

  await attendance.save();
  await attendance.populate('worker', 'name workerId');

  return sendSuccess(res, 'Checked in successfully', attendance);
});

/**
 * @desc    Check-out worker
 * @route   PATCH /api/attendance/:id/check-out
 * @access  Private
 */
const checkOutWorker = asyncHandler(async (req, res) => {
  const attendance = await Attendance.findById(req.params.id);
  if (!attendance) return sendNotFound(res, 'Attendance record not found');

  if (!attendance.checkIn) {
    return sendValidationError(res, 'Cannot check out before checking in');
  }

  if (attendance.checkOut) {
    return sendValidationError(res, 'Worker is already checked out for this record');
  }

  const checkOutTime = req.body.checkOut ? new Date(req.body.checkOut) : new Date();

  if (checkOutTime <= new Date(attendance.checkIn)) {
    return sendValidationError(res, 'Check-out time must be after check-in time');
  }

  attendance.checkOut = checkOutTime;
  attendance.recordedBy = req.user._id;

  await attendance.save();
  await attendance.populate('worker', 'name workerId');

  return sendSuccess(res, 'Checked out successfully', attendance);
});

module.exports = {
  getDailyAttendance,
  getWorkerAttendance,
  getProjectAttendanceStats,
  markAttendance,
  checkInWorker,
  checkOutWorker
};
