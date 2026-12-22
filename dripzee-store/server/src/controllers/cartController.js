const Cart = require('../models/Cart');
const Product = require('../models/Product');
const StoreSettings = require('../models/StoreSettings');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { calculateOrderPricing } = require('../utils/pricing');

function findSizeEntry(product, size) {
  const target = String(size || '').trim().toUpperCase();
  return product.sizes.find((s) => s.size.toUpperCase() === target);
}

function findColorEntry(product, color) {
  const target = String(color || '').trim().toLowerCase();
  return product.colors.find((c) => c.name.toLowerCase() === target);
}

async function formatCartResponse(userId) {
  let cart = await Cart.findOne({ user: userId }).populate('items.product');
  if (!cart) {
    cart = await Cart.create({ user: userId, items: [] });
  }

  const settings = await StoreSettings.getSettings();
  const validItems = [];
  let changed = false;

  for (const item of cart.items) {
    if (!item.product || !item.product.active) {
      changed = true;
      continue;
    }
    const sizeEntry = findSizeEntry(item.product, item.size);
    const availableStock = sizeEntry ? sizeEntry.stock : 0;
    const unitPrice = item.product.effectivePrice ?? item.product.price;

    validItems.push({
      _id: item._id,
      product: item.product,
      size: item.size,
      color: item.color,
      quantity: item.quantity,
      unitPrice,
      lineTotal: Math.round(unitPrice * item.quantity * 100) / 100,
      availableStock,
      inStock: availableStock >= item.quantity,
    });
  }

  if (changed) {
    cart.items = cart.items.filter((i) => i.product && i.product.active);
    await cart.save();
  }

  const pricing = calculateOrderPricing(validItems, settings);
  const itemCount = validItems.reduce((sum, i) => sum + i.quantity, 0);

  return {
    items: validItems,
    itemCount,
    pricing,
  };
}

const getCart = asyncHandler(async (req, res) => {
  const cartData = await formatCartResponse(req.user._id);
  res.json({ success: true, ...cartData });
});

const addToCart = asyncHandler(async (req, res) => {
  const { productId, size, color, quantity = 1 } = req.body;
  const qty = Number(quantity);

  if (!productId || !size || !color) {
    throw new AppError('Product, size, and color are required.', 400);
  }
  if (!Number.isInteger(qty) || qty < 1) {
    throw new AppError('Quantity must be a positive integer.', 400);
  }

  const product = await Product.findById(productId);
  if (!product || !product.active) {
    throw new AppError('Product is unavailable.', 404);
  }

  const sizeEntry = findSizeEntry(product, size);
  if (!sizeEntry) {
    throw new AppError(`Size ${size} is not available for this product.`, 400);
  }
  if (sizeEntry.stock <= 0) {
    throw new AppError(`Size ${sizeEntry.size} is currently out of stock.`, 400);
  }

  const colorEntry = findColorEntry(product, color);
  if (!colorEntry) {
    throw new AppError(`Color ${color} is not available for this product.`, 400);
  }

  let cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    cart = new Cart({ user: req.user._id, items: [] });
  }

  const existingItem = cart.items.find(
    (item) =>
      String(item.product) === String(product._id) &&
      item.size.toUpperCase() === sizeEntry.size &&
      item.color.toLowerCase() === colorEntry.name.toLowerCase()
  );

  const desiredQty = (existingItem ? existingItem.quantity : 0) + qty;
  if (desiredQty > sizeEntry.stock) {
    throw new AppError(
      `Only ${sizeEntry.stock} unit(s) available in size ${sizeEntry.size}.`,
      400
    );
  }

  if (existingItem) {
    existingItem.quantity = desiredQty;
  } else {
    cart.items.push({
      product: product._id,
      size: sizeEntry.size,
      color: colorEntry.name,
      quantity: qty,
    });
  }

  await cart.save();
  const cartData = await formatCartResponse(req.user._id);
  res.status(201).json({ success: true, ...cartData });
});

const updateCartItem = asyncHandler(async (req, res) => {
  const { itemId } = req.params;
  const { quantity, size } = req.body;

  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    throw new AppError('Cart not found.', 404);
  }

  const item = cart.items.id(itemId);
  if (!item) {
    throw new AppError('Cart item not found.', 404);
  }

  const product = await Product.findById(item.product);
  if (!product || !product.active) {
    throw new AppError('Product is no longer available.', 404);
  }

  const targetSize = size ? String(size).trim().toUpperCase() : item.size;
  const targetQty = quantity !== undefined ? Number(quantity) : item.quantity;

  if (!Number.isInteger(targetQty) || targetQty < 1) {
    throw new AppError('Quantity must be at least 1.', 400);
  }

  const sizeEntry = findSizeEntry(product, targetSize);
  if (!sizeEntry || sizeEntry.stock <= 0) {
    throw new AppError(`Size ${targetSize} is out of stock.`, 400);
  }
  if (targetQty > sizeEntry.stock) {
    throw new AppError(
      `Only ${sizeEntry.stock} unit(s) available in size ${targetSize}.`,
      400
    );
  }

  if (targetSize !== item.size) {
    const duplicate = cart.items.find(
      (other) =>
        String(other._id) !== String(item._id) &&
        String(other.product) === String(item.product) &&
        other.size.toUpperCase() === targetSize &&
        other.color.toLowerCase() === item.color.toLowerCase()
    );
    if (duplicate) {
      const combinedQty = duplicate.quantity + targetQty;
      if (combinedQty > sizeEntry.stock) {
        throw new AppError(
          `Only ${sizeEntry.stock} unit(s) available in size ${targetSize}.`,
          400
        );
      }
      duplicate.quantity = combinedQty;
      item.deleteOne();
    } else {
      item.size = targetSize;
      item.quantity = targetQty;
    }
  } else {
    item.quantity = targetQty;
  }

  await cart.save();
  const cartData = await formatCartResponse(req.user._id);
  res.json({ success: true, ...cartData });
});

const removeCartItem = asyncHandler(async (req, res) => {
  const { itemId } = req.params;
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    throw new AppError('Cart not found.', 404);
  }

  const item = cart.items.id(itemId);
  if (!item) {
    throw new AppError('Cart item not found.', 404);
  }

  item.deleteOne();
  await cart.save();

  const cartData = await formatCartResponse(req.user._id);
  res.json({ success: true, ...cartData });
});

const clearCart = asyncHandler(async (req, res) => {
  await Cart.findOneAndUpdate(
    { user: req.user._id },
    { $set: { items: [] } },
    { upsert: true }
  );
  const cartData = await formatCartResponse(req.user._id);
  res.json({ success: true, ...cartData });
});

const syncCart = asyncHandler(async (req, res) => {
  const { items = [] } = req.body;
  let cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    cart = new Cart({ user: req.user._id, items: [] });
  }

  for (const guestItem of items) {
    if (!guestItem.productId || !guestItem.size || !guestItem.color) continue;
    const product = await Product.findById(guestItem.productId);
    if (!product || !product.active) continue;

    const sizeEntry = findSizeEntry(product, guestItem.size);
    const colorEntry = findColorEntry(product, guestItem.color);
    if (!sizeEntry || !colorEntry || sizeEntry.stock <= 0) continue;

    const qty = Math.min(Math.max(1, Number(guestItem.quantity) || 1), sizeEntry.stock);
    const existing = cart.items.find(
      (i) =>
        String(i.product) === String(product._id) &&
        i.size.toUpperCase() === sizeEntry.size &&
        i.color.toLowerCase() === colorEntry.name.toLowerCase()
    );
    if (existing) {
      existing.quantity = Math.min(existing.quantity + qty, sizeEntry.stock);
    } else {
      cart.items.push({
        product: product._id,
        size: sizeEntry.size,
        color: colorEntry.name,
        quantity: qty,
      });
    }
  }

  await cart.save();
  const cartData = await formatCartResponse(req.user._id);
  res.json({ success: true, ...cartData });
});

module.exports = {
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
  clearCart,
  syncCart,
};
