const mongoose = require('mongoose');

const workerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Worker name is required'],
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
    },
    role: {
      type: String,
      required: [true, 'Worker role is required'],
      trim: true, // e.g., Mason, Carpenter, Electrician, Plumber, Laborer
    },
    skill: {
      type: String,
      trim: true,
    },
    dailyWage: {
      type: Number,
      required: [true, 'Daily wage is required'],
      min: [0, 'Daily wage cannot be negative'],
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
    },
    joiningDate: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: {
        values: ['Active', 'Inactive', 'On Leave'],
        message: 'Status must be Active, Inactive, or On Leave',
      },
      default: 'Active',
    },
    emergencyContact: {
      name: String,
      phone: String,
      relation: String,
    },
    profileImage: {
      type: String,
      default: null,
    },
    // Link to User account if worker has login access
    userAccount: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

workerSchema.index({ project: 1 });
workerSchema.index({ status: 1 });
workerSchema.index({ role: 1 });

module.exports = mongoose.model('Worker', workerSchema);
