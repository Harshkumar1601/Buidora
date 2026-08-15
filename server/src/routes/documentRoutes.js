const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');
const {
  uploadDocument,
  getDocuments,
  getDocumentById,
  updateDocument,
  deleteDocument,
} = require('../controllers/documentController');

// All document routes require authentication
router.use(protect);

// File upload endpoint (requires multipart/form-data with field name 'file')
router.post('/upload', upload.single('file'), uploadDocument);

// REST CRUD routes
router.route('/')
  .get(getDocuments);

router.route('/:id')
  .get(getDocumentById)
  .put(updateDocument)
  .delete(deleteDocument);

module.exports = router;
