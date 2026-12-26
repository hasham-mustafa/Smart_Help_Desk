const Joi = require('joi');

const approveRequestSchema = Joi.object({
    comments: Joi.string().trim().max(5000).allow('', null)
}).unknown(false);

const rejectRequestSchema = Joi.object({
    reason: Joi.string().trim().min(1).max(5000).required()
}).unknown(false);

const approvalQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    search: Joi.string().trim().max(200).allow(''),
    requestType: Joi.string().valid('Equipment', 'Software'),
    sortBy: Joi.string().valid('createdAt', 'requestTitle', 'requestType').default('createdAt'),
    sortOrder: Joi.string().uppercase().valid('ASC', 'DESC').default('DESC')
}).unknown(false);

const approvalIdSchema = Joi.number().integer().positive().required();

module.exports = {
    approveRequestSchema,
    rejectRequestSchema,
    approvalQuerySchema,
    approvalIdSchema
};
