const express = require('express');
const userController = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');
const { uploadAvatar, verifyUploadedImage } = require('../middleware/uploadMiddleware');
const validate = require('../middleware/validateMiddleware');
const { updateProfileValidator, changePasswordValidator } = require('../validators/userValidator');

const router = express.Router();

router.use(protect);

router.get('/profile', userController.getProfile);
router.put('/profile', updateProfileValidator, validate, userController.updateProfile);
router.put('/change-password', changePasswordValidator, validate, userController.changePassword);
router.put('/password', changePasswordValidator, validate, userController.changePassword);
router.post(
  '/avatar',
  uploadAvatar.single('avatar'),
  verifyUploadedImage,
  userController.uploadAvatar
);
router.delete('/account', userController.deleteAccount);

module.exports = router;
