const { Op } = require('sequelize');
const {
    sequelize,
    Approval,
    Role,
    ServiceRequest,
    User
} = require('../models');
const notificationService = require('./notificationService');

const requestTypes = ['Equipment', 'Software'];
const requestStatuses = ['Pending', 'Approved', 'Rejected', 'Fulfilled', 'Cancelled'];
const managerRoles = ['Asset Manager', 'Admin'];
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

const isRequestManager = (user) => userHasAnyRole(user, managerRoles);

const validateRequestInput = (input, isUpdate = false) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw httpError(400, 'Service request details must be an object.');
    }

    const allowedFields = ['requestType', 'title', 'description'];
    if (Object.keys(input).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'Service request details contain unsupported fields.');
    }
    if (isUpdate && Object.keys(input).length === 0) {
        throw httpError(400, 'At least one service request field must be provided.');
    }

    const value = { ...input };
    if (!isUpdate || value.requestType !== undefined) {
        if (!requestTypes.includes(value.requestType)) {
            throw httpError(400, 'requestType must be Equipment or Software.');
        }
    }

    if (!isUpdate || value.title !== undefined) {
        if (
            typeof value.title !== 'string'
            || !value.title.trim()
            || value.title.trim().length > 200
        ) {
            throw httpError(400, 'Title must be a non-empty string of at most 200 characters.');
        }
        value.title = value.title.trim();
    }

    if (!isUpdate || value.description !== undefined) {
        if (typeof value.description !== 'string' || !value.description.trim()) {
            throw httpError(400, 'Description must be a non-empty string.');
        }
        value.description = value.description.trim();
        if (value.description.length > 20000) {
            throw httpError(400, 'Description cannot exceed 20000 characters.');
        }
    }

    return value;
};

const parsePageValue = (value, label, fallback, max) => {
    if (value === undefined) {
        return fallback;
    }
    if (typeof value !== 'number' && typeof value !== 'string') {
        throw httpError(400, `${label} must be an integer.`);
    }
    if (typeof value === 'string' && !/^\d+$/.test(value.trim())) {
        throw httpError(400, `${label} must be an integer.`);
    }

    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1 || (max && parsed > max)) {
        throw httpError(
            400,
            max
                ? `${label} must be an integer between 1 and ${max}.`
                : `${label} must be a positive integer.`
        );
    }
    return parsed;
};

const normalizeListQuery = (query = {}, forceRequesterId) => {
    if (!query || typeof query !== 'object' || Array.isArray(query)) {
        throw httpError(400, 'Service request filters must be an object.');
    }

    const allowedFields = [
        'page',
        'limit',
        'search',
        'status',
        'requestType',
        'type',
        'sortBy',
        'sortOrder'
    ];
    if (Object.keys(query).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'Service request filters contain unsupported fields.');
    }

    const page = parsePageValue(query.page, 'page', 1);
    const limit = parsePageValue(query.limit, 'limit', 20, 100);

    if (query.status !== undefined && !requestStatuses.includes(query.status)) {
        throw httpError(400, 'Service request status filter is invalid.');
    }
    if (query.requestType !== undefined && !requestTypes.includes(query.requestType)) {
        throw httpError(400, 'requestType must be Equipment or Software.');
    }
    if (query.type !== undefined && !requestTypes.includes(query.type)) {
        throw httpError(400, 'type must be Equipment or Software.');
    }
    if (
        query.requestType !== undefined
        && query.type !== undefined
        && query.requestType !== query.type
    ) {
        throw httpError(400, 'requestType and type filters must match when both are provided.');
    }
    if (
        query.search !== undefined
        && (typeof query.search !== 'string' || query.search.length > 200)
    ) {
        throw httpError(400, 'search must be a string of at most 200 characters.');
    }
    const sortBy = query.sortBy || 'createdAt';
    const sortableFields = ['createdAt', 'updatedAt', 'title', 'status', 'requestType'];
    if (!sortableFields.includes(sortBy)) {
        throw httpError(400, 'sortBy is not a supported service request field.');
    }
    const sortOrder = typeof query.sortOrder === 'string'
        ? query.sortOrder.toUpperCase()
        : query.sortOrder === undefined ? 'DESC' : '';
    if (!['ASC', 'DESC'].includes(sortOrder)) {
        throw httpError(400, 'sortOrder must be ASC or DESC.');
    }

    return {
        page,
        limit,
        offset: (page - 1) * limit,
        search: query.search ? query.search.trim() : '',
        status: query.status,
        requestType: query.requestType !== undefined ? query.requestType : query.type,
        sortBy,
        sortOrder,
        requesterId: forceRequesterId
    };
};

const requesterInclude = {
    model: User,
    as: 'requester',
    attributes: ['id', 'fullName', 'email']
};

const approvalInclude = {
    model: Approval,
    as: 'approvals',
    attributes: [
        'id',
        'requestId',
        'approverId',
        'status',
        'comments',
        'decidedAt',
        'createdAt',
        'updatedAt'
    ],
    include: [{
        model: User,
        as: 'approver',
        attributes: ['id', 'fullName', 'email']
    }]
};

const getRequestWithDetails = (requestId, transaction) => ServiceRequest.findByPk(requestId, {
    include: [requesterInclude, approvalInclude],
    transaction
});

const findApproverIds = async (transaction) => {
    const approvers = await User.findAll({
        attributes: ['id'],
        where: { isActive: true },
        include: [{
            model: Role,
            as: 'roles',
            attributes: ['id'],
            through: { attributes: [] },
            where: { name: { [Op.in]: approverRoles } },
            required: true
        }],
        distinct: true,
        transaction
    });

    return [...new Set(approvers.map((approver) => approver.id))];
};

const buildListWhere = (filters) => {
    const where = {};
    if (filters.requesterId !== undefined) {
        where.requesterId = filters.requesterId;
    }
    if (filters.status) {
        where.status = filters.status;
    }
    if (filters.requestType) {
        where.requestType = filters.requestType;
    }
    if (filters.search) {
        where[Op.or] = [
            { title: { [Op.iLike]: `%${filters.search}%` } },
            { description: { [Op.iLike]: `%${filters.search}%` } }
        ];
    }
    return where;
};

const fetchRequestList = async (where, filters) => {
    const result = await ServiceRequest.findAndCountAll({
        where,
        include: [requesterInclude, approvalInclude],
        order: [[filters.sortBy, filters.sortOrder], ['id', filters.sortOrder]],
        limit: filters.limit,
        offset: filters.offset,
        distinct: true
    });

    return {
        serviceRequests: result.rows.map((request) => request.get({ plain: true })),
        pagination: {
            page: filters.page,
            limit: filters.limit,
            total: result.count,
            totalPages: Math.ceil(result.count / filters.limit)
        }
    };
};

const createServiceRequest = async (user, input) => {
    const requesterId = getActorId(user);
    const value = validateRequestInput(input);

    return sequelize.transaction(async (transaction) => {
        const approverIds = await findApproverIds(transaction);
        if (approverIds.length === 0) {
            throw httpError(500, 'No active service request approver is configured.');
        }

        const request = await ServiceRequest.create({
            requesterId,
            requestType: value.requestType,
            title: value.title,
            description: value.description,
            status: 'Pending'
        }, { transaction });

        await Approval.bulkCreate(
            approverIds.map((approverId) => ({
                requestId: request.id,
                approverId,
                status: 'Pending'
            })),
            { transaction }
        );
        await notificationService.createNotificationsForUsers(
            approverIds,
            {
                title: 'Service request awaiting approval',
                message: `A new ${value.requestType.toLowerCase()} request, "${value.title}", needs review.`
            },
            transaction
        );

        const createdRequest = await getRequestWithDetails(request.id, transaction);
        return createdRequest.get({ plain: true });
    });
};

const listServiceRequests = async (user, query = {}) => {
    const actorId = getActorId(user);
    const filters = normalizeListQuery(query, isRequestManager(user) ? undefined : actorId);
    return fetchRequestList(buildListWhere(filters), filters);
};

const getMyServiceRequests = async (user, query = {}) => {
    const actorId = getActorId(user);
    const filters = normalizeListQuery(query, actorId);
    return fetchRequestList(buildListWhere(filters), filters);
};

const getServiceRequestById = async (user, id) => {
    const actorId = getActorId(user);
    const requestId = getPositiveId(id, 'service request ID');
    const request = await getRequestWithDetails(requestId);

    if (!request) {
        throw httpError(404, 'Service request not found.');
    }
    if (!isRequestManager(user) && request.requesterId !== actorId) {
        throw httpError(403, 'You do not have permission to access this service request.');
    }

    return request.get({ plain: true });
};

const updateServiceRequest = async (user, id, input) => {
    const actorId = getActorId(user);
    const requestId = getPositiveId(id, 'service request ID');
    const value = validateRequestInput(input, true);

    return sequelize.transaction(async (transaction) => {
        const request = await ServiceRequest.findByPk(requestId, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!request) {
            throw httpError(404, 'Service request not found.');
        }
        if (request.requesterId !== actorId) {
            throw httpError(403, 'You can only update your own service requests.');
        }
        if (request.status !== 'Pending') {
            throw httpError(
                409,
                `Only pending service requests can be updated. This request is ${request.status}.`
            );
        }

        await request.update(value, { transaction });
        const updatedRequest = await getRequestWithDetails(requestId, transaction);
        return updatedRequest.get({ plain: true });
    });
};

const cancelServiceRequest = async (user, id) => {
    const actorId = getActorId(user);
    const requestId = getPositiveId(id, 'service request ID');

    return sequelize.transaction(async (transaction) => {
        const request = await ServiceRequest.findByPk(requestId, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!request) {
            throw httpError(404, 'Service request not found.');
        }
        if (request.requesterId !== actorId) {
            throw httpError(403, 'You can only cancel your own service requests.');
        }
        if (request.status !== 'Pending') {
            throw httpError(
                409,
                `Only pending service requests can be cancelled. This request is ${request.status}.`
            );
        }

        await request.update({ status: 'Cancelled' }, { transaction });
        const cancelledRequest = await getRequestWithDetails(requestId, transaction);
        return cancelledRequest.get({ plain: true });
    });
};

module.exports = {
    createServiceRequest,
    listServiceRequests,
    getServiceRequestById,
    getMyServiceRequests,
    updateServiceRequest,
    cancelServiceRequest
};
