const Joi = require('joi');

const roleNames = ['Employee', 'Technician', 'Team Lead', 'Asset Manager', 'Admin'];

const userQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    search: Joi.string().trim().max(200).allow(''),
    role: Joi.string().valid(...roleNames),
    isActive: Joi.boolean()
}).unknown(false);

const pendingRegistrationsQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20)
}).unknown(false);

const userIdSchema = Joi.number().integer().positive().required();

const departmentCreateSchema = Joi.object({
    name: Joi.string().trim().min(1).max(100).required(),
    description: Joi.string().trim().max(5000).allow('', null)
}).unknown(false);

const userRoleAndDepartmentSchema = Joi.object({
    roleId: Joi.number().integer().positive().required(),
    departmentId: Joi.number().integer().positive().allow(null).required()
}).unknown(false);

module.exports = {
    roleNames,
    userQuerySchema,
    pendingRegistrationsQuerySchema,
    userIdSchema,
    departmentCreateSchema,
    userRoleAndDepartmentSchema
};
