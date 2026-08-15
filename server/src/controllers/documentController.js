const Document = require('../models/Document');
const Project = require('../models/Project');
const { sendSuccess, sendNotFound, sendForbidden, sendValidationError } = require('../utils/apiResponse');
const { asyncHandler } = require('../middleware/errorMiddleware');
const { cloudinary } = require('../config/cloudinary');
const { createNotification, createActivity, notifyProjectAdminsAndPMs } = require('../utils/notificationHelper');
const mongoose = require('mongoose');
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
 * @desc    Upload document file and create metadata
 * @route   POST /api/documents/upload
 * @access  Private
 */
const uploadDocument = asyncHandler(async (req, res) => {
  const { project: projectId, name, category, description } = req.body;

  if (!req.file) {
    return sendValidationError(res, 'File is required. Please upload a file.');
  }

  if (!projectId || !name || !category) {
    // Delete uploaded file if validation fails to avoid orphans
    if (req.file.path && !req.file.path.startsWith('http')) {
      try { fs.unlinkSync(req.file.path); } catch (e) {}
    }
    return sendValidationError(res, 'Project, document name, and category are required.');
  }

  // Check project access
  const hasAccess = await checkProjectAccess(projectId, req.user);
  if (!hasAccess) {
    if (req.file.path && !req.file.path.startsWith('http')) {
      try { fs.unlinkSync(req.file.path); } catch (e) {}
    }
    return sendForbidden(res, 'You do not have access to this project.');
  }

  // Determine file properties
  const ext = path.extname(req.file.originalname).toLowerCase();
  const fileType = ext.replace('.', '');
  const fileSize = req.file.size;
  
  // Set URLs based on dual storage mode
  let fileUrl = req.file.path; // Cloudinary automatically populates file.path with url
  let publicId = req.file.filename;

  // Local storage fallback settings
  if (!fileUrl.startsWith('http')) {
    fileUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
    publicId = req.file.filename;
  }

  const document = new Document({
    project: projectId,
    name,
    category,
    description,
    fileUrl,
    publicId,
    fileName: req.file.originalname,
    fileType,
    fileSize,
    uploadedBy: req.user._id,
  });

  await document.save();

  await document.populate([
    { path: 'project', select: 'name projectCode projectManager' },
    { path: 'uploadedBy', select: 'name email role' }
  ]);

  // Activity Log
  await createActivity({
    user: req.user._id,
    project: projectId,
    action: 'Document Uploaded',
    entityType: 'Document',
    entityId: document._id,
    description: `Document "${name}" (${document.fileType}) was uploaded.`
  });

  // Project Document Upload Notification
  const projectObj = document.project;
  if (projectObj) {
    await notifyProjectAdminsAndPMs(
      projectObj,
      'New Document Uploaded',
      `Document "${document.name}" was uploaded to project "${projectObj.name}" by ${req.user.name}.`,
      'document_uploaded',
      'INFO',
      `/projects/${projectObj._id}/documents`
    );
  }

  return sendSuccess(res, 'Document uploaded successfully', document, 201);
});

/**
 * @desc    Get project documents with filters
 * @route   GET /api/documents
 * @access  Private
 */
const getDocuments = asyncHandler(async (req, res) => {
  const { projectId, category, search, sortBy, sortOrder } = req.query;

  const query = {};

  // Project restriction logic
  if (projectId) {
    const hasAccess = await checkProjectAccess(projectId, req.user);
    if (!hasAccess) {
      return sendForbidden(res, 'You do not have access to this project.');
    }
    query.project = projectId;
  } else {
    // Restrict workers/PMs/Foremen to their assigned projects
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

  // Category filter
  if (category) {
    query.category = category;
  }

  // Search filter
  if (search) {
    const searchRegex = { $regex: search, $options: 'i' };
    query.$or = [
      { name: searchRegex },
      { description: searchRegex },
      { fileName: searchRegex }
    ];
  }

  // Sorting
  const sort = {};
  const activeSortField = sortBy === 'name' ? 'name' : 'createdAt';
  const activeSortOrder = sortOrder === 'asc' || sortOrder === '1' ? 1 : -1;
  sort[activeSortField] = activeSortOrder;

  const documents = await Document.find(query)
    .populate('project', 'name projectCode')
    .populate('uploadedBy', 'name email role')
    .sort(sort);

  return sendSuccess(res, 'Documents retrieved successfully', documents);
});

/**
 * @desc    Get document by ID
 * @route   GET /api/documents/:id
 * @access  Private
 */
const getDocumentById = asyncHandler(async (req, res) => {
  const document = await Document.findById(req.params.id)
    .populate('project', 'name projectCode')
    .populate('uploadedBy', 'name email role');

  if (!document) {
    return sendNotFound(res, 'Document not found.');
  }

  const hasAccess = await checkProjectAccess(document.project._id, req.user);
  if (!hasAccess) {
    return sendForbidden(res, 'You do not have access to this project.');
  }

  return sendSuccess(res, 'Document retrieved successfully', document);
});

/**
 * @desc    Update document metadata
 * @route   PUT /api/documents/:id
 * @access  Private
 */
const updateDocument = asyncHandler(async (req, res) => {
  const { name, description, category } = req.body;

  const document = await Document.findById(req.params.id);
  if (!document) {
    return sendNotFound(res, 'Document not found.');
  }

  // Check project access
  const hasAccess = await checkProjectAccess(document.project, req.user);
  if (!hasAccess) {
    return sendForbidden(res, 'You do not have access to this project.');
  }

  // Edit authorization: Admin, PM, or the user who uploaded the document
  const isAuthorized =
    ['Admin', 'Project Manager'].includes(req.user.role) ||
    document.uploadedBy.toString() === req.user._id.toString();

  if (!isAuthorized) {
    return sendForbidden(res, 'You are not authorized to edit this document.');
  }

  document.name = name || document.name;
  document.description = description !== undefined ? description : document.description;
  document.category = category || document.category;

  await document.save();

  await document.populate([
    { path: 'project', select: 'name projectCode' },
    { path: 'uploadedBy', select: 'name email role' }
  ]);

  return sendSuccess(res, 'Document metadata updated successfully', document);
});

/**
 * @desc    Delete document record and storage file
 * @route   DELETE /api/documents/:id
 * @access  Private
 */
const deleteDocument = asyncHandler(async (req, res) => {
  const document = await Document.findById(req.params.id);
  if (!document) {
    return sendNotFound(res, 'Document not found.');
  }

  // Check project access
  const hasAccess = await checkProjectAccess(document.project, req.user);
  if (!hasAccess) {
    return sendForbidden(res, 'You do not have access to this project.');
  }

  // Delete authorization: Admin, PM, or the user who uploaded the document
  const isAuthorized =
    ['Admin', 'Project Manager'].includes(req.user.role) ||
    document.uploadedBy.toString() === req.user._id.toString();

  if (!isAuthorized) {
    return sendForbidden(res, 'You are not authorized to delete this document.');
  }

  // Attempt to delete file from storage
  if (document.fileUrl.startsWith('http') && !document.fileUrl.includes('localhost')) {
    // Cloudinary file deletion
    try {
      const ext = path.extname(document.fileName).toLowerCase();
      const isImage = ['.jpg', '.jpeg', '.png'].includes(ext);
      
      await cloudinary.uploader.destroy(document.publicId, {
        resource_type: isImage ? 'image' : 'raw'
      });
      console.log('☁️  Deleted file from Cloudinary storage');
    } catch (err) {
      console.error('Failed to delete file from Cloudinary:', err.message);
    }
  } else {
    // Local fallback file deletion
    try {
      const localPath = path.join(__dirname, '../../uploads', document.publicId);
      if (fs.existsSync(localPath)) {
        fs.unlinkSync(localPath);
        console.log('📁 Deleted local file from disk storage');
      }
    } catch (err) {
      console.error('Failed to delete local file from disk:', err.message);
    }
  }

  await document.deleteOne();

  return sendSuccess(res, 'Document deleted successfully');
});

module.exports = {
  uploadDocument,
  getDocuments,
  getDocumentById,
  updateDocument,
  deleteDocument,
};
