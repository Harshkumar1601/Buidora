const Task = require('../models/Task');
const Project = require('../models/Project');

// Helper for sending API response
const sendResponse = (res, statusCode, success, message, data = null) => {
  res.status(statusCode).json({ success, message, data });
};

// Error helper
const sendError = (res, statusCode, message) => {
  sendResponse(res, statusCode, false, message);
};

// Check if user has explicit access to task's project
const checkProjectAccess = async (projectId, user) => {
  const project = await Project.findById(projectId);
  if (!project) return { hasAccess: false, error: 'Project not found', project: null };

  if (user.role === 'Admin') return { hasAccess: true, isFullEditor: true, isPartialEditor: false, project };

  if (user.role === 'Project Manager') {
    if (project.projectManager.toString() === user._id.toString()) {
      return { hasAccess: true, isFullEditor: true, isPartialEditor: false, project };
    }
  }

  const isAssignedWorker = project.assignedWorkers.some(id => id.toString() === user._id.toString());
  if (isAssignedWorker) {
    if (user.role === 'Foreman') {
      return { hasAccess: true, isFullEditor: false, isPartialEditor: true, project };
    }
    return { hasAccess: true, isFullEditor: false, isPartialEditor: false, project }; // Worker
  }

  return { hasAccess: false, error: 'Access denied to this project', project: null };
};

/**
 * @desc    Get tasks for a specific project
 * @route   GET /api/projects/:projectId/tasks
 * @access  Private
 */
const getTasks = async (req, res) => {
  const { projectId } = req.params;
  
  const access = await checkProjectAccess(projectId, req.user);
  if (!access.hasAccess) return sendError(res, 403, access.error);

  const { status, priority, category, assignedTo, search } = req.query;

  let query = { project: projectId };

  if (status) query.status = status;
  if (priority) query.priority = priority;
  if (category) query.category = category;
  if (assignedTo) query.assignedTo = assignedTo;

  if (search) {
    query.$or = [
      { title: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } }
    ];
  }

  const tasks = await Task.find(query)
    .populate('assignedTo', 'name email role')
    .populate('createdBy', 'name email')
    .sort({ createdAt: -1 });

  sendResponse(res, 200, true, 'Tasks retrieved successfully', tasks);
};

/**
 * @desc    Get single task
 * @route   GET /api/tasks/:id
 * @access  Private
 */
const getTaskById = async (req, res) => {
  const task = await Task.findById(req.params.id)
    .populate('assignedTo', 'name email role')
    .populate('createdBy', 'name email')
    .populate('project', 'name status');

  if (!task) return sendError(res, 404, 'Task not found');

  const access = await checkProjectAccess(task.project._id, req.user);
  if (!access.hasAccess) return sendError(res, 403, access.error);

  sendResponse(res, 200, true, 'Task retrieved successfully', task);
};

/**
 * @desc    Create a task
 * @route   POST /api/projects/:projectId/tasks
 * @access  Private (Admin, Contractor/PM, Foreman)
 */
const createTask = async (req, res) => {
  const { projectId } = req.params;
  const access = await checkProjectAccess(projectId, req.user);
  if (!access.hasAccess) return sendError(res, 403, access.error);

  if (req.user.role === 'Worker') {
    return sendError(res, 403, 'Workers cannot create tasks');
  }

  const { title, description, category, priority, status, progress, startDate, dueDate, assignedTo } = req.body;

  if (!title) return sendError(res, 400, 'Task title is required');

  if (assignedTo) {
    const isMember = access.project.assignedWorkers.some(id => id.toString() === assignedTo) || 
                     access.project.projectManager.toString() === assignedTo;
    if (!isMember) {
      return sendError(res, 400, 'Assignee must be a member of the project');
    }
  }

  const task = await Task.create({
    title,
    description,
    project: projectId,
    category,
    priority,
    status,
    progress,
    startDate,
    dueDate,
    assignedTo: assignedTo || null,
    createdBy: req.user._id,
  });

  const populatedTask = await Task.findById(task._id).populate('assignedTo', 'name email role');
  sendResponse(res, 201, true, 'Task created successfully', populatedTask);
};

/**
 * @desc    Update a task
 * @route   PUT /api/tasks/:id
 * @access  Private
 */
const updateTask = async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) return sendError(res, 404, 'Task not found');

  const access = await checkProjectAccess(task.project, req.user);
  if (!access.hasAccess) return sendError(res, 403, access.error);

  const { title, description, category, priority, status, progress, startDate, dueDate, assignedTo } = req.body;

  // Verify permissions
  const isAssignedToMe = task.assignedTo && task.assignedTo.toString() === req.user._id.toString();
  
  if (req.user.role === 'Worker') {
    if (!isAssignedToMe) return sendError(res, 403, 'You can only update tasks assigned to you');
    // Workers can only update status and progress
    if (status) task.status = status;
    if (progress !== undefined) task.progress = Number(progress);
  } else if (req.user.role === 'Foreman') {
    // Foreman can edit mostly everything in their project
    if (title) task.title = title;
    if (description !== undefined) task.description = description;
    if (category) task.category = category;
    if (priority) task.priority = priority;
    if (status) task.status = status;
    if (progress !== undefined) task.progress = Number(progress);
    if (startDate !== undefined) task.startDate = startDate;
    if (dueDate !== undefined) task.dueDate = dueDate;
    
    if (assignedTo !== undefined) {
      if (assignedTo === null || assignedTo === '') {
        task.assignedTo = null;
      } else {
        const isMember = access.project.assignedWorkers.some(id => id.toString() === assignedTo) || 
                         access.project.projectManager.toString() === assignedTo;
        if (!isMember) return sendError(res, 400, 'Assignee must be a member of the project');
        task.assignedTo = assignedTo;
      }
    }
  } else {
    // Full editors (Admin/PM)
    if (title) task.title = title;
    if (description !== undefined) task.description = description;
    if (category) task.category = category;
    if (priority) task.priority = priority;
    if (status) task.status = status;
    if (progress !== undefined) task.progress = Number(progress);
    if (startDate !== undefined) task.startDate = startDate;
    if (dueDate !== undefined) task.dueDate = dueDate;
    
    if (assignedTo !== undefined) {
      if (assignedTo === null || assignedTo === '') {
        task.assignedTo = null;
      } else {
        const isMember = access.project.assignedWorkers.some(id => id.toString() === assignedTo) || 
                         access.project.projectManager.toString() === assignedTo;
        if (!isMember) return sendError(res, 400, 'Assignee must be a member of the project');
        task.assignedTo = assignedTo;
      }
    }
  }

  await task.save(); // Using save() to trigger the pre-save hook
  
  const updatedTask = await Task.findById(task._id).populate('assignedTo', 'name email role');
  sendResponse(res, 200, true, 'Task updated successfully', updatedTask);
};

/**
 * @desc    Delete a task
 * @route   DELETE /api/tasks/:id
 * @access  Private (Admin, PM)
 */
const deleteTask = async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) return sendError(res, 404, 'Task not found');

  const access = await checkProjectAccess(task.project, req.user);
  if (!access.hasAccess) return sendError(res, 403, access.error);

  if (!access.isFullEditor) {
    return sendError(res, 403, 'Only Admins or Project Managers can delete tasks');
  }

  await task.deleteOne();
  sendResponse(res, 200, true, 'Task deleted successfully');
};

module.exports = {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask
};
