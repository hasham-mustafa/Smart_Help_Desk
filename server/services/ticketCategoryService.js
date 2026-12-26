const { TicketCategory } = require('../models');

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const getTicketCategories = async (user, query = {}) => {
    const allowedFields = ['includeInactive'];
    if (Object.keys(query).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'Ticket category filters contain unsupported fields.');
    }

    let includeInactive = false;
    if (query.includeInactive !== undefined) {
        if (typeof query.includeInactive === 'boolean') {
            includeInactive = query.includeInactive;
        } else if (query.includeInactive === 'true') {
            includeInactive = true;
        } else if (query.includeInactive === 'false') {
            includeInactive = false;
        } else {
            throw httpError(400, 'includeInactive must be a boolean.');
        }
    }

    const isAdmin = Array.isArray(user && user.roles)
        && user.roles.some((role) => role.name === 'Admin');
    if (includeInactive && !isAdmin) {
        throw httpError(403, 'Only admins can view inactive ticket categories.');
    }

    const where = includeInactive ? {} : { isActive: true };
    const categories = await TicketCategory.findAll({
        where,
        attributes: ['id', 'name', 'description', 'isActive'],
        order: [['name', 'ASC'], ['id', 'ASC']]
    });

    return categories.map((category) => category.get({ plain: true }));
};

module.exports = {
    getTicketCategories
};
