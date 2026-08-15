const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false, // Exclude from queries by default
    },
    role: {
      type: String,
      enum: {
        values: ['Admin', 'Project Manager', 'Foreman', 'Worker'],
        message: 'Role must be Admin, Project Manager, Foreman, or Worker',
      },
      default: 'Worker',
    },
    profileImage: {
      type: String,
      default: null,
    },
    profileImagePublicId: {
      type: String,
      default: null,
    },
    phone: {
      type: String,
      default: null,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLogin: {
      type: Date,
      default: null,
    },
    // --- Phase 5 Worker Extension Fields ---
    workerId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    skills: {
      type: [String],
      default: [],
    },
    joiningDate: {
      type: Date,
      default: Date.now,
    },
    emergencyContact: {
      name: { type: String, trim: true },
      phone: { type: String, trim: true },
      relation: { type: String, trim: true },
    },
    dailyWage: {
      type: Number,
      default: 0,
    },
    workerRole: {
      type: String,
      trim: true,
    },
    address: {
      type: String,
      trim: true,
    },
    notes: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Note: email unique index is defined via `unique: true` on the field above.
// role and isActive indexes help query performance.
userSchema.index({ role: 1 });
userSchema.index({ isActive: 1 });

// Hash password before saving
userSchema.pre('save', async function (next) {
  // Generate Worker ID if role is Worker
  if (this.isNew && this.role === 'Worker' && !this.workerId) {
    try {
      const year = new Date().getFullYear();
      const prefix = `WRK-${year}-`;
      
      const latestWorker = await this.constructor.findOne(
        { workerId: new RegExp(`^${prefix}`) },
        { workerId: 1 },
        { sort: { workerId: -1 } }
      );
      
      let sequence = 1;
      if (latestWorker && latestWorker.workerId) {
        const lastSequence = parseInt(latestWorker.workerId.split('-')[2], 10);
        if (!isNaN(lastSequence)) {
          sequence = lastSequence + 1;
        }
      }
      
      this.workerId = `${prefix}${sequence.toString().padStart(3, '0')}`;
    } catch (error) {
      return next(error);
    }
  }

  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Remove sensitive data from JSON output
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.__v;
  delete obj.profileImagePublicId;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
