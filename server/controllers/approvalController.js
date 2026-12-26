const approvalService = require('../services/approvalService');
const {
    approveRequestSchema,
    rejectRequestSchema,
    approvalQuerySchema,
    approvalIdSchema
} = require('../validators/approvalValidator');
const { validate } = require('../validators/ticketValidators');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const getApprovalId = (req) => validate(approvalIdSchema, req.params.id);

const getPendingApprovals = wrapAsync(async (req, res) => {
    const query = validate(approvalQuerySchema, req.query);
    const result = await approvalService.getPendingApprovals(req.user, query);
    return res.status(200).json({
        success: true,
        approvals: result.approvals,
        pagination: result.pagination
    });
});

const getApprovalById = wrapAsync(async (req, res) => {
    const approval = await approvalService.getApprovalById(req.user, getApprovalId(req));
    return res.status(200).json({ success: true, approval });
});

const approveRequest = wrapAsync(async (req, res) => {
    const input = validate(approveRequestSchema, req.body || {});
    const approval = await approvalService.approveRequest(
        req.user,
        getApprovalId(req),
        input
    );
    return res.status(200).json({
        success: true,
        message: 'Service request approved successfully.',
        approval
    });
});

const rejectRequest = wrapAsync(async (req, res) => {
    const input = validate(rejectRequestSchema, req.body || {});
    const approval = await approvalService.rejectRequest(
        req.user,
        getApprovalId(req),
        input
    );
    return res.status(200).json({
        success: true,
        message: 'Service request rejected successfully.',
        approval
    });
});

const getApprovalHistory = wrapAsync(async (req, res) => {
    const history = await approvalService.getApprovalHistory(req.user, getApprovalId(req));
    return res.status(200).json({ success: true, history });
});

module.exports = {
    getPendingApprovals,
    getApprovalById,
    approveRequest,
    rejectRequest,
    getApprovalHistory
};
