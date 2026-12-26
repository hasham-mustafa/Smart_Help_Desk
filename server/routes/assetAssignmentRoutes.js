const express = require('express');
const assetAssignmentController = require('../controllers/assetAssignmentController');
const authenticateToken = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');

const router = express.Router();

router.use(authenticateToken);
router.use(roleMiddleware('Asset Manager', 'Admin'));

router.post('/', assetAssignmentController.assignAsset);
router.patch('/:assignmentId/return', assetAssignmentController.returnAsset);
router.get('/', assetAssignmentController.getCurrentAssetAssignments);
router.get('/assets/:assetId/assignments', assetAssignmentController.getAssetAssignmentHistory);
router.get('/users/:employeeId/assets', assetAssignmentController.getEmployeeAssets);

module.exports = router;
