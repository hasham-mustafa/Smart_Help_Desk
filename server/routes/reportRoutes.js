const express = require('express');
const reportController = require('../controllers/reportController');
const authenticateToken = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');

const router = express.Router();

router.use(authenticateToken);
router.get(
    '/technician-productivity',
    roleMiddleware('Technician', 'Team Lead', 'Admin'),
    reportController.getTechnicianProductivity
);
router.get(
    '/ticket-aging',
    roleMiddleware('Technician', 'Team Lead', 'Admin'),
    reportController.getTicketAging
);
router.get(
    '/sla-compliance',
    roleMiddleware('Team Lead', 'Admin'),
    reportController.getSlaCompliance
);
router.get(
    '/recurring-failures',
    roleMiddleware('Team Lead', 'Admin'),
    reportController.getRecurringFailures
);
router.get(
    '/satisfaction',
    roleMiddleware('Team Lead', 'Admin'),
    reportController.getSatisfactionSummary
);

module.exports = router;
