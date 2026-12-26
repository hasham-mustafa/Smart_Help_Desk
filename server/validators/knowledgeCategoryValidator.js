const Joi = require('joi');

const createKnowledgeCategorySchema = Joi.object({
    name: Joi.string().trim().min(1).max(100).required()
}).unknown(false);

const updateKnowledgeCategorySchema = Joi.object({
    name: Joi.string().trim().min(1).max(100)
}).min(1).unknown(false);

const knowledgeCategoryIdSchema = Joi.number().integer().positive().required();

module.exports = {
    createKnowledgeCategorySchema,
    updateKnowledgeCategorySchema,
    knowledgeCategoryIdSchema
};
