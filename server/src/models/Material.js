const mongoose = require('mongoose');

const materialSchema = new mongoose.Schema(
  {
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
      trim: true, // e.g., kg, tons, bags, pieces, liters
    },
    minimumStock: {
      type: Number,
      required: [true, 'Minimum stock is required'],
      min: [0, 'Minimum stock cannot be negative'],
      default: 10,
    },
    supplier: {
      type: String,
      trim: true,
    },
    unitCost: {
      type: Number,
      required: [true, 'Unit cost is required'],
      min: [0, 'Unit cost cannot be negative'],
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project is required'],
    },
    lastUpdated: {
      type: Date,
      default: Date.now,
    },
    notes: {
      type: String,
      trim: true,
    },
    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes
materialSchema.index({ project: 1 });
materialSchema.index({ category: 1 });
materialSchema.index({ name: 1 });

// Virtual: is stock low?
materialSchema.virtual('isLowStock').get(function () {
  return this.quantity <= this.minimumStock;
});

// Virtual: total value
materialSchema.virtual('totalValue').get(function () {
  return parseFloat((this.quantity * this.unitCost).toFixed(2));
});

module.exports = mongoose.model('Material', materialSchema);
