const Project = require('../models/Project');
const Task = require('../models/Task');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Expense = require('../models/Expense');
const Material = require('../models/Material');
const mongoose = require('mongoose');

// Helper for sending API response
const sendResponse = (res, statusCode, success, message, data = null) => {
  res.status(statusCode).json({ success, message, data });
};

// Error helper
const sendError = (res, statusCode, message) => {
  sendResponse(res, statusCode, false, message);
};

// Check if user has access to a project
const checkProjectAccess = async (projectId, user) => {
  const project = await Project.findById(projectId);
  if (!project) return { hasAccess: false, error: 'Project not found', project: null };

  if (user.role === 'Admin') return { hasAccess: true, project };

  if (user.role === 'Project Manager') {
    if (project.projectManager.toString() === user._id.toString()) {
      return { hasAccess: true, project };
    }
  }

  const isAssignedWorker = project.assignedWorkers.some(id => id.toString() === user._id.toString());
  if (isAssignedWorker) {
    if (user.role === 'Foreman') {
      return { hasAccess: true, project };
    }
  }

  return { hasAccess: false, error: 'Access denied to this project', project: null };
};

// Derived task schedule status helper from Phase 9
const getTaskScheduleStatus = (task, taskMap) => {
  if (task.status === 'completed' || task.progress === 100) {
    return 'COMPLETED';
  }
  if (task.status === 'cancelled') {
    return 'CANCELLED';
  }
  if (task.status === 'on_hold') {
    return 'ON_HOLD';
  }

  const validDeps = (task.dependencies || []).filter(dep => dep !== null);

  if (validDeps.length > 0) {
    const incompleteDeps = validDeps.filter(dep => {
      const depTask = taskMap.get(dep.toString());
      return !depTask || (depTask.status !== 'completed' && depTask.progress !== 100);
    });

    if (incompleteDeps.length > 0) {
      return 'BLOCKED';
    }
  }

  if (task.status === 'in_progress') {
    return 'IN PROGRESS';
  }

  return 'READY';
};

/**
 * @desc    Get organization-wide portfolio analytics overview (All Projects)
 * @route   GET /api/reports/overview
 * @access  Private (Admin, PM, Foreman)
 */
const getOverviewReport = async (req, res) => {
  try {
    let projectQuery = {};
    if (req.user.role === 'Project Manager') {
      projectQuery.projectManager = req.user._id;
    } else if (req.user.role === 'Foreman') {
      projectQuery.assignedWorkers = req.user._id;
    }

    const projects = await Project.find(projectQuery);
    const projectIds = projects.map(p => p._id);

    if (projectIds.length === 0) {
      return sendResponse(res, 200, true, 'No accessible projects found', {
        stats: {
          totalProjects: 0,
          activeProjects: 0,
          completedProjects: 0,
          totalBudget: 0,
          actualCost: 0,
          remainingBudget: 0,
          budgetUtilization: 0,
          totalTasks: 0,
          completedTasks: 0,
          overdueTasks: 0,
          upcomingTasks: 0,
          workforceCount: 0,
          attendanceRate: 0
        },
        projectsSummary: [],
        expensesByCategory: [],
        costTrend: [],
        tasksByStatus: {
          completed: 0,
          inProgress: 0,
          ready: 0,
          blocked: 0,
          onHold: 0,
          cancelled: 0
        },
        materialsByCategory: [],
        materialsCostByCategory: [],
        lowStockItems: []
      });
    }

    const { startDate, endDate } = req.query;
    const totalBudget = projects.reduce((sum, p) => sum + (p.budget || 0), 0);
    
    // Expense Match Query
    const expenseMatch = { project: { $in: projectIds } };
    if (startDate && endDate) {
      expenseMatch.date = { $gte: new Date(startDate), $lte: new Date(endDate) };
    }

    // Actual Cost from Expenses
    const expenseAgg = await Expense.aggregate([
      { $match: expenseMatch },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    const actualCost = expenseAgg.length > 0 ? expenseAgg[0].total : 0;

    // Expenses by Category
    const expensesByCategory = await Expense.aggregate([
      { $match: expenseMatch },
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
      { $sort: { total: -1 } }
    ]);

    // Cost Trend over Time
    let groupFormat = '%Y-%m-%d'; // Default daily
    if (startDate && endDate) {
      const diffDays = Math.ceil(Math.abs(new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24));
      if (diffDays > 90) {
        groupFormat = '%Y-%m'; // Monthly
      } else if (diffDays > 30) {
        groupFormat = '%Y-%U'; // Weekly
      }
    }
    const costTrend = await Expense.aggregate([
      { $match: expenseMatch },
      {
        $group: {
          _id: { $dateToString: { format: groupFormat, date: '$date' } },
          total: { $sum: '$amount' }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Tasks Statistics
    const tasks = await Task.find({ project: { $in: projectIds } });
    const taskMap = new Map(tasks.map(t => [t._id.toString(), t]));
    
    const processedTasks = tasks.map(t => {
      const taskObj = t.toObject ? t.toObject({ virtuals: true }) : t;
      taskObj.scheduleStatus = getTaskScheduleStatus(taskObj, taskMap);
      return taskObj;
    });

    const totalTasks = processedTasks.length;
    const completedTasks = processedTasks.filter(t => t.scheduleStatus === 'COMPLETED').length;
    const inProgressTasks = processedTasks.filter(t => t.scheduleStatus === 'IN PROGRESS').length;
    const readyTasks = processedTasks.filter(t => t.scheduleStatus === 'READY').length;
    const blockedTasks = processedTasks.filter(t => t.scheduleStatus === 'BLOCKED').length;
    const onHoldTasks = processedTasks.filter(t => t.scheduleStatus === 'ON_HOLD').length;
    const cancelledTasks = processedTasks.filter(t => t.scheduleStatus === 'CANCELLED').length;

    const today = new Date();
    const overdueTasksCount = processedTasks.filter(t => {
      const isFinished = t.scheduleStatus === 'COMPLETED' || t.status === 'cancelled';
      return !isFinished && t.dueDate && new Date(t.dueDate) < today;
    }).length;

    const nextWeek = new Date();
    nextWeek.setDate(today.getDate() + 7);
    const upcomingTasksCount = processedTasks.filter(t => {
      const isFinished = t.scheduleStatus === 'COMPLETED' || t.status === 'cancelled';
      return !isFinished && t.dueDate && new Date(t.dueDate) >= today && new Date(t.dueDate) <= nextWeek;
    }).length;

    const totalProgress = processedTasks.reduce((sum, t) => sum + (t.progress || 0), 0);
    const averageProgress = totalTasks > 0 ? Math.round(totalProgress / totalTasks) : 0;

    // Attendance stats
    const attendanceMatch = { project: { $in: projectIds } };
    if (startDate && endDate) {
      attendanceMatch.date = { $gte: new Date(startDate), $lte: new Date(endDate) };
    }
    const attendanceAgg = await Attendance.aggregate([
      { $match: attendanceMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    let present = 0, absent = 0, halfDay = 0, leave = 0;
    attendanceAgg.forEach(item => {
      if (item._id === 'Present') present = item.count;
      else if (item._id === 'Absent') absent = item.count;
      else if (item._id === 'Half Day') halfDay = item.count;
      else if (item._id === 'Leave') leave = item.count;
    });

    const totalAttendanceRecords = present + absent + halfDay + leave;
    const attendanceRate = totalAttendanceRecords > 0 
      ? ((present + halfDay * 0.5) / totalAttendanceRecords) * 100 
      : 0;

    // Unique workforce assigned count
    const assignedWorkerSet = new Set();
    projects.forEach(p => {
      (p.assignedWorkers || []).forEach(id => assignedWorkerSet.add(id.toString()));
    });
    const workforceCount = assignedWorkerSet.size;

    // Material totals
    const materialMatch = { project: { $in: projectIds } };
    const totalMaterials = await Material.countDocuments(materialMatch);
    const materialAgg = await Material.aggregate([
      { $match: materialMatch },
      { $group: { _id: null, totalValue: { $sum: '$totalCost' } } }
    ]);
    const totalInventoryValue = materialAgg.length > 0 ? materialAgg[0].totalValue : 0;

    const lowStockCount = await Material.countDocuments({
      ...materialMatch,
      minimumStock: { $gt: 0 },
      $expr: { $lte: ['$quantity', '$minimumStock'] }
    });

    const materialsByCategory = await Material.aggregate([
      { $match: materialMatch },
      { $group: { _id: '$category', totalCost: { $sum: '$totalCost' }, totalQuantity: { $sum: '$quantity' } } },
      { $sort: { totalCost: -1 } }
    ]);

    // Projects summary list
    const projectsSummary = await Promise.all(projects.map(async (proj) => {
      const projId = proj._id;
      const projExpMatch = { project: projId };
      if (startDate && endDate) {
        projExpMatch.date = { $gte: new Date(startDate), $lte: new Date(endDate) };
      }
      const projExpAgg = await Expense.aggregate([
        { $match: projExpMatch },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]);
      const pCost = projExpAgg.length > 0 ? projExpAgg[0].total : 0;
      const pRemaining = (proj.budget || 0) - pCost;
      const pUtilization = proj.budget > 0 ? (pCost / proj.budget) * 100 : 0;

      const projTasksList = processedTasks.filter(t => t.project.toString() === projId.toString());
      const pTasksCount = projTasksList.length;
      const pCompletedCount = projTasksList.filter(t => t.scheduleStatus === 'COMPLETED').length;
      const pOverdueCount = projTasksList.filter(t => {
        const isFinished = t.scheduleStatus === 'COMPLETED' || t.status === 'cancelled';
        return !isFinished && t.dueDate && new Date(t.dueDate) < today;
      }).length;
      
      const pProgressSum = projTasksList.reduce((sum, t) => sum + (t.progress || 0), 0);
      const pAvgProgress = pTasksCount > 0 ? Math.round(pProgressSum / pTasksCount) : 0;

      let pHealth = 'ON TRACK';
      if (pOverdueCount > 0) {
        if (pOverdueCount / pTasksCount > 0.2) pHealth = 'DELAYED';
        else pHealth = 'AT RISK';
      }

      return {
        _id: proj._id,
        name: proj.name,
        projectCode: proj.projectCode,
        budget: proj.budget || 0,
        actualCost: pCost,
        remaining: pRemaining,
        utilization: pUtilization,
        tasks: pTasksCount,
        completed: pCompletedCount,
        overdue: pOverdueCount,
        progress: pAvgProgress,
        scheduleStatus: pHealth
      };
    }));

    sendResponse(res, 200, true, 'Portfolio overview analytics generated successfully', {
      stats: {
        totalProjects: projects.length,
        activeProjects: projects.filter(p => p.status === 'Active').length,
        completedProjects: projects.filter(p => p.status === 'Completed').length,
        totalBudget,
        actualCost,
        remainingBudget: totalBudget - actualCost,
        budgetUtilization: totalBudget > 0 ? (actualCost / totalBudget) * 100 : 0,
        totalTasks,
        completedTasks,
        overdueTasks: overdueTasksCount,
        upcomingTasks: upcomingTasksCount,
        workforceCount,
        attendanceRate
      },
      projectsSummary,
      expensesByCategory,
      costTrend,
      tasksByStatus: {
        completed: completedTasks,
        inProgress: inProgressTasks,
        ready: readyTasks,
        blocked: blockedTasks,
        onHold: onHoldTasks,
        cancelled: cancelledTasks
      },
      materialsByCategory,
      lowStockItemsCount: lowStockCount
    });

  } catch (err) {
    sendError(res, 500, err.message || 'Server error while compiling reports overview');
  }
};

/**
 * @desc    Get detailed report metrics for a specific project
 * @route   GET /api/reports/project/:projectId
 * @access  Private (Admin, PM, Foreman)
 */
const getProjectReport = async (req, res) => {
  try {
    const { projectId } = req.params;
    const access = await checkProjectAccess(projectId, req.user);
    if (!access.hasAccess) return sendError(res, 403, access.error);

    const project = access.project;
    const { startDate, endDate } = req.query;

    // Project expenses
    const expenseMatch = { project: new mongoose.Types.ObjectId(projectId) };
    if (startDate && endDate) {
      expenseMatch.date = { $gte: new Date(startDate), $lte: new Date(endDate) };
    }

    const expenseAgg = await Expense.aggregate([
      { $match: expenseMatch },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    const actualCost = expenseAgg.length > 0 ? expenseAgg[0].total : 0;
    const remainingBudget = (project.budget || 0) - actualCost;
    const budgetUtilization = project.budget > 0 ? (actualCost / project.budget) * 100 : 0;

    // Expenses by Category
    const expensesByCategory = await Expense.aggregate([
      { $match: expenseMatch },
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
      { $sort: { total: -1 } }
    ]);

    // Average Expense
    const avgExpenseAgg = await Expense.aggregate([
      { $match: expenseMatch },
      { $group: { _id: null, average: { $avg: '$amount' }, maxExpense: { $max: '$amount' } } }
    ]);
    const averageExpense = avgExpenseAgg.length > 0 ? Math.round(avgExpenseAgg[0].average) : 0;
    const maxExpense = avgExpenseAgg.length > 0 ? avgExpenseAgg[0].maxExpense : 0;

    // Cost Trend over Time
    let groupFormat = '%Y-%m-%d';
    if (startDate && endDate) {
      const diffDays = Math.ceil(Math.abs(new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24));
      if (diffDays > 90) {
        groupFormat = '%Y-%m';
      } else if (diffDays > 30) {
        groupFormat = '%Y-%U';
      }
    }
    const costTrend = await Expense.aggregate([
      { $match: expenseMatch },
      {
        $group: {
          _id: { $dateToString: { format: groupFormat, date: '$date' } },
          total: { $sum: '$amount' }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Project tasks
    const tasks = await Task.find({ project: projectId });
    const taskMap = new Map(tasks.map(t => [t._id.toString(), t]));
    
    const processedTasks = tasks.map(t => {
      const taskObj = t.toObject ? t.toObject({ virtuals: true }) : t;
      taskObj.scheduleStatus = getTaskScheduleStatus(taskObj, taskMap);
      return taskObj;
    });

    const totalTasks = processedTasks.length;
    const completedTasks = processedTasks.filter(t => t.scheduleStatus === 'COMPLETED').length;
    const inProgressTasks = processedTasks.filter(t => t.scheduleStatus === 'IN PROGRESS').length;
    const readyTasks = processedTasks.filter(t => t.scheduleStatus === 'READY').length;
    const blockedTasks = processedTasks.filter(t => t.scheduleStatus === 'BLOCKED').length;
    const onHoldTasks = processedTasks.filter(t => t.scheduleStatus === 'ON_HOLD').length;
    const cancelledTasks = processedTasks.filter(t => t.scheduleStatus === 'CANCELLED').length;

    const today = new Date();
    const overdueTasksCount = processedTasks.filter(t => {
      const isFinished = t.scheduleStatus === 'COMPLETED' || t.status === 'cancelled';
      return !isFinished && t.dueDate && new Date(t.dueDate) < today;
    }).length;

    const nextWeek = new Date();
    nextWeek.setDate(today.getDate() + 7);
    const upcomingTasksCount = processedTasks.filter(t => {
      const isFinished = t.scheduleStatus === 'COMPLETED' || t.status === 'cancelled';
      return !isFinished && t.dueDate && new Date(t.dueDate) >= today && new Date(t.dueDate) <= nextWeek;
    }).length;

    const totalProgress = processedTasks.reduce((sum, t) => sum + (t.progress || 0), 0);
    const averageProgress = totalTasks > 0 ? Math.round(totalProgress / totalTasks) : 0;

    let health = 'ON TRACK';
    if (overdueTasksCount > 0) {
      if (overdueTasksCount / totalTasks > 0.2) health = 'DELAYED';
      else health = 'AT RISK';
    }

    // Attendance stats
    const attendanceMatch = { project: new mongoose.Types.ObjectId(projectId) };
    if (startDate && endDate) {
      attendanceMatch.date = { $gte: new Date(startDate), $lte: new Date(endDate) };
    }
    const attendanceAgg = await Attendance.aggregate([
      { $match: attendanceMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    let present = 0, absent = 0, halfDay = 0, leave = 0, holiday = 0;
    attendanceAgg.forEach(item => {
      if (item._id === 'Present') present = item.count;
      else if (item._id === 'Absent') absent = item.count;
      else if (item._id === 'Half Day') halfDay = item.count;
      else if (item._id === 'Leave') leave = item.count;
      else if (item._id === 'Holiday') holiday = item.count;
    });

    const totalAttendanceRecords = present + absent + halfDay + leave;
    const attendanceRate = totalAttendanceRecords > 0 
      ? ((present + halfDay * 0.5) / totalAttendanceRecords) * 100 
      : 0;

    // Workforce Details (assigned workers)
    const workforceCount = (project.assignedWorkers || []).length;
    const workers = await User.find({ _id: { $in: project.assignedWorkers } });
    
    // Group workers by workerRole (Trade)
    const workersByTrade = {};
    workers.forEach(w => {
      const trade = w.workerRole || 'Helper';
      workersByTrade[trade] = (workersByTrade[trade] || 0) + 1;
    });
    
    const workforceByTradeList = Object.keys(workersByTrade).map(key => ({
      _id: key,
      count: workersByTrade[key]
    }));

    // Material Inventory details
    const materialMatch = { project: new mongoose.Types.ObjectId(projectId) };
    const totalMaterials = await Material.countDocuments(materialMatch);
    const materialAgg = await Material.aggregate([
      { $match: materialMatch },
      { $group: { _id: null, totalValue: { $sum: '$totalCost' } } }
    ]);
    const totalInventoryValue = materialAgg.length > 0 ? materialAgg[0].totalValue : 0;

    const lowStockCount = await Material.countDocuments({
      ...materialMatch,
      minimumStock: { $gt: 0 },
      $expr: { $lte: ['$quantity', '$minimumStock'] }
    });

    const materialsByCategory = await Material.aggregate([
      { $match: materialMatch },
      { $group: { _id: '$category', totalCost: { $sum: '$totalCost' }, totalQuantity: { $sum: '$quantity' } } },
      { $sort: { totalCost: -1 } }
    ]);

    const lowStockMaterials = await Material.find({
      ...materialMatch,
      minimumStock: { $gt: 0 },
      $expr: { $lte: ['$quantity', '$minimumStock'] }
    });

    sendResponse(res, 200, true, 'Project detailed report generated successfully', {
      project: {
        _id: project._id,
        name: project.name,
        projectCode: project.projectCode,
        budget: project.budget,
        startDate: project.startDate,
        expectedEndDate: project.expectedEndDate,
        progressPercentage: project.progressPercentage
      },
      stats: {
        totalBudget: project.budget,
        actualCost,
        remainingBudget,
        budgetUtilization,
        totalTasks,
        completedTasks,
        overdueTasks: overdueTasksCount,
        upcomingTasks: upcomingTasksCount,
        workforceCount,
        attendanceRate
      },
      expensesByCategory,
      expenseMetrics: {
        averageExpense,
        maxExpense
      },
      costTrend,
      tasksByStatus: {
        completed: completedTasks,
        inProgress: inProgressTasks,
        ready: readyTasks,
        blocked: blockedTasks,
        onHold: onHoldTasks,
        cancelled: cancelledTasks
      },
      schedulePerformance: {
        onTime: totalTasks - overdueTasksCount - completedTasks,
        overdue: overdueTasksCount,
        upcoming: upcomingTasksCount,
        blocked: blockedTasks,
        averageProgress,
        health
      },
      attendanceDetails: {
        attendanceRate,
        present,
        absent,
        halfDay,
        leave,
        holiday
      },
      workforceByTrade: workforceByTradeList,
      materialInventory: {
        totalMaterials,
        totalValue: totalInventoryValue,
        lowStockCount,
        materialsByCategory,
        lowStockMaterials
      }
    });

  } catch (err) {
    sendError(res, 500, err.message || 'Server error while compiling project detailed report');
  }
};

/**
 * @desc    Get Daily Site Report details for a specific date
 * @route   GET /api/reports/daily
 * @access  Private (Admin, PM, Foreman)
 */
const getDailyReport = async (req, res) => {
  try {
    const { projectId, date } = req.query;
    if (!date) return sendError(res, 400, 'Date parameter is required');

    // Parse date to start and end of that day
    const reportDate = new Date(date);
    if (isNaN(reportDate.getTime())) return sendError(res, 400, 'Invalid date format');

    const startOfDay = new Date(reportDate.getFullYear(), reportDate.getMonth(), reportDate.getDate(), 0, 0, 0, 0);
    const endOfDay = new Date(reportDate.getFullYear(), reportDate.getMonth(), reportDate.getDate(), 23, 59, 59, 999);

    // Access projects list authorized for the user
    let projectQuery = {};
    if (req.user.role === 'Project Manager') {
      projectQuery.projectManager = req.user._id;
    } else if (req.user.role === 'Foreman') {
      projectQuery.assignedWorkers = req.user._id;
    }

    if (projectId && projectId !== 'all') {
      projectQuery._id = projectId;
      // Also verify project access
      const access = await checkProjectAccess(projectId, req.user);
      if (!access.hasAccess) return sendError(res, 403, access.error);
    }

    const projects = await Project.find(projectQuery);
    const projectIds = projects.map(p => p._id);

    if (projectIds.length === 0) {
      return sendResponse(res, 200, true, 'No accessible projects found', {
        attendance: [],
        expenses: [],
        materials: [],
        tasks: [],
        stats: {
          totalExpenses: 0,
          workersPresent: 0,
          materialsCount: 0,
          tasksCount: 0
        }
      });
    }

    // 1. Attendance today
    const attendance = await Attendance.find({
      project: { $in: projectIds },
      date: { $gte: startOfDay, $lte: endOfDay }
    }).populate('worker', 'name email workerRole dailyWage');

    // 2. Expenses today
    const expenses = await Expense.find({
      project: { $in: projectIds },
      date: { $gte: startOfDay, $lte: endOfDay }
    }).populate('createdBy', 'name email').populate('project', 'name projectCode');

    // 3. Materials purchased today
    const materials = await Material.find({
      project: { $in: projectIds },
      purchaseDate: { $gte: startOfDay, $lte: endOfDay }
    }).populate('addedBy', 'name email').populate('project', 'name projectCode');

    // 4. Tasks updated today or scheduled today
    const tasks = await Task.find({
      project: { $in: projectIds },
      $or: [
        { updatedAt: { $gte: startOfDay, $lte: endOfDay } },
        { startDate: { $lte: endOfDay }, dueDate: { $gte: startOfDay } }
      ]
    }).populate('assignedTo', 'name email role').populate('project', 'name projectCode');

    // Summary calculations
    const totalExpenses = expenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);
    const workersPresent = attendance.filter(att => att.status === 'Present' || att.status === 'Half Day').length;

    sendResponse(res, 200, true, 'Daily site report compiled successfully', {
      attendance,
      expenses,
      materials,
      tasks,
      stats: {
        totalExpenses,
        workersPresent,
        materialsCount: materials.length,
        tasksCount: tasks.length
      }
    });

  } catch (err) {
    sendError(res, 500, err.message || 'Server error while compiling daily report');
  }
};

module.exports = {
  getOverviewReport,
  getProjectReport,
  getDailyReport
};
