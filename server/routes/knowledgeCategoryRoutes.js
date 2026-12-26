const express = require('express');
const knowledgeCategoryController = require('../controllers/knowledgeCategoryController');
const authenticateToken = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const { validate } = require('../validators/ticketValidators');
const {
    createKnowledgeCategorySchema,
    updateKnowledgeCategorySchema,
    knowledgeCategoryIdSchema
} = require('../validators/knowledgeCategoryValidator');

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

router.post(
    '/',
    roleMiddleware('Admin'),
    validateRequest(createKnowledgeCategorySchema, (req) => req.body || {}, true),
    knowledgeCategoryController.createKnowledgeCategory
);
router.get('/', knowledgeCategoryController.getKnowledgeCategories);
router.get(
    '/:id',
    validateRequest(knowledgeCategoryIdSchema, (req) => req.params.id),
    knowledgeCategoryController.getKnowledgeCategoryById
);
router.patch(
    '/:id',
    roleMiddleware('Admin'),
    validateRequest(knowledgeCategoryIdSchema, (req) => req.params.id),
    validateRequest(updateKnowledgeCategorySchema, (req) => req.body || {}, true),
    knowledgeCategoryController.updateKnowledgeCategory
);
router.delete(
    '/:id',
    roleMiddleware('Admin'),
    validateRequest(knowledgeCategoryIdSchema, (req) => req.params.id),
    knowledgeCategoryController.deleteKnowledgeCategory
);

module.exports = router;
