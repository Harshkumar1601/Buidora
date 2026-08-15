const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      maxlength: [200, 'Task title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project is required'],
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    category: {
      type: String,
      enum: {
        values: [
          'Planning', 'Site Preparation', 'Excavation', 'Foundation', 
          'Structural', 'Masonry', 'Electrical', 'Plumbing', 'HVAC', 
          'Flooring', 'Painting', 'Finishing', 'Inspection', 'Other'
        ],
        message: 'Invalid category',
      },
      default: 'Other',
    },
    priority: {
      type: String,
      enum: {
        values: ['low', 'medium', 'high', 'urgent'],
        message: 'Priority must be low, medium, high, or urgent',
      },
      default: 'medium',
    },
    status: {
      type: String,
      enum: {
        values: ['todo', 'in_progress', 'on_hold', 'completed', 'cancelled'],
        message: 'Invalid task status',
      },
      default: 'todo',
    },
    progress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    startDate: {
      type: Date,
    },
    dueDate: {
      type: Date,
    },
    completedAt: {
      type: Date,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    dependencies: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Task',
      },
    ],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes
taskSchema.index({ project: 1 });
taskSchema.index({ assignedTo: 1 });
taskSchema.index({ status: 1 });
taskSchema.index({ priority: 1 });
taskSchema.index({ dueDate: 1 });
taskSchema.index({ category: 1 });

// Virtual: is task overdue?
taskSchema.virtual('isOverdue').get(function () {
  return (
    this.status !== 'completed' &&
    this.status !== 'cancelled' &&
    this.dueDate &&
    new Date() > this.dueDate
  );
});

// Pre-save hook for auto-completion and dates logic
taskSchema.pre('save', function (next) {
  // Auto-complete status if progress is 100
  if (this.progress === 100 && this.status !== 'completed' && this.status !== 'cancelled') {
    this.status = 'completed';
  }

  // Set completedAt automatically
  if (this.status === 'completed' && !this.completedAt) {
    this.completedAt = new Date();
  } else if (this.status !== 'completed' && this.completedAt) {
    this.completedAt = undefined;
  }

  // Validate dates
  if (this.startDate && this.dueDate && this.dueDate < this.startDate) {
    return next(new Error('Due date cannot be before start date'));
  }

  next();
});

module.exports = mongoose.model('Task', taskSchema);
