const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      maxlength: [200, 'Project name cannot exceed 200 characters'],
    },
    projectCode: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    clientName: {
      type: String,
      required: [true, 'Client name is required'],
      trim: true,
    },
    clientEmail: {
      type: String,
      trim: true,
      lowercase: true,
      validate: {
        validator: function(v) {
          return !v || /^\S+@\S+\.\S+$/.test(v);
        },
        message: 'Please provide a valid client email address'
      },
    },
    clientPhone: {
      type: String,
      trim: true,
    },
    location: {
      type: String,
      trim: true,
    },
    projectType: {
      type: String,
      enum: ['Residential', 'Commercial', 'Industrial', 'Infrastructure', 'Renovation', 'Other'],
      default: 'Commercial',
    },
    budget: {
      type: Number,
      required: [true, 'Budget is required'],
      min: [0, 'Budget cannot be negative'],
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    expectedEndDate: {
      type: Date,
      required: [true, 'Expected end date is required'],
    },
    actualEndDate: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: {
        values: ['Planning', 'Active', 'On Hold', 'Completed', 'Delayed'],
        message: 'Invalid project status',
      },
      default: 'Planning',
    },
    progressPercentage: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    projectManager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Project manager is required'],
    },
    assignedWorkers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    coverImage: {
      type: String,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    tags: [String],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes
projectSchema.index({ status: 1 });
projectSchema.index({ projectManager: 1 });
projectSchema.index({ clientName: 1 });
projectSchema.index({ createdAt: -1 });

// Pre-save hook to generate projectCode
projectSchema.pre('save', async function (next) {
  if (this.isNew && !this.projectCode) {
    try {
      const year = new Date().getFullYear();
      const prefix = `BLD-${year}-`;
      
      // Find the project with the highest projectCode for this year
      const latestProject = await this.constructor.findOne(
        { projectCode: new RegExp(`^${prefix}`) },
        { projectCode: 1 },
        { sort: { projectCode: -1 } }
      );
      
      let sequence = 1;
      if (latestProject && latestProject.projectCode) {
        const lastSequence = parseInt(latestProject.projectCode.split('-')[2], 10);
        if (!isNaN(lastSequence)) {
          sequence = lastSequence + 1;
        }
      }
      
      // Format as BLD-YYYY-NNN
      this.projectCode = `${prefix}${sequence.toString().padStart(3, '0')}`;
      next();
    } catch (error) {
      next(error);
    }
  } else {
    next();
  }
});

// Virtual: is the project overdue?
projectSchema.virtual('isOverdue').get(function () {
  return (
    this.status !== 'Completed' &&
    this.expectedEndDate &&
    new Date() > this.expectedEndDate
  );
});

// Virtual: days remaining
projectSchema.virtual('daysRemaining').get(function () {
  if (!this.expectedEndDate) return null;
  const today = new Date();
  const diff = this.expectedEndDate - today;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
});

module.exports = mongoose.model('Project', projectSchema);
