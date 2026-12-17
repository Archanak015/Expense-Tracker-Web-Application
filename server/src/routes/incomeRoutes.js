const express = require('express');
const incomeController = require('../controllers/incomeController');
const { protect } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const {
  idParamValidator,
  createIncomeValidator,
  updateIncomeValidator,
} = require('../validators/transactionValidator');

const router = express.Router();

router.use(protect);

router.get('/export', incomeController.exportIncomes);
router.post('/import', incomeController.importIncomes);

router
  .route('/')
  .get(incomeController.getIncomes)
  .post(createIncomeValidator, validate, incomeController.createIncome);

router
  .route('/:id')
  .get(idParamValidator, validate, incomeController.getIncomeById)
  .put(updateIncomeValidator, validate, incomeController.updateIncome)
  .delete(idParamValidator, validate, incomeController.deleteIncome);

module.exports = router;
