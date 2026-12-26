const userService = require('../services/userService');
const {
    departmentCreateSchema,
    pendingRegistrationsQuerySchema,
    userRoleAndDepartmentSchema,
    userIdSchema,
    userQuerySchema
} = require('../validators/userValidator');
const { validate } = require('../validators/ticketValidators');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const listUsers = wrapAsync(async (req, res) => {
    const query = validate(userQuerySchema, req.query);
    const result = await userService.listUsers(req.user, query);
    return res.status(200).json({
        success: true,
        users: result.users,
        pagination: result.pagination
    });
});

const listPendingRegistrations = wrapAsync(async (req, res) => {
    const query = validate(pendingRegistrationsQuerySchema, req.query);
    const result = await userService.listPendingRegistrations(req.user, query);
    return res.status(200).json({
        success: true,
        users: result.users,
        pagination: result.pagination
    });
});

const approveRegistration = wrapAsync(async (req, res) => {
    const userId = validate(userIdSchema, req.params.id);
    const user = await userService.approveRegistration(req.user, userId);
    return res.status(200).json({
        success: true,
        message: 'Employee registration approved.',
        user
    });
});

const getStaffManagementOptions = wrapAsync(async (req, res) => {
    const result = await userService.getStaffManagementOptions(req.user);
    return res.status(200).json({
        success: true,
        roles: result.roles,
        departments: result.departments
    });
});

const createDepartment = wrapAsync(async (req, res) => {
    const input = validate(departmentCreateSchema, req.body);
    const department = await userService.createDepartment(req.user, input);
    return res.status(201).json({
        success: true,
        message: 'Department created successfully.',
        department
    });
});

const updateUserRoleAndDepartment = wrapAsync(async (req, res) => {
    const userId = validate(userIdSchema, req.params.id);
    const input = validate(userRoleAndDepartmentSchema, req.body);
    const user = await userService.updateUserRoleAndDepartment(req.user, userId, input);
    return res.status(200).json({
        success: true,
        message: 'User role and department updated.',
        user
    });
});

module.exports = {
    listUsers,
    listPendingRegistrations,
    approveRegistration,
    getStaffManagementOptions,
    createDepartment,
    updateUserRoleAndDepartment
};
