const slaService = require('../services/slaService');
const {
    createSlaPolicySchema,
    updateSlaPolicySchema,
    slaPolicyIdSchema
} = require('../validators/slaValidator');
const { validate } = require('../validators/ticketValidators');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const getPolicyId = (req) => validate(slaPolicyIdSchema, req.params.id);

const listPolicies = wrapAsync(async (req, res) => {
    const policies = await slaService.listPolicies();
    return res.status(200).json({ success: true, policies });
});

const createPolicy = wrapAsync(async (req, res) => {
    const input = validate(createSlaPolicySchema, req.body || {});
    const policy = await slaService.createPolicy(input);
    return res.status(201).json({ success: true, policy });
});

const updatePolicy = wrapAsync(async (req, res) => {
    const input = validate(updateSlaPolicySchema, req.body || {});
    const policy = await slaService.updatePolicy(getPolicyId(req), input);
    return res.status(200).json({ success: true, policy });
});

module.exports = {
    listPolicies,
    createPolicy,
    updatePolicy
};
