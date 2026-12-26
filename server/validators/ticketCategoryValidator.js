const Joi = require('joi');

const ticketCategoryQuerySchema = Joi.object({
    includeInactive: Joi.boolean()
}).unknown(false);

module.exports = {
    ticketCategoryQuerySchema
};
