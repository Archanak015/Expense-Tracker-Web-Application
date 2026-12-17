const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/monthly', analyticsController.getMonthly);
router.get('/yearly', analyticsController.getYearly);
router.get('/category', analyticsController.getCategories);
router.get('/categories', analyticsController.getCategories);
router.get('/income-vs-expense', analyticsController.getIncomeVsExpense);
router.get('/savings-trend', analyticsController.getSavingsTrend);
router.get('/budget-usage', analyticsController.getBudgetUsage);
router.get('/dashboard', analyticsController.getDashboard);

module.exports = router;
