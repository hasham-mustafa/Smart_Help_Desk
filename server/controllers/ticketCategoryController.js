const ticketCategoryService = require('../services/ticketCategoryService');
const { ticketCategoryQuerySchema } = require('../validators/ticketCategoryValidator');
const { validate } = require('../validators/ticketValidators');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const getTicketCategories = wrapAsync(async (req, res) => {
    const query = validate(ticketCategoryQuerySchema, req.query);
    const categories = await ticketCategoryService.getTicketCategories(req.user, query);
    return res.status(200).json({
        success: true,
        categories
    });
});

module.exports = {
    getTicketCategories
};
