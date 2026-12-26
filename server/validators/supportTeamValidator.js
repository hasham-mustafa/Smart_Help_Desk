const Joi = require('joi');

const supportTeamQuerySchema = Joi.object({
    includeInactive: Joi.boolean()
}).unknown(false);

module.exports = {
    supportTeamQuerySchema
};
