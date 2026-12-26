const { randomBytes } = require('crypto');
const { Op } = require('sequelize');
const {
    sequelize,
    Asset,
    Role,
    SupportTeam,
    TeamMember,
    Ticket,
    TicketAssignment,
    TicketCategory,
    TicketComment,
    TicketEscalation,
    TicketStatusHistory,
    TicketSurvey,
    User
} = require('../models');
const notificationService = require('./notificationService');
const slaService = require('./slaService');
const auditLogService = require('./auditLogService');

const staffRoles = ['Technician', 'Team Lead', 'Admin'];
const statusTransitions = {
    Open: ['Assigned', 'In Progress', 'Resolved'],
    Assigned: ['In Progress', 'Waiting for User', 'Resolved'],
    'In Progress': ['Waiting for User', 'Resolved'],
    'Waiting for User': ['In Progress', 'Resolved'],
    Resolved: ['Closed', 'Reopened'],
    Closed: ['Reopened'],
    Reopened: ['Assigned', 'In Progress']
};

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const userHasRole = (user, roleName) => user.roles.some((role) => role.name === roleName);
const canHandleInternalNotes = (user) => !userHasRole(user, 'Employee')
    && staffRoles.some((role) => userHasRole(user, role));

const getTeamIds = async (userId, transaction) => {
    const memberships = await TeamMember.findAll({
        where: { userId },
        attributes: ['teamId'],
        raw: true,
        transaction
    });

    return [...new Set(memberships.map((membership) => membership.teamId))];
};

const getVisibleTicketWhere = async (user, transaction) => {
    if (userHasRole(user, 'Admin')) {
        return {};
    }

    const clauses = [];
    if (userHasRole(user, 'Employee')) {
        clauses.push({ requesterId: user.id });
    }

    if (userHasRole(user, 'Technician')) {
        const assignments = await TicketAssignment.findAll({
            where: { technicianId: user.id, unassignedAt: null },
            attributes: ['ticketId'],
            raw: true,
            transaction
        });
        const ticketIds = [...new Set(assignments.map((assignment) => assignment.ticketId))];
        if (ticketIds.length) {
            clauses.push({ id: { [Op.in]: ticketIds } });
        }
    }

    if (userHasRole(user, 'Team Lead')) {
        const teamIds = await getTeamIds(user.id, transaction);
        if (teamIds.length) {
            const assignments = await TicketAssignment.findAll({
                where: { teamId: { [Op.in]: teamIds }, unassignedAt: null },
                attributes: ['ticketId'],
                raw: true,
                transaction
            });
            const ticketIds = [...new Set(assignments.map((assignment) => assignment.ticketId))];
            if (ticketIds.length) {
                clauses.push({ id: { [Op.in]: ticketIds } });
            }
        }

        const activeAssignments = await TicketAssignment.findAll({
            where: { unassignedAt: null },
            attributes: ['ticketId'],
            raw: true,
            transaction
        });
        const activeTicketIds = [...new Set(
            activeAssignments.map((assignment) => assignment.ticketId)
        )];
        clauses.push({
            [Op.and]: [
                { id: { [Op.notIn]: activeTicketIds.length ? activeTicketIds : [0] } },
                { status: { [Op.in]: ['Open', 'Reopened'] } }
            ]
        });
    }

    return clauses.length ? { [Op.or]: clauses } : { id: null };
};

const isAssignedTechnician = async (ticketId, userId, transaction) => Boolean(
    await TicketAssignment.findOne({
        where: { ticketId, technicianId: userId, unassignedAt: null },
        attributes: ['id'],
        transaction
    })
);

const isTeamLeadForTicket = async (ticketId, user, transaction, allowUnassigned = false) => {
    if (!userHasRole(user, 'Team Lead')) {
        return false;
    }

    const teamIds = await getTeamIds(user.id, transaction);
    if (!teamIds.length) {
        return false;
    }

    const assignments = await TicketAssignment.findAll({
        where: { ticketId, unassignedAt: null },
        attributes: ['teamId'],
        raw: true,
        transaction
    });

    if (assignments.some((assignment) => teamIds.includes(assignment.teamId))) {
        return true;
    }

    return allowUnassigned && assignments.length === 0;
};

const getTicketForUser = async (ticketId, user, transaction) => {
    const options = { transaction };
    if (transaction) {
        options.lock = transaction.LOCK.UPDATE;
    }

    const ticket = await Ticket.findByPk(ticketId, options);
    if (!ticket) {
        throw httpError(404, 'Ticket not found.');
    }

    if (userHasRole(user, 'Admin')) {
        return ticket;
    }

    if (userHasRole(user, 'Employee') && ticket.requesterId === user.id) {
        return ticket;
    }

    const isTechnician = userHasRole(user, 'Technician')
        && await isAssignedTechnician(ticketId, user.id, transaction);
    const isTeamLead = await isTeamLeadForTicket(
        ticketId,
        user,
        transaction,
        ['Open', 'Reopened'].includes(ticket.status)
    );

    if (!isTechnician && !isTeamLead) {
        throw httpError(403, 'You do not have permission to access this ticket.');
    }

    return ticket;
};

const ensureTicketAccess = (user, ticketId, transaction) => (
    getTicketForUser(ticketId, user, transaction)
);

const ensureCategory = async (categoryId, transaction) => {
    const category = await TicketCategory.findOne({
        where: { id: categoryId, isActive: true },
        attributes: ['id'],
        transaction
    });

    if (!category) {
        throw httpError(400, 'The selected ticket category is unavailable.');
    }
};

const ensureAsset = async (assetId, transaction) => {
    if (assetId == null) {
        return;
    }

    const asset = await Asset.findByPk(assetId, {
        attributes: ['id'],
        transaction
    });

    if (!asset) {
        throw httpError(400, 'The selected asset does not exist.');
    }
};

const generateTicketNumber = async (transaction) => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
        const ticketNumber = `T-${randomBytes(14).toString('hex').toUpperCase()}`;
        const existingTicket = await Ticket.findOne({
            where: { ticketNumber },
            attributes: ['id'],
            transaction
        });
        if (!existingTicket) {
            return ticketNumber;
        }
    }

    throw httpError(500, 'Unable to generate a unique ticket number.');
};

const createTicket = async (user, input) => {
    if (!userHasRole(user, 'Employee')) {
        throw httpError(403, 'Only employees can create tickets.');
    }

    for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
            return await sequelize.transaction(async (transaction) => {
                await ensureCategory(input.categoryId, transaction);
                await ensureAsset(input.assetId, transaction);

                const ticket = await Ticket.create({
                    ticketNumber: await generateTicketNumber(transaction),
                    title: input.title,
                    description: input.description,
                    priority: input.priority || 'Medium',
                    status: 'Open',
                    requesterId: user.id,
                    categoryId: input.categoryId,
                    assetId: input.assetId || null
                }, { transaction });
                const deadlines = await slaService.getTicketDeadlines(ticket, transaction);
                if (deadlines.responseDueAt || deadlines.resolutionDueAt) {
                    await ticket.update(deadlines, { transaction });
                }

                await TicketStatusHistory.create({
                    ticketId: ticket.id,
                    oldStatus: null,
                    newStatus: 'Open',
                    changedBy: user.id,
                    note: 'Ticket created.'
                }, { transaction });
                await auditLogService.writeAuditLog({
                    userId: user.id,
                    action: 'TICKET_CREATED',
                    entityType: 'Ticket',
                    entityId: ticket.id,
                    newValues: {
                        status: ticket.status,
                        priority: ticket.priority,
                        categoryId: ticket.categoryId,
                        assetId: ticket.assetId
                    },
                    transaction
                });

                await notificationService.createNotificationsForRoles(
                    ['Team Lead', 'Admin'],
                    {
                        title: `New ticket ${ticket.ticketNumber}`,
                        message: `${user.fullName} created a new ticket: ${ticket.title}`,
                        excludeUserIds: [user.id]
                    },
                    transaction
                );

                return slaService.addSlaStatus(ticket.get({ plain: true }));
            });
        } catch (error) {
            if (error.name !== 'SequelizeUniqueConstraintError' || attempt === 2) {
                throw error;
            }
        }
    }

    throw httpError(500, 'Unable to generate a unique ticket number.');
};

const listTickets = async (user, query) => {
    const visibilityWhere = await getVisibleTicketWhere(user);
    const filters = {};

    if (query.status) {
        filters.status = query.status;
    }
    if (query.priority) {
        filters.priority = query.priority;
    }
    if (query.search) {
        filters[Op.or] = [
            { ticketNumber: { [Op.iLike]: `%${query.search}%` } },
            { title: { [Op.iLike]: `%${query.search}%` } },
            { description: { [Op.iLike]: `%${query.search}%` } }
        ];
    }

    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder === 'ASC' ? 'ASC' : 'DESC';
    const { count, rows } = await Ticket.findAndCountAll({
        where: { [Op.and]: [visibilityWhere, filters] },
        include: [
            {
                model: TicketCategory,
                as: 'category',
                attributes: ['id', 'name']
            },
            {
                model: TicketAssignment,
                as: 'assignments',
                attributes: ['id', 'teamId', 'technicianId', 'assignedAt'],
                where: { unassignedAt: null },
                required: false,
                include: [
                    { model: SupportTeam, as: 'team', attributes: ['id', 'name'] },
                    { model: User, as: 'technician', attributes: ['id', 'fullName', 'email'] }
                ]
            }
        ],
        order: [[sortBy, sortOrder], ['id', sortOrder]],
        limit: query.limit,
        offset: (query.page - 1) * query.limit,
        distinct: true
    });

    return {
        tickets: rows.map((ticket) => slaService.addSlaStatus(ticket.get({ plain: true }))),
        pagination: {
            page: query.page,
            limit: query.limit,
            total: count,
            totalPages: Math.ceil(count / query.limit)
        }
    };
};

const getTicket = async (user, ticketId) => {
    const accessibleTicket = await getTicketForUser(ticketId, user);
    const canViewInternalComments = canHandleInternalNotes(user);
    const canViewSurvey = accessibleTicket.requesterId === user.id
        || userHasRole(user, 'Admin')
        || userHasRole(user, 'Team Lead');
    const commentInclude = {
        model: TicketComment,
        as: 'comments',
        attributes: ['id', 'userId', 'message', 'isInternal', 'createdAt'],
        required: false,
        include: [{
            model: User,
            as: 'author',
            attributes: ['id', 'fullName']
        }]
    };

    if (!canViewInternalComments) {
        commentInclude.where = { isInternal: false };
    }

    const ticket = await Ticket.findByPk(ticketId, {
        include: [
            {
                model: User,
                as: 'requester',
                attributes: ['id', 'fullName', 'email']
            },
            {
                model: TicketCategory,
                as: 'category',
                attributes: ['id', 'name', 'description']
            },
            {
                model: Asset,
                as: 'asset',
                attributes: ['id', 'assetTag', 'name', 'status']
            },
            {
                model: TicketAssignment,
                as: 'assignments',
                attributes: ['id', 'teamId', 'technicianId', 'assignedBy', 'assignedAt', 'unassignedAt'],
                include: [
                    { model: SupportTeam, as: 'team', attributes: ['id', 'name'] },
                    { model: User, as: 'technician', attributes: ['id', 'fullName', 'email'] },
                    { model: User, as: 'assignedByUser', attributes: ['id', 'fullName'] }
                ]
            },
            commentInclude,
            ...(staffRoles.some((role) => userHasRole(user, role)) ? [{
                model: TicketEscalation,
                as: 'escalations',
                attributes: ['id', 'reason', 'escalationLevel', 'escalatedAt', 'resolvedAt'],
                required: false
            }] : []),
            ...(canViewSurvey ? [{
                model: TicketSurvey,
                as: 'survey',
                attributes: ['id', 'ticketId', 'requesterId', 'rating', 'feedback', 'submittedAt'],
                required: false
            }] : [])
        ],
        order: [[{ model: TicketComment, as: 'comments' }, 'createdAt', 'ASC']]
    });

    return slaService.addSlaStatus(ticket.get({ plain: true }));
};

const updateTicket = async (user, ticketId, input) => sequelize.transaction(async (transaction) => {
    const ticket = await getTicketForUser(ticketId, user, transaction);
    const isAdmin = userHasRole(user, 'Admin');
    const isTeamLead = await isTeamLeadForTicket(ticketId, user, transaction);
    const isEmployeeRequester = userHasRole(user, 'Employee')
        && ticket.requesterId === user.id
        && ticket.status === 'Open';

    if (!isAdmin && !isTeamLead && !isEmployeeRequester) {
        throw httpError(403, 'You do not have permission to update this ticket.');
    }

    if (input.categoryId !== undefined) {
        await ensureCategory(input.categoryId, transaction);
    }
    if (input.assetId !== undefined) {
        await ensureAsset(input.assetId, transaction);
    }

    const changedFields = Object.keys(input);
    const oldValues = {
        status: ticket.status,
        priority: ticket.priority,
        categoryId: ticket.categoryId,
        assetId: ticket.assetId
    };
    await ticket.update(input, { transaction });
    await auditLogService.writeAuditLog({
        userId: user.id,
        action: 'TICKET_UPDATED',
        entityType: 'Ticket',
        entityId: ticket.id,
        oldValues: { ...oldValues, changedFields },
        newValues: {
            status: ticket.status,
            priority: ticket.priority,
            categoryId: ticket.categoryId,
            assetId: ticket.assetId,
            changedFields
        },
        transaction
    });
    return ticket.get({ plain: true });
});

const assignTicket = async (user, ticketId, input) => sequelize.transaction(async (transaction) => {
    const ticket = await getTicketForUser(ticketId, user, transaction);
    const isAdmin = userHasRole(user, 'Admin');
    const isTeamLead = userHasRole(user, 'Team Lead');

    if (!isAdmin && !isTeamLead) {
        throw httpError(403, 'Only Team Leads and Admins can assign tickets.');
    }

    let teamIds = [];
    if (isTeamLead && !isAdmin) {
        if (!input.teamId) {
            throw httpError(400, 'Team Leads must select a support team they belong to.');
        }

        teamIds = await getTeamIds(user.id, transaction);
        if (!teamIds.includes(input.teamId)) {
            throw httpError(403, 'You can only assign tickets to your support team.');
        }

        const activeAssignments = await TicketAssignment.findAll({
            where: { ticketId, unassignedAt: null },
            attributes: ['teamId'],
            raw: true,
            transaction
        });
        if (
            activeAssignments.length
            && !activeAssignments.some((assignment) => teamIds.includes(assignment.teamId))
        ) {
            throw httpError(403, 'You can only manage tickets assigned to your support team.');
        }
    }

    if (ticket.status === 'Resolved' || ticket.status === 'Closed') {
        throw httpError(409, 'Reopen the ticket before assigning it.');
    }

    if (input.teamId) {
        const team = await SupportTeam.findOne({
            where: { id: input.teamId, isActive: true },
            attributes: ['id'],
            transaction
        });
        if (!team) {
            throw httpError(400, 'The selected support team is unavailable.');
        }
    }

    if (input.technicianId) {
        const technician = await User.findByPk(input.technicianId, {
            attributes: ['id', 'isActive'],
            include: [{
                model: Role,
                as: 'roles',
                attributes: ['name'],
                through: { attributes: [] }
            }],
            transaction
        });

        if (
            !technician
            || !technician.isActive
            || !technician.roles.some((role) => role.name === 'Technician')
        ) {
            throw httpError(400, 'The selected technician is unavailable.');
        }

        if (input.teamId) {
            const isTeamMember = await TeamMember.findOne({
                where: { teamId: input.teamId, userId: input.technicianId },
                attributes: ['id'],
                transaction
            });
            if (!isTeamMember) {
                throw httpError(400, 'The selected technician is not a member of that team.');
            }
        }
    }

    await TicketAssignment.update({
        unassignedAt: new Date()
    }, {
        where: { ticketId, unassignedAt: null },
        transaction
    });

    const assignment = await TicketAssignment.create({
        ticketId,
        teamId: input.teamId || null,
        technicianId: input.technicianId || null,
        assignedBy: user.id
    }, { transaction });

    if (ticket.status === 'Open' || ticket.status === 'Reopened') {
        const oldStatus = ticket.status;
        await ticket.update({ status: 'Assigned' }, { transaction });
        await TicketStatusHistory.create({
            ticketId,
            oldStatus,
            newStatus: 'Assigned',
            changedBy: user.id,
            note: 'Ticket assigned.'
        }, { transaction });
    }

    const recipients = [ticket.requesterId, input.technicianId]
        .filter((userId) => userId && userId !== user.id);
    await notificationService.createNotificationsForUsers(
        recipients,
        {
            title: `Ticket ${ticket.ticketNumber} assigned`,
            message: `${user.fullName} assigned ticket "${ticket.title}" to support staff.`
        },
        transaction
    );

    const assignmentWithDetails = await TicketAssignment.findByPk(assignment.id, {
        include: [
            { model: SupportTeam, as: 'team', attributes: ['id', 'name'] },
            { model: User, as: 'technician', attributes: ['id', 'fullName', 'email'] }
        ],
        transaction
    });

    await auditLogService.writeAuditLog({
        userId: user.id,
        action: 'TICKET_ASSIGNED',
        entityType: 'Ticket',
        entityId: ticket.id,
        newValues: {
            assignmentId: assignment.id,
            teamId: assignment.teamId,
            technicianId: assignment.technicianId
        },
        transaction
    });

    return assignmentWithDetails.get({ plain: true });
});

const updateTicketStatus = async (user, ticketId, newStatus) => sequelize.transaction(async (transaction) => {
    const ticket = await getTicketForUser(ticketId, user, transaction);
    const isAdmin = userHasRole(user, 'Admin');
    const isTechnician = userHasRole(user, 'Technician')
        && await isAssignedTechnician(ticketId, user.id, transaction);
    const isTeamLead = await isTeamLeadForTicket(ticketId, user, transaction);
    const isEmployeeRequester = userHasRole(user, 'Employee') && ticket.requesterId === user.id;
    const canReopen = isEmployeeRequester
        && newStatus === 'Reopened'
        && ['Resolved', 'Closed'].includes(ticket.status);

    if (!isAdmin && !isTechnician && !isTeamLead && !canReopen) {
        throw httpError(403, 'You do not have permission to change this ticket status.');
    }

    const allowedTransitions = statusTransitions[ticket.status] || [];
    if (!allowedTransitions.includes(newStatus)) {
        throw httpError(409, `The ticket cannot transition from ${ticket.status} to ${newStatus}.`);
    }

    const oldStatus = ticket.status;
    const updates = { status: newStatus };
    if (newStatus === 'Resolved') {
        updates.resolvedAt = new Date();
        updates.closedAt = null;
    } else if (newStatus === 'Closed') {
        updates.closedAt = new Date();
    } else if (newStatus === 'Reopened') {
        updates.resolvedAt = null;
        updates.closedAt = null;
    }

    await ticket.update(updates, { transaction });
    await TicketStatusHistory.create({
        ticketId,
        oldStatus,
        newStatus,
        changedBy: user.id
    }, { transaction });
    await auditLogService.writeAuditLog({
        userId: user.id,
        action: 'TICKET_STATUS_CHANGED',
        entityType: 'Ticket',
        entityId: ticket.id,
        oldValues: { status: oldStatus },
        newValues: { status: newStatus },
        transaction
    });
    if (newStatus === 'Resolved' || newStatus === 'Closed') {
        await TicketEscalation.update({ resolvedAt: new Date() }, {
            where: { ticketId, resolvedAt: null },
            transaction
        });
    }

    const activeAssignment = await TicketAssignment.findOne({
        where: { ticketId, unassignedAt: null, technicianId: { [Op.ne]: null } },
        attributes: ['technicianId'],
        raw: true,
        transaction
    });
    const recipients = [ticket.requesterId, activeAssignment && activeAssignment.technicianId]
        .filter((userId) => userId && userId !== user.id);
    await notificationService.createNotificationsForUsers(
        recipients,
        {
            title: `Ticket ${ticket.ticketNumber} status updated`,
            message: `Ticket "${ticket.title}" status changed from ${oldStatus} to ${newStatus}.`
        },
        transaction
    );

    return ticket.get({ plain: true });
});

const addComment = async (user, ticketId, input) => sequelize.transaction(async (transaction) => {
    const ticket = await getTicketForUser(ticketId, user, transaction);

    if (input.isInternal && !canHandleInternalNotes(user)) {
        throw httpError(403, 'Only support staff can add internal notes.');
    }

    const comment = await TicketComment.create({
        ticketId,
        userId: user.id,
        message: input.message,
        isInternal: Boolean(input.isInternal)
    }, { transaction });

    if (
        !input.isInternal
        && staffRoles.some((role) => userHasRole(user, role))
        && !ticket.firstResponseAt
    ) {
        await ticket.update({ firstResponseAt: new Date() }, { transaction });
    }

    const activeAssignment = await TicketAssignment.findOne({
        where: { ticketId, unassignedAt: null, technicianId: { [Op.ne]: null } },
        attributes: ['technicianId'],
        raw: true,
        transaction
    });
    let recipientId = null;
    if (input.isInternal) {
        recipientId = activeAssignment && activeAssignment.technicianId;
    } else if (ticket.requesterId === user.id) {
        recipientId = activeAssignment && activeAssignment.technicianId;
    } else {
        recipientId = ticket.requesterId;
    }
    if (recipientId && recipientId !== user.id) {
        await notificationService.createNotification({
            userId: recipientId,
            title: `New comment on ticket ${ticket.ticketNumber}`,
            message: `${user.fullName} added a comment to "${ticket.title}".`
        }, transaction);
    }

    return comment.get({ plain: true });
});

const getTicketHistory = async (user, ticketId) => {
    await getTicketForUser(ticketId, user);
    const history = await TicketStatusHistory.findAll({
        where: { ticketId },
        include: [{
            model: User,
            as: 'changedByUser',
            attributes: ['id', 'fullName']
        }],
        order: [['createdAt', 'ASC']]
    });

    return history.map((entry) => entry.get({ plain: true }));
};

module.exports = {
    createTicket,
    listTickets,
    getTicket,
    updateTicket,
    assignTicket,
    updateTicketStatus,
    addComment,
    getTicketHistory,
    ensureTicketAccess,
    getVisibleTicketWhere
};
