const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getAllUsers,
  getUserById,
  createUser,
  updateUserRole,
  toggleUserActive,
} = require('../controllers/userController');

// All user management routes are Admin-only
router.use(protect, authorize('Admin'));

router.get('/', getAllUsers);
router.get('/:id', getUserById);
router.post('/', createUser);
router.put('/:id/role', updateUserRole);
router.patch('/:id/toggle-active', toggleUserActive);

module.exports = router;
