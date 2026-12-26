const auditLogService = require('../services/auditLogService');
const { validate } = require('../validators/ticketValidators');
const { auditLogIdSchema, auditLogQuerySchema } = require('../validators/auditLogValidator');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const getAuditLogs = wrapAsync(async (req, res) => {
    const filters = validate(auditLogQuerySchema, req.query);
    const result = await auditLogService.getAuditLogs(req.user, filters);
    return res.status(200).json({ success: true, ...result });
});

const getAuditLogById = wrapAsync(async (req, res) => {
    const id = validate(auditLogIdSchema, req.params.id);
    const auditLog = await auditLogService.getAuditLogById(req.user, id);
    return res.status(200).json({ success: true, auditLog });
});

module.exports = { getAuditLogs, getAuditLogById };
