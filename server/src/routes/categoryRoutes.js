const express = require('express');
const categoryController = require('../controllers/categoryController');
const { protect } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const {
  idParamValidator,
  createCategoryValidator,
  updateCategoryValidator,
} = require('../validators/transactionValidator');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(categoryController.getCategories)
  .post(createCategoryValidator, validate, categoryController.createCategory);

router
  .route('/:id')
  .put(updateCategoryValidator, validate, categoryController.updateCategory)
  .delete(idParamValidator, validate, categoryController.deleteCategory);

module.exports = router;
