const Joi = require('joi');

const notificationQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    unreadOnly: Joi.boolean()
}).unknown(false);

const notificationIdSchema = Joi.number().integer().positive().required();

module.exports = {
    notificationQuerySchema,
    notificationIdSchema
};
