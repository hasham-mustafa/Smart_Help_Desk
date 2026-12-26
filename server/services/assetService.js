const { Op } = require('sequelize');
const {
    sequelize,
    Asset,
    AssetCategory,
    AssetAssignment,
    AssetMaintenance,
    AssetHistory,
    User,
    Department
} = require('../models');
const auditLogService = require('./auditLogService');

const assetStatuses = ['Purchased', 'In Use', 'Repair', 'Retired', 'Disposed'];
const assetFields = [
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
    'qrCodeValue'
];
const uniqueAssetFields = ['assetTag', 'serialNumber', 'qrCodeValue'];
const sortableFields = [
    'id',
    'assetTag',
    'name',
    'status',
    'purchaseDate',
    'warrantyExpiry',
    'createdAt',
    'updatedAt'
];
const assetCategoryInclude = {
    model: AssetCategory,
    as: 'category',
    attributes: ['id', 'name', 'type']
};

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

const getActorId = (user) => {
    if (!user || !Number.isSafeInteger(user.id) || user.id <= 0) {
        throw httpError(400, 'An authenticated user is required for this asset change.');
    }
    return user.id;
};

const isDateOnly = (value) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const validateAssetInput = (input, isUpdate = false) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw httpError(400, 'Asset details must be an object.');
    }

    if (Object.keys(input).some((field) => !assetFields.includes(field))) {
        throw httpError(400, 'Asset details contain unsupported fields.');
    }
    if (isUpdate && Object.keys(input).length === 0) {
        throw httpError(400, 'At least one asset field must be provided.');
    }

    const value = { ...input };
    for (const [field, maxLength, required] of [
        ['assetTag', 100, !isUpdate],
        ['name', 150, !isUpdate],
        ['serialNumber', 150, false],
        ['manufacturer', 100, false],
        ['model', 100, false],
        ['qrCodeValue', 255, false]
    ]) {
        if (value[field] === undefined) {
            if (required) {
                throw httpError(400, `${field} is required.`);
            }
            continue;
        }

        if (value[field] === null && !required && field !== 'assetTag' && field !== 'name') {
            continue;
        }
        if (typeof value[field] !== 'string') {
            throw httpError(400, `${field} must be a string.`);
        }

        value[field] = value[field].trim();
        if (required && !value[field]) {
            throw httpError(400, `${field} cannot be empty.`);
        }
        if (value[field].length > maxLength) {
            throw httpError(400, `${field} cannot exceed ${maxLength} characters.`);
        }
        if (value[field] === '' && ['serialNumber', 'qrCodeValue'].includes(field)) {
            value[field] = null;
        }
    }

    if (!isUpdate && value.categoryId === undefined) {
        throw httpError(400, 'categoryId is required.');
    }
    if (value.categoryId !== undefined) {
        value.categoryId = getPositiveId(value.categoryId, 'asset category ID');
    }

    if (value.status !== undefined && !assetStatuses.includes(value.status)) {
        throw httpError(400, 'Asset status is invalid.');
    }

    for (const field of ['purchaseDate', 'warrantyExpiry']) {
        if (
            value[field] !== undefined
            && value[field] !== null
            && !isDateOnly(value[field])
        ) {
            throw httpError(400, `${field} must be a valid date in YYYY-MM-DD format.`);
        }
    }

    if (value.purchaseCost !== undefined && value.purchaseCost !== null) {
        const cost = String(value.purchaseCost);
        if (!/^-?\d{1,10}(?:\.\d{1,2})?$/.test(cost)) {
            throw httpError(400, 'purchaseCost must fit the asset cost field format.');
        }
    }

    return value;
};

const validateAssetQuery = (query) => {
    if (!query || typeof query !== 'object' || Array.isArray(query)) {
        throw httpError(400, 'Asset filters must be an object.');
    }

    if (query.condition !== undefined) {
        throw httpError(400, 'Condition filtering is unavailable because assets have no condition field.');
    }

    const allowedFields = [
        'page',
        'limit',
        'search',
        'categoryId',
        'type',
        'status',
        'sortBy',
        'sortOrder'
    ];
    if (Object.keys(query).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'Asset filters contain unsupported fields.');
    }

    const page = query.page === undefined ? 1 : Number(query.page);
    const limit = query.limit === undefined ? 20 : Number(query.limit);
    if (
        (query.page !== undefined && !['number', 'string'].includes(typeof query.page))
        || (query.limit !== undefined && !['number', 'string'].includes(typeof query.limit))
        || (typeof query.page === 'string' && !/^\d+$/.test(query.page))
        || (typeof query.limit === 'string' && !/^\d+$/.test(query.limit))
    ) {
        throw httpError(400, 'page and limit must be integers.');
    }
    if (!Number.isSafeInteger(page) || page < 1) {
        throw httpError(400, 'page must be a positive integer.');
    }
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        throw httpError(400, 'limit must be an integer between 1 and 100.');
    }

    if (
        query.search !== undefined
        && (typeof query.search !== 'string' || query.search.length > 200)
    ) {
        throw httpError(400, 'search must be a string of at most 200 characters.');
    }
    if (query.type !== undefined && !['Hardware', 'Software'].includes(query.type)) {
        throw httpError(400, 'type must be Hardware or Software.');
    }
    if (query.status !== undefined && !assetStatuses.includes(query.status)) {
        throw httpError(400, 'Asset status filter is invalid.');
    }

    const sortBy = query.sortBy || 'createdAt';
    if (typeof sortBy !== 'string' || !sortableFields.includes(sortBy)) {
        throw httpError(400, 'sortBy is not a supported asset field.');
    }
    if (query.sortOrder !== undefined && typeof query.sortOrder !== 'string') {
        throw httpError(400, 'sortOrder must be ASC or DESC.');
    }
    const sortOrder = (query.sortOrder || 'DESC').toUpperCase();
    if (!['ASC', 'DESC'].includes(sortOrder)) {
        throw httpError(400, 'sortOrder must be ASC or DESC.');
    }

    return {
        page,
        limit,
        offset: (page - 1) * limit,
        search: query.search ? query.search.trim() : '',
        categoryId: query.categoryId === undefined
            ? undefined
            : getPositiveId(query.categoryId, 'asset category ID'),
        type: query.type,
        status: query.status,
        sortBy,
        sortOrder
    };
};

const ensureCategory = async (categoryId, transaction) => {
    const category = await AssetCategory.findByPk(categoryId, {
        attributes: ['id'],
        transaction
    });

    if (!category) {
        throw httpError(400, 'The selected asset category does not exist.');
    }
};

const ensureUniqueAssetValues = async (input, excludedAssetId, transaction) => {
    const duplicateChecks = uniqueAssetFields
        .filter((field) => input[field] !== undefined && input[field] !== null)
        .map((field) => ({ [field]: input[field] }));

    if (duplicateChecks.length === 0) {
        return;
    }

    const where = { [Op.or]: duplicateChecks };
    if (excludedAssetId !== undefined) {
        where.id = { [Op.ne]: excludedAssetId };
    }

    const existingAsset = await Asset.findOne({
        where,
        attributes: ['id'],
        transaction
    });
    if (existingAsset) {
        throw httpError(409, 'An asset tag, serial number, or QR code value already exists.');
    }
};

const ensureNoActiveAssignments = async (assetId, transaction) => {
    const activeAssignmentCount = await AssetAssignment.count({
        where: { assetId, returnedAt: null },
        transaction
    });
    if (activeAssignmentCount > 0) {
        throw httpError(409, 'Return the active assignment before retiring or disposing this asset.');
    }
};

const handleModelError = (error) => {
    if (error.name === 'SequelizeUniqueConstraintError') {
        throw httpError(409, 'An asset tag, serial number, or QR code value already exists.');
    }
    if (error.name === 'SequelizeValidationError') {
        throw httpError(400, error.errors.map((item) => item.message).join('; '));
    }
    if (error.name === 'SequelizeForeignKeyConstraintError') {
        throw httpError(400, 'A referenced asset category or user is unavailable.');
    }
    throw error;
};

const toSafeAsset = (asset) => {
    const value = asset.get({ plain: true });
    delete value.qrCodeValue;
    return value;
};

const getAssetWithCategory = async (assetId, transaction) => Asset.findByPk(assetId, {
    include: [assetCategoryInclude],
    transaction
});

const getAssetOrThrow = async (assetId, transaction, lock = false) => {
    const options = { transaction };
    if (lock && transaction) {
        options.lock = transaction.LOCK.UPDATE;
    }

    const asset = await Asset.findByPk(assetId, options);
    if (!asset) {
        throw httpError(404, 'Asset not found.');
    }
    return asset;
};

const createAsset = async (user, input) => {
    const changedBy = getActorId(user);
    const value = validateAssetInput(input);

    try {
        return await sequelize.transaction(async (transaction) => {
            await ensureCategory(value.categoryId, transaction);
            await ensureUniqueAssetValues(value, undefined, transaction);

            const asset = await Asset.create(value, { transaction });
            await AssetHistory.create({
                assetId: asset.id,
                oldStatus: null,
                newStatus: asset.status,
                changedBy,
                notes: 'Asset created.'
            }, { transaction });
            await auditLogService.writeAuditLog({
                userId: changedBy,
                action: 'ASSET_CREATED',
                entityType: 'Asset',
                entityId: asset.id,
                newValues: { status: asset.status, categoryId: asset.categoryId },
                transaction
            });

            const assetWithCategory = await getAssetWithCategory(asset.id, transaction);
            return toSafeAsset(assetWithCategory);
        });
    } catch (error) {
        handleModelError(error);
    }
};

const listAssets = async (query = {}) => {
    const filters = validateAssetQuery(query);
    const where = {};
    if (filters.categoryId !== undefined) {
        where.categoryId = filters.categoryId;
    }
    if (filters.status) {
        where.status = filters.status;
    }
    if (filters.search) {
        where[Op.or] = [
            { assetTag: { [Op.iLike]: `%${filters.search}%` } },
            { name: { [Op.iLike]: `%${filters.search}%` } },
            { serialNumber: { [Op.iLike]: `%${filters.search}%` } },
            { manufacturer: { [Op.iLike]: `%${filters.search}%` } },
            { model: { [Op.iLike]: `%${filters.search}%` } }
        ];
    }

    const categoryInclude = {
        ...assetCategoryInclude,
        ...(filters.type
            ? { where: { type: filters.type }, required: true }
            : {})
    };
    const result = await Asset.findAndCountAll({
        where,
        include: [categoryInclude],
        order: [[filters.sortBy, filters.sortOrder], ['id', 'ASC']],
        limit: filters.limit,
        offset: filters.offset,
        distinct: true
    });

    return {
        assets: result.rows.map(toSafeAsset),
        pagination: {
            page: filters.page,
            limit: filters.limit,
            total: result.count,
            totalPages: Math.ceil(result.count / filters.limit)
        }
    };
};

const getAssetById = async (id) => {
    const assetId = getPositiveId(id, 'asset ID');
    const asset = await getAssetWithCategory(assetId);
    if (!asset) {
        throw httpError(404, 'Asset not found.');
    }
    return toSafeAsset(asset);
};

const updateAsset = async (user, id, input) => {
    const changedBy = getActorId(user);
    const assetId = getPositiveId(id, 'asset ID');
    const value = validateAssetInput(input, true);

    try {
        return await sequelize.transaction(async (transaction) => {
            const asset = await getAssetOrThrow(assetId, transaction, true);
            if (value.categoryId !== undefined) {
                await ensureCategory(value.categoryId, transaction);
            }
            await ensureUniqueAssetValues(value, assetId, transaction);
            if (
                value.status !== undefined
                && value.status !== asset.status
                && ['Retired', 'Disposed'].includes(value.status)
            ) {
                await ensureNoActiveAssignments(assetId, transaction);
            }

            const oldStatus = asset.status;
            await asset.update(value, { transaction });
            if (value.status !== undefined && value.status !== oldStatus) {
                await AssetHistory.create({
                    assetId,
                    oldStatus,
                    newStatus: value.status,
                    changedBy,
                    notes: 'Asset status updated.'
                }, { transaction });
            }
            await auditLogService.writeAuditLog({
                userId: changedBy,
                action: 'ASSET_UPDATED',
                entityType: 'Asset',
                entityId: asset.id,
                oldValues: { status: oldStatus },
                newValues: {
                    status: asset.status,
                    categoryId: asset.categoryId,
                    changedFields: Object.keys(value)
                },
                transaction
            });

            return toSafeAsset(await getAssetWithCategory(assetId, transaction));
        });
    } catch (error) {
        handleModelError(error);
    }
};

const archiveAsset = async (user, id) => {
    const changedBy = getActorId(user);
    const assetId = getPositiveId(id, 'asset ID');

    try {
        return await sequelize.transaction(async (transaction) => {
            const asset = await getAssetOrThrow(assetId, transaction, true);
            if (asset.status === 'Retired') {
                return toSafeAsset(await getAssetWithCategory(assetId, transaction));
            }
            if (asset.status === 'Disposed') {
                throw httpError(409, 'A disposed asset cannot be archived.');
            }

            await ensureNoActiveAssignments(assetId, transaction);

            const oldStatus = asset.status;
            await asset.update({ status: 'Retired' }, { transaction });
            await AssetHistory.create({
                assetId,
                oldStatus,
                newStatus: 'Retired',
                changedBy,
                notes: 'Asset archived.'
            }, { transaction });
            await auditLogService.writeAuditLog({
                userId: changedBy,
                action: 'ASSET_ARCHIVED',
                entityType: 'Asset',
                entityId: asset.id,
                oldValues: { status: oldStatus },
                newValues: { status: 'Retired' },
                transaction
            });

            return toSafeAsset(await getAssetWithCategory(assetId, transaction));
        });
    } catch (error) {
        handleModelError(error);
    }
};

const getAssetHistory = async (id) => {
    const assetId = getPositiveId(id, 'asset ID');
    const asset = await Asset.findByPk(assetId, {
        attributes: ['id']
    });
    if (!asset) {
        throw httpError(404, 'Asset not found.');
    }

    const [assignments, maintenanceRecords, statusHistory] = await Promise.all([
        AssetAssignment.findAll({
            where: { assetId },
            attributes: [
                'id',
                'userId',
                'departmentId',
                'assignedBy',
                'assignedAt',
                'returnedAt',
                'createdAt',
                'updatedAt'
            ],
            include: [
                {
                    model: User,
                    as: 'assignedUser',
                    attributes: ['id', 'fullName'],
                    required: false
                },
                {
                    model: User,
                    as: 'assignedByUser',
                    attributes: ['id', 'fullName'],
                    required: false
                },
                {
                    model: Department,
                    as: 'department',
                    attributes: ['id', 'name'],
                    required: false
                }
            ],
            order: [['assignedAt', 'DESC'], ['id', 'DESC']]
        }),
        AssetMaintenance.findAll({
            where: { assetId },
            attributes: [
                'id',
                'maintenanceType',
                'description',
                'maintenanceDate',
                'nextMaintenanceDate',
                'cost',
                'performedBy',
                'createdAt',
                'updatedAt'
            ],
            order: [['maintenanceDate', 'DESC'], ['id', 'DESC']]
        }),
        AssetHistory.findAll({
            where: { assetId },
            attributes: ['id', 'oldStatus', 'newStatus', 'changedBy', 'notes', 'createdAt'],
            include: [{
                model: User,
                as: 'changedByUser',
                attributes: ['id', 'fullName']
            }],
            order: [['createdAt', 'DESC'], ['id', 'DESC']]
        })
    ]);

    return {
        assignments: assignments.map((record) => record.get({ plain: true })),
        maintenanceRecords: maintenanceRecords.map((record) => record.get({ plain: true })),
        statusHistory: statusHistory.map((record) => record.get({ plain: true }))
    };
};

module.exports = {
    createAsset,
    listAssets,
    getAssetById,
    updateAsset,
    archiveAsset,
    getAssetHistory
};
