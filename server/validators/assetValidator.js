const Joi = require('joi');

const assetStatuses = ['Purchased', 'In Use', 'Repair', 'Retired', 'Disposed'];
const sortableAssetFields = [
    'id',
    'assetTag',
    'name',
    'status',
    'purchaseDate',
    'warrantyExpiry',
    'createdAt',
    'updatedAt'
];

const dateOnlySchema = Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .custom((value, helpers) => {
        const date = new Date(`${value}T00:00:00.000Z`);
        if (
            Number.isNaN(date.getTime())
            || date.toISOString().slice(0, 10) !== value
        ) {
            return helpers.error('date.invalid');
        }
        return value;
    })
    .messages({
        'date.invalid': '{{#label}} must be a valid date in YYYY-MM-DD format.'
    });

const assetFields = {
    assetTag: Joi.string().trim().min(1).max(100),
    name: Joi.string().trim().min(1).max(150),
    serialNumber: Joi.string().trim().max(150).allow('', null),
    manufacturer: Joi.string().trim().max(100).allow('', null),
    model: Joi.string().trim().max(100).allow('', null),
    categoryId: Joi.number().integer().positive(),
    status: Joi.string().valid(...assetStatuses),
    purchaseDate: dateOnlySchema.allow(null),
    warrantyExpiry: dateOnlySchema.allow(null),
    purchaseCost: Joi.number()
        .precision(2)
        .min(-9999999999.99)
        .max(9999999999.99)
        .allow(null),
    qrCodeValue: Joi.string().trim().max(255).allow('', null)
};

const createAssetSchema = Joi.object({
    ...assetFields,
    assetTag: assetFields.assetTag.required(),
    name: assetFields.name.required(),
    categoryId: assetFields.categoryId.required()
}).unknown(false);

const updateAssetSchema = Joi.object(assetFields)
    .min(1)
    .unknown(false);

const assetIdSchema = Joi.number().integer().positive().required();

const assetQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    search: Joi.string().trim().max(200).allow(''),
    categoryId: Joi.number().integer().positive(),
    type: Joi.string().valid('Hardware', 'Software'),
    status: Joi.string().valid(...assetStatuses),
    sortBy: Joi.string().valid(...sortableAssetFields).default('createdAt'),
    sortOrder: Joi.string().uppercase().valid('ASC', 'DESC').default('DESC')
}).unknown(false);

const lookupAssetQuerySchema = Joi.object({
    identifier: Joi.string().trim().min(1).max(255).required()
}).unknown(false);

module.exports = {
    createAssetSchema,
    updateAssetSchema,
    assetIdSchema,
    assetQuerySchema,
    lookupAssetQuerySchema
};
