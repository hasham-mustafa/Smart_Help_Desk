const {
    sequelize,
    Asset,
    AssetAssignment,
    AssetCategory,
    AssetHistory,
    Department,
    Role,
    User
} = require('../models');
const auditLogService = require('./auditLogService');

const assignableAssetStatus = 'Purchased';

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

const getActorId = (actor) => {
    if (!actor || !Number.isSafeInteger(actor.id) || actor.id <= 0) {
        throw httpError(400, 'An authenticated user is required for this operation.');
    }
    return actor.id;
};

const validateAssignmentInput = (input) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw httpError(400, 'Assignment details must be an object.');
    }

    const allowedFields = ['assetId', 'userId'];
    if (
        Object.keys(input).some((field) => !allowedFields.includes(field))
        || input.assetId === undefined
        || input.userId === undefined
    ) {
        throw httpError(400, 'Assignment requires only an assetId and an employee userId.');
    }

    return {
        assetId: getPositiveId(input.assetId, 'asset ID'),
        userId: getPositiveId(input.userId, 'employee ID')
    };
};

const ensureEmployee = async (userId, transaction, requireActive) => {
    const employee = await User.findByPk(userId, {
        attributes: ['id', 'fullName', 'isActive', 'departmentId'],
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
    if (requireActive && !employee.isActive) {
        throw httpError(409, 'The selected employee account is inactive.');
    }

    return employee;
};

const ensureActorExists = async (actorId, transaction) => {
    const actor = await User.findByPk(actorId, {
        attributes: ['id', 'isActive'],
        transaction
    });

    if (!actor || !actor.isActive) {
        throw httpError(403, 'The user responsible for this operation is unavailable.');
    }
};

const getAssignmentIncludes = (includeAsset = false) => {
    const includes = [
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
    ];

    if (includeAsset) {
        includes.push({
            model: Asset,
            as: 'asset',
            attributes: ['id', 'assetTag', 'name', 'status', 'categoryId'],
            include: [{
                model: AssetCategory,
                as: 'category',
                attributes: ['id', 'name', 'type']
            }]
        });
    }

    return includes;
};

const handleModelError = (error) => {
    if (error.name === 'SequelizeValidationError') {
        throw httpError(400, error.errors.map((item) => item.message).join('; '));
    }
    if (error.name === 'SequelizeForeignKeyConstraintError') {
        throw httpError(400, 'The asset, employee, or responsible user is unavailable.');
    }
    throw error;
};

const toPlainAssignment = (assignment) => assignment.get({ plain: true });

const assignAsset = async (actor, input) => {
    const assignedBy = getActorId(actor);
    const { assetId, userId } = validateAssignmentInput(input);

    try {
        return await sequelize.transaction(async (transaction) => {
            await ensureActorExists(assignedBy, transaction);

            const asset = await Asset.findByPk(assetId, {
                transaction,
                lock: transaction.LOCK.UPDATE
            });
            if (!asset) {
                throw httpError(404, 'Asset not found.');
            }

            const employee = await ensureEmployee(userId, transaction, true);
            if (asset.status !== assignableAssetStatus) {
                throw httpError(409, 'The asset is not available for assignment.');
            }

            const currentAssignment = await AssetAssignment.findOne({
                where: { assetId, returnedAt: null },
                attributes: ['id'],
                transaction
            });
            if (currentAssignment) {
                throw httpError(409, 'The asset is already assigned.');
            }

            const assignment = await AssetAssignment.create({
                assetId,
                userId: employee.id,
                departmentId: employee.departmentId || null,
                assignedBy
            }, { transaction });

            await asset.update({ status: 'In Use' }, { transaction });
            await AssetHistory.create({
                assetId,
                oldStatus: assignableAssetStatus,
                newStatus: 'In Use',
                changedBy: assignedBy,
                notes: `Asset assigned to employee ${employee.id}.`
            }, { transaction });
            await auditLogService.writeAuditLog({
                userId: assignedBy,
                action: 'ASSET_ASSIGNED',
                entityType: 'Asset',
                entityId: asset.id,
                oldValues: { status: assignableAssetStatus },
                newValues: {
                    status: 'In Use',
                    assignmentId: assignment.id,
                    employeeId: employee.id
                },
                transaction
            });

            const assignmentWithDetails = await AssetAssignment.findByPk(assignment.id, {
                include: getAssignmentIncludes(true),
                transaction
            });
            return toPlainAssignment(assignmentWithDetails);
        });
    } catch (error) {
        handleModelError(error);
    }
};

const returnAsset = async (actor, assignmentId) => {
    const returnedBy = getActorId(actor);
    const id = getPositiveId(assignmentId, 'assignment ID');

    try {
        return await sequelize.transaction(async (transaction) => {
            await ensureActorExists(returnedBy, transaction);

            const assignment = await AssetAssignment.findByPk(id, {
                transaction,
                lock: transaction.LOCK.UPDATE
            });
            if (!assignment) {
                throw httpError(404, 'Asset assignment not found.');
            }
            if (assignment.returnedAt) {
                throw httpError(409, 'This asset assignment has already been returned.');
            }

            const asset = await Asset.findByPk(assignment.assetId, {
                transaction,
                lock: transaction.LOCK.UPDATE
            });
            if (!asset) {
                throw httpError(404, 'Asset not found.');
            }

            const oldStatus = asset.status;
            const newStatus = oldStatus === 'In Use' ? assignableAssetStatus : oldStatus;
            await assignment.update({ returnedAt: new Date() }, { transaction });
            if (newStatus !== oldStatus) {
                await asset.update({ status: newStatus }, { transaction });
            }

            await AssetHistory.create({
                assetId: asset.id,
                oldStatus,
                newStatus,
                changedBy: returnedBy,
                notes: `Asset returned from employee ${assignment.userId}.`
            }, { transaction });
            await auditLogService.writeAuditLog({
                userId: returnedBy,
                action: 'ASSET_RETURNED',
                entityType: 'Asset',
                entityId: asset.id,
                oldValues: { status: oldStatus, employeeId: assignment.userId },
                newValues: { status: newStatus, assignmentId: assignment.id },
                transaction
            });

            const assignmentWithDetails = await AssetAssignment.findByPk(id, {
                include: getAssignmentIncludes(true),
                transaction
            });
            return toPlainAssignment(assignmentWithDetails);
        });
    } catch (error) {
        handleModelError(error);
    }
};

const getCurrentAssetAssignments = async () => {
    const assignments = await AssetAssignment.findAll({
        where: { returnedAt: null },
        include: getAssignmentIncludes(true),
        order: [['assignedAt', 'DESC'], ['id', 'DESC']]
    });

    return assignments.map(toPlainAssignment);
};

const getAssetAssignmentHistory = async (assetId) => {
    const id = getPositiveId(assetId, 'asset ID');
    const asset = await Asset.findByPk(id, { attributes: ['id'] });
    if (!asset) {
        throw httpError(404, 'Asset not found.');
    }

    const assignments = await AssetAssignment.findAll({
        where: { assetId: id },
        include: getAssignmentIncludes(),
        order: [['assignedAt', 'DESC'], ['id', 'DESC']]
    });

    return assignments.map(toPlainAssignment);
};

const getEmployeeAssets = async (userId) => {
    const id = getPositiveId(userId, 'employee ID');
    await ensureEmployee(id, undefined, false);

    const assignments = await AssetAssignment.findAll({
        where: { userId: id, returnedAt: null },
        include: getAssignmentIncludes(true),
        order: [['assignedAt', 'DESC'], ['id', 'DESC']]
    });

    return assignments.map(toPlainAssignment);
};

module.exports = {
    assignAsset,
    returnAsset,
    getCurrentAssetAssignments,
    getAssetAssignmentHistory,
    getEmployeeAssets
};
