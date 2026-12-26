const knowledgeArticleService = require('../services/knowledgeArticleService');
const {
    createKnowledgeArticleSchema,
    updateKnowledgeArticleSchema,
    articleListQuerySchema,
    articleSearchQuerySchema,
    articleSuggestionQuerySchema,
    articleIdSchema
} = require('../validators/knowledgeArticleValidator');
const { validate } = require('../validators/ticketValidators');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const getArticleId = (req) => validate(articleIdSchema, req.params.id);

const createArticle = wrapAsync(async (req, res) => {
    const input = validate(createKnowledgeArticleSchema, req.body || {});
    const article = await knowledgeArticleService.createKnowledgeArticle(req.user, input);
    return res.status(201).json({ success: true, article });
});

const getArticles = wrapAsync(async (req, res) => {
    const query = validate(articleListQuerySchema, req.query);
    const result = await knowledgeArticleService.getArticles(req.user, query);
    return res.status(200).json({
        success: true,
        articles: result.articles,
        pagination: result.pagination
    });
});

const getArticleById = wrapAsync(async (req, res) => {
    const article = await knowledgeArticleService.getArticleById(req.user, getArticleId(req));
    return res.status(200).json({ success: true, article });
});

const updateArticle = wrapAsync(async (req, res) => {
    const input = validate(updateKnowledgeArticleSchema, req.body || {});
    const article = await knowledgeArticleService.updateKnowledgeArticle(
        req.user,
        getArticleId(req),
        input
    );
    return res.status(200).json({ success: true, article });
});

const publishArticle = wrapAsync(async (req, res) => {
    const article = await knowledgeArticleService.publishKnowledgeArticle(
        req.user,
        getArticleId(req)
    );
    return res.status(200).json({
        success: true,
        message: 'Knowledge article published successfully.',
        article
    });
});

const unpublishArticle = wrapAsync(async (req, res) => {
    const article = await knowledgeArticleService.unpublishKnowledgeArticle(
        req.user,
        getArticleId(req)
    );
    return res.status(200).json({
        success: true,
        message: 'Knowledge article unpublished successfully.',
        article
    });
});

const searchArticles = wrapAsync(async (req, res) => {
    const query = validate(articleSearchQuerySchema, req.query);
    const result = await knowledgeArticleService.searchKnowledgeArticles(req.user, query);
    return res.status(200).json({
        success: true,
        articles: result.articles,
        pagination: result.pagination
    });
});

const getSuggestedArticles = wrapAsync(async (req, res) => {
    const query = validate(articleSuggestionQuerySchema, req.query);
    const articles = await knowledgeArticleService.getSuggestedArticles(req.user, query);
    return res.status(200).json({ success: true, articles });
});

module.exports = {
    createArticle,
    getArticles,
    getArticleById,
    updateArticle,
    publishArticle,
    unpublishArticle,
    searchArticles,
    getSuggestedArticles
};
