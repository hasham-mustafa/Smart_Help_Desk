const Joi = require('joi');

const dateOnlySchema = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).custom((value, helpers) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        return helpers.error('date.invalid');
    }
    return value;
}).messages({
    'string.pattern.base': 'Date filters must use YYYY-MM-DD format.',
    'date.invalid': 'Date filters must be valid calendar dates.'
});

const auditLogQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(25),
    userId: Joi.number().integer().positive(),
    action: Joi.string().trim().max(100),
    entityType: Joi.string().trim().max(100),
    startDate: dateOnlySchema,
    endDate: dateOnlySchema
}).unknown(false).custom((value, helpers) => {
    if (value.startDate && value.endDate && value.startDate > value.endDate) {
        return helpers.error('date.range');
    }
    return value;
}).messages({
    'date.range': 'startDate must be on or before endDate.'
});

const auditLogIdSchema = Joi.number().integer().positive().required();

module.exports = { auditLogQuerySchema, auditLogIdSchema };
