const express = require('express');
const auditLogController = require('../controllers/auditLogController');
const authenticateToken = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');

const router = express.Router();

router.use(authenticateToken, roleMiddleware('Admin'));
router.get('/', auditLogController.getAuditLogs);
router.get('/:id', auditLogController.getAuditLogById);

module.exports = router;
