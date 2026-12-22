const express = require('express');
const {
  getDashboardStats,
  getAllOrders,
  updateOrderStatus,
  getCustomers,
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/stats', getDashboardStats);
router.get('/orders', getAllOrders);
router.patch('/orders/:id/status', updateOrderStatus);
router.get('/customers', getCustomers);

module.exports = router;
