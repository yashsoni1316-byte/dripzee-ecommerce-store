const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const env = require('../config/env');
const {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} = require('../controllers/categoryController');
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
      // ignore
    }
  }
  next();
}

router.get('/', optionalAuth, getCategories);
router.post('/', protect, authorize('admin'), createCategory);
router.put('/:id', protect, authorize('admin'), updateCategory);
router.delete('/:id', protect, authorize('admin'), deleteCategory);

module.exports = router;
