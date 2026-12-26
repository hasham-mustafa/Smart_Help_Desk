const softwareLicenseService = require('../services/softwareLicenseService');
const { assetIdSchema } = require('../validators/assetValidator');
const { validate } = require('../validators/ticketValidators');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const getId = (value) => validate(assetIdSchema, value);

const createSoftwareLicense = wrapAsync(async (req, res) => {
    const license = await softwareLicenseService.createSoftwareLicense(req.body || {});
    return res.status(201).json({ success: true, license });
});

const getSoftwareLicenses = wrapAsync(async (req, res) => {
    const licenses = await softwareLicenseService.getSoftwareLicenses();
    return res.status(200).json({ success: true, licenses });
});

const getSoftwareLicenseById = wrapAsync(async (req, res) => {
    const licenseId = getId(req.params.id);
    const license = await softwareLicenseService.getSoftwareLicenseById(licenseId);
    return res.status(200).json({ success: true, license });
});

const updateSoftwareLicense = wrapAsync(async (req, res) => {
    const licenseId = getId(req.params.id);
    const license = await softwareLicenseService.updateSoftwareLicense(
        licenseId,
        req.body || {}
    );
    return res.status(200).json({ success: true, license });
});

const getExpiringLicenses = wrapAsync(async (req, res) => {
    const licenses = await softwareLicenseService.getExpiringLicenses(
        req.query.withinDays
    );
    return res.status(200).json({ success: true, licenses });
});

const allocateLicense = wrapAsync(async (req, res) => {
    const allocation = await softwareLicenseService.allocateLicense(req.body || {});
    return res.status(201).json({ success: true, allocation });
});

const releaseLicenseAllocation = wrapAsync(async (req, res) => {
    const allocationId = getId(req.params.id);
    const allocation = await softwareLicenseService.revokeLicenseAllocation(allocationId);
    return res.status(200).json({ success: true, allocation });
});

const getLicenseAllocationHistory = wrapAsync(async (req, res) => {
    const licenseId = getId(req.params.licenseId);
    const allocations = await softwareLicenseService.getLicenseAllocationHistory(licenseId);
    return res.status(200).json({ success: true, allocations });
});

module.exports = {
    createSoftwareLicense,
    getSoftwareLicenses,
    getSoftwareLicenseById,
    updateSoftwareLicense,
    getExpiringLicenses,
    allocateLicense,
    releaseLicenseAllocation,
    getLicenseAllocationHistory
};
