const crypto = require('crypto');
const { Order } = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const StoreSettings = require('../models/StoreSettings');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { calculateOrderPricing } = require('../utils/pricing');
const {
  getPaymentConfig,
  createSandboxIntent,
  processOrderPayment,
} = require('../utils/paymentService');

function generateOrderNumber() {
  const year = new Date().getFullYear();
  const token = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `DZ-${year}-${token}`;
}

function validateIndianShippingAddress(shipping) {
  if (!shipping || typeof shipping !== 'object') {
    throw new AppError('Shipping details are required.', 400);
  }

  const requiredFields = [
    ['fullName', 'Customer full name'],
    ['email', 'Email address'],
    ['phone', 'Indian mobile number'],
    ['addressLine1', 'Address line 1'],
    ['city', 'City'],
    ['state', 'State'],
    ['pinCode', 'PIN code'],
  ];

  const normalizedInput = {
    ...shipping,
    addressLine1: shipping.addressLine1 || shipping.address || '',
    addressLine2: shipping.addressLine2 || '',
  };

  const cleaned = {};
  for (const [key, label] of requiredFields) {
    const val = String(normalizedInput[key] || '').trim();
    if (!val) {
      throw new AppError(`${label} is required.`, 400);
    }
    cleaned[key] = val;
  }

  cleaned.addressLine2 = String(normalizedInput.addressLine2 || '').trim();
  cleaned.email = cleaned.email.toLowerCase();

  if (!/^\S+@\S+\.\S+$/.test(cleaned.email)) {
    throw new AppError('Please enter a valid email address.', 400);
  }

  // Strip spaces or hyphens if pasted, then strictly enforce 10-digit Indian mobile (6-9 start)
  const digitsPhone = cleaned.phone.replace(/[\s\-]/g, '');
  if (!/^[6-9]\d{9}$/.test(digitsPhone)) {
    throw new AppError(
      'Enter a valid 10-digit Indian mobile number (starting with 6, 7, 8, or 9).',
      400
    );
  }
  cleaned.phone = digitsPhone;

  const digitsPin = cleaned.pinCode.replace(/\s+/g, '');
  if (!/^[1-9]\d{5}$/.test(digitsPin)) {
    throw new AppError(
      'Enter a valid 6-digit Indian PIN code (cannot start with 0).',
      400
    );
  }
  cleaned.pinCode = digitsPin;

  return cleaned;
}

async function resolveCheckoutItems(userId, directItems) {
  if (Array.isArray(directItems) && directItems.length > 0) {
    return directItems.map((i) => ({
      productId: i.productId,
      size: String(i.size || '').trim().toUpperCase(),
      color: String(i.color || '').trim(),
      quantity: Number(i.quantity),
    }));
  }

  const cart = await Cart.findOne({ user: userId });
  if (!cart || cart.items.length === 0) {
    throw new AppError('Your shopping bag is empty.', 400);
  }

  return cart.items.map((i) => ({
    productId: i.product,
    size: String(i.size || '').trim().toUpperCase(),
    color: String(i.color || '').trim(),
    quantity: Number(i.quantity),
  }));
}

async function rollbackStock(reservations) {
  for (const r of reservations) {
    await Product.updateOne(
      { _id: r.productId, 'sizes.size': r.size },
      { $inc: { 'sizes.$.stock': r.quantity } }
    );
  }
}

const getPaymentOptions = asyncHandler(async (_req, res) => {
  const settings = await StoreSettings.getSettings();
  res.json({
    success: true,
    payment: getPaymentConfig(settings),
  });
});

const createPaymentIntent = asyncHandler(async (req, res) => {
  const { method, directItems } = req.body;
  const requestedItems = await resolveCheckoutItems(req.user._id, directItems);
  const settings = await StoreSettings.getSettings();

  const lineItems = [];
  for (const reqItem of requestedItems) {
    const product = await Product.findById(reqItem.productId);
    if (!product || !product.active) {
      throw new AppError('One or more products are no longer available.', 404);
    }
    const sizeEntry = product.sizes.find(
      (s) => s.size.toUpperCase() === reqItem.size
    );
    if (!sizeEntry || sizeEntry.stock < reqItem.quantity) {
      throw new AppError(
        `${product.title} (Size ${reqItem.size}) does not have enough stock.`,
        400
      );
    }
    const unitPrice = product.effectivePrice ?? product.price;
    lineItems.push({ unitPrice, quantity: reqItem.quantity });
  }

  const pricing = calculateOrderPricing(lineItems, settings);
  const intent = await createSandboxIntent({
    amount: pricing.total,
    currency: pricing.currency,
    method,
    userId: req.user._id,
  });

  res.json({
    success: true,
    pricing,
    intent,
  });
});

const createOrder = asyncHandler(async (req, res) => {
  const {
    shippingAddress,
    paymentMethod = 'COD',
    sandboxToken,
    directItems,
  } = req.body;

  const cleanedShipping = validateIndianShippingAddress(shippingAddress);
  const requestedItems = await resolveCheckoutItems(req.user._id, directItems);
  const settings = await StoreSettings.getSettings();

  const reservedStock = [];
  const orderItems = [];

  try {
    for (const reqItem of requestedItems) {
      if (!Number.isInteger(reqItem.quantity) || reqItem.quantity < 1) {
        throw new AppError('Invalid item quantity.', 400);
      }

      const product = await Product.findById(reqItem.productId);
      if (!product || !product.active) {
        throw new AppError('One or more items in your checkout are unavailable.', 404);
      }

      const colorEntry = product.colors.find(
        (c) => c.name.toLowerCase() === reqItem.color.toLowerCase()
      );
      if (!colorEntry) {
        throw new AppError(
          `Selected colour "${reqItem.color}" is invalid for ${product.title}.`,
          400
        );
      }

      const decremented = await Product.findOneAndUpdate(
        {
          _id: product._id,
          active: true,
          sizes: {
            $elemMatch: {
              size: reqItem.size,
              stock: { $gte: reqItem.quantity },
            },
          },
        },
        {
          $inc: { 'sizes.$.stock': -reqItem.quantity },
        },
        { new: true }
      );

      if (!decremented) {
        throw new AppError(
          `Insufficient stock for ${product.title} in size ${reqItem.size}.`,
          400
        );
      }

      reservedStock.push({
        productId: product._id,
        size: reqItem.size,
        quantity: reqItem.quantity,
      });

      const primaryImage =
        product.images.find((img) => img.isPrimary)?.url ||
        product.images[0]?.url ||
        '';

      const unitPrice = product.effectivePrice ?? product.price;
      const lineTotal = Math.round(unitPrice * reqItem.quantity * 100) / 100;

      orderItems.push({
        product: product._id,
        title: product.title,
        slug: product.slug,
        image: primaryImage,
        size: reqItem.size,
        color: colorEntry.name,
        quantity: reqItem.quantity,
        unitPrice,
        originalUnitPrice: product.price,
        lineTotal,
      });
    }

    const pricing = calculateOrderPricing(orderItems, settings);
    const paymentResult = await processOrderPayment({
      method: paymentMethod,
      sandboxToken,
      settings,
    });

    // Order placed with COD always starts in 'Placed' with payment status 'Pending'
    const order = await Order.create({
      orderNumber: generateOrderNumber(),
      user: req.user._id,
      items: orderItems,
      shippingAddress: cleanedShipping,
      pricing: {
        subtotal: pricing.subtotal,
        shippingFee: pricing.shippingFee,
        freeShippingThreshold: pricing.freeShippingThreshold,
        total: pricing.total,
        currency: pricing.currency,
      },
      payment: paymentResult,
      status: 'Placed',
      statusHistory: [
        {
          status: 'Placed',
          note:
            paymentResult.method === 'COD'
              ? 'Order placed with Cash on Delivery (Payment Pending).'
              : 'Order placed.',
          updatedAt: new Date(),
          updatedBy: req.user._id,
        },
      ],
    });

    if (!Array.isArray(directItems) || directItems.length === 0) {
      await Cart.findOneAndUpdate(
        { user: req.user._id },
        { $set: { items: [] } }
      );
    }

    res.status(201).json({
      success: true,
      order,
    });
  } catch (err) {
    await rollbackStock(reservedStock);
    throw err;
  }
});

const getMyOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({
    success: true,
    count: orders.length,
    orders,
  });
});

const getOrderById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const order = await Order.findById(id);

  if (!order) {
    throw new AppError('Order not found.', 404);
  }

  const isOwner = String(order.user) === String(req.user._id);
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new AppError('You do not have permission to view this order.', 403);
  }

  res.json({
    success: true,
    order,
  });
});

const trackOrder = asyncHandler(async (req, res) => {
  const { orderNumber } = req.params;
  const order = await Order.findOne({
    orderNumber: String(orderNumber).trim().toUpperCase(),
  });

  if (!order) {
    throw new AppError('No order found with that Order ID.', 404);
  }

  const isOwner = String(order.user) === String(req.user._id);
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new AppError('You do not have permission to track this order.', 403);
  }

  res.json({
    success: true,
    order,
  });
});

const cancelMyOrder = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const order = await Order.findById(id);

  if (!order) {
    throw new AppError('Order not found.', 404);
  }

  const isOwner = String(order.user) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new AppError('You do not have permission to cancel this order.', 403);
  }

  if (!['Placed', 'Confirmed'].includes(order.status)) {
    throw new AppError(
      `Order cannot be cancelled once it is "${order.status}".`,
      400
    );
  }

  for (const item of order.items) {
    await Product.updateOne(
      { _id: item.product, 'sizes.size': item.size },
      { $inc: { 'sizes.$.stock': item.quantity } }
    );
  }

  order.status = 'Cancelled';
  order.statusHistory.push({
    status: 'Cancelled',
    note: 'Cancelled by customer.',
    updatedAt: new Date(),
    updatedBy: req.user._id,
  });

  await order.save();

  res.json({
    success: true,
    order,
  });
});

module.exports = {
  getPaymentOptions,
  createPaymentIntent,
  createOrder,
  getMyOrders,
  getOrderById,
  trackOrder,
  cancelMyOrder,
};
