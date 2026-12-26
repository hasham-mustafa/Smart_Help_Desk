const serviceRequestService = require('../services/serviceRequestService');
const {
    createServiceRequestSchema,
    updateServiceRequestSchema,
    serviceRequestQuerySchema,
    serviceRequestIdSchema
} = require('../validators/serviceRequestValidator');
const { validate } = require('../validators/ticketValidators');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const getRequestId = (req) => validate(serviceRequestIdSchema, req.params.id);

const createServiceRequest = wrapAsync(async (req, res) => {
    const input = validate(createServiceRequestSchema, req.body || {});
    const serviceRequest = await serviceRequestService.createServiceRequest(req.user, input);
    return res.status(201).json({ success: true, serviceRequest });
});

const getServiceRequests = wrapAsync(async (req, res) => {
    const query = validate(serviceRequestQuerySchema, req.query);
    const result = await serviceRequestService.listServiceRequests(req.user, query);
    return res.status(200).json({
        success: true,
        serviceRequests: result.serviceRequests,
        pagination: result.pagination
    });
});

const getMyServiceRequests = wrapAsync(async (req, res) => {
    const query = validate(serviceRequestQuerySchema, req.query);
    const result = await serviceRequestService.getMyServiceRequests(req.user, query);
    return res.status(200).json({
        success: true,
        serviceRequests: result.serviceRequests,
        pagination: result.pagination
    });
});

const getServiceRequestById = wrapAsync(async (req, res) => {
    const serviceRequest = await serviceRequestService.getServiceRequestById(
        req.user,
        getRequestId(req)
    );
    return res.status(200).json({ success: true, serviceRequest });
});

const updateServiceRequest = wrapAsync(async (req, res) => {
    const input = validate(updateServiceRequestSchema, req.body || {});
    const serviceRequest = await serviceRequestService.updateServiceRequest(
        req.user,
        getRequestId(req),
        input
    );
    return res.status(200).json({ success: true, serviceRequest });
});

const cancelServiceRequest = wrapAsync(async (req, res) => {
    const serviceRequest = await serviceRequestService.cancelServiceRequest(
        req.user,
        getRequestId(req)
    );
    return res.status(200).json({
        success: true,
        message: 'Service request cancelled successfully.',
        serviceRequest
    });
});

module.exports = {
    createServiceRequest,
    getServiceRequests,
    getServiceRequestById,
    getMyServiceRequests,
    updateServiceRequest,
    cancelServiceRequest
};
