const express = require('express');
const userController = require('../controllers/userController');
const authenticateToken = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');

const router = express.Router();

router.use(authenticateToken);
router.use(roleMiddleware('Team Lead', 'Asset Manager', 'Admin'));

router.get(
    '/management-options',
    roleMiddleware('Admin'),
    userController.getStaffManagementOptions
);
router.post(
    '/departments',
    roleMiddleware('Admin'),
    userController.createDepartment
);
router.patch(
    '/:id/role-and-department',
    roleMiddleware('Admin'),
    userController.updateUserRoleAndDepartment
);
router.get(
    '/pending-registrations',
    roleMiddleware('Admin'),
    userController.listPendingRegistrations
);
router.patch(
    '/:id/approve',
    roleMiddleware('Admin'),
    userController.approveRegistration
);
router.get('/', userController.listUsers);

module.exports = router;
