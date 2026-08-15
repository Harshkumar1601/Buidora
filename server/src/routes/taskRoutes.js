const express = require('express');
const router = express.Router({ mergeParams: true });
const {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
  getProjectSchedule
} = require('../controllers/taskController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/project/:projectId/schedule', getProjectSchedule);

// If this router is mounted at /api/projects/:projectId/tasks
router.route('/')
  .get(getTasks)
  .post(createTask);

// If this router is mounted at /api/tasks (without projectId)
// Because we used mergeParams, these will still work.
router.route('/:id')
  .get(getTaskById)
  .put(updateTask)
  .delete(deleteTask);

// Expose alias PATCH routes per the user's specific request
// We can just map them to updateTask which handles all of it
router.patch('/:id/status', updateTask);
router.patch('/:id/progress', updateTask);
router.patch('/:id/assign', updateTask);

module.exports = router;
