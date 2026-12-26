const bcrypt = require('bcrypt');
const Joi = require('joi');
const jwt = require('jsonwebtoken');
const { sequelize, Role, User, UserRole } = require('../models');
const toSafeUserProfile = require('../utils/toSafeUserProfile');
const auditLogService = require('../services/auditLogService');

const loginSchema = Joi.object({
    email: Joi.string().trim().email().max(150).lowercase().required(),
    password: Joi.string().min(1).required()
}).unknown(false);

const registrationSchema = Joi.object({
    fullName: Joi.string().trim().min(1).max(100).required(),
    email: Joi.string().trim().email().max(150).lowercase().required(),
    password: Joi.string()
        .min(8)
        .max(72)
        .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/)
        .required()
        .messages({
            'string.pattern.base':
                'Password must include an uppercase letter, a lowercase letter, a number, and a special character.'
        }),
    phone: Joi.string().trim().max(20).allow('', null)
}).unknown(false);

const register = async (req, res, next) => {
    const { error, value } = registrationSchema.validate(req.body || {}, {
        abortEarly: false
    });

    if (error) {
        return res.status(400).json({
            success: false,
            message: 'Invalid registration details.',
            errors: error.details.map((detail) => detail.message)
        });
    }

    if (Buffer.byteLength(value.password, 'utf8') > 72) {
        return res.status(400).json({
            success: false,
            message: 'Invalid registration details.',
            errors: ['Password must not exceed 72 bytes.']
        });
    }

    try {
        const existingUser = await User.findOne({
            where: { email: value.email }
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: 'An account with this email already exists.'
            });
        }

        const safeUser = await sequelize.transaction(async (transaction) => {
            const employeeRole = await Role.findOne({
                where: { name: 'Employee' },
                transaction
            });

            if (!employeeRole) {
                const error = new Error('Employee role is not configured.');
                error.status = 500;
                throw error;
            }

            const passwordHash = await bcrypt.hash(value.password, 12);
            const user = await User.create({
                fullName: value.fullName,
                email: value.email,
                passwordHash,
                phone: value.phone || null,
                registrationStatus: 'Pending'
            }, { transaction });

            await UserRole.create({
                userId: user.id,
                roleId: employeeRole.id
            }, { transaction });

            await auditLogService.writeAuditLog({
                userId: user.id,
                action: 'USER_REGISTERED',
                entityType: 'User',
                entityId: user.id,
                newValues: { registrationStatus: user.registrationStatus },
                ipAddress: req.ip || (req.socket && req.socket.remoteAddress),
                transaction
            });

            return {
                id: user.id,
                fullName: user.fullName,
                email: user.email,
                phone: user.phone,
                isActive: user.isActive,
                registrationStatus: user.registrationStatus,
                createdAt: user.createdAt
            };
        });

        return res.status(201).json({
            success: true,
            message: 'Registration successful.',
            user: safeUser
        });
    } catch (error) {
        const duplicateEmail = error.name === 'SequelizeUniqueConstraintError'
            && (
                (error.fields && Object.prototype.hasOwnProperty.call(error.fields, 'email'))
                || (Array.isArray(error.errors)
                    && error.errors.some((validationError) => validationError.path === 'email'))
            );

        if (duplicateEmail) {
            return res.status(409).json({
                success: false,
                message: 'An account with this email already exists.'
            });
        }

        return next(error);
    }
};

const login = async (req, res, next) => {
    const { error, value } = loginSchema.validate(req.body || {}, {
        abortEarly: false
    });

    if (error) {
        return res.status(400).json({
            success: false,
            message: 'Invalid login details.',
            errors: error.details.map((detail) => detail.message)
        });
    }

    if (Buffer.byteLength(value.password, 'utf8') > 72) {
        return res.status(400).json({
            success: false,
            message: 'Invalid login details.',
            errors: ['Password must not exceed 72 bytes.']
        });
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
        const configurationError = new Error('JWT_SECRET is not configured.');
        configurationError.status = 500;
        return next(configurationError);
    }

    try {
        const user = await User.findOne({
            where: { email: value.email },
            attributes: [
                'id',
                'fullName',
                'email',
                'passwordHash',
                'phone',
                'isActive',
                'registrationStatus',
                'createdAt'
            ],
            include: [{
                model: Role,
                as: 'roles',
                attributes: ['id', 'name'],
                through: { attributes: [] }
            }]
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password.'
            });
        }

        if (user.registrationStatus === 'Pending') {
            return res.status(403).json({
                success: false,
                code: 'ACCOUNT_PENDING_APPROVAL',
                message: 'Your account is awaiting administrator approval.'
            });
        }

        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: 'This account is inactive.'
            });
        }

        const passwordMatches = await bcrypt.compare(value.password, user.passwordHash);
        if (!passwordMatches) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password.'
            });
        }

        const safeUser = toSafeUserProfile(user);
        const token = jwt.sign({
            sub: String(user.id),
            email: user.email,
            roles: safeUser.roles.map((role) => role.name)
        }, jwtSecret, {
            expiresIn: process.env.JWT_EXPIRES_IN || '1h'
        });
        await auditLogService.writeAuditLog({
            userId: user.id,
            action: 'USER_LOGIN',
            entityType: 'User',
            entityId: user.id,
            newValues: { outcome: 'success' },
            ipAddress: req.ip || (req.socket && req.socket.remoteAddress)
        });

        return res.status(200).json({
            success: true,
            message: 'Login successful.',
            token,
            user: safeUser
        });
    } catch (error) {
        return next(error);
    }
};

const getCurrentUser = (req, res) => res.status(200).json({
    success: true,
    user: req.user
});

module.exports = { register, login, getCurrentUser };
