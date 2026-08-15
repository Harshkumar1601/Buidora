const Notification = require('../models/Notification');
const Activity = require('../models/Activity');
const Task = require('../models/Task');
const Project = require('../models/Project');
const User = require('../models/User');
const { sendSuccess, sendNotFound, sendForbidden, sendValidationError } = require('../utils/apiResponse');
const { asyncHandler } = require('../middleware/errorMiddleware');
const { createNotification } = require('../utils/notificationHelper');
const mongoose = require('mongoose');

// Helper to check project access
const checkProjectAccess = async (projectId, user) => {
  if (user.role === 'Admin') return true;
  const project = await Project.findById(projectId);
  if (!project) return false;
  if (project.projectManager.toString() === user._id.toString()) return true;
  return project.assignedWorkers.some((w) => w.toString() === user._id.toString());
};

/**
 * Scan project tasks dynamically in the background to trigger task_overdue and task_upcoming notifications
 */
const runDynamicTaskAlerts = async (userId, userRole) => {
  try {
    // 1. Get projects accessible to the user
    let projectQuery = {};
    if (userRole === 'Project Manager') {
      projectQuery.projectManager = userId;
    } else if (userRole === 'Foreman' || userRole === 'Worker') {
      projectQuery.assignedWorkers = userId;
    }

    const projects = await Project.find(projectQuery).select('_id');
    const projectIds = projects.map(p => p._id);

    if (projectIds.length === 0) return;

    // 2. Fetch incomplete tasks for these projects
    const tasks = await Task.find({
      project: { $in: projectIds },
      status: { $nin: ['completed', 'cancelled'] },
      progress: { $lt: 100 }
    }).populate('project', 'name projectManager');

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const threeDaysFromNow = new Date();
    threeDaysFromNow.setDate(today.getDate() + 3);
    threeDaysFromNow.setHours(23, 59, 59, 999);

    for (const task of tasks) {
      if (!task.dueDate) continue;

      const dueDate = new Date(task.dueDate);
      const isOverdue = dueDate < today;
      const isUpcoming = dueDate >= today && dueDate <= threeDaysFromNow;

      // Overdue alert
      if (isOverdue) {
        // Notify assigned worker
        if (task.assignedTo) {
          await createNotification({
            recipient: task.assignedTo,
            title: 'Task Overdue',
            message: `Task "${task.title}" is overdue. Deadline was ${dueDate.toLocaleDateString()}.`,
            type: 'task_overdue',
            severity: 'WARNING',
            relatedProject: task.project._id,
            relatedTask: task._id,
            link: `/projects/${task.project._id}/tasks/${task._id}`
          });
        }
        // Notify project manager
        if (task.project?.projectManager) {
          await createNotification({
            recipient: task.project.projectManager,
            title: 'Overdue Task Warning',
            message: `Task "${task.title}" under project "${task.project.name}" is overdue.`,
            type: 'task_overdue',
            severity: 'WARNING',
            relatedProject: task.project._id,
            relatedTask: task._id,
            link: `/projects/${task.project._id}/tasks/${task._id}`
          });
        }
      }

      // Upcoming deadline alert
      else if (isUpcoming) {
        if (task.assignedTo) {
          await createNotification({
            recipient: task.assignedTo,
            title: 'Upcoming Task Deadline',
            message: `Task "${task.title}" is due soon on ${dueDate.toLocaleDateString()}.`,
            type: 'task_upcoming',
            severity: 'INFO',
            relatedProject: task.project._id,
            relatedTask: task._id,
            link: `/projects/${task.project._id}/tasks/${task._id}`
          });
        }
      }
    }
  } catch (err) {
    console.error('Error in dynamic task alerts scanner:', err);
  }
};

/**
 * @desc    Get user notifications
 * @route   GET /api/notifications
 * @access  Private
 */
const getNotifications = asyncHandler(async (req, res) => {
  // Run background task alerts scanner before fetching
  await runDynamicTaskAlerts(req.user._id, req.user.role);

  const { isReadFilter } = req.query; // 'unread', 'read', or all
  const query = { recipient: req.user._id };

  if (isReadFilter === 'unread') {
    query.isRead = false;
  } else if (isReadFilter === 'read') {
    query.isRead = true;
  }

  const notifications = await Notification.find(query)
    .populate('relatedProject', 'name projectCode')
    .populate('relatedTask', 'title status')
    .sort({ createdAt: -1 });

  return sendSuccess(res, 'Notifications retrieved successfully', notifications);
});

/**
 * @desc    Get unread notification count
 * @route   GET /api/notifications/unread-count
 * @access  Private
 */
const getUnreadCount = asyncHandler(async (req, res) => {
  const count = await Notification.countDocuments({
    recipient: req.user._id,
    isRead: false
  });
  return sendSuccess(res, 'Unread notification count retrieved', { count });
});

/**
 * @desc    Mark specific notification as read
 * @route   PATCH /api/notifications/:id/read
 * @access  Private
 */
const markRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOne({
    _id: req.params.id,
    recipient: req.user._id
  });

  if (!notification) {
    return sendNotFound(res, 'Notification not found or unauthorized');
  }

  notification.isRead = true;
  notification.readAt = Date.now();
  await notification.save();

  return sendSuccess(res, 'Notification marked as read', notification);
});

/**
 * @desc    Mark all user notifications as read
 * @route   PATCH /api/notifications/read-all
 * @access  Private
 */
const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { recipient: req.user._id, isRead: false },
    { $set: { isRead: true, readAt: Date.now() } }
  );

  return sendSuccess(res, 'All notifications marked as read');
});

/**
 * @desc    Delete notification
 * @route   DELETE /api/notifications/:id
 * @access  Private
 */
const deleteNotification = asyncHandler(async (req, res) => {
  const notification = await Notification.findOne({
    _id: req.params.id,
    recipient: req.user._id
  });

  if (!notification) {
    return sendNotFound(res, 'Notification not found or unauthorized');
  }

  await notification.deleteOne();
  return sendSuccess(res, 'Notification deleted successfully');
});

/**
 * @desc    Get project activity feed log
 * @route   GET /api/notifications/activity/:projectId
 * @access  Private
 */
const getProjectActivityFeed = asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  
  const hasAccess = await checkProjectAccess(projectId, req.user);
  if (!hasAccess) {
    return sendForbidden(res, 'You do not have access to this project activity feed.');
  }

  const activities = await Activity.find({ project: projectId })
    .populate('user', 'name email role profileImage workerRole')
    .sort({ createdAt: -1 })
    .limit(50);

  return sendSuccess(res, 'Project activities retrieved successfully', activities);
});

module.exports = {
  getNotifications,
  getUnreadCount,
  markRead,
  markAllRead,
  deleteNotification,
  getProjectActivityFeed
};
