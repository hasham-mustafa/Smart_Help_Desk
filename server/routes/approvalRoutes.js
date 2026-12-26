const express = require('express');
const approvalController = require('../controllers/approvalController');
const authenticateToken = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const { validate } = require('../validators/ticketValidators');
const {
    approveRequestSchema,
    rejectRequestSchema,
    approvalIdSchema
} = require('../validators/approvalValidator');

const router = express.Router();

const validateRequest = (schema, getInput, assignBody = false) => (req, res, next) => {
    try {
        const value = validate(schema, getInput(req));
        if (assignBody) {
            req.body = value;
        }
        return next();
    } catch (error) {
        return next(error);
    }
};

router.use(authenticateToken);

router.get(
    '/pending',
    roleMiddleware('Asset Manager', 'Admin'),
    approvalController.getPendingApprovals
);
router.get(
    '/:id/history',
    validateRequest(approvalIdSchema, (req) => req.params.id),
    approvalController.getApprovalHistory
);
router.get(
    '/:id',
    roleMiddleware('Asset Manager', 'Admin'),
    validateRequest(approvalIdSchema, (req) => req.params.id),
    approvalController.getApprovalById
);
router.patch(
    '/:id/approve',
    roleMiddleware('Asset Manager', 'Admin'),
    validateRequest(approvalIdSchema, (req) => req.params.id),
    validateRequest(approveRequestSchema, (req) => req.body || {}, true),
    approvalController.approveRequest
);
router.patch(
    '/:id/reject',
    roleMiddleware('Asset Manager', 'Admin'),
    validateRequest(approvalIdSchema, (req) => req.params.id),
    validateRequest(rejectRequestSchema, (req) => req.body || {}, true),
    approvalController.rejectRequest
);

module.exports = router;
