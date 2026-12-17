const express = require('express');
const goalController = require('../controllers/goalController');
const { protect } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const { idParamValidator } = require('../validators/transactionValidator');
const {
  createGoalValidator,
  updateGoalValidator,
  contributeGoalValidator,
} = require('../validators/goalValidator');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(goalController.getGoals)
  .post(createGoalValidator, validate, goalController.createGoal);

router
  .route('/:id')
  .get(idParamValidator, validate, goalController.getGoalById)
  .put(updateGoalValidator, validate, goalController.updateGoal)
  .delete(idParamValidator, validate, goalController.deleteGoal);

router.post('/:id/contribute', contributeGoalValidator, validate, goalController.contributeGoal);

module.exports = router;
