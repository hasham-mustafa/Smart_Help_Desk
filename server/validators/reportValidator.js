const Joi = require('joi');

const dateFields = {
    startDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/),
    endDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/),
    priority: Joi.string().valid('Low', 'Medium', 'High', 'Critical'),
    status: Joi.string().valid(
        'Open',
        'Assigned',
        'In Progress',
        'Waiting for User',
        'Resolved',
        'Closed',
        'Reopened'
    ),
    format: Joi.string().valid('json', 'csv').default('json')
};

const reportDateSchema = (fields) => Joi.object({
    ...dateFields,
    ...fields
}).unknown(false);

const ticketAgingQuerySchema = reportDateSchema({
    olderThanDays: Joi.number().integer().min(1).max(3650).default(7)
});

const slaComplianceQuerySchema = reportDateSchema({});
const recurringFailuresQuerySchema = reportDateSchema({});

const technicianProductivityQuerySchema = Joi.object({
    startDate: dateFields.startDate,
    endDate: dateFields.endDate,
    technicianId: Joi.number().integer().positive()
}).unknown(false);

module.exports = {
    ticketAgingQuerySchema,
    slaComplianceQuerySchema,
    recurringFailuresQuerySchema,
    technicianProductivityQuerySchema
};
