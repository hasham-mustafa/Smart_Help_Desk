const Joi = require('joi');

const createKnowledgeArticleSchema = Joi.object({
    categoryId: Joi.number().integer().positive().required(),
    title: Joi.string().trim().min(1).max(200).required(),
    content: Joi.string().trim().min(1).max(50000).required()
}).unknown(false);

const updateKnowledgeArticleSchema = Joi.object({
    categoryId: Joi.number().integer().positive(),
    title: Joi.string().trim().min(1).max(200),
    content: Joi.string().trim().min(1).max(50000)
}).min(1).unknown(false);

const articleListQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    categoryId: Joi.number().integer().positive(),
    includeDrafts: Joi.boolean(),
    sortBy: Joi.string().valid('id', 'title', 'categoryId', 'createdAt', 'updatedAt')
        .default('createdAt'),
    sortOrder: Joi.string().uppercase().valid('ASC', 'DESC').default('DESC')
}).unknown(false);

const articleSearchQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    q: Joi.string().trim().max(200).allow(''),
    categoryId: Joi.number().integer().positive(),
    sortBy: Joi.string().valid('id', 'title', 'categoryId', 'createdAt', 'updatedAt')
        .default('createdAt'),
    sortOrder: Joi.string().uppercase().valid('ASC', 'DESC').default('DESC')
}).unknown(false);

const articleSuggestionQuerySchema = Joi.object({
    articleId: Joi.number().integer().positive(),
    categoryId: Joi.number().integer().positive(),
    q: Joi.string().trim().max(200).allow(''),
    limit: Joi.number().integer().min(1).max(20).default(5)
}).unknown(false);

const articleIdSchema = Joi.number().integer().positive().required();

module.exports = {
    createKnowledgeArticleSchema,
    updateKnowledgeArticleSchema,
    articleListQuerySchema,
    articleSearchQuerySchema,
    articleSuggestionQuerySchema,
    articleIdSchema
};
