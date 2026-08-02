const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');

const taskRouter = require('./taskRoutes');

// Mount task router
router.use('/:projectId/tasks', taskRouter);
const {
  getProjects,
  getProjectStats,
  getProjectById,
  createProject,
  updateProject,
  archiveProject,
  addMember,
  removeMember,
  deleteProject,
  getProjectWorkforce,
  addProjectWorker,
  removeProjectWorker
} = require('../controllers/projectController');

const { getProjectAttendanceStats } = require('../controllers/attendanceController');

// All project routes require authentication
router.use(protect);

// Routes
router.get('/', getProjects);
router.get('/stats', getProjectStats);
router.get('/:id', getProjectById);

// Creation restricted to Admin and Project Manager
router.post('/', authorize('Admin', 'Project Manager'), createProject);

// Updates allowed for Admin, Project Manager, Foreman (RBAC inside controller)
router.put('/:id', authorize('Admin', 'Project Manager', 'Foreman'), updateProject);

// Archive and members restricted to Admin and Project Manager
router.patch('/:id/archive', authorize('Admin', 'Project Manager'), archiveProject);
router.post('/:id/members', authorize('Admin', 'Project Manager'), addMember);
router.delete('/:id/members/:userId', authorize('Admin', 'Project Manager'), removeMember);

// Hard delete strictly for Admin
router.delete('/:id', authorize('Admin'), deleteProject);

// Workforce management inside projects
router.get('/:id/workforce', getProjectWorkforce);
router.post('/:id/workforce', addProjectWorker);
router.delete('/:id/workforce/:workerId', removeProjectWorker);

// Attendance stats inside projects
router.get('/:id/attendance', getProjectAttendanceStats);

module.exports = router;
