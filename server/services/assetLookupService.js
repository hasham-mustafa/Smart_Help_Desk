const { Asset, AssetCategory } = require('../models');

const safeAssetAttributes = [
    'id',
    'assetTag',
    'name',
    'serialNumber',
    'manufacturer',
    'model',
    'categoryId',
    'status',
    'purchaseDate',
    'warrantyExpiry',
    'purchaseCost',
    'createdAt',
    'updatedAt'
];

const assetInclude = {
    model: AssetCategory,
    as: 'category',
    attributes: ['id', 'name', 'type']
};

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const normalizeIdentifier = (value) => {
    if (typeof value !== 'string' && typeof value !== 'number') {
        throw httpError(400, 'A valid asset tag or QR/barcode identifier is required.');
    }

    const identifier = String(value).trim();
    if (!identifier || identifier.length > 255) {
        throw httpError(400, 'A valid asset tag or QR/barcode identifier is required.');
    }

    return identifier;
};

const findAsset = (where) => Asset.findOne({
    where,
    attributes: safeAssetAttributes,
    include: [assetInclude]
});

const lookupAsset = async (identifier) => {
    const value = normalizeIdentifier(identifier);

    let asset = await findAsset({ assetTag: value });
    if (!asset) {
        asset = await findAsset({ qrCodeValue: value });
    }

    if (!asset) {
        throw httpError(404, 'Asset not found for the provided asset tag or QR code.');
    }

    return asset.get({ plain: true });
};

module.exports = {
    lookupAsset
};
