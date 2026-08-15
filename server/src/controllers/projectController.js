const mongoose = require('mongoose');
const Project = require('../models/Project');
const User = require('../models/User');
const Task = require('../models/Task');
const Expense = require('../models/Expense');
const { createNotification, createActivity, notifyProjectAdminsAndPMs } = require('../utils/notificationHelper');
const {
  sendSuccess,
  sendCreated,
  sendError,
  sendNotFound,
  sendValidationError,
  getPaginationParams,
  buildPaginatedResponse,
  sendForbidden,
} = require('../utils/apiResponse');

// Helper to check if user has access to a project
const hasProjectAccess = (project, user) => {
  if (user.role === 'Admin') return true;
  if (project.projectManager.toString() === user._id.toString()) return true;
  return project.assignedWorkers.some((w) => w.toString() === user._id.toString());
};

// =============================================================
// GET /api/projects
// =============================================================
const getProjects = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPaginationParams(req.query);
    const { status, projectType, search, includeArchived } = req.query;

    const filter = {};

    // Base RBAC filter
    if (req.user.role !== 'Admin') {
      filter.$or = [
        { projectManager: req.user._id },
        { assignedWorkers: req.user._id },
      ];
    }

    if (status && status !== 'All') filter.status = status;
    if (projectType && projectType !== 'All') filter.projectType = projectType;
    if (includeArchived !== 'true') filter.isActive = true;

    if (search) {
      const searchRegex = { $regex: search, $options: 'i' };
      // If user is admin, we don't have an existing $or, so we can just add it.
      // If user is NOT admin, we already have an $or for RBAC, so we must use $and.
      const searchCriteria = {
        $or: [
          { name: searchRegex },
          { projectCode: searchRegex },
          { clientName: searchRegex },
          { location: searchRegex },
        ],
      };
      
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, searchCriteria];
        delete filter.$or;
      } else {
        filter.$or = searchCriteria.$or;
      }
    }

    const [projects, total] = await Promise.all([
      Project.find(filter)
        .select('-assignedWorkers')
        .populate('projectManager', 'name email profileImage')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Project.countDocuments(filter),
    ]);

    return sendSuccess(
      res,
      'Projects retrieved successfully',
      buildPaginatedResponse(projects, total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

// =============================================================
// GET /api/projects/stats
// =============================================================
const getProjectStats = async (req, res, next) => {
  try {
    const filter = { isActive: true };
    if (req.user.role !== 'Admin') {
      filter.$or = [
        { projectManager: req.user._id },
        { assignedWorkers: req.user._id },
      ];
    }

    const projects = await Project.find(filter);
    const projectIds = projects.map(p => p._id);
    
    // Fetch all tasks for the filtered projects
    const tasks = await Task.find({ project: { $in: projectIds } });

    // Fetch all expenses for these projects
    const expenses = await Expense.find({ project: { $in: projectIds } });
    const totalExpenses = expenses.reduce((acc, curr) => acc + (curr.amount || 0), 0);
    const totalBudget = projects.reduce((acc, curr) => acc + (curr.budget || 0), 0);

    const stats = {
      total: projects.length,
      active: projects.filter(p => p.status === 'Active').length,
      completed: projects.filter(p => p.status === 'Completed').length,
      onHold: projects.filter(p => p.status === 'On Hold').length,
      delayed: projects.filter(p => p.status === 'Delayed').length,
      totalBudget,
      totalExpenses,
      remainingBudget: totalBudget - totalExpenses,
      budgetUtilization: totalBudget > 0 ? parseFloat(((totalExpenses / totalBudget) * 100).toFixed(2)) : 0,
      
      // Task stats
      tasksTotal: tasks.length,
      tasksTodo: tasks.filter(t => t.status === 'todo').length,
      tasksInProgress: tasks.filter(t => t.status === 'in_progress').length,
      tasksCompleted: tasks.filter(t => t.status === 'completed').length,
      tasksOverdue: tasks.filter(t => t.status !== 'completed' && t.status !== 'cancelled' && t.dueDate && new Date() > t.dueDate).length,
    };

    return sendSuccess(res, 'Project stats retrieved', stats);
  } catch (error) {
    next(error);
  }
};

// =============================================================
// GET /api/projects/:id
// =============================================================
const getProjectById = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('projectManager', 'name email role profileImage')
      .populate('assignedWorkers', 'name email role profileImage isActive');

    if (!project) return sendNotFound(res, 'Project not found');

    if (!hasProjectAccess(project, req.user)) {
      return sendForbidden(res, 'You do not have access to this project');
    }

    return sendSuccess(res, 'Project retrieved', project);
  } catch (error) {
    next(error);
  }
};

// =============================================================
// POST /api/projects
// =============================================================
const createProject = async (req, res, next) => {
  try {
    // Only Admin or Project Manager can create
    if (!['Admin', 'Project Manager'].includes(req.user.role)) {
      return sendForbidden(res, 'Only Admin or Project Manager can create projects');
    }

    const { name, clientName, clientEmail, clientPhone, projectType, budget, startDate, expectedEndDate, description, location } = req.body;

    if (!name || !clientName || budget === undefined || !startDate || !expectedEndDate) {
      return sendValidationError(res, 'Missing required project fields');
    }

    if (new Date(expectedEndDate) < new Date(startDate)) {
      return sendValidationError(res, 'Expected end date cannot be before start date');
    }

    const project = await Project.create({
      name: name.trim(),
      clientName: clientName.trim(),
      clientEmail: clientEmail ? clientEmail.trim() : undefined,
      clientPhone: clientPhone ? clientPhone.trim() : undefined,
      projectType,
      budget: Number(budget),
      startDate,
      expectedEndDate,
      description: description ? description.trim() : undefined,
      location: location ? location.trim() : undefined,
      projectManager: req.user._id, // Assign creator as manager
    });

    // Activity Log
    await createActivity({
      user: req.user._id,
      project: project._id,
      action: 'Project Created',
      entityType: 'Project',
      entityId: project._id,
      description: `Project "${project.name}" was created.`
    });

    // Notify Project Admins & PMs
    await notifyProjectAdminsAndPMs(
      project,
      'New Project Created',
      `Project "${project.name}" has been successfully created.`,
      'project_created',
      'SUCCESS',
      `/projects/${project._id}`
    );

    return sendCreated(res, 'Project created successfully', project);
  } catch (error) {
    next(error);
  }
};

// =============================================================
// PUT /api/projects/:id
// =============================================================
const updateProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return sendNotFound(res, 'Project not found');

    // RBAC: Admin or owning Project Manager can edit anything.
    // Foreman can only edit if assigned, and only status/progress.
    // Worker cannot edit.
    let isFullEditor = req.user.role === 'Admin' || (req.user.role === 'Project Manager' && project.projectManager.toString() === req.user._id.toString());
    let isPartialEditor = req.user.role === 'Foreman' && project.assignedWorkers.some(w => w.toString() === req.user._id.toString());

    if (!isFullEditor && !isPartialEditor) {
      return sendForbidden(res, 'You do not have permission to edit this project');
    }

    const {
      name, clientName, clientEmail, clientPhone, projectType, budget, startDate, expectedEndDate,
      description, location, status, progressPercentage
    } = req.body;

    if (isPartialEditor && !isFullEditor) {
      // Foreman can only update status and progress
      if (status) project.status = status;
      if (progressPercentage !== undefined) project.progressPercentage = Number(progressPercentage);
    } else {
      // Full editor
      if (name) project.name = name.trim();
      if (clientName) project.clientName = clientName.trim();
      if (clientEmail !== undefined) project.clientEmail = clientEmail ? clientEmail.trim() : undefined;
      if (clientPhone !== undefined) project.clientPhone = clientPhone ? clientPhone.trim() : undefined;
      if (projectType) project.projectType = projectType;
      if (budget !== undefined) project.budget = Number(budget);
      if (startDate) project.startDate = startDate;
      if (expectedEndDate) project.expectedEndDate = expectedEndDate;
      if (description !== undefined) project.description = description.trim();
      if (location !== undefined) project.location = location.trim();
      if (status) project.status = status;
      if (progressPercentage !== undefined) project.progressPercentage = Number(progressPercentage);
      
      if (expectedEndDate && startDate && new Date(expectedEndDate) < new Date(startDate)) {
        return sendValidationError(res, 'Expected end date cannot be before start date');
      }
    }

    if (status === 'Completed' && !project.actualEndDate) {
      project.actualEndDate = new Date();
    } else if (status !== 'Completed') {
      project.actualEndDate = null;
    }

    await project.save();
    
    // Return populated
    const updated = await Project.findById(project._id)
      .populate('projectManager', 'name email role')
      .populate('assignedWorkers', 'name email role');

    return sendSuccess(res, 'Project updated successfully', updated);
  } catch (error) {
    next(error);
  }
};

// =============================================================
// PATCH /api/projects/:id/archive
// =============================================================
const archiveProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return sendNotFound(res, 'Project not found');

    if (req.user.role !== 'Admin' && project.projectManager.toString() !== req.user._id.toString()) {
      return sendForbidden(res, 'Only the project manager or an admin can archive this project');
    }

    project.isActive = !project.isActive;
    await project.save();

    return sendSuccess(res, `Project ${project.isActive ? 'unarchived' : 'archived'} successfully`, project);
  } catch (error) {
    next(error);
  }
};

// =============================================================
// POST /api/projects/:id/members
// =============================================================
const addMember = async (req, res, next) => {
  try {
    const { userId } = req.body;
    if (!userId) return sendValidationError(res, 'User ID is required');

    const project = await Project.findById(req.params.id);
    if (!project) return sendNotFound(res, 'Project not found');

    if (req.user.role !== 'Admin' && project.projectManager.toString() !== req.user._id.toString()) {
      return sendForbidden(res, 'Only the project manager or an admin can manage members');
    }

    const user = await User.findById(userId);
    if (!user) return sendNotFound(res, 'User not found');
    if (!user.isActive) return sendValidationError(res, 'Cannot add an inactive user');

    // Check if already assigned
    if (project.assignedWorkers.includes(userId)) {
      return sendValidationError(res, 'User is already assigned to this project');
    }

    // Check if user is the project manager
    if (project.projectManager.toString() === userId) {
      return sendValidationError(res, 'Project manager is implicitly a member of the project');
    }

    project.assignedWorkers.push(userId);
    await project.save();

    const updated = await Project.findById(project._id).populate('assignedWorkers', 'name email role profileImage isActive');
    
    return sendSuccess(res, 'Member added successfully', updated.assignedWorkers);
  } catch (error) {
    next(error);
  }
};

// =============================================================
// DELETE /api/projects/:id/members/:userId
// =============================================================
const removeMember = async (req, res, next) => {
  try {
    const { id, userId } = req.params;

    const project = await Project.findById(id);
    if (!project) return sendNotFound(res, 'Project not found');

    if (req.user.role !== 'Admin' && project.projectManager.toString() !== req.user._id.toString()) {
      return sendForbidden(res, 'Only the project manager or an admin can manage members');
    }

    if (!project.assignedWorkers.includes(userId)) {
      return sendValidationError(res, 'User is not assigned to this project');
    }

    project.assignedWorkers = project.assignedWorkers.filter(w => w.toString() !== userId);
    await project.save();

    return sendSuccess(res, 'Member removed successfully');
  } catch (error) {
    next(error);
  }
};

// =============================================================
// DELETE /api/projects/:id (Hard delete - Admin only)
// =============================================================
const deleteProject = async (req, res, next) => {
  try {
    if (req.user.role !== 'Admin') {
      return sendForbidden(res, 'Only administrators can permanently delete projects');
    }

    const project = await Project.findByIdAndDelete(req.params.id);
    if (!project) return sendNotFound(res, 'Project not found');

    return sendSuccess(res, 'Project permanently deleted');
  } catch (error) {
    next(error);
  }
};
// =============================================================
// GET /api/projects/:id/workforce
// =============================================================
const getProjectWorkforce = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('assignedWorkers', 'name workerId role profileImage skills email phone');
    if (!project) return sendNotFound(res, 'Project not found');

    if (!hasProjectAccess(project, req.user)) {
      return sendForbidden(res, 'You do not have access to this project');
    }

    return sendSuccess(res, 'Project workforce retrieved', project.assignedWorkers);
  } catch (error) {
    next(error);
  }
};

// =============================================================
// POST /api/projects/:id/workforce
// =============================================================
const addProjectWorker = async (req, res, next) => {
  try {
    const { workerId } = req.body;
    if (!workerId) return sendValidationError(res, 'Worker ID is required');

    const project = await Project.findById(req.params.id);
    if (!project) return sendNotFound(res, 'Project not found');

    // Only Admin or Project Manager can add workers.
    if (!['Admin', 'Project Manager'].includes(req.user.role)) {
      return sendForbidden(res, 'Not authorized to manage project workforce');
    }

    // Verify user exists and is a worker
    const worker = await User.findById(workerId);
    if (!worker) return sendNotFound(res, 'Worker not found');
    if (worker.role !== 'Worker') {
      return sendValidationError(res, 'Only users with the Worker role can be added to the workforce');
    }

    // Check if already assigned
    if (project.assignedWorkers.includes(workerId)) {
      return sendValidationError(res, 'Worker is already assigned to this project');
    }

    project.assignedWorkers.push(workerId);
    await project.save();

    return sendSuccess(res, 'Worker added to project', project.assignedWorkers);
  } catch (error) {
    next(error);
  }
};

// =============================================================
// DELETE /api/projects/:id/workforce/:workerId
// =============================================================
const removeProjectWorker = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return sendNotFound(res, 'Project not found');

    if (!['Admin', 'Project Manager'].includes(req.user.role)) {
      return sendForbidden(res, 'Not authorized to manage project workforce');
    }

    project.assignedWorkers = project.assignedWorkers.filter(
      (w) => w.toString() !== req.params.workerId
    );

    await project.save();

    return sendSuccess(res, 'Worker removed from project', project.assignedWorkers);
  } catch (error) {
    next(error);
  }
};
module.exports = {
  getProjects,
  getProjectStats,
  getProjectById,
  createProject,
  updateProject,
  archiveProject,
  addMember,
  removeMember,
  deleteProject,
  getProjectWorkforce,
  addProjectWorker,
  removeProjectWorker
};
