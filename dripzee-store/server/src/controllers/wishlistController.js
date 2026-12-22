const Wishlist = require('../models/Wishlist');
const Product = require('../models/Product');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

async function formatWishlist(userId) {
  let list = await Wishlist.findOne({ user: userId }).populate('products');
  if (!list) {
    list = await Wishlist.create({ user: userId, products: [] });
  }
  const activeProducts = (list.products || []).filter((p) => p && p.active);
  if (activeProducts.length !== (list.products || []).length) {
    list.products = activeProducts.map((p) => p._id);
    await list.save();
  }
  return activeProducts;
}

const getWishlist = asyncHandler(async (req, res) => {
  const products = await formatWishlist(req.user._id);
  res.json({
    success: true,
    count: products.length,
    products,
  });
});

const toggleWishlistItem = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const product = await Product.findById(productId);
  if (!product || !product.active) {
    throw new AppError('Product not found.', 404);
  }

  let list = await Wishlist.findOne({ user: req.user._id });
  if (!list) {
    list = new Wishlist({ user: req.user._id, products: [] });
  }

  const idx = list.products.findIndex((id) => String(id) === String(productId));
  let added = false;
  if (idx >= 0) {
    list.products.splice(idx, 1);
  } else {
    list.products.push(product._id);
    added = true;
  }

  await list.save();
  const products = await formatWishlist(req.user._id);

  res.json({
    success: true,
    added,
    count: products.length,
    products,
  });
});

const removeWishlistItem = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const list = await Wishlist.findOne({ user: req.user._id });
  if (list) {
    list.products = list.products.filter((id) => String(id) !== String(productId));
    await list.save();
  }
  const products = await formatWishlist(req.user._id);
  res.json({
    success: true,
    count: products.length,
    products,
  });
});

const syncWishlist = asyncHandler(async (req, res) => {
  const { productIds = [] } = req.body;
  let list = await Wishlist.findOne({ user: req.user._id });
  if (!list) {
    list = new Wishlist({ user: req.user._id, products: [] });
  }

  for (const id of productIds) {
    const existsInDb = await Product.exists({ _id: id, active: true });
    if (!existsInDb) continue;
    if (!list.products.some((p) => String(p) === String(id))) {
      list.products.push(id);
    }
  }

  await list.save();
  const products = await formatWishlist(req.user._id);
  res.json({
    success: true,
    count: products.length,
    products,
  });
});

module.exports = {
  getWishlist,
  toggleWishlistItem,
  removeWishlistItem,
  syncWishlist,
};
