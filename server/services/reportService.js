const { Op } = require('sequelize');
const {
    Asset,
    Role,
    Ticket,
    TicketAssignment,
    TicketCategory,
    SupportTeam,
    TeamMember,
    User
} = require('../models');
const ticketService = require('./ticketService');

const terminalStatuses = ['Resolved', 'Closed'];
const supportRoles = ['Technician', 'Team Lead', 'Admin'];

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const hasRole = (user, roleName) => Array.isArray(user && user.roles)
    && user.roles.some((role) => role.name === roleName);

const ensureRoles = (user, allowedRoles) => {
    if (!allowedRoles.some((role) => hasRole(user, role))) {
        throw httpError(403, 'You do not have permission to access this report.');
    }
};

const parseDateRange = (query) => {
    const parseDate = (value, endOfDay) => {
        if (!value) return null;
        const date = new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`);
        if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
            throw httpError(400, 'Report dates must be valid calendar dates.');
        }
        return date;
    };
    const startDate = parseDate(query.startDate, false);
    const endDate = parseDate(query.endDate, true);
    if (
        (startDate && Number.isNaN(startDate.getTime()))
        || (endDate && Number.isNaN(endDate.getTime()))
        || (startDate && endDate && startDate > endDate)
    ) {
        throw httpError(400, 'The report date range is invalid.');
    }
    return { startDate, endDate };
};

const buildTicketWhere = (query, dateField = 'createdAt') => {
    const where = {};
    if (query.status) where.status = query.status;
    if (query.priority) where.priority = query.priority;

    const { startDate, endDate } = parseDateRange(query);
    if (startDate || endDate) {
        where[dateField] = {};
        if (startDate) where[dateField][Op.gte] = startDate;
        if (endDate) where[dateField][Op.lte] = endDate;
    }
    return where;
};

const getScopedTickets = async (user, where, options = {}) => {
    const visibilityWhere = await ticketService.getVisibleTicketWhere(user);
    return Ticket.findAndCountAll({
        where: { [Op.and]: [visibilityWhere, where] },
        distinct: true,
        ...options
    });
};

const ageTicket = (ticket, now, olderThanDays) => {
    const createdAt = new Date(ticket.createdAt);
    const stoppedAt = ticket.resolvedAt || ticket.closedAt;
    const endAt = stoppedAt ? new Date(stoppedAt) : now;
    const ageMinutes = Math.max(0, Math.floor((endAt - createdAt) / 60000));
    const isUnresolved = !terminalStatuses.includes(ticket.status);
    return {
        ...ticket,
        ageMinutes,
        ageDays: Math.floor(ageMinutes / 1440),
        isOlderThanThreshold: isUnresolved && ageMinutes >= olderThanDays * 1440
    };
};

const getTicketAging = async (user, query) => {
    ensureRoles(user, supportRoles);
    const filters = buildTicketWhere(query);
    const olderThanDays = query.olderThanDays || 7;
    const result = await getScopedTickets(user, filters, {
        attributes: [
            'id',
            'ticketNumber',
            'title',
            'priority',
            'status',
            'createdAt',
            'resolvedAt',
            'closedAt'
        ],
        include: [{
            model: TicketAssignment,
            as: 'assignments',
            attributes: ['teamId', 'technicianId', 'unassignedAt'],
            where: { unassignedAt: null },
            required: false,
            include: [
                { model: User, as: 'technician', attributes: ['id', 'fullName'] },
                { model: SupportTeam, as: 'team', attributes: ['id', 'name'] }
            ]
        }],
        order: [['createdAt', 'ASC'], ['id', 'ASC']],
        limit: 5000
    });
    const now = new Date();
    const tickets = result.rows.map((row) => ageTicket(row.get({ plain: true }), now, olderThanDays));
    return {
        tickets,
        total: result.count,
        olderThanDays,
        truncated: result.count > tickets.length
    };
};

const getMilestoneState = (dueValue, completedValue, now) => {
    if (!dueValue) return 'not_configured';
    const dueAt = new Date(dueValue);
    if (completedValue) {
        return new Date(completedValue) <= dueAt ? 'met' : 'missed';
    }
    return now > dueAt ? 'missed' : 'pending';
};

const getSlaCompliance = async (user, query) => {
    ensureRoles(user, ['Team Lead', 'Admin']);
    const filters = buildTicketWhere(query);
    const result = await getScopedTickets(user, filters, {
        attributes: [
            'id',
            'priority',
            'status',
            'responseDueAt',
            'firstResponseAt',
            'resolutionDueAt',
            'resolvedAt',
            'closedAt'
        ],
        order: [['createdAt', 'ASC'], ['id', 'ASC']],
        limit: 10000
    });
    const now = new Date();
    const responseCounts = { met: 0, missed: 0, pending: 0 };
    const resolutionCounts = { met: 0, missed: 0, pending: 0 };
    let totalConfigured = 0;

    for (const ticket of result.rows) {
        const row = ticket.get({ plain: true });
        const responseState = getMilestoneState(row.responseDueAt, row.firstResponseAt, now);
        const resolutionState = getMilestoneState(
            row.resolutionDueAt,
            row.resolvedAt || row.closedAt,
            now
        );
        if (responseState !== 'not_configured') {
            responseCounts[responseState] += 1;
            totalConfigured += 1;
        }
        if (resolutionState !== 'not_configured') {
            resolutionCounts[resolutionState] += 1;
            totalConfigured += 1;
        }
    }

    const compliance = (counts) => {
        const decided = counts.met + counts.missed;
        return decided ? Number(((counts.met / decided) * 100).toFixed(2)) : null;
    };
    return {
        totalTickets: result.count,
        totalConfiguredMilestones: totalConfigured,
        response: { ...responseCounts, compliancePercent: compliance(responseCounts) },
        resolution: { ...resolutionCounts, compliancePercent: compliance(resolutionCounts) },
        truncated: result.count > result.rows.length
    };
};

const getRecurringFailures = async (user, query) => {
    ensureRoles(user, ['Team Lead', 'Admin']);
    const filters = buildTicketWhere(query);
    const result = await getScopedTickets(user, filters, {
        attributes: ['id', 'categoryId', 'assetId', 'title'],
        include: [
            { model: TicketCategory, as: 'category', attributes: ['id', 'name'] },
            { model: Asset, as: 'asset', attributes: ['id', 'assetTag', 'name'], required: false }
        ],
        order: [['createdAt', 'DESC'], ['id', 'DESC']],
        limit: 10000
    });

    const categoryCounts = new Map();
    const assetCounts = new Map();
    const problemCounts = new Map();
    for (const row of result.rows) {
        const ticket = row.get({ plain: true });
        if (ticket.category) {
            const current = categoryCounts.get(ticket.categoryId) || {
                categoryId: ticket.categoryId,
                category: ticket.category.name,
                incidentCount: 0
            };
            current.incidentCount += 1;
            categoryCounts.set(ticket.categoryId, current);
        }
        if (ticket.asset) {
            const current = assetCounts.get(ticket.assetId) || {
                assetId: ticket.assetId,
                assetTag: ticket.asset.assetTag,
                assetName: ticket.asset.name,
                incidentCount: 0
            };
            current.incidentCount += 1;
            assetCounts.set(ticket.assetId, current);
        }
        const normalizedTitle = ticket.title.trim().toLowerCase();
        const currentProblem = problemCounts.get(normalizedTitle) || {
            problem: ticket.title.trim(),
            incidentCount: 0
        };
        currentProblem.incidentCount += 1;
        problemCounts.set(normalizedTitle, currentProblem);
    }

    const repeated = (counts) => [...counts.values()]
        .filter((entry) => entry.incidentCount > 1)
        .sort((left, right) => right.incidentCount - left.incidentCount)
        .slice(0, 20);
    return {
        totalTicketsAnalyzed: result.count,
        categories: repeated(categoryCounts),
        assets: repeated(assetCounts),
        repeatedTitles: repeated(problemCounts),
        truncated: result.count > result.rows.length
    };
};

const getTechnicianProductivity = async (user, query) => {
    ensureRoles(user, supportRoles);
    const actorIsTechnician = hasRole(user, 'Technician');
    let technicianId = actorIsTechnician ? user.id : Number(query.technicianId);
    if (!Number.isSafeInteger(technicianId) || technicianId <= 0) {
        throw httpError(400, 'Select a valid technician to view productivity.');
    }
    if (actorIsTechnician && technicianId !== user.id) {
        throw httpError(403, 'Technicians can only view their own productivity.');
    }

    const technician = await User.findByPk(technicianId, {
        attributes: ['id', 'fullName', 'isActive'],
        include: [{
            model: Role,
            as: 'roles',
            attributes: ['name'],
            through: { attributes: [] },
            where: { name: 'Technician' },
            required: true
        }]
    });
    if (!technician || !technician.isActive) {
        throw httpError(404, 'Active technician not found.');
    }

    const { startDate, endDate } = parseDateRange(query);
    const assignmentWhere = { technicianId };
    if (hasRole(user, 'Team Lead') && !hasRole(user, 'Admin')) {
        const memberships = await TeamMember.findAll({
            where: { userId: user.id },
            attributes: ['teamId'],
            raw: true
        });
        const teamIds = memberships.map((membership) => membership.teamId);
        if (!teamIds.length) {
            throw httpError(403, 'You do not manage a support team.');
        }
        const teamAssignments = await TicketAssignment.findAll({
            where: { technicianId, teamId: { [Op.in]: teamIds } },
            attributes: ['ticketId'],
            raw: true
        });
        if (!teamAssignments.length) {
            throw httpError(403, 'This technician is outside your support team.');
        }
        assignmentWhere.teamId = { [Op.in]: teamIds };
    }

    const assignments = await TicketAssignment.findAll({
        where: assignmentWhere,
        attributes: ['ticketId', 'assignedAt', 'unassignedAt'],
        order: [['assignedAt', 'ASC']]
    });
    const ticketIds = [...new Set(assignments.map((assignment) => assignment.ticketId))];
    const assignedInRange = new Set(assignments.filter((assignment) => (
        (!startDate || new Date(assignment.assignedAt) >= startDate)
        && (!endDate || new Date(assignment.assignedAt) <= endDate)
    )).map((assignment) => assignment.ticketId));

    const tickets = ticketIds.length
        ? await Ticket.findAll({
            where: { id: { [Op.in]: ticketIds } },
            attributes: [
                'id',
                'status',
                'createdAt',
                'resolvedAt',
                'closedAt',
                'firstResponseAt',
                'responseDueAt',
                'resolutionDueAt'
            ]
        })
        : [];
    const dateResolvedTickets = tickets.filter((ticket) => {
        const completionAt = ticket.resolvedAt || ticket.closedAt;
        if (!completionAt) return false;
        const resolvedAt = new Date(completionAt);
        return (!startDate || resolvedAt >= startDate) && (!endDate || resolvedAt <= endDate);
    });
    const activeAssignmentIds = new Set(assignments
        .filter((assignment) => !assignment.unassignedAt)
        .map((assignment) => assignment.ticketId));
    const currentWorkload = tickets.filter((ticket) => (
        activeAssignmentIds.has(ticket.id) && !terminalStatuses.includes(ticket.status)
    ));
    const inProgressCount = currentWorkload.filter((ticket) => (
        ['In Progress', 'Waiting for User'].includes(ticket.status)
    )).length;
    const pendingCount = currentWorkload.filter((ticket) => (
        ['Open', 'Assigned', 'Reopened'].includes(ticket.status)
    )).length;
    const averageResolutionHours = dateResolvedTickets.length
        ? Number((dateResolvedTickets.reduce((sum, ticket) => (
            sum + (new Date(ticket.resolvedAt) - new Date(ticket.createdAt)) / 3600000
        ), 0) / dateResolvedTickets.length).toFixed(2))
        : null;
    const withinResolutionSla = dateResolvedTickets.filter((ticket) => {
        const completionAt = ticket.resolvedAt || ticket.closedAt;
        return ticket.resolutionDueAt && new Date(completionAt) <= new Date(ticket.resolutionDueAt);
    }).length;
    const outsideResolutionSla = dateResolvedTickets.filter((ticket) => {
        const completionAt = ticket.resolvedAt || ticket.closedAt;
        return ticket.resolutionDueAt && new Date(completionAt) > new Date(ticket.resolutionDueAt);
    }).length;

    return {
        technician: { id: technician.id, fullName: technician.fullName },
        dateRange: {
            startDate: startDate ? startDate.toISOString() : null,
            endDate: endDate ? endDate.toISOString() : null
        },
        metrics: {
            assignedTickets: assignedInRange.size,
            resolvedTickets: dateResolvedTickets.length,
            pendingTickets: pendingCount,
            inProgressTickets: inProgressCount,
            currentWorkload: currentWorkload.length,
            averageResolutionHours,
            resolvedWithinSla: withinResolutionSla,
            resolvedOutsideSla: outsideResolutionSla
        }
    };
};

const csvCell = (value) => `"${String(value === null || value === undefined ? '' : value)
    .replace(/"/g, '""')}"`;

const toCsv = (headers, rows) => [
    headers.map(csvCell).join(','),
    ...rows.map((row) => row.map(csvCell).join(','))
].join('\r\n');

module.exports = {
    getTicketAging,
    getSlaCompliance,
    getRecurringFailures,
    getTechnicianProductivity,
    toCsv
};
