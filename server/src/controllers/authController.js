const User = require('../models/User');
const { generateToken } = require('../utils/generateToken');
const {
  sendSuccess,
  sendCreated,
  sendError,
  sendUnauthorized,
  sendValidationError,
} = require('../utils/apiResponse');

// =============================================================
// POST /api/auth/register
// =============================================================
const register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;

    // Basic validation
    if (!name || !email || !password) {
      return sendValidationError(res, 'Name, email, and password are required');
    }
    if (name.trim().length < 2) {
      return sendValidationError(res, 'Name must be at least 2 characters');
    }
    if (password.length < 6) {
      return sendValidationError(res, 'Password must be at least 6 characters');
    }

    // Check existing user
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return sendError(res, 'An account with this email already exists', 409);
    }

    // Public registration is restricted to Worker role only
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      phone: phone ? phone.trim() : undefined,
      role: 'Worker', // always Worker for public registration
    });

    const token = generateToken(user._id);

    return sendCreated(res, 'Account created successfully', {
      user: user.toJSON(),
      token,
    });
  } catch (error) {
    next(error);
  }
};

// =============================================================
// POST /api/auth/login
// =============================================================
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return sendValidationError(res, 'Email and password are required');
    }

    // Find user (include password for comparison)
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');

    if (!user) {
      return sendUnauthorized(res, 'Invalid email or password');
    }

    if (!user.isActive) {
      return sendError(res, 'Your account has been deactivated. Please contact an administrator.', 403);
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return sendUnauthorized(res, 'Invalid email or password');
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const token = generateToken(user._id);

    return sendSuccess(res, 'Login successful', {
      user: user.toJSON(),
      token,
    });
  } catch (error) {
    next(error);
  }
};

// =============================================================
// POST /api/auth/logout  (protect middleware required)
// JWT is stateless — client simply discards token.
// This endpoint gives the client a clean server-side response.
// =============================================================
const logout = async (req, res) => {
  return sendSuccess(res, 'Logged out successfully');
};

// =============================================================
// GET /api/auth/me  (protect middleware required)
// =============================================================
const getMe = async (req, res) => {
  // req.user is already populated by protect middleware
  return sendSuccess(res, 'User profile retrieved', req.user);
};

// =============================================================
// PUT /api/auth/profile  (protect middleware required)
// =============================================================
const updateProfile = async (req, res, next) => {
  try {
    const { name, phone } = req.body;

    if (!name || name.trim().length < 2) {
      return sendValidationError(res, 'Name must be at least 2 characters');
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        name: name.trim(),
        ...(phone !== undefined && { phone: phone.trim() }),
      },
      { new: true, runValidators: true }
    );

    return sendSuccess(res, 'Profile updated successfully', user);
  } catch (error) {
    next(error);
  }
};

// =============================================================
// PUT /api/auth/password  (protect middleware required)
// =============================================================
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return sendValidationError(res, 'All password fields are required');
    }
    if (newPassword.length < 6) {
      return sendValidationError(res, 'New password must be at least 6 characters');
    }
    if (newPassword !== confirmPassword) {
      return sendValidationError(res, 'New passwords do not match');
    }

    // Fetch user with password field
    const user = await User.findById(req.user._id).select('+password');
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return sendUnauthorized(res, 'Current password is incorrect');
    }

    user.password = newPassword;
    await user.save();

    return sendSuccess(res, 'Password changed successfully');
  } catch (error) {
    next(error);
  }
};

module.exports = { register, login, logout, getMe, updateProfile, changePassword };
