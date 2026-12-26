const assetService = require('../services/assetService');
const assetLookupService = require('../services/assetLookupService');
const assetTicketService = require('../services/assetTicketService');
const {
    createAssetSchema,
    updateAssetSchema,
    assetIdSchema,
    assetQuerySchema,
    lookupAssetQuerySchema
} = require('../validators/assetValidator');
const { validate } = require('../validators/ticketValidators');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const createAsset = wrapAsync(async (req, res) => {
    const input = validate(createAssetSchema, req.body || {});
    const asset = await assetService.createAsset(req.user, input);
    return res.status(201).json({ success: true, asset });
});

const getAssets = wrapAsync(async (req, res) => {
    const query = validate(assetQuerySchema, req.query);
    const result = await assetService.listAssets(query);
    return res.status(200).json({
        success: true,
        assets: result.assets,
        pagination: result.pagination
    });
});

const getAssetById = wrapAsync(async (req, res) => {
    const assetId = validate(assetIdSchema, req.params.id);
    const asset = await assetService.getAssetById(assetId);
    return res.status(200).json({ success: true, asset });
});

const updateAsset = wrapAsync(async (req, res) => {
    const assetId = validate(assetIdSchema, req.params.id);
    const input = validate(updateAssetSchema, req.body || {});
    const asset = await assetService.updateAsset(req.user, assetId, input);
    return res.status(200).json({ success: true, asset });
});

const deleteAsset = wrapAsync(async (req, res) => {
    const assetId = validate(assetIdSchema, req.params.id);
    const asset = await assetService.archiveAsset(req.user, assetId);
    return res.status(200).json({
        success: true,
        message: 'Asset archived successfully.',
        asset
    });
});

const lookupAsset = wrapAsync(async (req, res) => {
    const query = validate(lookupAssetQuerySchema, req.query);
    const asset = await assetLookupService.lookupAsset(query.identifier);
    return res.status(200).json({ success: true, asset });
});

const getAssetTickets = wrapAsync(async (req, res) => {
    const assetId = validate(assetIdSchema, req.params.assetId);
    const tickets = await assetTicketService.getTicketsForAsset(req.user, assetId);
    return res.status(200).json({ success: true, tickets });
});

module.exports = {
    createAsset,
    getAssets,
    getAssetById,
    updateAsset,
    deleteAsset,
    lookupAsset,
    getAssetTickets
};
