const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  createExpense,
  getExpenses,
  getExpenseById,
  updateExpense,
  deleteExpense,
  getProjectFinancialSummary,
} = require('../controllers/expenseController');

const upload = require('../middleware/uploadMiddleware');

// All expense routes require authentication
router.use(protect);

router.route('/')
  .get(getExpenses)
  .post(authorize('Admin', 'Project Manager', 'Foreman'), upload.single('receipt'), createExpense);

router.get('/summary/:projectId', getProjectFinancialSummary);

router.route('/:id')
  .get(getExpenseById)
  .put(authorize('Admin', 'Project Manager'), upload.single('receipt'), updateExpense)
  .delete(authorize('Admin', 'Project Manager'), deleteExpense);

module.exports = router;
