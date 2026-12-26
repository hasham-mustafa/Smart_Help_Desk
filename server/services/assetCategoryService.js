const { sequelize, Asset, AssetCategory } = require('../models');

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const getCategoryId = (id) => {
    const categoryId = Number(id);
    if (!Number.isSafeInteger(categoryId) || categoryId <= 0) {
        throw httpError(400, 'A valid asset category ID is required.');
    }
    return categoryId;
};

const validateCategoryInput = (input, isUpdate = false) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw httpError(400, 'Asset category details must be an object.');
    }

    const allowedFields = ['name', 'type', 'description'];
    if (Object.keys(input).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'Asset category details contain unsupported fields.');
    }

    if (isUpdate && Object.keys(input).length === 0) {
        throw httpError(400, 'At least one asset category field must be provided.');
    }

    const value = { ...input };
    if (!isUpdate || value.name !== undefined) {
        if (typeof value.name !== 'string' || !value.name.trim() || value.name.trim().length > 100) {
            throw httpError(400, 'Category name must be a non-empty string of at most 100 characters.');
        }
        value.name = value.name.trim();
    }

    if (!isUpdate || value.type !== undefined) {
        if (!['Hardware', 'Software'].includes(value.type)) {
            throw httpError(400, 'Category type must be Hardware or Software.');
        }
    }

    if (value.description !== undefined && value.description !== null
        && typeof value.description !== 'string') {
        throw httpError(400, 'Category description must be a string or null.');
    }

    return value;
};

const handleModelError = (error) => {
    if (error.name === 'SequelizeUniqueConstraintError') {
        throw httpError(409, 'An asset category with that name already exists.');
    }

    if (error.name === 'SequelizeValidationError') {
        throw httpError(400, error.errors.map((validationError) => validationError.message).join('; '));
    }

    throw error;
};

const createAssetCategory = async (input) => {
    const value = validateCategoryInput(input);

    try {
        const existingCategory = await AssetCategory.findOne({
            where: { name: value.name },
            attributes: ['id']
        });

        if (existingCategory) {
            throw httpError(409, 'An asset category with that name already exists.');
        }

        const category = await AssetCategory.create(value);
        return category.get({ plain: true });
    } catch (error) {
        handleModelError(error);
    }
};

const getAssetCategories = async () => {
    const categories = await AssetCategory.findAll({
        order: [['name', 'ASC'], ['id', 'ASC']]
    });

    return categories.map((category) => category.get({ plain: true }));
};

const getAssetCategoryById = async (id) => {
    const categoryId = getCategoryId(id);
    const category = await AssetCategory.findByPk(categoryId);

    if (!category) {
        throw httpError(404, 'Asset category not found.');
    }

    return category.get({ plain: true });
};

const updateAssetCategory = async (id, input) => {
    const categoryId = getCategoryId(id);
    const value = validateCategoryInput(input, true);

    try {
        const category = await AssetCategory.findByPk(categoryId);
        if (!category) {
            throw httpError(404, 'Asset category not found.');
        }

        if (value.name !== undefined) {
            const existingCategory = await AssetCategory.findOne({
                where: { name: value.name },
                attributes: ['id']
            });

            if (existingCategory && existingCategory.id !== categoryId) {
                throw httpError(409, 'An asset category with that name already exists.');
            }
        }

        await category.update(value);
        return category.get({ plain: true });
    } catch (error) {
        handleModelError(error);
    }
};

const deleteAssetCategory = async (id) => {
    const categoryId = getCategoryId(id);

    return sequelize.transaction(async (transaction) => {
        const category = await AssetCategory.findByPk(categoryId, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!category) {
            throw httpError(404, 'Asset category not found.');
        }

        const assetCount = await Asset.count({
            where: { categoryId },
            transaction
        });

        if (assetCount > 0) {
            throw httpError(409, 'This asset category cannot be deleted because assets use it.');
        }

        await category.destroy({ transaction });
        return category.get({ plain: true });
    });
};

module.exports = {
    createAssetCategory,
    getAssetCategories,
    getAssetCategoryById,
    updateAssetCategory,
    deleteAssetCategory
};
