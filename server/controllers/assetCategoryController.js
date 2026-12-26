const assetCategoryService = require('../services/assetCategoryService');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const createAssetCategory = wrapAsync(async (req, res) => {
    const category = await assetCategoryService.createAssetCategory(req.body || {});
    return res.status(201).json({ success: true, category });
});

const getAssetCategories = wrapAsync(async (req, res) => {
    const categories = await assetCategoryService.getAssetCategories();
    return res.status(200).json({ success: true, categories });
});

const getAssetCategoryById = wrapAsync(async (req, res) => {
    const category = await assetCategoryService.getAssetCategoryById(req.params.id);
    return res.status(200).json({ success: true, category });
});

const updateAssetCategory = wrapAsync(async (req, res) => {
    const category = await assetCategoryService.updateAssetCategory(
        req.params.id,
        req.body || {}
    );
    return res.status(200).json({ success: true, category });
});

const deleteAssetCategory = wrapAsync(async (req, res) => {
    const category = await assetCategoryService.deleteAssetCategory(req.params.id);
    return res.status(200).json({
        success: true,
        message: 'Asset category deleted successfully.',
        category
    });
});

module.exports = {
    createAssetCategory,
    getAssetCategories,
    getAssetCategoryById,
    updateAssetCategory,
    deleteAssetCategory
};
