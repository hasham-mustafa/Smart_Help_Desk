const { Op } = require('sequelize');
const {
    sequelize,
    Branch,
    Department,
    Role,
    User,
    UserRole
} = require('../models');
const auditLogService = require('./auditLogService');

const allowedRoles = ['Team Lead', 'Asset Manager', 'Admin'];

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const userHasRole = (user, roleName) => Array.isArray(user && user.roles)
    && user.roles.some((role) => role.name === roleName);

const ensureAdmin = (actor) => {
    if (!actor || !Number.isSafeInteger(actor.id) || actor.id <= 0) {
        throw httpError(401, 'An authenticated administrator is required.');
    }
    if (!userHasRole(actor, 'Admin')) {
        throw httpError(403, 'Only administrators can manage staff and departments.');
    }
};

const getPositiveId = (value, label) => {
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id <= 0) {
        throw httpError(400, `A valid ${label} is required.`);
    }
    return id;
};

const validateDepartmentInput = (input) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw httpError(400, 'Department details must be an object.');
    }
    if (Object.keys(input).some((field) => !['name', 'description'].includes(field))) {
        throw httpError(400, 'Department details contain unsupported fields.');
    }
    if (typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 100) {
        throw httpError(400, 'Department name must be between 1 and 100 characters.');
    }
    if (
        input.description !== undefined
        && input.description !== null
        && (typeof input.description !== 'string' || input.description.trim().length > 5000)
    ) {
        throw httpError(400, 'Department description must be at most 5000 characters.');
    }

    return {
        name: input.name.trim(),
        description: typeof input.description === 'string'
            ? input.description.trim() || null
            : null
    };
};

const listUsers = async (actor, query = {}) => {
    if (!allowedRoles.some((roleName) => userHasRole(actor, roleName))) {
        throw httpError(403, 'You do not have permission to view the user directory.');
    }

    const allowedFields = ['page', 'limit', 'search', 'role', 'isActive'];
    if (Object.keys(query).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'User filters contain unsupported fields.');
    }

    const page = query.page === undefined ? 1 : Number(query.page);
    const limit = query.limit === undefined ? 20 : Number(query.limit);
    if (
        !Number.isSafeInteger(page) || page < 1
        || !Number.isSafeInteger(limit) || limit < 1 || limit > 100
    ) {
        throw httpError(400, 'page and limit must be positive integers, with limit at most 100.');
    }

    const where = { registrationStatus: 'Approved' };
    if (query.isActive !== undefined) {
        if (typeof query.isActive !== 'boolean') {
            throw httpError(400, 'isActive must be a boolean.');
        }
        where.isActive = query.isActive;
    }
    if (query.search) {
        where[Op.or] = [
            { fullName: { [Op.iLike]: `%${query.search}%` } },
            { email: { [Op.iLike]: `%${query.search}%` } }
        ];
    }

    const roleInclude = {
        model: Role,
        as: 'roles',
        attributes: ['id', 'name'],
        through: { attributes: [] }
    };
    if (query.role) {
        roleInclude.where = { name: query.role };
        roleInclude.required = true;
    }

    const result = await User.findAndCountAll({
        where,
        attributes: [
            'id',
            'fullName',
            'email',
            'phone',
            'isActive',
            'registrationStatus',
            'departmentId',
            'createdAt'
        ],
        include: [
            roleInclude,
            {
                model: Department,
                as: 'department',
                attributes: ['id', 'name'],
                required: false
            },
            {
                model: Branch,
                as: 'branch',
                attributes: ['id', 'name'],
                required: false
            }
        ],
        order: [['fullName', 'ASC'], ['id', 'ASC']],
        limit,
        offset: (page - 1) * limit,
        distinct: true
    });

    return {
        users: result.rows.map((user) => user.get({ plain: true })),
        pagination: {
            page,
            limit,
            total: result.count,
            totalPages: Math.ceil(result.count / limit)
        }
    };
};

const listPendingRegistrations = async (actor, query = {}) => {
    ensureAdmin(actor);

    const allowedFields = ['page', 'limit'];
    if (!query || typeof query !== 'object' || Array.isArray(query)
        || Object.keys(query).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'Pending registration filters contain unsupported fields.');
    }

    const page = query.page === undefined ? 1 : Number(query.page);
    const limit = query.limit === undefined ? 20 : Number(query.limit);
    if (!Number.isSafeInteger(page) || page < 1
        || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        throw httpError(400, 'page and limit must be positive integers, with limit at most 100.');
    }

    const result = await User.findAndCountAll({
        where: { registrationStatus: 'Pending' },
        attributes: ['id', 'fullName', 'email', 'phone', 'isActive', 'registrationStatus', 'createdAt'],
        include: [{
            model: Role,
            as: 'roles',
            attributes: ['id', 'name'],
            through: { attributes: [] }
        }],
        order: [['createdAt', 'ASC'], ['id', 'ASC']],
        limit,
        offset: (page - 1) * limit,
        distinct: true
    });

    return {
        users: result.rows.map((user) => user.get({ plain: true })),
        pagination: {
            page,
            limit,
            total: result.count,
            totalPages: Math.ceil(result.count / limit)
        }
    };
};

const approveRegistration = async (actor, id) => {
    ensureAdmin(actor);

    const userId = Number(id);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
        throw httpError(400, 'A valid user ID is required.');
    }

    return sequelize.transaction(async (transaction) => {
        const user = await User.findByPk(userId, {
            attributes: ['id', 'fullName', 'email', 'phone', 'isActive', 'registrationStatus', 'createdAt'],
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!user) {
            throw httpError(404, 'User not found.');
        }
        if (user.registrationStatus !== 'Pending') {
            throw httpError(409, 'This user does not have a pending registration.');
        }

        await user.update({ registrationStatus: 'Approved' }, { transaction });
        await auditLogService.writeAuditLog({
            userId: actor.id,
            action: 'USER_REGISTRATION_APPROVED',
            entityType: 'User',
            entityId: user.id,
            oldValues: { registrationStatus: 'Pending' },
            newValues: { registrationStatus: 'Approved' },
            transaction
        });

        return user.get({ plain: true });
    });
};

const getStaffManagementOptions = async (actor) => {
    ensureAdmin(actor);

    const [roles, departments] = await Promise.all([
        Role.findAll({
            attributes: ['id', 'name'],
            order: [['name', 'ASC']]
        }),
        Department.findAll({
            where: { isActive: true },
            attributes: ['id', 'name'],
            order: [['name', 'ASC']]
        })
    ]);

    return {
        roles: roles.map((role) => role.get({ plain: true })),
        departments: departments.map((department) => department.get({ plain: true }))
    };
};

const createDepartment = async (actor, input) => {
    ensureAdmin(actor);
    const values = validateDepartmentInput(input);

    try {
        return await sequelize.transaction(async (transaction) => {
            const existing = await Department.findOne({
                where: { name: values.name },
                attributes: ['id'],
                transaction
            });
            if (existing) {
                throw httpError(409, 'A department with this name already exists.');
            }

            const department = await Department.create({
                ...values,
                isActive: true
            }, { transaction });
            await auditLogService.writeAuditLog({
                userId: actor.id,
                action: 'DEPARTMENT_CREATED',
                entityType: 'Department',
                entityId: department.id,
                newValues: { name: department.name, isActive: department.isActive },
                transaction
            });

            return department.get({ plain: true });
        });
    } catch (error) {
        if (error.name === 'SequelizeUniqueConstraintError') {
            throw httpError(409, 'A department with this name already exists.');
        }
        throw error;
    }
};

const updateUserRoleAndDepartment = async (actor, id, input) => {
    ensureAdmin(actor);
    const userId = getPositiveId(id, 'user ID');
    if (!input || typeof input !== 'object' || Array.isArray(input)
        || Object.keys(input).some((field) => !['roleId', 'departmentId'].includes(field))
        || input.roleId === undefined
        || input.departmentId === undefined) {
        throw httpError(400, 'Both roleId and departmentId are required; departmentId may be null.');
    }

    const roleId = getPositiveId(input.roleId, 'role ID');
    const departmentId = input.departmentId === null
        ? null
        : getPositiveId(input.departmentId, 'department ID');

    return sequelize.transaction(async (transaction) => {
        const user = await User.findByPk(userId, {
            attributes: [
                'id',
                'fullName',
                'email',
                'phone',
                'isActive',
                'registrationStatus',
                'departmentId',
                'createdAt'
            ],
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!user) {
            throw httpError(404, 'User not found.');
        }
        if (user.registrationStatus !== 'Approved') {
            throw httpError(409, 'Only approved employees can be assigned a staff role or department.');
        }

        const role = await Role.findByPk(roleId, { transaction });
        if (!role) {
            throw httpError(400, 'The selected role does not exist.');
        }

        let department = null;
        if (departmentId !== null) {
            department = await Department.findByPk(departmentId, { transaction });
            if (!department || !department.isActive) {
                throw httpError(400, 'The selected department is unavailable.');
            }
        }

        const currentRoles = await user.getRoles({ transaction });
        const currentRoleNames = currentRoles.map((currentRole) => currentRole.name);
        const isRemovingAdmin = currentRoleNames.includes('Admin') && role.name !== 'Admin';
        const changesAdminMembership = currentRoleNames.includes('Admin') !== (role.name === 'Admin');
        if (changesAdminMembership) {
            const adminRole = await Role.findOne({
                where: { name: 'Admin' },
                transaction,
                lock: transaction.LOCK.UPDATE
            });
            if (!adminRole) {
                throw httpError(409, 'The Admin role is not configured.');
            }
        }
        if (isRemovingAdmin && user.id === actor.id) {
            throw httpError(409, 'You cannot remove your own Admin role.');
        }
        if (isRemovingAdmin) {
            const activeAdminCount = await User.count({
                where: {
                    isActive: true,
                    registrationStatus: 'Approved'
                },
                include: [{
                    model: Role,
                    as: 'roles',
                    where: { name: 'Admin' },
                    through: { attributes: [] },
                    required: true
                }],
                distinct: true,
                col: 'id',
                transaction
            });
            if (activeAdminCount <= 1) {
                throw httpError(409, 'The last active Admin role cannot be removed.');
            }
        }

        const oldDepartmentId = user.departmentId;
        await UserRole.destroy({
            where: { userId: user.id },
            transaction
        });
        await UserRole.create({
            userId: user.id,
            roleId: role.id
        }, { transaction });
        await user.update({ departmentId }, { transaction });
        await auditLogService.writeAuditLog({
            userId: actor.id,
            action: 'USER_ROLE_AND_DEPARTMENT_UPDATED',
            entityType: 'User',
            entityId: user.id,
            oldValues: {
                roles: currentRoleNames,
                departmentId: oldDepartmentId
            },
            newValues: {
                role: role.name,
                departmentId,
                departmentName: department && department.name
            },
            transaction
        });

        const updatedUser = await User.findByPk(user.id, {
            attributes: [
                'id',
                'fullName',
                'email',
                'phone',
                'isActive',
                'registrationStatus',
                'departmentId',
                'createdAt'
            ],
            include: [
                {
                    model: Role,
                    as: 'roles',
                    attributes: ['id', 'name'],
                    through: { attributes: [] }
                },
                {
                    model: Department,
                    as: 'department',
                    attributes: ['id', 'name'],
                    required: false
                }
            ],
            transaction
        });
        return updatedUser.get({ plain: true });
    });
};

module.exports = {
    listUsers,
    listPendingRegistrations,
    approveRegistration,
    getStaffManagementOptions,
    createDepartment,
    updateUserRoleAndDepartment
};
