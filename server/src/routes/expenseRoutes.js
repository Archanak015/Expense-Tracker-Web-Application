const express = require('express');
const expenseController = require('../controllers/expenseController');
const { protect } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const {
  idParamValidator,
  createExpenseValidator,
  updateExpenseValidator,
} = require('../validators/transactionValidator');

const router = express.Router();

router.use(protect);

router.get('/export', expenseController.exportExpenses);
router.post('/import', expenseController.importExpenses);

router
  .route('/')
  .get(expenseController.getExpenses)
  .post(createExpenseValidator, validate, expenseController.createExpense);

router
  .route('/:id')
  .get(idParamValidator, validate, expenseController.getExpenseById)
  .put(updateExpenseValidator, validate, expenseController.updateExpense)
  .delete(idParamValidator, validate, expenseController.deleteExpense);

module.exports = router;
