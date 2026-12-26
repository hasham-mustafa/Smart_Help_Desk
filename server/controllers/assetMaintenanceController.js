const assetMaintenanceService = require('../services/assetMaintenanceService');
const { assetIdSchema } = require('../validators/assetValidator');
const { validate } = require('../validators/ticketValidators');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const getId = (value) => validate(assetIdSchema, value);

const createMaintenanceRecord = wrapAsync(async (req, res) => {
    const maintenanceRecord = await assetMaintenanceService.createMaintenanceRecord(
        req.body || {}
    );
    return res.status(201).json({ success: true, maintenanceRecord });
});

const getMaintenanceRecords = wrapAsync(async (req, res) => {
    const maintenanceRecords = await assetMaintenanceService.getMaintenanceRecords();
    return res.status(200).json({ success: true, maintenanceRecords });
});

const getMaintenanceRecordById = wrapAsync(async (req, res) => {
    const recordId = getId(req.params.id);
    const maintenanceRecord = await assetMaintenanceService.getMaintenanceRecordById(recordId);
    return res.status(200).json({ success: true, maintenanceRecord });
});

const updateMaintenanceRecord = wrapAsync(async (req, res) => {
    const recordId = getId(req.params.id);
    const maintenanceRecord = await assetMaintenanceService.updateMaintenanceRecord(
        recordId,
        req.body || {}
    );
    return res.status(200).json({ success: true, maintenanceRecord });
});

const getAssetMaintenanceHistory = wrapAsync(async (req, res) => {
    const assetId = getId(req.params.assetId);
    const maintenanceRecords = await assetMaintenanceService.getAssetMaintenanceHistory(assetId);
    return res.status(200).json({ success: true, maintenanceRecords });
});

module.exports = {
    createMaintenanceRecord,
    getMaintenanceRecords,
    getMaintenanceRecordById,
    updateMaintenanceRecord,
    getAssetMaintenanceHistory
};
