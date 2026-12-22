const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const env = require('../config/env');
const {
  getProducts,
  getProductByIdOrSlug,
  createProduct,
  updateProduct,
  updateProductInventory,
  deleteProduct,
} = require('../controllers/productController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

async function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    try {
      const decoded = jwt.verify(authHeader.slice(7).trim(), env.jwtSecret);
      const user = await User.findById(decoded.id);
      if (user) req.user = user;
    } catch {
      // Public fallback if token is absent or invalid
    }
  }
  next();
}

router.get('/', optionalAuth, getProducts);
router.get('/:idOrSlug', optionalAuth, getProductByIdOrSlug);

// Protected Admin product & inventory management
router.post('/', protect, authorize('admin'), createProduct);
router.put('/:id', protect, authorize('admin'), updateProduct);
router.patch('/:id/inventory', protect, authorize('admin'), updateProductInventory);
router.delete('/:id', protect, authorize('admin'), deleteProduct);

module.exports = router;
