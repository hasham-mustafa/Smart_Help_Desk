const Joi = require('joi');

const requestTypes = ['Equipment', 'Software'];
const requestStatuses = ['Pending', 'Approved', 'Rejected', 'Fulfilled', 'Cancelled'];

const createServiceRequestSchema = Joi.object({
    requestType: Joi.string().valid(...requestTypes).required(),
    title: Joi.string().trim().min(1).max(200).required(),
    description: Joi.string().trim().min(1).max(20000).required()
}).unknown(false);

const updateServiceRequestSchema = Joi.object({
    requestType: Joi.string().valid(...requestTypes),
    title: Joi.string().trim().min(1).max(200),
    description: Joi.string().trim().min(1).max(20000)
}).min(1).unknown(false);

const serviceRequestQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    search: Joi.string().trim().max(200).allow(''),
    status: Joi.string().valid(...requestStatuses),
    requestType: Joi.string().valid(...requestTypes),
    type: Joi.string().valid(...requestTypes),
    sortBy: Joi.string().valid('createdAt', 'updatedAt', 'title', 'status', 'requestType')
        .default('createdAt'),
    sortOrder: Joi.string().uppercase().valid('ASC', 'DESC').default('DESC')
}).unknown(false);

const serviceRequestIdSchema = Joi.number().integer().positive().required();

module.exports = {
    createServiceRequestSchema,
    updateServiceRequestSchema,
    serviceRequestQuerySchema,
    serviceRequestIdSchema
};
