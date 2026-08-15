const Notification = require('../models/Notification');
const Activity = require('../models/Activity');
const User = require('../models/User');

/**
 * Helper to generate a notification on the backend
 * Implements deduplication to prevent spamming the recipient
 */
const createNotification = async ({ recipient, title, message, type, relatedProject, relatedTask, severity = 'INFO', link = null }) => {
  try {
    // 1. Uniqueness check for deduplication (last 24 hours)
    const checkDuplicate = await Notification.findOne({
      recipient,
      type,
      relatedProject,
      relatedTask,
      isRead: false,
      createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
    });

    if (checkDuplicate) {
      return checkDuplicate;
    }

    // 2. Create the notification record
    const notif = await Notification.create({
      recipient,
      title,
      message,
      type,
      relatedProject,
      relatedTask,
      severity,
      link
    });

    // 3. Perform 90-day retention cleanup in the background
    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    Notification.deleteMany({ createdAt: { $lt: ninetyDaysAgo } }).catch(err => {
      console.error('Error running notification retention cleanup:', err);
    });

    return notif;
  } catch (err) {
    console.error('Error creating notification:', err);
  }
};

/**
 * Helper to record activity feed logs
 */
const createActivity = async ({ user, project, action, entityType, entityId, description }) => {
  try {
    const act = await Activity.create({
      user,
      project,
      action,
      entityType,
      entityId,
      description
    });
    return act;
  } catch (err) {
    console.error('Error recording activity:', err);
  }
};

/**
 * Helper to notify all administrative / management members of a project
 */
const notifyProjectAdminsAndPMs = async (project, title, message, type, severity, link = null) => {
  try {
    const recipients = new Set();

    // 1. Add Project Manager
    if (project.projectManager) {
      recipients.add(project.projectManager.toString());
    }

    // 2. Add all Admin users
    const admins = await User.find({ role: 'Admin', isActive: true }, { _id: 1 });
    admins.forEach(admin => recipients.add(admin._id.toString()));

    // 3. Dispatch notifications
    for (const recipientId of recipients) {
      await createNotification({
        recipient: recipientId,
        title,
        message,
        type,
        severity,
        relatedProject: project._id,
        link
      });
    }
  } catch (err) {
    console.error('Error notifying admins and PMs:', err);
  }
};

module.exports = {
  createNotification,
  createActivity,
  notifyProjectAdminsAndPMs
};
