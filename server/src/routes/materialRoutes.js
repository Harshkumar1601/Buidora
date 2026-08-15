const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  createMaterial,
  getMaterials,
  getMaterialById,
  updateMaterial,
  deleteMaterial,
} = require('../controllers/materialController');

// All material routes require authentication
router.use(protect);

router.route('/')
  .get(getMaterials)
  .post(authorize('Admin', 'Project Manager', 'Foreman'), createMaterial);

router.route('/:id')
  .get(getMaterialById)
  .put(authorize('Admin', 'Project Manager'), updateMaterial)
  .delete(authorize('Admin', 'Project Manager'), deleteMaterial);

module.exports = router;
