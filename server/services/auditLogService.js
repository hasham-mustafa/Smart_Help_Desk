const { Op } = require('sequelize');
const { AuditLog, User } = require('../models');

const sensitiveKeyPattern = /password|token|secret|license.?key|authorization|cookie|credential|api.?key/i;

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const hasRole = (user, roleName) => Array.isArray(user && user.roles)
    && user.roles.some((role) => role.name === roleName);

const sanitizeValues = (value) => {
    if (Array.isArray(value)) {
        return value.map(sanitizeValues);
    }
    if (!value || typeof value !== 'object') {
        return value;
    }

    return Object.fromEntries(Object.entries(value).map(([key, nestedValue]) => [
        key,
        sensitiveKeyPattern.test(key) ? '[REDACTED]' : sanitizeValues(nestedValue)
    ]));
};

const writeAuditLog = async ({
    userId = null,
    action,
    entityType,
    entityId,
    oldValues = null,
    newValues = null,
    ipAddress = null,
    transaction
}) => {
    if (typeof action !== 'string' || !action.trim()
        || typeof entityType !== 'string' || !entityType.trim()
        || !Number.isSafeInteger(Number(entityId)) || Number(entityId) <= 0) {
        throw httpError(400, 'Audit event details are invalid.');
    }

    return AuditLog.create({
        userId,
        action: action.trim().slice(0, 100),
        entityType: entityType.trim().slice(0, 100),
        entityId: Number(entityId),
        oldValues: oldValues === null ? null : sanitizeValues(oldValues),
        newValues: newValues === null ? null : sanitizeValues(newValues),
        ipAddress: typeof ipAddress === 'string' ? ipAddress.slice(0, 45) : null
    }, { transaction });
};

const getAuditLogs = async (user, filters) => {
    if (!hasRole(user, 'Admin')) {
        throw httpError(403, 'Only administrators can view audit logs.');
    }

    const page = filters.page;
    const limit = filters.limit;
    const where = {};
    if (filters.userId) where.userId = filters.userId;
    if (filters.action) where.action = { [Op.iLike]: `%${filters.action}%` };
    if (filters.entityType) where.entityType = filters.entityType;
    if (filters.startDate || filters.endDate) {
        where.createdAt = {};
        if (filters.startDate) where.createdAt[Op.gte] = new Date(`${filters.startDate}T00:00:00.000Z`);
        if (filters.endDate) where.createdAt[Op.lte] = new Date(`${filters.endDate}T23:59:59.999Z`);
    }

    const result = await AuditLog.findAndCountAll({
        where,
        attributes: [
            'id',
            'userId',
            'action',
            'entityType',
            'entityId',
            'oldValues',
            'newValues',
            'ipAddress',
            'createdAt'
        ],
        include: [{
            model: User,
            as: 'user',
            attributes: ['id', 'fullName', 'email'],
            required: false
        }],
        order: [['createdAt', 'DESC'], ['id', 'DESC']],
        limit,
        offset: (page - 1) * limit,
        distinct: true
    });

    return {
        items: result.rows.map((entry) => entry.get({ plain: true })),
        pagination: {
            page,
            limit,
            total: result.count,
            totalPages: Math.ceil(result.count / limit)
        }
    };
};

const getAuditLogById = async (user, id) => {
    if (!hasRole(user, 'Admin')) {
        throw httpError(403, 'Only administrators can view audit logs.');
    }

    const logId = Number(id);
    if (!Number.isSafeInteger(logId) || logId <= 0) {
        throw httpError(400, 'A valid audit log ID is required.');
    }

    const entry = await AuditLog.findByPk(logId, {
        attributes: [
            'id',
            'userId',
            'action',
            'entityType',
            'entityId',
            'oldValues',
            'newValues',
            'ipAddress',
            'createdAt'
        ],
        include: [{
            model: User,
            as: 'user',
            attributes: ['id', 'fullName', 'email'],
            required: false
        }]
    });
    if (!entry) {
        throw httpError(404, 'Audit log entry not found.');
    }
    return entry.get({ plain: true });
};

module.exports = { writeAuditLog, getAuditLogs, getAuditLogById };
