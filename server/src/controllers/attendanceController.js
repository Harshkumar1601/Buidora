const Attendance = require('../models/Attendance');
const User = require('../models/User');
const Project = require('../models/Project');
const Task = require('../models/Task');
const { sendSuccess, sendError, sendNotFound, sendValidationError, sendForbidden } = require('../utils/apiResponse');
const { createNotification, createActivity, notifyProjectAdminsAndPMs } = require('../utils/notificationHelper');
const { asyncHandler } = require('../middleware/errorMiddleware');
const mongoose = require('mongoose');

// Helper to calculate wage based on status
const calculateWage = (dailyWage, status, overtime = 0) => {
  let multiplier = 0;
  if (status === 'Present') multiplier = 1;
  else if (status === 'Half Day') multiplier = 0.5;
  // Absent and Leave = 0
  return parseFloat(((dailyWage * multiplier) + (overtime * (dailyWage / 8))).toFixed(2));
};

/**
 * @desc    Get daily attendance with filters
 * @route   GET /api/attendance
 * @access  Private
 */
const getDailyAttendance = asyncHandler(async (req, res) => {
  const { date, projectId, workerId, status, startDate, endDate } = req.query;
  
  const query = {};

  if (date) {
    const targetDate = new Date(date);
    targetDate.setUTCHours(0, 0, 0, 0);
    query.date = targetDate;
  } else if (startDate || endDate) {
    query.date = {};
    if (startDate) {
      const start = new Date(startDate);
      start.setUTCHours(0, 0, 0, 0);
      query.date.$gte = start;
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setUTCHours(23, 59, 59, 999);
      query.date.$lte = end;
    }
  }

  if (projectId) query.project = projectId;
  if (workerId) query.worker = workerId;
  if (status) query.status = status;

  const records = await Attendance.find(query)
    .populate('worker', 'name workerId role workerRole profileImage skills dailyWage phone')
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
  
  if (req.user.role === 'Worker' && req.user._id.toString() !== workerId) {
    return sendForbidden(res, 'You can only view your own attendance records');
  }

  const records = await Attendance.find({ worker: workerId })
    .populate('project', 'name projectCode')
    .sort({ date: -1 });

  const stats = {
    totalWorkingDays: records.length,
    present: 0,
    absent: 0,
    halfDay: 0,
    leave: 0,
    holiday: 0,
    attendancePercentage: 0,
    totalEarnings: 0,
    totalOvertime: 0
  };

  records.forEach(record => {
    if (record.status === 'Present') stats.present++;
    else if (record.status === 'Absent') stats.absent++;
    else if (record.status === 'Half Day') stats.halfDay++;
    else if (record.status === 'Leave') stats.leave++;
    else if (record.status === 'Holiday') stats.holiday++;
    stats.totalEarnings += record.calculatedWage || 0;
    stats.totalOvertime += record.overtime || 0;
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

  const targetDate = date ? new Date(date) : new Date();
  targetDate.setUTCHours(0, 0, 0, 0);

  const records = await Attendance.find({
    project: projectId,
    date: targetDate
  }).populate('worker', 'name workerId profileImage skills dailyWage');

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
 * @desc    Mark attendance (Create or Update by worker+project+date)
 * @route   POST /api/attendance
 * @access  Private
 */
const markAttendance = asyncHandler(async (req, res) => {
  const { worker, project, date, status, checkIn, checkOut, notes, overtime } = req.body;

  if (!worker || !project || !date || !status) {
    return sendValidationError(res, 'Worker, project, date, and status are required');
  }

  const targetDate = new Date(date);
  targetDate.setUTCHours(0, 0, 0, 0);

  const proj = await Project.findById(project);
  if (!proj) return sendNotFound(res, 'Project not found');
  
  if (!proj.assignedWorkers.map(id => id.toString()).includes(worker)) {
    return sendValidationError(res, 'Worker is not assigned to this project');
  }

  // Get worker to calculate wage
  const workerUser = await User.findById(worker).select('dailyWage');
  const dailyWage = workerUser?.dailyWage || 0;
  const overtimeHours = Number(overtime) || 0;
  const calculatedWage = calculateWage(dailyWage, status, overtimeHours);

  // Check for existing record
  let attendance = await Attendance.findOne({ worker, project, date: targetDate });

  if (attendance) {
    // Update existing
    attendance.status = status;
    if (checkIn !== undefined) attendance.checkIn = checkIn;
    if (checkOut !== undefined) attendance.checkOut = checkOut;
    if (notes !== undefined) attendance.notes = notes;
    attendance.overtime = overtimeHours;
    attendance.calculatedWage = calculatedWage;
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
      overtime: overtimeHours,
      calculatedWage,
      recordedBy: req.user._id
    });
  }

  if (attendance.checkIn && attendance.checkOut) {
    if (new Date(attendance.checkOut) <= new Date(attendance.checkIn)) {
      return sendValidationError(res, 'Check-out time must be after check-in time');
    }
  }

  await attendance.save();
  await attendance.populate('worker', 'name workerId dailyWage workerRole');

  // Activity Log
  await createActivity({
    user: req.user._id,
    project: project,
    action: 'Attendance Recorded',
    entityType: 'Attendance',
    entityId: attendance._id,
    description: `Attendance recorded for worker "${attendance.worker.name}" as ${status}.`
  });

  // Absent alert
  if (status === 'Absent') {
    const targetProj = await Project.findById(project);
    if (targetProj) {
      await notifyProjectAdminsAndPMs(
        targetProj,
        'Worker Absent Alert',
        `Worker "${attendance.worker.name}" was marked Absent for project "${targetProj.name}" on ${targetDate.toLocaleDateString()}.`,
        'attendance_alert',
        'WARNING',
        `/projects/${targetProj._id}/attendance`
      );
    }
  }
  
  return sendSuccess(res, 'Attendance marked successfully', attendance);
});

/**
 * @desc    Bulk save attendance for multiple workers at once
 * @route   POST /api/attendance/bulk
 * @access  Private
 */
const bulkMarkAttendance = asyncHandler(async (req, res) => {
  const { project, date, records } = req.body;

  if (!project || !date || !Array.isArray(records) || records.length === 0) {
    return sendValidationError(res, 'Project, date, and records array are required');
  }

  const targetDate = new Date(date);
  targetDate.setUTCHours(0, 0, 0, 0);

  const proj = await Project.findById(project);
  if (!proj) return sendNotFound(res, 'Project not found');

  const results = [];
  const errors = [];

  for (const record of records) {
    const { workerId, status, overtime, notes } = record;
    if (!workerId || !status) continue;

    try {
      const workerUser = await User.findById(workerId).select('dailyWage');
      const dailyWage = workerUser?.dailyWage || 0;
      const overtimeHours = Number(overtime) || 0;
      const calculatedWage = calculateWage(dailyWage, status, overtimeHours);

      const existing = await Attendance.findOne({ worker: workerId, project, date: targetDate });
      if (existing) {
        existing.status = status;
        existing.overtime = overtimeHours;
        existing.calculatedWage = calculatedWage;
        if (notes !== undefined) existing.notes = notes;
        existing.recordedBy = req.user._id;
        await existing.save();
        results.push(existing);
      } else {
        const att = await Attendance.create({
          worker: workerId,
          project,
          date: targetDate,
          status,
          overtime: overtimeHours,
          calculatedWage,
          notes,
          recordedBy: req.user._id
        });
        results.push(att);
      }
    } catch (err) {
      errors.push({ workerId, error: err.message });
    }
  }

  return sendSuccess(res, `Attendance saved for ${results.length} worker(s)`, { saved: results.length, errors });
});

/**
 * @desc    Update a specific attendance record by ID
 * @route   PUT /api/attendance/:id
 * @access  Private
 */
const updateAttendance = asyncHandler(async (req, res) => {
  const attendance = await Attendance.findById(req.params.id);
  if (!attendance) return sendNotFound(res, 'Attendance record not found');

  const { status, checkIn, checkOut, notes, overtime } = req.body;

  if (status) attendance.status = status;
  if (checkIn !== undefined) attendance.checkIn = checkIn;
  if (checkOut !== undefined) attendance.checkOut = checkOut;
  if (notes !== undefined) attendance.notes = notes;
  if (overtime !== undefined) attendance.overtime = Number(overtime);

  // Recalculate wage
  const workerUser = await User.findById(attendance.worker).select('dailyWage');
  const dailyWage = workerUser?.dailyWage || 0;
  attendance.calculatedWage = calculateWage(dailyWage, attendance.status, attendance.overtime);
  attendance.recordedBy = req.user._id;

  if (attendance.checkIn && attendance.checkOut) {
    if (new Date(attendance.checkOut) <= new Date(attendance.checkIn)) {
      return sendValidationError(res, 'Check-out time must be after check-in time');
    }
  }

  await attendance.save();
  await attendance.populate('worker', 'name workerId dailyWage workerRole');

  return sendSuccess(res, 'Attendance updated successfully', attendance);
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
  attendance.status = 'Present';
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

/**
 * @desc    Get summary statistics (for dashboard)
 * @route   GET /api/attendance/summary
 * @access  Private
 */
const getAttendanceSummary = asyncHandler(async (req, res) => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const filter = { date: today };
  if (req.user.role !== 'Admin') {
    const accessibleProjects = await Project.find({
      $or: [{ projectManager: req.user._id }, { assignedWorkers: req.user._id }]
    }).select('_id');
    filter.project = { $in: accessibleProjects.map(p => p._id) };
  }

  const records = await Attendance.find(filter);
  const summary = {
    totalRecorded: records.length,
    present: records.filter(r => r.status === 'Present').length,
    absent: records.filter(r => r.status === 'Absent').length,
    halfDay: records.filter(r => r.status === 'Half Day').length,
    onLeave: records.filter(r => r.status === 'Leave').length,
  };

  return sendSuccess(res, 'Attendance summary retrieved', summary);
});

module.exports = {
  getDailyAttendance,
  getWorkerAttendance,
  getProjectAttendanceStats,
  markAttendance,
  bulkMarkAttendance,
  updateAttendance,
  checkInWorker,
  checkOutWorker,
  getAttendanceSummary
};
