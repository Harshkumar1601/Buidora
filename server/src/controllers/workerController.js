const User = require('../models/User');
const { sendSuccess, sendError, sendNotFound } = require('../utils/apiResponse');
const { asyncHandler } = require('../middleware/errorMiddleware');
const Project = require('../models/Project');
const Task = require('../models/Task');

/**
 * @desc    Create a new worker
 * @route   POST /api/workforce
 * @access  Private (Admin, Project Manager, Contractor)
 */
const createWorker = asyncHandler(async (req, res) => {
  const { name, email, phone, role, skills, joiningDate, status, dailyWage, workerRole, address, notes, emergencyContact } = req.body;

  if (!name) {
    return sendError(res, 'Name is required', 400);
  }

  let finalEmail = email ? email.toLowerCase().trim() : undefined;
  if (finalEmail) {
    const existing = await User.findOne({ email: finalEmail });
    if (existing) {
      return sendError(res, 'A user with this email already exists', 409);
    }
  }

  // Default password for manually created workers
  const password = 'Buildora@123';

  const worker = await User.create({
    name: name.trim(),
    email: finalEmail,
    phone: phone ? phone.trim() : undefined,
    password,
    role: role || 'Worker',
    workerRole: workerRole ? workerRole.trim() : undefined,
    dailyWage: Number(dailyWage) || 0,
    address: address ? address.trim() : undefined,
    notes: notes ? notes.trim() : undefined,
    emergencyContact,
    skills: Array.isArray(skills) ? skills : (skills ? skills.split(',').map(s => s.trim()) : []),
    joiningDate: joiningDate || Date.now(),
    isActive: status === 'Active' || status === true || status === undefined,
  });

  // Convert to object and omit password
  const workerObj = worker.toObject();
  delete workerObj.password;
  workerObj.assignedProjectsCount = 0;

  return sendSuccess(res, 'Worker created successfully', workerObj, 201);
});

/**
 * @desc    Get all workers
 * @route   GET /api/workforce
 * @access  Private
 */
const getAllWorkers = asyncHandler(async (req, res) => {
  const { search, skill, status, role, workerRole } = req.query;

  // Base query: either explicitly asking for a role, or just 'Worker' by default
  const query = { role: role || 'Worker' };

  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { workerId: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
    ];
  }

  if (skill) {
    query.skills = { $in: [skill] };
  }

  if (status) {
    query.isActive = status === 'Active';
  }

  if (workerRole) {
    query.workerRole = workerRole;
  }

  const workers = await User.find(query)
    .select('-password -__v')
    .sort({ name: 1 });

  // For each worker, count assigned projects
  // In a real large app, this could be an aggregation pipeline, but simple Promise.all is fine for now
  const workersWithProjects = await Promise.all(
    workers.map(async (worker) => {
      const projectsCount = await Project.countDocuments({ assignedWorkers: worker._id });
      const wObj = worker.toObject();
      wObj.assignedProjectsCount = projectsCount;
      return wObj;
    })
  );

  return sendSuccess(res, 'Workers retrieved successfully', workersWithProjects);
});

/**
 * @desc    Get single worker by ID
 * @route   GET /api/workforce/:id
 * @access  Private
 */
const getWorkerById = asyncHandler(async (req, res) => {
  const worker = await User.findById(req.params.id).select('-password -__v');

  if (!worker) {
    return sendNotFound(res, 'Worker not found');
  }

  // Get projects assigned to this worker
  const assignedProjects = await Project.find({ assignedWorkers: worker._id })
    .select('name projectCode status expectedEndDate')
    .sort({ createdAt: -1 });

  // Get tasks assigned to this worker
  const assignedTasks = await Task.find({ assignedTo: worker._id })
    .select('title status priority project dueDate')
    .populate('project', 'name')
    .sort({ dueDate: 1 })
    .limit(10);

  return sendSuccess(res, 'Worker retrieved successfully', {
    ...worker.toObject(),
    assignedProjects,
    assignedTasks,
  });
});

/**
 * @desc    Update an existing worker
 * @route   PUT /api/workforce/:id
 * @access  Private (Admin, Project Manager, Contractor)
 */
const updateWorker = asyncHandler(async (req, res) => {
  const worker = await User.findById(req.params.id);
  if (!worker) return sendNotFound(res, 'Worker not found');

  const { name, email, phone, role, skills, joiningDate, status, dailyWage, workerRole, address, notes, emergencyContact } = req.body;

  if (email && email.toLowerCase().trim() !== worker.email) {
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return sendError(res, 'A user with this email already exists', 409);
    }
    worker.email = email.toLowerCase().trim();
  } else if (!email) {
    worker.email = undefined;
  }

  if (name) worker.name = name.trim();
  if (phone !== undefined) worker.phone = phone ? phone.trim() : undefined;
  if (role) worker.role = role;
  if (workerRole !== undefined) worker.workerRole = workerRole ? workerRole.trim() : undefined;
  if (dailyWage !== undefined) worker.dailyWage = Number(dailyWage);
  if (address !== undefined) worker.address = address ? address.trim() : undefined;
  if (notes !== undefined) worker.notes = notes ? notes.trim() : undefined;
  if (emergencyContact !== undefined) worker.emergencyContact = emergencyContact;
  if (joiningDate) worker.joiningDate = joiningDate;
  if (status !== undefined) worker.isActive = status === 'Active' || status === true;

  if (skills !== undefined) {
    worker.skills = Array.isArray(skills) ? skills : (skills ? skills.split(',').map(s => s.trim()) : []);
  }

  await worker.save();
  const workerObj = worker.toObject();
  delete workerObj.password;
  
  workerObj.assignedProjectsCount = await Project.countDocuments({ assignedWorkers: worker._id });

  return sendSuccess(res, 'Worker updated successfully', workerObj);
});

/**
 * @desc    Update worker status
 * @route   PATCH /api/workforce/:id/status
 * @access  Private (Admin, Project Manager)
 */
const updateWorkerStatus = asyncHandler(async (req, res) => {
  const worker = await User.findById(req.params.id);
  if (!worker) return sendNotFound(res, 'Worker not found');

  const { status } = req.body;
  if (status === undefined) return sendError(res, 'Status is required', 400);

  worker.isActive = status === 'Active' || status === true;
  await worker.save();

  return sendSuccess(res, `Worker ${worker.isActive ? 'activated' : 'deactivated'} successfully`, { isActive: worker.isActive });
});

module.exports = {
  getAllWorkers,
  getWorkerById,
  createWorker,
  updateWorker,
  updateWorkerStatus
};
