const User = require('../models/User');
const { generateToken } = require('../utils/generateToken');
const {
  sendSuccess,
  sendCreated,
  sendError,
  sendNotFound,
  sendValidationError,
  getPaginationParams,
  buildPaginatedResponse,
} = require('../utils/apiResponse');

// =============================================================
// GET /api/users  — Admin only
// =============================================================
const getAllUsers = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPaginationParams(req.query);
    const { role, isActive, search } = req.query;

    const filter = {};
    if (role) filter.role = role;
    if (isActive !== undefined) filter.isActive = isActive === 'true';
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);

    return sendSuccess(
      res,
      'Users retrieved successfully',
      buildPaginatedResponse(users, total, page, limit)
    );
  } catch (error) {
    next(error);
  }
};

// =============================================================
// GET /api/users/:id  — Admin only
// =============================================================
const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return sendNotFound(res, 'User not found');
    return sendSuccess(res, 'User retrieved', user);
  } catch (error) {
    next(error);
  }
};

// =============================================================
// POST /api/users  — Admin only (create any role)
// =============================================================
const createUser = async (req, res, next) => {
  try {
    const { name, email, password, phone, role } = req.body;

    if (!name || !email || !password) {
      return sendValidationError(res, 'Name, email, and password are required');
    }
    if (password.length < 6) {
      return sendValidationError(res, 'Password must be at least 6 characters');
    }

    const VALID_ROLES = ['Admin', 'Project Manager', 'Foreman', 'Worker'];
    const assignedRole = role && VALID_ROLES.includes(role) ? role : 'Worker';

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return sendError(res, 'An account with this email already exists', 409);
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      phone: phone ? phone.trim() : undefined,
      role: assignedRole,
    });

    return sendCreated(res, 'User created successfully', user.toJSON());
  } catch (error) {
    next(error);
  }
};

// =============================================================
// PUT /api/users/:id/role  — Admin only
// =============================================================
const updateUserRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    const VALID_ROLES = ['Admin', 'Project Manager', 'Foreman', 'Worker'];

    if (!role || !VALID_ROLES.includes(role)) {
      return sendValidationError(res, `Role must be one of: ${VALID_ROLES.join(', ')}`);
    }

    // Prevent admin from demoting themselves
    if (req.params.id === req.user._id.toString() && role !== 'Admin') {
      return sendError(res, 'You cannot change your own admin role', 400);
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true, runValidators: true }
    );
    if (!user) return sendNotFound(res, 'User not found');

    return sendSuccess(res, 'User role updated', user);
  } catch (error) {
    next(error);
  }
};

// =============================================================
// PATCH /api/users/:id/toggle-active  — Admin only
// =============================================================
const toggleUserActive = async (req, res, next) => {
  try {
    // Prevent admin from deactivating themselves
    if (req.params.id === req.user._id.toString()) {
      return sendError(res, 'You cannot deactivate your own account', 400);
    }

    const user = await User.findById(req.params.id);
    if (!user) return sendNotFound(res, 'User not found');

    user.isActive = !user.isActive;
    await user.save({ validateBeforeSave: false });

    return sendSuccess(
      res,
      `User account ${user.isActive ? 'activated' : 'deactivated'} successfully`,
      user
    );
  } catch (error) {
    next(error);
  }
};

module.exports = { getAllUsers, getUserById, createUser, updateUserRole, toggleUserActive };
