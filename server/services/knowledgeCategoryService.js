const { sequelize, KnowledgeArticle, KnowledgeCategory } = require('../models');

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const getPositiveId = (value, label) => {
    if (
        (typeof value !== 'number' && typeof value !== 'string')
        || (typeof value === 'string' && !/^\d+$/.test(value.trim()))
    ) {
        throw httpError(400, `A valid ${label} is required.`);
    }

    const id = Number(value);
    if (!Number.isSafeInteger(id) || id <= 0) {
        throw httpError(400, `A valid ${label} is required.`);
    }
    return id;
};

const validateCategoryInput = (input, isUpdate = false) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw httpError(400, 'Knowledge category details must be an object.');
    }

    const allowedFields = ['name'];
    if (Object.keys(input).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'Knowledge category details contain unsupported fields.');
    }
    if (isUpdate && Object.keys(input).length === 0) {
        throw httpError(400, 'At least one knowledge category field must be provided.');
    }

    const value = { ...input };
    if (!isUpdate || value.name !== undefined) {
        if (
            typeof value.name !== 'string'
            || !value.name.trim()
            || value.name.trim().length > 100
        ) {
            throw httpError(400, 'Category name must be a non-empty string of at most 100 characters.');
        }
        value.name = value.name.trim();
    }

    return value;
};

const handleModelError = (error) => {
    if (error.name === 'SequelizeUniqueConstraintError') {
        throw httpError(409, 'A knowledge category with that name already exists.');
    }
    if (error.name === 'SequelizeValidationError') {
        throw httpError(400, error.errors.map((item) => item.message).join('; '));
    }
    throw error;
};

const createKnowledgeCategory = async (input) => {
    const value = validateCategoryInput(input);

    try {
        const existingCategory = await KnowledgeCategory.findOne({
            where: { name: value.name },
            attributes: ['id']
        });
        if (existingCategory) {
            throw httpError(409, 'A knowledge category with that name already exists.');
        }

        const category = await KnowledgeCategory.create(value);
        return category.get({ plain: true });
    } catch (error) {
        handleModelError(error);
    }
};

const getKnowledgeCategories = async () => {
    const categories = await KnowledgeCategory.findAll({
        order: [['name', 'ASC'], ['id', 'ASC']]
    });

    return categories.map((category) => category.get({ plain: true }));
};

const getKnowledgeCategoryById = async (id) => {
    const categoryId = getPositiveId(id, 'knowledge category ID');
    const category = await KnowledgeCategory.findByPk(categoryId);

    if (!category) {
        throw httpError(404, 'Knowledge category not found.');
    }
    return category.get({ plain: true });
};

const updateKnowledgeCategory = async (id, input) => {
    const categoryId = getPositiveId(id, 'knowledge category ID');
    const value = validateCategoryInput(input, true);

    try {
        const category = await KnowledgeCategory.findByPk(categoryId);
        if (!category) {
            throw httpError(404, 'Knowledge category not found.');
        }

        if (value.name !== undefined) {
            const existingCategory = await KnowledgeCategory.findOne({
                where: { name: value.name },
                attributes: ['id']
            });
            if (existingCategory && existingCategory.id !== categoryId) {
                throw httpError(409, 'A knowledge category with that name already exists.');
            }
        }

        await category.update(value);
        return category.get({ plain: true });
    } catch (error) {
        handleModelError(error);
    }
};

const deleteKnowledgeCategory = async (id) => {
    const categoryId = getPositiveId(id, 'knowledge category ID');

    return sequelize.transaction(async (transaction) => {
        const category = await KnowledgeCategory.findByPk(categoryId, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!category) {
            throw httpError(404, 'Knowledge category not found.');
        }

        const articleCount = await KnowledgeArticle.count({
            where: { categoryId },
            transaction
        });
        if (articleCount > 0) {
            throw httpError(
                409,
                'This knowledge category cannot be deleted because articles use it.'
            );
        }

        await category.destroy({ transaction });
        return category.get({ plain: true });
    });
};

module.exports = {
    createKnowledgeCategory,
    getKnowledgeCategories,
    getKnowledgeCategoryById,
    updateKnowledgeCategory,
    deleteKnowledgeCategory
};
