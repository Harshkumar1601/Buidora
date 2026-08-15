const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Recipient is required'],
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
    },
    message: {
      type: String,
      required: [true, 'Message is required'],
      trim: true,
    },
    type: {
      type: String,
      enum: [
        'low_stock',
        'material_low_stock',
        'overdue_task',
        'task_overdue',
        'project_deadline',
        'project_delayed',
        'new_report',
        'budget_exceeded',
        'budget_warning',
        'task_assigned',
        'task_completed',
        'task_upcoming',
        'attendance_alert',
        'document_uploaded',
        'project_created',
        'expense_added',
        'schedule_risk',
        'general',
      ],
      default: 'general',
    },
    severity: {
      type: String,
      enum: ['INFO', 'SUCCESS', 'WARNING', 'CRITICAL'],
      default: 'INFO',
    },
    relatedProject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
    },
    relatedTask: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
    link: {
      type: String, // internal frontend route
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({ recipient: 1, isRead: 1 });
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ type: 1 });

module.exports = mongoose.model('Notification', notificationSchema);
