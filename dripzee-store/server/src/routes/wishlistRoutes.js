const express = require('express');
const {
  getWishlist,
  toggleWishlistItem,
  removeWishlistItem,
  syncWishlist,
} = require('../controllers/wishlistController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/', getWishlist);
router.post('/sync', syncWishlist);
router.post('/toggle/:productId', toggleWishlistItem);
router.delete('/:productId', removeWishlistItem);

module.exports = router;
