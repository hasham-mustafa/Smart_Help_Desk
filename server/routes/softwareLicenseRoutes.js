const express = require('express');
const softwareLicenseController = require('../controllers/softwareLicenseController');
const authenticateToken = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');

const router = express.Router();

router.use(authenticateToken);
router.use(roleMiddleware('Asset Manager', 'Admin'));

router.post('/', softwareLicenseController.createSoftwareLicense);
router.get('/', softwareLicenseController.getSoftwareLicenses);
router.get('/expiring', softwareLicenseController.getExpiringLicenses);
router.post('/allocations', softwareLicenseController.allocateLicense);
router.patch('/allocations/:id/release', softwareLicenseController.releaseLicenseAllocation);
router.get('/:id', softwareLicenseController.getSoftwareLicenseById);
router.patch('/:id', softwareLicenseController.updateSoftwareLicense);
router.get('/:licenseId/allocations', softwareLicenseController.getLicenseAllocationHistory);

module.exports = router;
