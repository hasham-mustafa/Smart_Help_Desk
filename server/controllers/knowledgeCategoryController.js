const knowledgeCategoryService = require('../services/knowledgeCategoryService');
const {
    createKnowledgeCategorySchema,
    updateKnowledgeCategorySchema,
    knowledgeCategoryIdSchema
} = require('../validators/knowledgeCategoryValidator');
const { validate } = require('../validators/ticketValidators');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const getCategoryId = (req) => validate(knowledgeCategoryIdSchema, req.params.id);

const createKnowledgeCategory = wrapAsync(async (req, res) => {
    const input = validate(createKnowledgeCategorySchema, req.body || {});
    const category = await knowledgeCategoryService.createKnowledgeCategory(input);
    return res.status(201).json({ success: true, category });
});

const getKnowledgeCategories = wrapAsync(async (req, res) => {
    const categories = await knowledgeCategoryService.getKnowledgeCategories();
    return res.status(200).json({ success: true, categories });
});

const getKnowledgeCategoryById = wrapAsync(async (req, res) => {
    const category = await knowledgeCategoryService.getKnowledgeCategoryById(getCategoryId(req));
    return res.status(200).json({ success: true, category });
});

const updateKnowledgeCategory = wrapAsync(async (req, res) => {
    const input = validate(updateKnowledgeCategorySchema, req.body || {});
    const category = await knowledgeCategoryService.updateKnowledgeCategory(
        getCategoryId(req),
        input
    );
    return res.status(200).json({ success: true, category });
});

const deleteKnowledgeCategory = wrapAsync(async (req, res) => {
    const category = await knowledgeCategoryService.deleteKnowledgeCategory(getCategoryId(req));
    return res.status(200).json({
        success: true,
        message: 'Knowledge category deleted successfully.',
        category
    });
});

module.exports = {
    createKnowledgeCategory,
    getKnowledgeCategories,
    getKnowledgeCategoryById,
    updateKnowledgeCategory,
    deleteKnowledgeCategory
};
