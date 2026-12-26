const { SLAPolicy, TicketCategory } = require('../models');

const priorities = ['Low', 'Medium', 'High', 'Critical'];

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const getPolicyValues = (input, partial = false) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw httpError(400, 'SLA policy details must be an object.');
    }

    const allowedFields = [
        'categoryId',
        'priority',
        'responseTimeMinutes',
        'resolutionTimeMinutes',
        'isActive'
    ];
    if (Object.keys(input).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'SLA policy contains unsupported fields.');
    }
    if (partial && Object.keys(input).length === 0) {
        throw httpError(400, 'Provide at least one SLA policy field to update.');
    }

    const values = { ...input };
    if (!partial || values.categoryId !== undefined) {
        if (!Number.isSafeInteger(values.categoryId) || values.categoryId <= 0) {
            throw httpError(400, 'categoryId must be a positive integer.');
        }
    }
    if (!partial || values.priority !== undefined) {
        if (!priorities.includes(values.priority)) {
            throw httpError(400, 'priority is not supported.');
        }
    }
    for (const field of ['responseTimeMinutes', 'resolutionTimeMinutes']) {
        if (!partial || values[field] !== undefined) {
            if (
                !Number.isSafeInteger(values[field])
                || values[field] < 1
                || values[field] > 525600
            ) {
                throw httpError(400, `${field} must be an integer from 1 to 525600.`);
            }
        }
    }
    if (values.isActive !== undefined && typeof values.isActive !== 'boolean') {
        throw httpError(400, 'isActive must be a boolean.');
    }
    return values;
};

const getActivePolicy = (categoryId, priority, transaction) => SLAPolicy.findOne({
    where: { categoryId, priority, isActive: true },
    transaction
});

const getTicketDeadlines = async (ticket, transaction) => {
    const policy = await getActivePolicy(ticket.categoryId, ticket.priority, transaction);
    if (!policy) {
        return { responseDueAt: null, resolutionDueAt: null };
    }

    const createdAt = new Date(ticket.createdAt);
    return {
        responseDueAt: new Date(
            createdAt.getTime() + policy.responseTimeMinutes * 60 * 1000
        ),
        resolutionDueAt: new Date(
            createdAt.getTime() + policy.resolutionTimeMinutes * 60 * 1000
        )
    };
};

const getMilestoneStatus = (dueValue, completedValue, isTerminal, now) => {
    if (!dueValue) {
        return {
            status: 'not_configured',
            dueAt: null,
            completedAt: completedValue || null,
            minutesRemaining: null,
            minutesOverdue: 0,
            currentlyOverdue: false
        };
    }

    const dueAt = new Date(dueValue);
    if (Number.isNaN(dueAt.getTime())) {
        return {
            status: 'not_configured',
            dueAt: null,
            completedAt: completedValue || null,
            minutesRemaining: null,
            minutesOverdue: 0,
            currentlyOverdue: false
        };
    }

    const completedAt = completedValue ? new Date(completedValue) : null;
    if (completedAt && !Number.isNaN(completedAt.getTime())) {
        return {
            status: completedAt <= dueAt ? 'met' : 'missed',
            dueAt,
            completedAt,
            minutesRemaining: null,
            minutesOverdue: 0,
            currentlyOverdue: false
        };
    }

    const millisecondsRemaining = dueAt.getTime() - now.getTime();
    const overdue = millisecondsRemaining < 0;
    return {
        status: overdue || isTerminal ? 'missed' : 'on_track',
        dueAt,
        completedAt: null,
        minutesRemaining: overdue ? 0 : Math.ceil(millisecondsRemaining / 60000),
        minutesOverdue: overdue ? Math.floor(-millisecondsRemaining / 60000) : 0,
        currentlyOverdue: overdue && !isTerminal
    };
};

const addSlaStatus = (ticket, now = new Date()) => {
    const isTerminal = ['Resolved', 'Closed'].includes(ticket.status);
    return {
        ...ticket,
        sla: {
            response: getMilestoneStatus(
                ticket.responseDueAt,
                ticket.firstResponseAt,
                isTerminal,
                now
            ),
            resolution: getMilestoneStatus(
                ticket.resolutionDueAt,
                ticket.resolvedAt || ticket.closedAt,
                isTerminal,
                now
            )
        }
    };
};

const listPolicies = async () => {
    const policies = await SLAPolicy.findAll({
        include: [{
            model: TicketCategory,
            as: 'category',
            attributes: ['id', 'name']
        }],
        order: [['categoryId', 'ASC'], ['priority', 'ASC']]
    });
    return policies.map((policy) => policy.get({ plain: true }));
};

const createPolicy = async (input) => {
    const values = getPolicyValues(input);
    const category = await TicketCategory.findByPk(values.categoryId, {
        attributes: ['id']
    });
    if (!category) {
        throw httpError(400, 'The selected ticket category does not exist.');
    }

    try {
        const policy = await SLAPolicy.create(values);
        return (await SLAPolicy.findByPk(policy.id, {
            include: [{
                model: TicketCategory,
                as: 'category',
                attributes: ['id', 'name']
            }]
        })).get({ plain: true });
    } catch (error) {
        if (error.name === 'SequelizeUniqueConstraintError') {
            throw httpError(409, 'An SLA policy already exists for this category and priority.');
        }
        throw error;
    }
};

const updatePolicy = async (id, input) => {
    const policyId = Number(id);
    if (!Number.isSafeInteger(policyId) || policyId <= 0) {
        throw httpError(400, 'A valid SLA policy ID is required.');
    }
    const values = getPolicyValues(input, true);
    if (values.categoryId !== undefined) {
        const category = await TicketCategory.findByPk(values.categoryId, {
            attributes: ['id']
        });
        if (!category) {
            throw httpError(400, 'The selected ticket category does not exist.');
        }
    }

    const policy = await SLAPolicy.findByPk(policyId);
    if (!policy) {
        throw httpError(404, 'SLA policy not found.');
    }
    try {
        await policy.update(values);
    } catch (error) {
        if (error.name === 'SequelizeUniqueConstraintError') {
            throw httpError(409, 'An SLA policy already exists for this category and priority.');
        }
        throw error;
    }

    const updatedPolicy = await SLAPolicy.findByPk(policyId, {
        include: [{
            model: TicketCategory,
            as: 'category',
            attributes: ['id', 'name']
        }]
    });
    return updatedPolicy.get({ plain: true });
};

module.exports = {
    getActivePolicy,
    getTicketDeadlines,
    addSlaStatus,
    listPolicies,
    createPolicy,
    updatePolicy
};
