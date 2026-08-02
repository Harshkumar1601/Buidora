const mongoose = require('mongoose');

const dailyReportSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project is required'],
    },
    date: {
      type: Date,
      required: [true, 'Date is required'],
    },
    weather: {
      type: String,
      enum: ['Sunny', 'Cloudy', 'Rainy', 'Stormy', 'Foggy', 'Hot', 'Cold'],
      default: 'Sunny',
    },
    workersPresent: {
      type: Number,
      required: [true, 'Number of workers present is required'],
      min: 0,
    },
    workCompleted: {
      type: String,
      required: [true, 'Work completed description is required'],
      trim: true,
    },
    materialsUsed: [
      {
        material: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Material',
        },
        materialName: String, // Denormalized for display
        quantityUsed: Number,
        unit: String,
      },
    ],
    issues: {
      type: String,
      trim: true,
    },
    safetyObservations: {
      type: String,
      trim: true,
    },
    delays: {
      type: String,
      trim: true,
    },
    notes: {
      type: String,
      trim: true,
    },
    photos: [
      {
        url: String,
        publicId: String,
        caption: String,
      },
    ],
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

dailyReportSchema.index({ project: 1, date: -1 });
dailyReportSchema.index({ submittedBy: 1 });
dailyReportSchema.index({ date: -1 });

module.exports = mongoose.model('DailyReport', dailyReportSchema);
