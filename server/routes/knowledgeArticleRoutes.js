const express = require('express');
const knowledgeArticleController = require('../controllers/knowledgeArticleController');
const authenticateToken = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const { validate } = require('../validators/ticketValidators');
const {
    createKnowledgeArticleSchema,
    updateKnowledgeArticleSchema,
    articleListQuerySchema,
    articleSearchQuerySchema,
    articleSuggestionQuerySchema,
    articleIdSchema
} = require('../validators/knowledgeArticleValidator');

const router = express.Router();

const validateRequest = (schema, getInput, assignBody = false) => (req, res, next) => {
    try {
        const value = validate(schema, getInput(req));
        if (assignBody) {
            req.body = value;
        }
        return next();
    } catch (error) {
        return next(error);
    }
};

router.use(authenticateToken);

router.get(
    '/search',
    validateRequest(articleSearchQuerySchema, (req) => req.query),
    knowledgeArticleController.searchArticles
);
router.get(
    '/suggestions',
    validateRequest(articleSuggestionQuerySchema, (req) => req.query),
    knowledgeArticleController.getSuggestedArticles
);
router.post(
    '/',
    roleMiddleware('Admin'),
    validateRequest(createKnowledgeArticleSchema, (req) => req.body || {}, true),
    knowledgeArticleController.createArticle
);
router.get(
    '/',
    validateRequest(articleListQuerySchema, (req) => req.query),
    knowledgeArticleController.getArticles
);
router.get(
    '/:id',
    validateRequest(articleIdSchema, (req) => req.params.id),
    knowledgeArticleController.getArticleById
);
router.patch(
    '/:id',
    roleMiddleware('Admin'),
    validateRequest(articleIdSchema, (req) => req.params.id),
    validateRequest(updateKnowledgeArticleSchema, (req) => req.body || {}, true),
    knowledgeArticleController.updateArticle
);
router.patch(
    '/:id/publish',
    roleMiddleware('Admin'),
    validateRequest(articleIdSchema, (req) => req.params.id),
    knowledgeArticleController.publishArticle
);
router.patch(
    '/:id/unpublish',
    roleMiddleware('Admin'),
    validateRequest(articleIdSchema, (req) => req.params.id),
    knowledgeArticleController.unpublishArticle
);

module.exports = router;
