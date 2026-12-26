const express = require('express');
const assetController = require('../controllers/assetController');
const authenticateToken = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const { validate } = require('../validators/ticketValidators');
const {
    createAssetSchema,
    updateAssetSchema,
    assetIdSchema,
    assetQuerySchema,
    lookupAssetQuerySchema
} = require('../validators/assetValidator');

const router = express.Router();

const validateRequest = (schema, getInput) => (req, res, next) => {
    try {
        validate(schema, getInput(req));
        return next();
    } catch (error) {
        return next(error);
    }
};

router.use(authenticateToken);
router.use(roleMiddleware('Asset Manager', 'Admin'));

router.post(
    '/',
    validateRequest(createAssetSchema, (req) => req.body || {}),
    assetController.createAsset
);
router.get(
    '/',
    validateRequest(assetQuerySchema, (req) => req.query),
    assetController.getAssets
);
router.get(
    '/lookup',
    validateRequest(lookupAssetQuerySchema, (req) => req.query),
    assetController.lookupAsset
);
router.get(
    '/:assetId/tickets',
    validateRequest(assetIdSchema, (req) => req.params.assetId),
    assetController.getAssetTickets
);
router.get(
    '/:id',
    validateRequest(assetIdSchema, (req) => req.params.id),
    assetController.getAssetById
);
router.patch(
    '/:id',
    validateRequest(assetIdSchema, (req) => req.params.id),
    validateRequest(updateAssetSchema, (req) => req.body || {}),
    assetController.updateAsset
);
router.delete(
    '/:id',
    validateRequest(assetIdSchema, (req) => req.params.id),
    assetController.deleteAsset
);

module.exports = router;
