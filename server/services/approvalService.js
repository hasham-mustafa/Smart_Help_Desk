const {
    sequelize,
    Approval,
    ApprovalHistory,
    ServiceRequest,
    User
} = require('../models');
const { Op } = require('sequelize');
const notificationService = require('./notificationService');
const auditLogService = require('./auditLogService');

const approverRoles = ['Asset Manager', 'Admin'];

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const getPositiveId = (value, label) => {
    if (
        (typeof value !== 'number' && typeof value !== 'string')
        || (typeof value === 'string' && !/^\d+$/.test(value.trim()))
    ) {
        throw httpError(400, `A valid ${label} is required.`);
    }

    const id = Number(value);
    if (!Number.isSafeInteger(id) || id <= 0) {
        throw httpError(400, `A valid ${label} is required.`);
    }
    return id;
};

const getActorId = (user) => {
    if (!user || !Number.isSafeInteger(user.id) || user.id <= 0) {
        throw httpError(400, 'An authenticated user is required for this operation.');
    }
    return user.id;
};

const userHasAnyRole = (user, roles) => Array.isArray(user.roles)
    && user.roles.some((role) => roles.includes(role.name));

const ensureApprover = (user) => {
    const actorId = getActorId(user);
    if (!userHasAnyRole(user, approverRoles)) {
        throw httpError(403, 'Only authorized approvers can perform this action.');
    }
    return actorId;
};

const validateApproveInput = (input) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw httpError(400, 'Approval details must be an object.');
    }
    const allowedFields = ['comments'];
    if (Object.keys(input).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'Approval details contain unsupported fields.');
    }
    if (input.comments === undefined || input.comments === null) {
        return { comments: null };
    }
    if (typeof input.comments !== 'string' || input.comments.trim().length > 5000) {
        throw httpError(400, 'comments must be a string of at most 5000 characters.');
    }

    return { comments: input.comments.trim() || null };
};

const validateRejectInput = (input) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw httpError(400, 'Rejection details must be an object.');
    }
    const allowedFields = ['reason'];
    if (Object.keys(input).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'Rejection details contain unsupported fields.');
    }
    if (typeof input.reason !== 'string' || !input.reason.trim()) {
        throw httpError(400, 'A rejection reason is required.');
    }
    if (input.reason.trim().length > 5000) {
        throw httpError(400, 'Rejection reason cannot exceed 5000 characters.');
    }

    return { reason: input.reason.trim() };
};

const requesterInclude = {
    model: User,
    as: 'requester',
    attributes: ['id', 'fullName', 'email']
};

const approverInclude = {
    model: User,
    as: 'approver',
    attributes: ['id', 'fullName', 'email']
};

const requestInclude = {
    model: ServiceRequest,
    as: 'request',
    attributes: [
        'id',
        'requesterId',
        'requestType',
        'title',
        'description',
        'status',
        'createdAt',
        'updatedAt'
    ],
    include: [requesterInclude]
};

const historyInclude = {
    model: ApprovalHistory,
    as: 'history',
    attributes: [
        'id',
        'approvalId',
        'oldStatus',
        'newStatus',
        'changedBy',
        'comments',
        'createdAt',
        'updatedAt'
    ],
    include: [{
        model: User,
        as: 'changedByUser',
        attributes: ['id', 'fullName']
    }],
    separate: true,
    order: [['createdAt', 'ASC'], ['id', 'ASC']]
};

const findApprovalDetails = (approvalId, transaction) => Approval.findByPk(approvalId, {
    include: [approverInclude, requestInclude, historyInclude],
    transaction
});

const getPendingApprovals = async (user, query = {}) => {
    const actorId = ensureApprover(user);
    const allowedFields = ['page', 'limit', 'search', 'requestType', 'sortBy', 'sortOrder'];
    if (!query || typeof query !== 'object' || Array.isArray(query)
        || Object.keys(query).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'Approval filters contain unsupported fields.');
    }

    const page = Number(query.page || 1);
    const limit = Number(query.limit || 20);
    if (!Number.isSafeInteger(page) || page < 1
        || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        throw httpError(400, 'Approval page and limit are invalid.');
    }
    if (query.search !== undefined
        && (typeof query.search !== 'string' || query.search.length > 200)) {
        throw httpError(400, 'Approval search must be a string of at most 200 characters.');
    }
    if (query.requestType !== undefined
        && !['Equipment', 'Software'].includes(query.requestType)) {
        throw httpError(400, 'Approval requestType is invalid.');
    }
    const sortBy = query.sortBy || 'createdAt';
    if (!['createdAt', 'requestTitle', 'requestType'].includes(sortBy)) {
        throw httpError(400, 'Approval sortBy is invalid.');
    }
    const sortOrder = typeof query.sortOrder === 'string'
        ? query.sortOrder.toUpperCase()
        : query.sortOrder === undefined ? 'DESC' : '';
    if (!['ASC', 'DESC'].includes(sortOrder)) {
        throw httpError(400, 'Approval sortOrder must be ASC or DESC.');
    }

    const requestWhere = { status: 'Pending' };
    if (query.requestType) {
        requestWhere.requestType = query.requestType;
    }
    if (query.search && query.search.trim()) {
        requestWhere[Op.or] = [
            { title: { [Op.iLike]: `%${query.search.trim()}%` } },
            { description: { [Op.iLike]: `%${query.search.trim()}%` } }
        ];
    }
    const pendingRequestInclude = {
        ...requestInclude,
        where: requestWhere,
        required: true
    };
    const order = sortBy === 'createdAt'
        ? [['createdAt', sortOrder], ['id', sortOrder]]
        : [[
            { model: ServiceRequest, as: 'request' },
            sortBy === 'requestTitle' ? 'title' : 'requestType',
            sortOrder
        ], ['id', sortOrder]];

    const result = await Approval.findAndCountAll({
        where: { approverId: actorId, status: 'Pending' },
        include: [
            approverInclude,
            pendingRequestInclude
        ],
        order,
        limit,
        offset: (page - 1) * limit,
        distinct: true
    });

    return {
        approvals: result.rows.map((approval) => approval.get({ plain: true })),
        pagination: {
            page,
            limit,
            total: result.count,
            totalPages: Math.ceil(result.count / limit)
        }
    };
};

const getApprovalById = async (user, id) => {
    const actorId = ensureApprover(user);
    const approvalId = getPositiveId(id, 'approval ID');
    const approval = await findApprovalDetails(approvalId);

    if (!approval) {
        throw httpError(404, 'Approval not found.');
    }
    if (approval.approverId !== actorId && !userHasAnyRole(user, ['Admin'])) {
        throw httpError(403, 'You do not have permission to access this approval.');
    }

    return approval.get({ plain: true });
};

const decideApproval = async (user, approvalId, decision, comments) => sequelize.transaction(
    async (transaction) => {
        const approval = await Approval.findByPk(approvalId, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!approval) {
            throw httpError(404, 'Approval not found.');
        }
        if (approval.approverId !== user.id) {
            throw httpError(403, 'You are not assigned as the approver for this request.');
        }
        if (approval.status !== 'Pending') {
            throw httpError(409, 'This approval has already been decided.');
        }

        const request = await ServiceRequest.findByPk(approval.requestId, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!request) {
            throw httpError(404, 'Service request not found.');
        }
        if (request.status !== 'Pending') {
            throw httpError(409, `This request cannot be decided because it is ${request.status}.`);
        }

        const oldStatus = approval.status;
        await approval.update({
            status: decision,
            comments,
            decidedAt: new Date()
        }, { transaction });
        await request.update({ status: decision }, { transaction });
        await ApprovalHistory.create({
            approvalId,
            oldStatus,
            newStatus: decision,
            changedBy: user.id,
            comments
        }, { transaction });
        await auditLogService.writeAuditLog({
            userId: user.id,
            action: `SERVICE_REQUEST_${decision.toUpperCase()}`,
            entityType: 'ServiceRequest',
            entityId: request.id,
            oldValues: { approvalStatus: oldStatus, requestStatus: 'Pending' },
            newValues: { approvalStatus: decision, requestStatus: decision },
            transaction
        });
        await notificationService.createNotification({
            userId: request.requesterId,
            title: `Service request ${decision.toLowerCase()}`,
            message: `${user.fullName} ${decision.toLowerCase()} your request "${request.title}".`
        }, transaction);

        const updatedApproval = await findApprovalDetails(approvalId, transaction);
        return updatedApproval.get({ plain: true });
    }
);

const approveRequest = async (user, id, input = {}) => {
    ensureApprover(user);
    const approvalId = getPositiveId(id, 'approval ID');
    const value = validateApproveInput(input);
    return decideApproval(user, approvalId, 'Approved', value.comments);
};

const rejectRequest = async (user, id, input = {}) => {
    ensureApprover(user);
    const approvalId = getPositiveId(id, 'approval ID');
    const value = validateRejectInput(input);
    return decideApproval(user, approvalId, 'Rejected', value.reason);
};

const getApprovalHistory = async (user, id) => {
    const actorId = getActorId(user);
    const approvalId = getPositiveId(id, 'approval ID');
    const approval = await Approval.findByPk(approvalId, {
        attributes: ['id', 'approverId', 'requestId'],
        include: [{
            model: ServiceRequest,
            as: 'request',
            attributes: ['id', 'requesterId']
        }]
    });

    if (!approval) {
        throw httpError(404, 'Approval not found.');
    }

    const canView = userHasAnyRole(user, ['Admin'])
        || approval.approverId === actorId
        || (approval.request && approval.request.requesterId === actorId);
    if (!canView) {
        throw httpError(403, 'You do not have permission to view this approval history.');
    }

    const history = await ApprovalHistory.findAll({
        where: { approvalId },
        attributes: [
            'id',
            'approvalId',
            'oldStatus',
            'newStatus',
            'changedBy',
            'comments',
            'createdAt',
            'updatedAt'
        ],
        include: [{
            model: User,
            as: 'changedByUser',
            attributes: ['id', 'fullName']
        }],
        order: [['createdAt', 'ASC'], ['id', 'ASC']]
    });

    return history.map((entry) => entry.get({ plain: true }));
};

module.exports = {
    getPendingApprovals,
    getApprovalById,
    approveRequest,
    rejectRequest,
    getApprovalHistory
};
