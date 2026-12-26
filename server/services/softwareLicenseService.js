const { Op } = require('sequelize');
const {
    sequelize,
    LicenseAllocation,
    Role,
    SoftwareLicense,
    User
} = require('../models');

const licenseFields = [
    'softwareName',
    'licenseKey',
    'totalSeats',
    'expiryDate',
    'renewalCost',
    'isActive'
];
const safeLicenseAttributes = [
    'id',
    'softwareName',
    'totalSeats',
    'expiryDate',
    'renewalCost',
    'isActive',
    'createdAt',
    'updatedAt'
];
const userInclude = {
    model: User,
    as: 'user',
    attributes: ['id', 'fullName'],
    required: false
};
const licenseInclude = {
    model: SoftwareLicense,
    as: 'license',
    attributes: safeLicenseAttributes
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

const validateLicenseInput = (input, isUpdate = false) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw httpError(400, 'License details must be an object.');
    }
    if (Object.keys(input).some((field) => !licenseFields.includes(field))) {
        throw httpError(400, 'License details contain unsupported fields.');
    }
    if (isUpdate && Object.keys(input).length === 0) {
        throw httpError(400, 'At least one license field must be provided.');
    }

    const value = { ...input };
    for (const [field, maxLength, required] of [
        ['softwareName', 150, !isUpdate],
        ['licenseKey', 255, !isUpdate]
    ]) {
        if (value[field] === undefined) {
            if (required) {
                throw httpError(400, `${field} is required.`);
            }
            continue;
        }
        if (typeof value[field] !== 'string' || !value[field].trim()) {
            throw httpError(400, `${field} must be a non-empty string.`);
        }
        value[field] = value[field].trim();
        if (value[field].length > maxLength) {
            throw httpError(400, `${field} cannot exceed ${maxLength} characters.`);
        }
    }

    if (!isUpdate && value.totalSeats === undefined) {
        throw httpError(400, 'totalSeats is required.');
    }
    if (value.totalSeats !== undefined) {
        if (
            (typeof value.totalSeats !== 'number' && typeof value.totalSeats !== 'string')
            || (typeof value.totalSeats === 'string' && !/^\d+$/.test(value.totalSeats.trim()))
        ) {
            throw httpError(400, 'totalSeats must be a positive integer.');
        }
        const totalSeats = Number(value.totalSeats);
        if (!Number.isSafeInteger(totalSeats) || totalSeats < 1) {
            throw httpError(400, 'totalSeats must be a positive integer.');
        }
        value.totalSeats = totalSeats;
    }

    if (value.expiryDate !== undefined && value.expiryDate !== null
        && !isDateOnly(value.expiryDate)) {
        throw httpError(400, 'expiryDate must be a valid date in YYYY-MM-DD format.');
    }

    if (value.renewalCost !== undefined && value.renewalCost !== null) {
        const cost = String(value.renewalCost);
        if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(cost)) {
            throw httpError(400, 'renewalCost must be a non-negative amount with at most two decimal places.');
        }
        value.renewalCost = Number(cost);
    }

    if (value.isActive !== undefined && typeof value.isActive !== 'boolean') {
        throw httpError(400, 'isActive must be a boolean.');
    }

    return value;
};

const validateAllocationInput = (input) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw httpError(400, 'Allocation details must be an object.');
    }
    const allowedFields = ['licenseId', 'userId'];
    if (
        Object.keys(input).some((field) => !allowedFields.includes(field))
        || input.licenseId === undefined
        || input.userId === undefined
    ) {
        throw httpError(400, 'Allocation requires only a licenseId and an employee userId.');
    }

    return {
        licenseId: getPositiveId(input.licenseId, 'license ID'),
        userId: getPositiveId(input.userId, 'employee ID')
    };
};

const ensureUniqueLicenseKey = async (licenseKey, excludedLicenseId, transaction) => {
    const where = { licenseKey };
    if (excludedLicenseId !== undefined) {
        where.id = { [Op.ne]: excludedLicenseId };
    }

    const existingLicense = await SoftwareLicense.findOne({
        where,
        attributes: ['id'],
        transaction
    });
    if (existingLicense) {
        throw httpError(409, 'A license with that key already exists.');
    }
};

const ensureEmployee = async (userId, transaction) => {
    const employee = await User.findByPk(userId, {
        attributes: ['id', 'fullName', 'isActive'],
        include: [{
            model: Role,
            as: 'roles',
            attributes: ['name'],
            through: { attributes: [] }
        }],
        transaction
    });

    if (!employee) {
        throw httpError(404, 'Employee not found.');
    }
    if (!employee.roles.some((role) => role.name === 'Employee')) {
        throw httpError(400, 'The selected user is not an employee.');
    }
    if (!employee.isActive) {
        throw httpError(409, 'The selected employee account is inactive.');
    }
    return employee;
};

const handleModelError = (error) => {
    if (error.name === 'SequelizeUniqueConstraintError') {
        throw httpError(409, 'A license with that key already exists.');
    }
    if (error.name === 'SequelizeValidationError') {
        throw httpError(400, error.errors.map((item) => item.message).join('; '));
    }
    if (error.name === 'SequelizeForeignKeyConstraintError') {
        throw httpError(400, 'The license or employee is unavailable.');
    }
    throw error;
};

const toSafeLicense = (license) => {
    const value = license.get({ plain: true });
    delete value.licenseKey;
    return value;
};

const toPlainAllocation = (allocation) => allocation.get({ plain: true });

const getAllocationWithDetails = (allocationId, transaction) => (
    LicenseAllocation.findByPk(allocationId, {
        attributes: ['id', 'licenseId', 'userId', 'allocatedAt', 'revokedAt'],
        include: [userInclude, licenseInclude],
        transaction
    })
);

const createSoftwareLicense = async (input) => {
    const value = validateLicenseInput(input);

    try {
        return await sequelize.transaction(async (transaction) => {
            await ensureUniqueLicenseKey(value.licenseKey, undefined, transaction);
            const license = await SoftwareLicense.create(value, { transaction });
            return toSafeLicense(license);
        });
    } catch (error) {
        handleModelError(error);
    }
};

const getSoftwareLicenses = async () => {
    const licenses = await SoftwareLicense.findAll({
        attributes: safeLicenseAttributes,
        order: [['softwareName', 'ASC'], ['id', 'ASC']]
    });

    return licenses.map(toSafeLicense);
};

const getSoftwareLicenseById = async (id) => {
    const licenseId = getPositiveId(id, 'license ID');
    const license = await SoftwareLicense.findByPk(licenseId, {
        attributes: safeLicenseAttributes
    });

    if (!license) {
        throw httpError(404, 'Software license not found.');
    }
    return toSafeLicense(license);
};

const updateSoftwareLicense = async (id, input) => {
    const licenseId = getPositiveId(id, 'license ID');
    const value = validateLicenseInput(input, true);

    try {
        return await sequelize.transaction(async (transaction) => {
            const license = await SoftwareLicense.findByPk(licenseId, {
                attributes: safeLicenseAttributes,
                transaction,
                lock: transaction.LOCK.UPDATE
            });
            if (!license) {
                throw httpError(404, 'Software license not found.');
            }

            if (value.licenseKey !== undefined) {
                await ensureUniqueLicenseKey(value.licenseKey, licenseId, transaction);
            }
            if (value.totalSeats !== undefined) {
                const activeAllocationCount = await LicenseAllocation.count({
                    where: { licenseId, revokedAt: null },
                    transaction
                });
                if (value.totalSeats < activeAllocationCount) {
                    throw httpError(409, 'totalSeats cannot be lower than the number of active allocations.');
                }
            }

            await license.update(value, { transaction });
            const updatedLicense = await SoftwareLicense.findByPk(licenseId, {
                attributes: safeLicenseAttributes,
                transaction
            });
            return toSafeLicense(updatedLicense);
        });
    } catch (error) {
        handleModelError(error);
    }
};

const getExpiringLicenses = async (withinDays = 30) => {
    if (
        (typeof withinDays !== 'number' && typeof withinDays !== 'string')
        || (typeof withinDays === 'string' && !/^\d+$/.test(withinDays.trim()))
    ) {
        throw httpError(400, 'withinDays must be an integer between 1 and 365.');
    }
    const days = Number(withinDays);
    if (!Number.isSafeInteger(days) || days < 1 || days > 365) {
        throw httpError(400, 'withinDays must be an integer between 1 and 365.');
    }

    const today = new Date().toISOString().slice(0, 10);
    const expirationLimit = new Date(`${today}T00:00:00.000Z`);
    expirationLimit.setUTCDate(expirationLimit.getUTCDate() + days);
    const limitDate = expirationLimit.toISOString().slice(0, 10);

    const licenses = await SoftwareLicense.findAll({
        attributes: safeLicenseAttributes,
        where: {
            isActive: true,
            expiryDate: { [Op.between]: [today, limitDate] }
        },
        order: [['expiryDate', 'ASC'], ['id', 'ASC']]
    });

    return licenses.map(toSafeLicense);
};

const allocateLicense = async (input) => {
    const { licenseId, userId } = validateAllocationInput(input);

    try {
        return await sequelize.transaction(async (transaction) => {
            const license = await SoftwareLicense.findByPk(licenseId, {
                attributes: safeLicenseAttributes,
                transaction,
                lock: transaction.LOCK.UPDATE
            });
            if (!license) {
                throw httpError(404, 'Software license not found.');
            }
            if (!license.isActive) {
                throw httpError(409, 'This software license is inactive.');
            }

            const today = new Date().toISOString().slice(0, 10);
            if (license.expiryDate && license.expiryDate < today) {
                throw httpError(409, 'This software license has expired.');
            }

            const employee = await ensureEmployee(userId, transaction);
            const existingAllocation = await LicenseAllocation.findOne({
                where: { licenseId, userId: employee.id, revokedAt: null },
                attributes: ['id'],
                transaction
            });
            if (existingAllocation) {
                throw httpError(409, 'This employee already has an active allocation for the license.');
            }

            const activeAllocationCount = await LicenseAllocation.count({
                where: { licenseId, revokedAt: null },
                transaction
            });
            if (activeAllocationCount >= license.totalSeats) {
                throw httpError(409, 'No license seats are available.');
            }

            const allocation = await LicenseAllocation.create({
                licenseId,
                userId: employee.id
            }, { transaction });

            return toPlainAllocation(
                await getAllocationWithDetails(allocation.id, transaction)
            );
        });
    } catch (error) {
        handleModelError(error);
    }
};

const revokeLicenseAllocation = async (id) => {
    const allocationId = getPositiveId(id, 'allocation ID');

    try {
        return await sequelize.transaction(async (transaction) => {
            const allocationReference = await LicenseAllocation.findByPk(allocationId, {
                attributes: ['id', 'licenseId'],
                transaction
            });
            if (!allocationReference) {
                throw httpError(404, 'License allocation not found.');
            }

            const license = await SoftwareLicense.findByPk(allocationReference.licenseId, {
                attributes: ['id'],
                transaction,
                lock: transaction.LOCK.UPDATE
            });
            if (!license) {
                throw httpError(404, 'Software license not found.');
            }

            const allocation = await LicenseAllocation.findByPk(allocationId, {
                transaction,
                lock: transaction.LOCK.UPDATE
            });
            if (!allocation) {
                throw httpError(404, 'License allocation not found.');
            }
            if (allocation.revokedAt) {
                throw httpError(409, 'This license allocation has already been revoked.');
            }

            await allocation.update({ revokedAt: new Date() }, { transaction });
            return toPlainAllocation(
                await getAllocationWithDetails(allocationId, transaction)
            );
        });
    } catch (error) {
        handleModelError(error);
    }
};

const getLicenseAllocationHistory = async (licenseId) => {
    const id = getPositiveId(licenseId, 'license ID');
    const license = await SoftwareLicense.findByPk(id, {
        attributes: ['id']
    });
    if (!license) {
        throw httpError(404, 'Software license not found.');
    }

    const allocations = await LicenseAllocation.findAll({
        where: { licenseId: id },
        attributes: ['id', 'licenseId', 'userId', 'allocatedAt', 'revokedAt'],
        include: [userInclude],
        order: [['allocatedAt', 'DESC'], ['id', 'DESC']]
    });

    return allocations.map(toPlainAllocation);
};

module.exports = {
    createSoftwareLicense,
    getSoftwareLicenses,
    getSoftwareLicenseById,
    updateSoftwareLicense,
    getExpiringLicenses,
    allocateLicense,
    revokeLicenseAllocation,
    getLicenseAllocationHistory
};
