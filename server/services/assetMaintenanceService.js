const { sequelize, Asset, AssetMaintenance } = require('../models');

const maintenanceTypes = ['Preventive', 'Repair'];
const createFields = [
    'assetId',
    'maintenanceType',
    'description',
    'maintenanceDate',
    'nextMaintenanceDate',
    'cost',
    'performedBy'
];
const updateFields = createFields.filter((field) => field !== 'assetId');
const assetInclude = {
    model: Asset,
    as: 'asset',
    attributes: ['id', 'assetTag', 'name', 'status']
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

const isDateOnly = (value) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const validateMaintenanceInput = (input, isUpdate = false) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw httpError(400, 'Maintenance details must be an object.');
    }

    const allowedFields = isUpdate ? updateFields : createFields;
    if (Object.keys(input).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'Maintenance details contain unsupported fields.');
    }
    if (isUpdate && Object.keys(input).length === 0) {
        throw httpError(400, 'At least one maintenance field must be provided.');
    }

    const value = { ...input };
    if (!isUpdate && value.assetId === undefined) {
        throw httpError(400, 'assetId is required.');
    }
    if (value.assetId !== undefined) {
        value.assetId = getPositiveId(value.assetId, 'asset ID');
    }

    if (!isUpdate || value.maintenanceType !== undefined) {
        if (!maintenanceTypes.includes(value.maintenanceType)) {
            throw httpError(400, 'maintenanceType must be Preventive or Repair.');
        }
    }

    if (!isUpdate || value.description !== undefined) {
        if (typeof value.description !== 'string' || !value.description.trim()) {
            throw httpError(400, 'A non-empty maintenance description is required.');
        }
        value.description = value.description.trim();
    }

    if (!isUpdate || value.maintenanceDate !== undefined) {
        if (!isDateOnly(value.maintenanceDate)) {
            throw httpError(400, 'maintenanceDate must be a valid date in YYYY-MM-DD format.');
        }
    }

    if (value.nextMaintenanceDate !== undefined && value.nextMaintenanceDate !== null) {
        if (!isDateOnly(value.nextMaintenanceDate)) {
            throw httpError(400, 'nextMaintenanceDate must be a valid date in YYYY-MM-DD format.');
        }
    }

    if (value.cost !== undefined && value.cost !== null) {
        const cost = String(value.cost);
        if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(cost)) {
            throw httpError(400, 'cost must be a non-negative amount with at most two decimal places.');
        }
        value.cost = Number(cost);
    }

    if (value.performedBy !== undefined && value.performedBy !== null) {
        if (typeof value.performedBy !== 'string' || value.performedBy.length > 150) {
            throw httpError(400, 'performedBy must be a string of at most 150 characters.');
        }
        value.performedBy = value.performedBy.trim() || null;
    }

    return value;
};

const validateMaintenanceDateOrder = (input, existingRecord) => {
    const maintenanceDate = input.maintenanceDate
        || (existingRecord && existingRecord.maintenanceDate);
    const nextMaintenanceDate = input.nextMaintenanceDate === undefined
        ? (existingRecord && existingRecord.nextMaintenanceDate)
        : input.nextMaintenanceDate;

    if (nextMaintenanceDate && nextMaintenanceDate < maintenanceDate) {
        throw httpError(400, 'nextMaintenanceDate cannot be earlier than maintenanceDate.');
    }
};

const getMaintenanceRecordOrThrow = async (id, transaction, lock = false) => {
    const options = { transaction };
    if (lock && transaction) {
        options.lock = transaction.LOCK.UPDATE;
    }

    const record = await AssetMaintenance.findByPk(id, options);
    if (!record) {
        throw httpError(404, 'Maintenance record not found.');
    }
    return record;
};

const handleModelError = (error) => {
    if (error.name === 'SequelizeValidationError') {
        throw httpError(400, error.errors.map((item) => item.message).join('; '));
    }
    if (error.name === 'SequelizeForeignKeyConstraintError') {
        throw httpError(400, 'The selected asset does not exist.');
    }
    throw error;
};

const toPlainRecord = (record) => record.get({ plain: true });

const createMaintenanceRecord = async (input) => {
    const value = validateMaintenanceInput(input);
    validateMaintenanceDateOrder(value);

    try {
        return await sequelize.transaction(async (transaction) => {
            const asset = await Asset.findByPk(value.assetId, {
                attributes: ['id'],
                transaction,
                lock: transaction.LOCK.UPDATE
            });
            if (!asset) {
                throw httpError(404, 'Asset not found.');
            }

            const record = await AssetMaintenance.create(value, { transaction });
            const recordWithAsset = await AssetMaintenance.findByPk(record.id, {
                include: [assetInclude],
                transaction
            });
            return toPlainRecord(recordWithAsset);
        });
    } catch (error) {
        handleModelError(error);
    }
};

const getMaintenanceRecords = async () => {
    const records = await AssetMaintenance.findAll({
        include: [assetInclude],
        order: [['maintenanceDate', 'DESC'], ['id', 'DESC']]
    });

    return records.map(toPlainRecord);
};

const getMaintenanceRecordById = async (id) => {
    const recordId = getPositiveId(id, 'maintenance record ID');
    const record = await AssetMaintenance.findByPk(recordId, {
        include: [assetInclude]
    });

    if (!record) {
        throw httpError(404, 'Maintenance record not found.');
    }
    return toPlainRecord(record);
};

const updateMaintenanceRecord = async (id, input) => {
    const recordId = getPositiveId(id, 'maintenance record ID');
    const value = validateMaintenanceInput(input, true);

    try {
        return await sequelize.transaction(async (transaction) => {
            const record = await getMaintenanceRecordOrThrow(recordId, transaction, true);
            validateMaintenanceDateOrder(value, record);

            await record.update(value, { transaction });
            const recordWithAsset = await AssetMaintenance.findByPk(recordId, {
                include: [assetInclude],
                transaction
            });
            return toPlainRecord(recordWithAsset);
        });
    } catch (error) {
        handleModelError(error);
    }
};

const getAssetMaintenanceHistory = async (assetId) => {
    const id = getPositiveId(assetId, 'asset ID');
    const asset = await Asset.findByPk(id, { attributes: ['id'] });
    if (!asset) {
        throw httpError(404, 'Asset not found.');
    }

    const records = await AssetMaintenance.findAll({
        where: { assetId: id },
        include: [assetInclude],
        order: [['maintenanceDate', 'DESC'], ['id', 'DESC']]
    });

    return records.map(toPlainRecord);
};

module.exports = {
    createMaintenanceRecord,
    getMaintenanceRecords,
    getMaintenanceRecordById,
    updateMaintenanceRecord,
    getAssetMaintenanceHistory
};
