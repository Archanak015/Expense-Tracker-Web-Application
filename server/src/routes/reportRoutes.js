const express = require('express');
const reportController = require('../controllers/reportController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/monthly', reportController.getMonthlyReport);
router.get('/monthly/pdf', reportController.downloadMonthlyPdfReport);
router.get('/monthly/csv', reportController.downloadMonthlyCsvReport);

module.exports = router;
