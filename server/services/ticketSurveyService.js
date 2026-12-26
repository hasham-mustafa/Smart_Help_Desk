const { Op } = require('sequelize');
const { sequelize, Ticket, TicketSurvey } = require('../models');
const ticketService = require('./ticketService');

const managerRoles = ['Team Lead', 'Admin'];

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const hasRole = (user, roleName) => Array.isArray(user && user.roles)
    && user.roles.some((role) => role.name === roleName);

const getPositiveId = (value, label) => {
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id <= 0) {
        throw httpError(400, `A valid ${label} is required.`);
    }
    return id;
};

const validateSurveyInput = (input) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw httpError(400, 'Survey details must be an object.');
    }
    if (Object.keys(input).some((field) => !['rating', 'feedback'].includes(field))) {
        throw httpError(400, 'Survey details contain unsupported fields.');
    }
    if (!Number.isSafeInteger(input.rating) || input.rating < 1 || input.rating > 5) {
        throw httpError(400, 'rating must be an integer from 1 to 5.');
    }
    if (
        input.feedback !== undefined
        && input.feedback !== null
        && (typeof input.feedback !== 'string' || input.feedback.trim().length > 5000)
    ) {
        throw httpError(400, 'feedback must be a string of at most 5000 characters.');
    }
    return {
        rating: input.rating,
        feedback: typeof input.feedback === 'string' ? input.feedback.trim() || null : null
    };
};

const submitTicketSurvey = async (user, ticketId, input) => {
    if (!hasRole(user, 'Employee')) {
        throw httpError(403, 'Only employees can submit ticket satisfaction surveys.');
    }
    const requesterId = getPositiveId(user.id, 'user ID');
    const id = getPositiveId(ticketId, 'ticket ID');
    const values = validateSurveyInput(input);

    return sequelize.transaction(async (transaction) => {
        const ticket = await Ticket.findByPk(id, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!ticket) {
            throw httpError(404, 'Ticket not found.');
        }
        if (ticket.requesterId !== requesterId) {
            throw httpError(403, 'You can only rate your own ticket.');
        }
        if (!['Resolved', 'Closed'].includes(ticket.status)) {
            throw httpError(409, 'A survey is available after the ticket is resolved or closed.');
        }

        try {
            const survey = await TicketSurvey.create({
                ticketId: id,
                requesterId,
                rating: values.rating,
                feedback: values.feedback,
                submittedAt: new Date()
            }, { transaction });
            return survey.get({ plain: true });
        } catch (error) {
            if (error.name === 'SequelizeUniqueConstraintError') {
                throw httpError(409, 'A satisfaction survey has already been submitted for this ticket.');
            }
            throw error;
        }
    });
};

const getSatisfactionSummary = async (user, query = {}) => {
    if (!managerRoles.some((role) => hasRole(user, role))) {
        throw httpError(403, 'You do not have permission to view survey summaries.');
    }
    const allowedFields = ['startDate', 'endDate'];
    if (
        !query
        || typeof query !== 'object'
        || Array.isArray(query)
        || Object.keys(query).some((field) => !allowedFields.includes(field))
    ) {
        throw httpError(400, 'Survey summary filters are invalid.');
    }

    const startDate = query.startDate
        ? new Date(`${query.startDate}T00:00:00.000Z`)
        : null;
    const endDate = query.endDate
        ? new Date(`${query.endDate}T23:59:59.999Z`)
        : null;
    if (
        (startDate && (Number.isNaN(startDate.getTime())
            || startDate.toISOString().slice(0, 10) !== query.startDate))
        || (endDate && (Number.isNaN(endDate.getTime())
            || endDate.toISOString().slice(0, 10) !== query.endDate))
        || (startDate && endDate && startDate > endDate)
    ) {
        throw httpError(400, 'Survey summary dates are invalid.');
    }

    const where = {};
    if (startDate || endDate) {
        where.submittedAt = {};
        if (startDate) where.submittedAt[Op.gte] = startDate;
        if (endDate) where.submittedAt[Op.lte] = endDate;
    }

    const visibleWhere = await ticketService.getVisibleTicketWhere(user);
    const surveys = await TicketSurvey.findAll({
        where,
        attributes: ['rating'],
        include: [{
            model: Ticket,
            as: 'ticket',
            attributes: ['id'],
            where: visibleWhere,
            required: true
        }]
    });
    const distribution = [1, 2, 3, 4, 5].map((rating) => ({
        rating,
        count: surveys.filter((survey) => survey.rating === rating).length
    }));
    const averageRating = surveys.length
        ? Number((surveys.reduce((sum, survey) => sum + survey.rating, 0) / surveys.length).toFixed(2))
        : null;

    return {
        totalResponses: surveys.length,
        averageRating,
        distribution
    };
};

module.exports = {
    submitTicketSurvey,
    getSatisfactionSummary
};
