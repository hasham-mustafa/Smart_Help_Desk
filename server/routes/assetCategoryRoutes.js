const express = require('express');
const assetCategoryController = require('../controllers/assetCategoryController');
const authenticateToken = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const { validate } = require('../validators/ticketValidators');
const {
    createAssetCategorySchema,
    updateAssetCategorySchema
} = require('../validators/assetCategoryValidator');

const router = express.Router();

const validateBody = (schema) => (req, res, next) => {
    try {
        req.body = validate(schema, req.body || {});
        return next();
    } catch (error) {
        return next(error);
    }
};

router.use(authenticateToken);

router.post(
    '/',
    roleMiddleware('Asset Manager', 'Admin'),
    validateBody(createAssetCategorySchema),
    assetCategoryController.createAssetCategory
);
router.get('/', assetCategoryController.getAssetCategories);
router.get('/:id', assetCategoryController.getAssetCategoryById);
router.patch(
    '/:id',
    roleMiddleware('Asset Manager', 'Admin'),
    validateBody(updateAssetCategorySchema),
    assetCategoryController.updateAssetCategory
);
router.delete(
    '/:id',
    roleMiddleware('Asset Manager', 'Admin'),
    assetCategoryController.deleteAssetCategory
);

module.exports = router;
