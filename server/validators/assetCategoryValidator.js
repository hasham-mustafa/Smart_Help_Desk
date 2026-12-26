const Joi = require('joi');

const createAssetCategorySchema = Joi.object({
    name: Joi.string().trim().min(1).max(100).required(),
    type: Joi.string().valid('Hardware', 'Software').required(),
    description: Joi.string().allow('', null)
}).unknown(false);

const updateAssetCategorySchema = Joi.object({
    name: Joi.string().trim().min(1).max(100),
    type: Joi.string().valid('Hardware', 'Software'),
    description: Joi.string().allow('', null)
}).min(1).unknown(false);

module.exports = {
    createAssetCategorySchema,
    updateAssetCategorySchema
};
