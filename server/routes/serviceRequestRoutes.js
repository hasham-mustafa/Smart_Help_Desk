const express = require('express');
const serviceRequestController = require('../controllers/serviceRequestController');
const authenticateToken = require('../middlewares/authMiddleware');
const { validate } = require('../validators/ticketValidators');
const {
    createServiceRequestSchema,
    updateServiceRequestSchema,
    serviceRequestQuerySchema,
    serviceRequestIdSchema
} = require('../validators/serviceRequestValidator');

const router = express.Router();

const validateRequest = (schema, getInput, assignBody = false) => (req, res, next) => {
    try {
        const value = validate(schema, getInput(req));
        if (assignBody) {
            req.body = value;
        }
        return next();
    } catch (error) {
        return next(error);
    }
};

router.use(authenticateToken);

router.post(
    '/',
    validateRequest(createServiceRequestSchema, (req) => req.body || {}, true),
    serviceRequestController.createServiceRequest
);
router.get(
    '/',
    validateRequest(serviceRequestQuerySchema, (req) => req.query),
    serviceRequestController.getServiceRequests
);
router.get(
    '/my',
    validateRequest(serviceRequestQuerySchema, (req) => req.query),
    serviceRequestController.getMyServiceRequests
);
router.get(
    '/:id',
    validateRequest(serviceRequestIdSchema, (req) => req.params.id),
    serviceRequestController.getServiceRequestById
);
router.patch(
    '/:id',
    validateRequest(serviceRequestIdSchema, (req) => req.params.id),
    validateRequest(updateServiceRequestSchema, (req) => req.body || {}, true),
    serviceRequestController.updateServiceRequest
);
router.patch(
    '/:id/cancel',
    validateRequest(serviceRequestIdSchema, (req) => req.params.id),
    serviceRequestController.cancelServiceRequest
);

module.exports = router;
