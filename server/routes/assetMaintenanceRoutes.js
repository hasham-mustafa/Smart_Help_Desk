const express = require('express');
const assetMaintenanceController = require('../controllers/assetMaintenanceController');
const authenticateToken = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');

const router = express.Router();

router.use(authenticateToken);
router.use(roleMiddleware('Asset Manager', 'Admin'));

router.post('/', assetMaintenanceController.createMaintenanceRecord);
router.get('/', assetMaintenanceController.getMaintenanceRecords);
router.get('/:id', assetMaintenanceController.getMaintenanceRecordById);
router.patch('/:id', assetMaintenanceController.updateMaintenanceRecord);
router.get('/assets/:assetId/maintenance', assetMaintenanceController.getAssetMaintenanceHistory);

module.exports = router;
