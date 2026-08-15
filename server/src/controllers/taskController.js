const Task = require('../models/Task');
const Project = require('../models/Project');
const mongoose = require('mongoose');
const { createNotification, createActivity, notifyProjectAdminsAndPMs } = require('../utils/notificationHelper');

// Helper for sending API response
const sendResponse = (res, statusCode, success, message, data = null) => {
  res.status(statusCode).json({ success, message, data });
};

// Error helper
const sendError = (res, statusCode, message) => {
  sendResponse(res, statusCode, false, message);
};

// Helper for detecting circular dependencies
const hasCircularDependency = async (taskId, dependencies, visited = new Set()) => {
  for (const depId of dependencies) {
    if (depId.toString() === taskId.toString()) {
      return true;
    }
    if (visited.has(depId.toString())) continue;
    visited.add(depId.toString());

    const depTask = await Task.findById(depId);
    if (depTask && depTask.dependencies && depTask.dependencies.length > 0) {
      const cycle = await hasCircularDependency(taskId, depTask.dependencies, visited);
      if (cycle) return true;
    }
  }
  return false;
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
    .populate('project', 'name status')
    .populate('dependencies', 'title status progress');

  if (!task) return sendError(res, 404, 'Task not found');

  // Filter out any populated dependencies that are null (e.g. if dependent task was deleted)
  if (task.dependencies) {
    task.dependencies = task.dependencies.filter(dep => dep !== null);
  }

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

  const { title, description, category, priority, status, progress, startDate, dueDate, assignedTo, dependencies } = req.body;

  if (!title) return sendError(res, 400, 'Task title is required');

  if (assignedTo) {
    const isMember = access.project.assignedWorkers.some(id => id.toString() === assignedTo) || 
                     access.project.projectManager.toString() === assignedTo;
    if (!isMember) {
      return sendError(res, 400, 'Assignee must be a member of the project');
    }
  }

  // Normalize dependencies array safely
  let depArray = [];
  if (dependencies !== undefined && dependencies !== null) {
    if (Array.isArray(dependencies)) {
      depArray = dependencies.filter(id => id && typeof id === 'string' && id.trim() !== '');
    } else if (typeof dependencies === 'string' && dependencies.trim() !== '') {
      depArray = [dependencies];
    }
  }

  if (depArray.length > 0) {
    const depTasks = await Task.find({ _id: { $in: depArray } });
    if (depTasks.length !== depArray.length) {
      return sendError(res, 400, 'One or more dependency tasks not found');
    }
    const hasCrossProject = depTasks.some(t => t.project.toString() !== projectId.toString());
    if (hasCrossProject) {
      return sendError(res, 400, 'Prerequisite tasks must belong to the same project');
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
    dependencies: depArray,
  });

  // Activity Feed Logging
  await createActivity({
    user: req.user._id,
    project: projectId,
    action: 'Task Created',
    entityType: 'Task',
    entityId: task._id,
    description: `Task "${task.title}" was created.`
  });

  // Assignee Notification
  if (task.assignedTo) {
    await createNotification({
      recipient: task.assignedTo,
      title: 'New Task Assigned',
      message: `You have been assigned the task "${task.title}".`,
      type: 'task_assigned',
      severity: 'INFO',
      relatedProject: projectId,
      relatedTask: task._id,
      link: `/projects/${projectId}/tasks/${task._id}`
    });
  }

  const populatedTask = await Task.findById(task._id)
    .populate('assignedTo', 'name email role')
    .populate('dependencies', 'title status progress');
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
  const originalAssignee = task.assignedTo ? task.assignedTo.toString() : null;
  const originalStatus = task.status;

  const access = await checkProjectAccess(task.project, req.user);
  if (!access.hasAccess) return sendError(res, 403, access.error);

  const { title, description, category, priority, status, progress, startDate, dueDate, assignedTo, dependencies } = req.body;

  // Verify permissions
  const isAssignedToMe = task.assignedTo && task.assignedTo.toString() === req.user._id.toString();
  
  if (req.user.role === 'Worker') {
    if (!isAssignedToMe) return sendError(res, 403, 'You can only update tasks assigned to you');
    if (dependencies !== undefined) {
      return sendError(res, 403, 'Workers cannot modify task dependencies');
    }
    // Workers can only update status and progress
    if (status) task.status = status;
    if (progress !== undefined) task.progress = Number(progress);
  } else {
    // Foreman or Full editors (Admin/PM)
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

    if (dependencies !== undefined) {
      let depArray = [];
      if (dependencies !== null) {
        if (Array.isArray(dependencies)) {
          depArray = dependencies.filter(id => id && typeof id === 'string' && id.trim() !== '');
        } else if (typeof dependencies === 'string' && dependencies.trim() !== '') {
          depArray = [dependencies];
        }
      }

      if (depArray.length > 0) {
        if (depArray.some(id => id.toString() === task._id.toString())) {
          return sendError(res, 400, 'A task cannot depend on itself');
        }

        const depTasks = await Task.find({ _id: { $in: depArray } });
        if (depTasks.length !== depArray.length) {
          return sendError(res, 400, 'One or more dependency tasks not found');
        }

        const hasCrossProject = depTasks.some(t => t.project.toString() !== task.project.toString());
        if (hasCrossProject) {
          return sendError(res, 400, 'Prerequisite tasks must belong to the same project');
        }

        const isCircular = await hasCircularDependency(task._id, depArray);
        if (isCircular) {
          return sendError(res, 400, 'Circular dependency detected. You cannot create a dependency loop.');
        }

        task.dependencies = depArray;
      } else {
        task.dependencies = [];
      }
    }
  }

  await task.save(); // Using save() to trigger the pre-save hook

  // 1. Activity Log
  const isCompletedNow = task.status === 'completed' || task.progress === 100;
  const wasCompletedBefore = originalStatus === 'completed';
  
  await createActivity({
    user: req.user._id,
    project: task.project,
    action: isCompletedNow && !wasCompletedBefore ? 'Task Completed' : 'Task Updated',
    entityType: 'Task',
    entityId: task._id,
    description: isCompletedNow && !wasCompletedBefore
      ? `Task "${task.title}" was completed.`
      : `Task "${task.title}" was updated.`
  });

  // 2. Notify PM & Admins on Task Completion
  if (isCompletedNow && !wasCompletedBefore) {
    const project = await Project.findById(task.project);
    if (project) {
      await notifyProjectAdminsAndPMs(
        project,
        'Task Completed',
        `Task "${task.title}" under project "${project.name}" has been completed.`,
        'task_completed',
        'SUCCESS',
        `/projects/${task.project}/tasks/${task._id}`
      );
    }
  }

  // 3. Notify new assignee if changed
  const currentAssignee = task.assignedTo ? task.assignedTo.toString() : null;
  if (currentAssignee && currentAssignee !== originalAssignee) {
    await createNotification({
      recipient: task.assignedTo,
      title: 'New Task Assigned',
      message: `You have been assigned the task "${task.title}".`,
      type: 'task_assigned',
      severity: 'INFO',
      relatedProject: task.project,
      relatedTask: task._id,
      link: `/projects/${task.project}/tasks/${task._id}`
    });
  }

  const updatedTask = await Task.findById(task._id)
    .populate('assignedTo', 'name email role')
    .populate('dependencies', 'title status progress');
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

/**
 * @desc    Get project schedule overview with tasks, stats, and health analysis
 * @route   GET /api/tasks/project/:projectId/schedule
 * @access  Private
 */
const getProjectSchedule = async (req, res) => {
  const { projectId } = req.params;
  
  const access = await checkProjectAccess(projectId, req.user);
  if (!access.hasAccess) return sendError(res, 403, access.error);

  const tasks = await Task.find({ project: projectId })
    .populate('assignedTo', 'name email role')
    .populate('dependencies', 'title status progress')
    .sort({ startDate: 1, dueDate: 1 });

  const totalTasks = tasks.length;
  if (totalTasks === 0) {
    return sendResponse(res, 200, true, 'Schedule retrieved (no tasks scheduled)', {
      tasks: [],
      stats: {
        totalTasks: 0,
        completed: 0,
        inProgress: 0,
        ready: 0,
        blocked: 0,
        overdue: 0,
        upcoming: 0,
        averageProgress: 0
      },
      health: 'ON TRACK'
    });
  }

  // Create a map of tasks by ID for quick status resolution
  const taskMap = new Map(tasks.map(t => [t._id.toString(), t]));

  // Status calculation helper
  const getTaskScheduleStatus = (task) => {
    if (task.status === 'completed' || task.progress === 100) {
      return 'COMPLETED';
    }
    if (task.status === 'cancelled') {
      return 'CANCELLED';
    }
    if (task.status === 'on_hold') {
      return 'ON_HOLD';
    }

    // Filter out null or missing dependency lookups (in case a task was deleted)
    const validDeps = (task.dependencies || []).filter(dep => dep !== null);

    if (validDeps.length > 0) {
      const incompleteDeps = validDeps.filter(dep => {
        if (dep && typeof dep === 'object') {
          return dep.status !== 'completed' && dep.progress !== 100;
        }
        const depTask = taskMap.get(dep.toString());
        return !depTask || (depTask.status !== 'completed' && depTask.progress !== 100);
      });

      if (incompleteDeps.length > 0) {
        return 'BLOCKED';
      }
    }

    if (task.status === 'in_progress') {
      return 'IN PROGRESS';
    }

    // Otherwise, if todo and all dependencies completed
    return 'READY';
  };

  // Clean dependencies and calculate derived scheduleStatus for all tasks
  const processedTasks = tasks.map(t => {
    const taskObj = t.toObject ? t.toObject({ virtuals: true }) : t;
    
    // Filter out deleted/null dependencies
    taskObj.dependencies = (taskObj.dependencies || []).filter(dep => dep !== null);
    
    // Derived schedule status
    taskObj.scheduleStatus = getTaskScheduleStatus(taskObj);
    
    return taskObj;
  });

  const completed = processedTasks.filter(t => t.scheduleStatus === 'COMPLETED').length;
  const inProgress = processedTasks.filter(t => t.scheduleStatus === 'IN PROGRESS').length;
  const ready = processedTasks.filter(t => t.scheduleStatus === 'READY').length;
  const blocked = processedTasks.filter(t => t.scheduleStatus === 'BLOCKED').length;

  const today = new Date();
  
  const overdueCount = processedTasks.filter(t => {
    const isFinished = t.scheduleStatus === 'COMPLETED' || t.status === 'cancelled';
    return !isFinished && t.dueDate && new Date(t.dueDate) < today;
  }).length;

  const nextWeek = new Date();
  nextWeek.setDate(today.getDate() + 7);
  const upcoming = processedTasks.filter(t => {
    const isFinished = t.scheduleStatus === 'COMPLETED' || t.status === 'cancelled';
    return !isFinished && t.dueDate && new Date(t.dueDate) >= today && new Date(t.dueDate) <= nextWeek;
  }).length;

  const totalProgress = processedTasks.reduce((sum, t) => sum + (t.progress || 0), 0);
  const averageProgress = Math.round(totalProgress / totalTasks);

  // Health Calculation Logic:
  // - DELAYED: If more than 20% of project tasks are overdue.
  // - AT RISK: If there are overdue tasks but they constitute <= 20% of total tasks.
  // - ON TRACK: If there are 0 overdue tasks.
  let health = 'ON TRACK';
  if (overdueCount > 0) {
    const overdueRatio = overdueCount / totalTasks;
    if (overdueRatio > 0.2) {
      health = 'DELAYED';
    } else {
      health = 'AT RISK';
    }
  }

  sendResponse(res, 200, true, 'Project schedule statistics calculated successfully', {
    tasks: processedTasks,
    stats: {
      totalTasks,
      completed,
      inProgress,
      ready,
      blocked,
      overdue: overdueCount,
      upcoming,
      averageProgress
    },
    health
  });
};

module.exports = {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
  getProjectSchedule
};
