const Joi = require('joi');

const priorities = ['Low', 'Medium', 'High', 'Critical'];
const policyFields = {
    categoryId: Joi.number().integer().positive(),
    priority: Joi.string().valid(...priorities),
    responseTimeMinutes: Joi.number().integer().min(1).max(525600),
    resolutionTimeMinutes: Joi.number().integer().min(1).max(525600),
    isActive: Joi.boolean()
};

const createSlaPolicySchema = Joi.object({
    categoryId: policyFields.categoryId.required(),
    priority: policyFields.priority.required(),
    responseTimeMinutes: policyFields.responseTimeMinutes.required(),
    resolutionTimeMinutes: policyFields.resolutionTimeMinutes.required(),
    isActive: policyFields.isActive.default(true)
}).unknown(false);

const updateSlaPolicySchema = Joi.object(policyFields)
    .min(1)
    .unknown(false);

const slaPolicyIdSchema = Joi.number().integer().positive().required();

module.exports = {
    createSlaPolicySchema,
    updateSlaPolicySchema,
    slaPolicyIdSchema
};
