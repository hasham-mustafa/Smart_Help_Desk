const express = require('express');
const supportTeamController = require('../controllers/supportTeamController');
const authenticateToken = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');

const router = express.Router();

router.use(authenticateToken);
router.use(roleMiddleware('Team Lead', 'Admin'));

router.get('/', supportTeamController.getSupportTeams);

module.exports = router;
