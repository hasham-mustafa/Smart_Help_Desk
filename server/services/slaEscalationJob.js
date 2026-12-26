const { Op } = require('sequelize');
const {
    sequelize,
    Role,
    Ticket,
    TicketAssignment,
    TicketEscalation,
    TeamMember,
    User
} = require('../models');
const notificationService = require('./notificationService');

const lockNamespace = 73051;
let intervalHandle = null;
let isRunning = false;

const getEscalationRecipients = async (teamId, hasAssignment, transaction) => {
    const admins = await User.findAll({
        where: { isActive: true },
        attributes: ['id'],
        include: [{
            model: Role,
            as: 'roles',
            attributes: ['id'],
            through: { attributes: [] },
            where: { name: 'Admin' },
            required: true
        }],
        transaction
    });

    let teamLeadIds;
    if (teamId) {
        const memberships = await TeamMember.findAll({
            where: { teamId },
            attributes: ['userId'],
            raw: true,
            transaction
        });
        teamLeadIds = memberships.map((membership) => membership.userId);
    } else if (hasAssignment) {
        teamLeadIds = [];
    }

    const teamLeads = await User.findAll({
        where: {
            isActive: true,
            ...(teamLeadIds !== undefined ? { id: { [Op.in]: teamLeadIds } } : {})
        },
        attributes: ['id'],
        include: [{
            model: Role,
            as: 'roles',
            attributes: ['id'],
            through: { attributes: [] },
            where: { name: 'Team Lead' },
            required: true
        }],
        transaction
    });

    return [...new Set([
        ...admins.map((user) => user.id),
        ...teamLeads.map((user) => user.id)
    ])];
};

const escalateTicketIfStillOverdue = async (ticketId, now) => sequelize.transaction(
    async (transaction) => {
        await sequelize.query(
            'SELECT pg_advisory_xact_lock(:namespace, :ticketId)',
            {
                replacements: { namespace: lockNamespace, ticketId },
                transaction
            }
        );

        const ticket = await Ticket.findByPk(ticketId, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (
            !ticket
            || ['Resolved', 'Closed'].includes(ticket.status)
            || !ticket.resolutionDueAt
            || new Date(ticket.resolutionDueAt) >= now
        ) {
            return false;
        }

        const latestEscalation = await TicketEscalation.findOne({
            where: { ticketId },
            order: [['escalationLevel', 'DESC'], ['id', 'DESC']],
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (latestEscalation && !latestEscalation.resolvedAt) {
            return false;
        }

        const level = latestEscalation ? latestEscalation.escalationLevel + 1 : 1;
        const escalation = await TicketEscalation.create({
            ticketId,
            reason: `Resolution deadline exceeded at ${new Date(ticket.resolutionDueAt).toISOString()}.`,
            escalationLevel: level,
            escalatedAt: now
        }, { transaction });

        const assignment = await TicketAssignment.findOne({
            where: { ticketId, unassignedAt: null },
            attributes: ['teamId'],
            order: [['assignedAt', 'DESC'], ['id', 'DESC']],
            transaction
        });
        const recipients = await getEscalationRecipients(
            assignment && assignment.teamId,
            Boolean(assignment),
            transaction
        );
        await notificationService.createNotificationsForUsers(
            recipients,
            {
                title: `Overdue ticket ${ticket.ticketNumber}`,
                message: `Ticket "${ticket.title}" exceeded its resolution deadline and was escalated to level ${level}.`
            },
            transaction
        );

        return Boolean(escalation);
    }
);

const runSlaEscalationCheck = async (now = new Date()) => {
    const overdueTickets = await Ticket.findAll({
        where: {
            resolutionDueAt: { [Op.lt]: now },
            status: { [Op.notIn]: ['Resolved', 'Closed'] }
        },
        attributes: ['id'],
        order: [['resolutionDueAt', 'ASC'], ['id', 'ASC']],
        limit: 100
    });

    let escalatedCount = 0;
    for (const ticket of overdueTickets) {
        if (await escalateTicketIfStillOverdue(ticket.id, now)) {
            escalatedCount += 1;
        }
    }
    return escalatedCount;
};

const getIntervalMs = () => {
    if (process.env.SLA_ESCALATION_INTERVAL_MS === undefined) {
        return 60000;
    }
    const intervalMs = Number(process.env.SLA_ESCALATION_INTERVAL_MS);
    if (!Number.isSafeInteger(intervalMs) || intervalMs < 1000) {
        throw new Error('SLA_ESCALATION_INTERVAL_MS must be an integer of at least 1000.');
    }
    return intervalMs;
};

const startSlaEscalationJob = () => {
    if (intervalHandle) {
        return intervalHandle;
    }
    const intervalMs = getIntervalMs();
    const runSafely = async () => {
        if (isRunning) {
            return;
        }
        isRunning = true;
        try {
            const count = await runSlaEscalationCheck();
            if (count > 0) {
                console.info(`SLA escalation job created ${count} escalation(s).`);
            }
        } catch (error) {
            console.error('SLA escalation job failed:', error.message);
        } finally {
            isRunning = false;
        }
    };

    intervalHandle = setInterval(runSafely, intervalMs);
    intervalHandle.unref();
    runSafely();
    return intervalHandle;
};

const stopSlaEscalationJob = () => {
    if (intervalHandle) {
        clearInterval(intervalHandle);
        intervalHandle = null;
    }
};

module.exports = {
    runSlaEscalationCheck,
    startSlaEscalationJob,
    stopSlaEscalationJob
};
