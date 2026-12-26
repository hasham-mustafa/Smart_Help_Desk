const express = require('express');
const ticketCategoryController = require('../controllers/ticketCategoryController');
const authenticateToken = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/', ticketCategoryController.getTicketCategories);

module.exports = router;
