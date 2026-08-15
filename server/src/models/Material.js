const mongoose = require('mongoose');

const materialSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project is required'],
    },
    name: {
      type: String,
      required: [true, 'Material name is required'],
      trim: true,
    },
    category: {
      type: String,
      enum: ['Concrete', 'Steel', 'Lumber', 'Electrical', 'Plumbing', 'Finishing', 'Safety', 'Other'],
      default: 'Other',
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [0, 'Quantity cannot be negative'],
    },
    unit: {
      type: String,
      required: [true, 'Unit is required'],
      trim: true,
    },
    unitCost: {
      type: Number,
      required: [true, 'Unit cost is required'],
      min: [0, 'Unit cost cannot be negative'],
    },
    totalCost: {
      type: Number,
      default: 0,
    },
    supplier: {
      type: String,
      trim: true,
    },
    purchaseDate: {
      type: Date,
      default: Date.now,
    },
    minimumStock: {
      type: Number,
      default: 0,
      min: [0, 'Minimum stock cannot be negative'],
    },
    notes: {
      type: String,
      trim: true,
    },
    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    lastUpdated: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Pre-save: auto-compute totalCost
materialSchema.pre('save', function (next) {
  this.totalCost = parseFloat((this.quantity * this.unitCost).toFixed(2));
  this.lastUpdated = new Date();
  next();
});

// Indexes
materialSchema.index({ project: 1 });
materialSchema.index({ category: 1 });
materialSchema.index({ name: 1 });

// Virtual: is stock low?
materialSchema.virtual('isLowStock').get(function () {
  return this.minimumStock > 0 && this.quantity <= this.minimumStock;
});

module.exports = mongoose.model('Material', materialSchema);
