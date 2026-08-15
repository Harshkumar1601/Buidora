const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const { getOverviewReport, getProjectReport, getDailyReport } = require('../controllers/reportController');

router.use(protect);
router.use(authorize('Admin', 'Project Manager', 'Foreman'));

router.get('/overview', getOverviewReport);
router.get('/project/:projectId', getProjectReport);
router.get('/daily', getDailyReport);

module.exports = router;
