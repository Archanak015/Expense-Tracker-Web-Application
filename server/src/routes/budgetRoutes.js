const express = require('express');
const budgetController = require('../controllers/budgetController');
const { protect } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const { idParamValidator } = require('../validators/transactionValidator');
const {
  createBudgetValidator,
  updateBudgetValidator,
} = require('../validators/budgetValidator');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(budgetController.getBudgets)
  .post(createBudgetValidator, validate, budgetController.createBudget);

router
  .route('/:id')
  .get(idParamValidator, validate, budgetController.getBudgetById)
  .put(updateBudgetValidator, validate, budgetController.updateBudget)
  .delete(idParamValidator, validate, budgetController.deleteBudget);

module.exports = router;
