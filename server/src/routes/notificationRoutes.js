const express = require('express');
const notificationController = require('../controllers/notificationController');
const { protect } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const { idParamValidator } = require('../validators/transactionValidator');

const router = express.Router();

router.use(protect);

router.get('/', notificationController.getNotifications);
router.post('/check-alerts', notificationController.checkAlerts);
router.put('/read-all', notificationController.markAllAsRead);
router.patch('/read-all', notificationController.markAllAsRead);
router.put('/:id/read', idParamValidator, validate, notificationController.markAsRead);
router.patch('/:id/read', idParamValidator, validate, notificationController.markAsRead);
router.delete('/:id', idParamValidator, validate, notificationController.deleteNotification);

module.exports = router;
