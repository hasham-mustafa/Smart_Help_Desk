const express = require('express');
const slaController = require('../controllers/slaController');
const authenticateToken = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');

const router = express.Router();

router.use(authenticateToken, roleMiddleware('Admin'));
router.get('/', slaController.listPolicies);
router.post('/', slaController.createPolicy);
router.patch('/:id', slaController.updatePolicy);

module.exports = router;
