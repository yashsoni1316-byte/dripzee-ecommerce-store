const express = require('express');
const {
  getPaymentOptions,
  createPaymentIntent,
  createOrder,
  getMyOrders,
  getOrderById,
  trackOrder,
  cancelMyOrder,
} = require('../controllers/orderController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/payment-options', getPaymentOptions);

router.use(protect);

router.post('/payment-intent', createPaymentIntent);
router.post('/', createOrder);
router.get('/my-orders', getMyOrders);
router.get('/track/:orderNumber', trackOrder);
router.patch('/:id/cancel', cancelMyOrder);
router.get('/:id', getOrderById);

module.exports = router;
