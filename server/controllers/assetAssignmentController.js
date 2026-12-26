const assetAssignmentService = require('../services/assetAssignmentService');
const { assetIdSchema } = require('../validators/assetValidator');
const { validate } = require('../validators/ticketValidators');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const getId = (value) => validate(assetIdSchema, value);

const assignAsset = wrapAsync(async (req, res) => {
    const assignment = await assetAssignmentService.assignAsset(
        req.user,
        req.body || {}
    );
    return res.status(201).json({ success: true, assignment });
});

const returnAsset = wrapAsync(async (req, res) => {
    const assignmentId = getId(req.params.assignmentId);
    const assignment = await assetAssignmentService.returnAsset(req.user, assignmentId);
    return res.status(200).json({ success: true, assignment });
});

const getCurrentAssetAssignments = wrapAsync(async (req, res) => {
    const assignments = await assetAssignmentService.getCurrentAssetAssignments();
    return res.status(200).json({ success: true, assignments });
});

const getAssetAssignmentHistory = wrapAsync(async (req, res) => {
    const assetId = getId(req.params.assetId);
    const assignments = await assetAssignmentService.getAssetAssignmentHistory(assetId);
    return res.status(200).json({ success: true, assignments });
});

const getEmployeeAssets = wrapAsync(async (req, res) => {
    const employeeId = getId(req.params.employeeId);
    const assignments = await assetAssignmentService.getEmployeeAssets(employeeId);
    return res.status(200).json({ success: true, assignments });
});

module.exports = {
    assignAsset,
    returnAsset,
    getCurrentAssetAssignments,
    getAssetAssignmentHistory,
    getEmployeeAssets
};
