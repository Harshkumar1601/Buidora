const Material = require('../models/Material');
const Project = require('../models/Project');
const { sendSuccess, sendNotFound, sendForbidden, sendValidationError } = require('../utils/apiResponse');
const { asyncHandler } = require('../middleware/errorMiddleware');
const mongoose = require('mongoose');
const { createNotification, createActivity, notifyProjectAdminsAndPMs } = require('../utils/notificationHelper');

// Helper to check project access
const checkProjectAccess = async (projectId, user) => {
  if (user.role === 'Admin') return true;
  const project = await Project.findById(projectId);
  if (!project) return false;
  if (project.projectManager.toString() === user._id.toString()) return true;
  return project.assignedWorkers.some((w) => w.toString() === user._id.toString());
};

/**
 * @desc    Create project material record
 * @route   POST /api/materials
 * @access  Private (Admin, PM, Foreman)
 */
const createMaterial = asyncHandler(async (req, res) => {
  const { project: projectId, name, category, quantity, unit, unitCost, supplier, purchaseDate, minimumStock, notes } = req.body;

  if (!projectId || !name || quantity === undefined || !unit || unitCost === undefined) {
    return sendValidationError(res, 'Project, material name, quantity, unit, and unit cost are required.');
  }

  if (Number(quantity) <= 0) {
    return sendValidationError(res, 'Quantity must be greater than 0.');
  }

  if (Number(unitCost) < 0) {
    return sendValidationError(res, 'Unit cost cannot be negative.');
  }

  if (minimumStock !== undefined && Number(minimumStock) < 0) {
    return sendValidationError(res, 'Minimum stock cannot be negative.');
  }

  // Authorize write access
  if (!['Admin', 'Project Manager', 'Foreman'].includes(req.user.role)) {
    return sendForbidden(res, 'You are not authorized to add materials.');
  }

  // Check project access
  const hasAccess = await checkProjectAccess(projectId, req.user);
  if (!hasAccess) {
    return sendForbidden(res, 'You do not have access to this project.');
  }

  const material = new Material({
    project: projectId,
    name,
    category,
    quantity: Number(quantity),
    unit,
    unitCost: Number(unitCost),
    supplier,
    purchaseDate: purchaseDate ? new Date(purchaseDate) : undefined,
    minimumStock: minimumStock !== undefined ? Number(minimumStock) : undefined,
    notes,
    addedBy: req.user._id,
  });

  await material.save();

  await material.populate([
    { path: 'project', select: 'name projectCode projectManager' },
    { path: 'addedBy', select: 'name email role' }
  ]);

  // Activity Log
  await createActivity({
    user: req.user._id,
    project: projectId,
    action: 'Material Added',
    entityType: 'Material',
    entityId: material._id,
    description: `Material "${name}" stock was added (${quantity} ${unit}).`
  });

  // Low stock check
  if (material.minimumStock > 0 && material.quantity <= material.minimumStock) {
    const projectObj = material.project;
    if (projectObj) {
      await notifyProjectAdminsAndPMs(
        projectObj,
        'Material Low Stock Warning',
        `Material "${material.name}" inventory has fallen below the minimum stock level (${material.quantity} ${material.unit} remaining).`,
        'material_low_stock',
        'WARNING',
        `/projects/${projectObj._id}`
      );
    }
  }

  return sendSuccess(res, 'Material added successfully', material, 201);
});

/**
 * @desc    Get project materials with filtering and searching
 * @route   GET /api/materials
 * @access  Private
 */
const getMaterials = asyncHandler(async (req, res) => {
  const { projectId, search, category, supplier, lowStock } = req.query;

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
      { name: searchRegex },
      { supplier: searchRegex }
    ];
  }

  // Direct filters
  if (category) query.category = category;
  if (supplier) query.supplier = supplier;

  // Low stock filter
  if (lowStock === 'true') {
    query.minimumStock = { $gt: 0 };
    query.$expr = { $lte: ['$quantity', '$minimumStock'] };
  }

  const materials = await Material.find(query)
    .populate('project', 'name projectCode')
    .populate('addedBy', 'name email role')
    .sort({ name: 1 });

  return sendSuccess(res, 'Materials retrieved successfully', materials);
});

/**
 * @desc    Get material by ID
 * @route   GET /api/materials/:id
 * @access  Private
 */
const getMaterialById = asyncHandler(async (req, res) => {
  const material = await Material.findById(req.params.id)
    .populate('project', 'name projectCode')
    .populate('addedBy', 'name email role');

  if (!material) {
    return sendNotFound(res, 'Material not found.');
  }

  const hasAccess = await checkProjectAccess(material.project._id, req.user);
  if (!hasAccess) {
    return sendForbidden(res, 'You do not have access to this project.');
  }

  return sendSuccess(res, 'Material retrieved successfully', material);
});

/**
 * @desc    Update project material
 * @route   PUT /api/materials/:id
 * @access  Private (Admin, PM)
 */
const updateMaterial = asyncHandler(async (req, res) => {
  const { name, category, quantity, unit, unitCost, supplier, purchaseDate, minimumStock, notes } = req.body;

  const material = await Material.findById(req.params.id);
  if (!material) {
    return sendNotFound(res, 'Material not found.');
  }

  // Check project access
  const hasAccess = await checkProjectAccess(material.project, req.user);
  if (!hasAccess) {
    return sendForbidden(res, 'You do not have access to this project.');
  }

  // Only Admin or PM can edit materials
  if (!['Admin', 'Project Manager'].includes(req.user.role)) {
    return sendForbidden(res, 'You are not authorized to update materials.');
  }

  if (quantity !== undefined && Number(quantity) <= 0) {
    return sendValidationError(res, 'Quantity must be greater than 0.');
  }

  if (unitCost !== undefined && Number(unitCost) < 0) {
    return sendValidationError(res, 'Unit cost cannot be negative.');
  }

  if (minimumStock !== undefined && Number(minimumStock) < 0) {
    return sendValidationError(res, 'Minimum stock cannot be negative.');
  }

  material.name = name || material.name;
  material.category = category || material.category;
  material.quantity = quantity !== undefined ? Number(quantity) : material.quantity;
  material.unit = unit || material.unit;
  material.unitCost = unitCost !== undefined ? Number(unitCost) : material.unitCost;
  material.supplier = supplier !== undefined ? supplier : material.supplier;
  material.purchaseDate = purchaseDate ? new Date(purchaseDate) : material.purchaseDate;
  material.minimumStock = minimumStock !== undefined ? Number(minimumStock) : material.minimumStock;
  material.notes = notes !== undefined ? notes : material.notes;

  // The pre-save hook will automatically re-compute totalCost and lastUpdated
  await material.save();

  await material.populate([
    { path: 'project', select: 'name projectCode projectManager' },
    { path: 'addedBy', select: 'name email role' }
  ]);

  // Activity Log
  await createActivity({
    user: req.user._id,
    project: material.project._id,
    action: 'Material Stock Updated',
    entityType: 'Material',
    entityId: material._id,
    description: `Material "${material.name}" stock was updated to ${material.quantity} ${material.unit}.`
  });

  // Low stock check
  if (material.minimumStock > 0 && material.quantity <= material.minimumStock) {
    const projectObj = material.project;
    if (projectObj) {
      await notifyProjectAdminsAndPMs(
        projectObj,
        'Material Low Stock Warning',
        `Material "${material.name}" inventory has fallen below the minimum stock level (${material.quantity} ${material.unit} remaining).`,
        'material_low_stock',
        'WARNING',
        `/projects/${projectObj._id}`
      );
    }
  }

  return sendSuccess(res, 'Material updated successfully', material);
});

/**
 * @desc    Delete project material
 * @route   DELETE /api/materials/:id
 * @access  Private (Admin, PM)
 */
const deleteMaterial = asyncHandler(async (req, res) => {
  const material = await Material.findById(req.params.id);
  if (!material) {
    return sendNotFound(res, 'Material not found.');
  }

  // Check project access
  const hasAccess = await checkProjectAccess(material.project, req.user);
  if (!hasAccess) {
    return sendForbidden(res, 'You do not have access to this project.');
  }

  // Only Admin or PM can delete materials
  if (!['Admin', 'Project Manager'].includes(req.user.role)) {
    return sendForbidden(res, 'You are not authorized to delete materials.');
  }

  await material.deleteOne();

  return sendSuccess(res, 'Material deleted successfully');
});

module.exports = {
  createMaterial,
  getMaterials,
  getMaterialById,
  updateMaterial,
  deleteMaterial,
};
