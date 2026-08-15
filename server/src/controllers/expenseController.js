const Expense = require('../models/Expense');
const Project = require('../models/Project');
const { sendSuccess, sendNotFound, sendForbidden, sendValidationError } = require('../utils/apiResponse');
const { asyncHandler } = require('../middleware/errorMiddleware');
const mongoose = require('mongoose');
const { createNotification, createActivity, notifyProjectAdminsAndPMs } = require('../utils/notificationHelper');
const path = require('path');
const fs = require('fs');

// Helper to check project access
const checkProjectAccess = async (projectId, user) => {
  if (user.role === 'Admin') return true;
  const project = await Project.findById(projectId);
  if (!project) return false;
  if (project.projectManager.toString() === user._id.toString()) return true;
  return project.assignedWorkers.some((w) => w.toString() === user._id.toString());
};

/**
 * @desc    Create project expense
 * @route   POST /api/expenses
 * @access  Private (Admin, PM, Foreman)
 */
const createExpense = asyncHandler(async (req, res) => {
  const { project: projectId, description, amount, category, date, vendor, paymentMethod, receiptNumber, notes } = req.body;

  if (!projectId || !description || amount === undefined || !category) {
    return sendValidationError(res, 'Project, description, amount, and category are required.');
  }

  if (Number(amount) <= 0) {
    return sendValidationError(res, 'Amount must be greater than 0.');
  }

  // Authorize write access
  if (!['Admin', 'Project Manager', 'Foreman'].includes(req.user.role)) {
    return sendForbidden(res, 'You are not authorized to create expenses.');
  }

  // Check project access
  const hasAccess = await checkProjectAccess(projectId, req.user);
  if (!hasAccess) {
    return sendForbidden(res, 'You do not have access to this project.');
  }

  let receiptUrl = null;
  let receiptPublicId = null;
  if (req.file) {
    if (req.file.path.startsWith('http')) {
      receiptUrl = req.file.path;
      receiptPublicId = req.file.filename;
    } else {
      receiptUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
      receiptPublicId = req.file.filename;
    }
  }

  const expense = new Expense({
    project: projectId,
    description,
    amount: Number(amount),
    category,
    date: date ? new Date(date) : undefined,
    vendor,
    paymentMethod,
    receiptNumber,
    notes,
    createdBy: req.user._id,
    receiptUrl,
    receiptPublicId,
  });

  await expense.save();

  // Populate project and createdBy for immediate frontend use
  await expense.populate([
    { path: 'project', select: 'name projectCode budget projectManager' },
    { path: 'createdBy', select: 'name email role' }
  ]);

  // Activity Log
  const formatCurrency = (val) => `₹${Math.round(val).toLocaleString('en-IN')}`;
  await createActivity({
    user: req.user._id,
    project: projectId,
    action: 'Expense Added',
    entityType: 'Expense',
    entityId: expense._id,
    description: `Expense "${description}" of ${formatCurrency(amount)} was added.`
  });

  // Budget Utilization Check
  const projectObj = expense.project;
  if (projectObj && projectObj.budget > 0) {
    const allExpenses = await Expense.find({ project: projectObj._id });
    const totalSpent = allExpenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);
    const utilization = (totalSpent / projectObj.budget) * 100;

    if (utilization >= 100) {
      await notifyProjectAdminsAndPMs(
        projectObj,
        'Budget Exceeded Alert',
        `Project "${projectObj.name}" has exceeded its budget. Spend has reached ${utilization.toFixed(1)}% of ${formatCurrency(projectObj.budget)}.`,
        'budget_exceeded',
        'CRITICAL',
        `/projects/${projectObj._id}`
      );
    } else if (utilization >= 90) {
      await notifyProjectAdminsAndPMs(
        projectObj,
        'Budget Critical Alert',
        `Project "${projectObj.name}" has reached ${utilization.toFixed(1)}% of its budget limit.`,
        'budget_warning',
        'CRITICAL',
        `/projects/${projectObj._id}`
      );
    } else if (utilization >= 75) {
      await notifyProjectAdminsAndPMs(
        projectObj,
        'Budget Warning Alert',
        `Project "${projectObj.name}" has reached ${utilization.toFixed(1)}% of its budget.`,
        'budget_warning',
        'WARNING',
        `/projects/${projectObj._id}`
      );
    }
  }

  return sendSuccess(res, 'Expense created successfully', expense, 201);
});

/**
 * @desc    Get expenses with filtering and searching
 * @route   GET /api/expenses
 * @access  Private
 */
const getExpenses = asyncHandler(async (req, res) => {
  const { projectId, search, category, vendor, paymentMethod, startDate, endDate, sortBy, sortOrder } = req.query;

  const query = {};

  // Restrict access based on user role and project assignment
  if (projectId) {
    const hasAccess = await checkProjectAccess(projectId, req.user);
    if (!hasAccess) {
      return sendForbidden(res, 'You do not have access to this project.');
    }
    query.project = projectId;
  } else {
    // If no project is specified, restrict non-admins to their assigned/managed projects
    if (req.user.role !== 'Admin') {
      const userProjects = await Project.find({
        $or: [
          { projectManager: req.user._id },
          { assignedWorkers: req.user._id }
        ]
      }).select('_id');
      const projectIds = userProjects.map(p => p._id);
      query.project = { $in: projectIds };
    }
  }

  // Search filter
  if (search) {
    const searchRegex = { $regex: search, $options: 'i' };
    query.$or = [
      { description: searchRegex },
      { vendor: searchRegex },
      { receiptNumber: searchRegex }
    ];
  }

  // Direct filters
  if (category) query.category = category;
  if (vendor) query.vendor = vendor;
  if (paymentMethod) query.paymentMethod = paymentMethod;

  // Date range filter
  if (startDate || endDate) {
    query.date = {};
    if (startDate) {
      const start = new Date(startDate);
      start.setUTCHours(0, 0, 0, 0);
      query.date.$gte = start;
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setUTCHours(23, 59, 59, 999);
      query.date.$lte = end;
    }
  }

  // Sorting
  const sort = {};
  const activeSortField = sortBy || 'date';
  const activeSortOrder = sortOrder === 'asc' ? 1 : -1;
  sort[activeSortField] = activeSortOrder;

  const expenses = await Expense.find(query)
    .populate('project', 'name projectCode')
    .populate('createdBy', 'name email role')
    .sort(sort);

  return sendSuccess(res, 'Expenses retrieved successfully', expenses);
});

/**
 * @desc    Get expense by ID
 * @route   GET /api/expenses/:id
 * @access  Private
 */
const getExpenseById = asyncHandler(async (req, res) => {
  const expense = await Expense.findById(req.params.id)
    .populate('project', 'name projectCode')
    .populate('createdBy', 'name email role');

  if (!expense) {
    return sendNotFound(res, 'Expense not found.');
  }

  const hasAccess = await checkProjectAccess(expense.project._id, req.user);
  if (!hasAccess) {
    return sendForbidden(res, 'You do not have access to this project.');
  }

  return sendSuccess(res, 'Expense retrieved successfully', expense);
});

/**
 * @desc    Update project expense
 * @route   PUT /api/expenses/:id
 * @access  Private (Admin, PM)
 */
const updateExpense = asyncHandler(async (req, res) => {
  const { description, amount, category, date, vendor, paymentMethod, receiptNumber, notes } = req.body;

  const expense = await Expense.findById(req.params.id);
  if (!expense) {
    return sendNotFound(res, 'Expense not found.');
  }

  // Check project access
  const hasAccess = await checkProjectAccess(expense.project, req.user);
  if (!hasAccess) {
    return sendForbidden(res, 'You do not have access to this project.');
  }

  // Only Admin or PM can edit expenses
  if (!['Admin', 'Project Manager'].includes(req.user.role)) {
    return sendForbidden(res, 'You are not authorized to update expenses.');
  }

  if (amount !== undefined && Number(amount) <= 0) {
    return sendValidationError(res, 'Amount must be greater than 0.');
  }

  expense.description = description || expense.description;
  expense.amount = amount !== undefined ? Number(amount) : expense.amount;
  expense.category = category || expense.category;
  expense.date = date ? new Date(date) : expense.date;
  expense.vendor = vendor !== undefined ? vendor : expense.vendor;
  expense.paymentMethod = paymentMethod !== undefined ? paymentMethod : expense.paymentMethod;
  expense.receiptNumber = receiptNumber !== undefined ? receiptNumber : expense.receiptNumber;
  expense.notes = notes !== undefined ? notes : expense.notes;

  if (req.file) {
    // Delete old file if present
    if (expense.receiptPublicId) {
      if (expense.receiptUrl && expense.receiptUrl.startsWith('http') && !expense.receiptUrl.includes('localhost')) {
        try {
          const { cloudinary } = require('../config/cloudinary');
          const ext = path.extname(expense.receiptUrl).toLowerCase();
          const isImage = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext);
          await cloudinary.uploader.destroy(expense.receiptPublicId, {
            resource_type: isImage ? 'image' : 'raw'
          });
        } catch (e) {
          console.error('Failed to delete old receipt from Cloudinary:', e.message);
        }
      } else {
        try {
          const localPath = path.join(__dirname, '../../uploads', expense.receiptPublicId);
          if (fs.existsSync(localPath)) {
            fs.unlinkSync(localPath);
          }
        } catch (e) {
          console.error('Failed to delete local old receipt file:', e.message);
        }
      }
    }

    // Set new receipt details
    if (req.file.path.startsWith('http')) {
      expense.receiptUrl = req.file.path;
      expense.receiptPublicId = req.file.filename;
    } else {
      expense.receiptUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
      expense.receiptPublicId = req.file.filename;
    }
  }

  await expense.save();

  await expense.populate([
    { path: 'project', select: 'name projectCode' },
    { path: 'createdBy', select: 'name email role' }
  ]);

  return sendSuccess(res, 'Expense updated successfully', expense);
});

/**
 * @desc    Delete project expense
 * @route   DELETE /api/expenses/:id
 * @access  Private (Admin, PM)
 */
const deleteExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findById(req.params.id);
  if (!expense) {
    return sendNotFound(res, 'Expense not found.');
  }

  // Check project access
  const hasAccess = await checkProjectAccess(expense.project, req.user);
  if (!hasAccess) {
    return sendForbidden(res, 'You do not have access to this project.');
  }

  // Only Admin or PM can delete expenses
  if (!['Admin', 'Project Manager'].includes(req.user.role)) {
    return sendForbidden(res, 'You are not authorized to delete expenses.');
  }

  // Attempt to delete receipt file from storage
  if (expense.receiptPublicId) {
    if (expense.receiptUrl && expense.receiptUrl.startsWith('http') && !expense.receiptUrl.includes('localhost')) {
      try {
        const { cloudinary } = require('../config/cloudinary');
        const ext = path.extname(expense.receiptUrl).toLowerCase();
        const isImage = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext);
        await cloudinary.uploader.destroy(expense.receiptPublicId, {
          resource_type: isImage ? 'image' : 'raw'
        });
      } catch (err) {
        console.error('Failed to delete receipt from Cloudinary:', err.message);
      }
    } else {
      try {
        const localPath = path.join(__dirname, '../../uploads', expense.receiptPublicId);
        if (fs.existsSync(localPath)) {
          fs.unlinkSync(localPath);
        }
      } catch (err) {
        console.error('Failed to delete local receipt file:', err.message);
      }
    }
  }

  await expense.deleteOne();

  return sendSuccess(res, 'Expense deleted successfully');
});

/**
 * @desc    Get project financial summary and category breakdown
 * @route   GET /api/expenses/summary/:projectId
 * @access  Private
 */
const getProjectFinancialSummary = asyncHandler(async (req, res) => {
  const { projectId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(projectId)) {
    return sendValidationError(res, 'Invalid Project ID.');
  }

  const project = await Project.findById(projectId);
  if (!project) {
    return sendNotFound(res, 'Project not found.');
  }

  const hasAccess = await checkProjectAccess(projectId, req.user);
  if (!hasAccess) {
    return sendForbidden(res, 'You do not have access to this project.');
  }

  // Aggregate expenses for the project
  const expenses = await Expense.find({ project: projectId });

  const totalExpenses = expenses.reduce((sum, exp) => sum + exp.amount, 0);
  const budget = project.budget || 0;
  const remainingBudget = budget - totalExpenses;
  const utilizationPercentage = budget > 0 ? parseFloat(((totalExpenses / budget) * 100).toFixed(2)) : 0;

  // Initialize breakdown by category
  const categories = [
    'Materials',
    'Labour',
    'Equipment',
    'Transportation',
    'Subcontractor',
    'Utilities',
    'Safety',
    'Permits',
    'Miscellaneous'
  ];

  const breakdown = categories.map(cat => {
    const catAmount = expenses
      .filter(exp => exp.category === cat)
      .reduce((sum, exp) => sum + exp.amount, 0);

    const percentage = totalExpenses > 0 ? parseFloat(((catAmount / totalExpenses) * 100).toFixed(2)) : 0;

    return {
      category: cat,
      amount: catAmount,
      percentage
    };
  });

  return sendSuccess(res, 'Project financial summary retrieved', {
    budget,
    actualCost: totalExpenses,
    remainingBudget,
    utilizationPercentage,
    breakdown
  });
});

module.exports = {
  createExpense,
  getExpenses,
  getExpenseById,
  updateExpense,
  deleteExpense,
  getProjectFinancialSummary,
};
