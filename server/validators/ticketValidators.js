const Joi = require('joi');

const priorities = ['Low', 'Medium', 'High', 'Critical'];
const statuses = [
    'Open',
    'Assigned',
    'In Progress',
    'Waiting for User',
    'Resolved',
    'Closed',
    'Reopened'
];

const createTicketSchema = Joi.object({
    title: Joi.string().trim().min(1).max(200).required(),
    description: Joi.string().trim().min(1).max(20000).required(),
    categoryId: Joi.number().integer().positive().required(),
    assetId: Joi.number().integer().positive().allow(null),
    priority: Joi.string().valid(...priorities)
}).unknown(false);

const updateTicketSchema = Joi.object({
    title: Joi.string().trim().min(1).max(200),
    description: Joi.string().trim().min(1).max(20000),
    categoryId: Joi.number().integer().positive(),
    assetId: Joi.number().integer().positive().allow(null),
    priority: Joi.string().valid(...priorities)
}).min(1).unknown(false);

const assignmentSchema = Joi.object({
    teamId: Joi.number().integer().positive(),
    technicianId: Joi.number().integer().positive()
}).or('teamId', 'technicianId').unknown(false);

const statusSchema = Joi.object({
    status: Joi.string().valid(...statuses).required()
}).unknown(false);

const commentSchema = Joi.object({
    message: Joi.string().trim().min(1).max(20000).required(),
    isInternal: Joi.boolean()
}).unknown(false);

const ticketQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    search: Joi.string().trim().max(200).allow(''),
    status: Joi.string().valid(...statuses),
    priority: Joi.string().valid(...priorities),
    sortBy: Joi.string()
        .valid('createdAt', 'updatedAt', 'ticketNumber', 'title', 'status', 'priority')
        .default('createdAt'),
    sortOrder: Joi.string().uppercase().valid('ASC', 'DESC').default('DESC')
}).unknown(false);

const ticketIdSchema = Joi.number().integer().positive().required();

const validate = (schema, input) => {
    const { error, value } = schema.validate(input, {
        abortEarly: false,
        convert: true
    });

    if (error) {
        const validationError = new Error(
            error.details.map((detail) => detail.message).join('; ')
        );
        validationError.status = 400;
        throw validationError;
    }

    return value;
};

module.exports = {
    createTicketSchema,
    updateTicketSchema,
    assignmentSchema,
    statusSchema,
    commentSchema,
    ticketQuerySchema,
    ticketIdSchema,
    validate
};
