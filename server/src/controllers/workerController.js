const User = require('../models/User');
const { sendSuccess, sendError, sendNotFound } = require('../utils/apiResponse');
const { asyncHandler } = require('../middleware/errorMiddleware');
const Project = require('../models/Project');

/**
 * @desc    Create a new worker
 * @route   POST /api/workforce
 * @access  Private (Admin, Project Manager, Contractor)
 */
const createWorker = asyncHandler(async (req, res) => {
  const { name, email, phone, role, skills, joiningDate, status } = req.body;

  if (!name || !email) {
    return sendError(res, 'Name and email are required', 400);
  }

  const existing = await User.findOne({ email: email.toLowerCase().trim() });
  if (existing) {
    return sendError(res, 'A user with this email already exists', 409);
  }

  // Default password for manually created workers
  const password = 'Buildora@123';

  const worker = await User.create({
    name: name.trim(),
    email: email.toLowerCase().trim(),
    phone: phone ? phone.trim() : undefined,
    password,
    role: role || 'Worker',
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
  const { search, skill, status, role } = req.query;

  // Base query: either explicitly asking for a role, or just 'Worker' by default
  const query = { role: role || 'Worker' };

  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { workerId: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  if (skill) {
    query.skills = { $in: [skill] };
  }

  if (status) {
    query.isActive = status === 'Active';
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

  return sendSuccess(res, 'Worker retrieved successfully', {
    ...worker.toObject(),
    assignedProjects,
  });
});

module.exports = {
  getAllWorkers,
  getWorkerById,
  createWorker,
};
