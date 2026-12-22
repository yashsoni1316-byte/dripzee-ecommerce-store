const { Order, ORDER_STATUSES, PAYMENT_STATUSES } = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const Category = require('../models/Category');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const getDashboardStats = asyncHandler(async (_req, res) => {
  const [totalProducts, totalCategories, products, totalOrders, totalCustomers, orders] =
    await Promise.all([
      Product.countDocuments(),
      Category.countDocuments(),
      Product.find().select('title sizes active'),
      Order.countDocuments(),
      User.countDocuments({ role: 'customer' }),
      Order.find().populate('user', 'name email').sort({ createdAt: -1 }),
    ]);

  const recordedRevenue = orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + (o.pricing?.total || 0), 0);

  const collectedRevenue = orders
    .filter((o) => o.status !== 'Cancelled' && o.payment?.status === 'Paid')
    .reduce((sum, o) => sum + (o.pricing?.total || 0), 0);

  const pendingCodAmount = orders
    .filter(
      (o) =>
        o.status !== 'Cancelled' &&
        o.payment?.method === 'COD' &&
        o.payment?.status === 'Pending'
    )
    .reduce((sum, o) => sum + (o.pricing?.total || 0), 0);

  const statusBreakdown = ORDER_STATUSES.reduce((acc, s) => {
    acc[s] = 0;
    return acc;
  }, {});
  for (const order of orders) {
    statusBreakdown[order.status] = (statusBreakdown[order.status] || 0) + 1;
  }

  const lowStockCount = products.filter((p) => {
    const total = (p.sizes || []).reduce((s, x) => s + x.stock, 0);
    return total <= 5;
  }).length;

  res.json({
    success: true,
    stats: {
      totalProducts,
      totalCategories,
      lowStockCount,
      totalOrders,
      totalCustomers,
      revenue: Math.round(recordedRevenue * 100) / 100,
      collectedRevenue: Math.round(collectedRevenue * 100) / 100,
      pendingCodAmount: Math.round(pendingCodAmount * 100) / 100,
      currency: 'INR',
      statusBreakdown,
    },
    recentOrders: orders.slice(0, 8),
  });
});

const getAllOrders = asyncHandler(async (req, res) => {
  const { status, paymentStatus, search } = req.query;
  const filter = {};

  if (status && status !== 'ALL') {
    filter.status = status;
  }
  if (paymentStatus && paymentStatus !== 'ALL') {
    filter['payment.status'] = paymentStatus;
  }
  if (search && String(search).trim()) {
    const escaped = String(search)
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(escaped, 'i');
    filter.$or = [
      { orderNumber: rx },
      { 'shippingAddress.fullName': rx },
      { 'shippingAddress.email': rx },
      { 'shippingAddress.phone': rx },
      { 'tracking.trackingReference': rx },
    ];
  }

  const orders = await Order.find(filter)
    .populate('user', 'name email role')
    .sort({ createdAt: -1 });

  res.json({
    success: true,
    count: orders.length,
    orders,
  });
});

const updateOrderStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    status,
    note,
    paymentStatus,
    markPaymentCollected,
    trackingReference,
    courierName,
    trackingUrl,
  } = req.body;

  const order = await Order.findById(id);
  if (!order) {
    throw new AppError('Order not found.', 404);
  }

  if (status !== undefined) {
    if (!ORDER_STATUSES.includes(status)) {
      throw new AppError(
        `Invalid status. Must be one of: ${ORDER_STATUSES.join(', ')}`,
        400
      );
    }

    const previousStatus = order.status;
    if (previousStatus !== status) {
      if (status === 'Cancelled' && previousStatus !== 'Cancelled') {
        for (const item of order.items) {
          await Product.updateOne(
            { _id: item.product, 'sizes.size': item.size },
            { $inc: { 'sizes.$.stock': item.quantity } }
          );
        }
      }

      order.status = status;
      order.statusHistory.push({
        status,
        note: note ? String(note).trim() : `Status updated to ${status}`,
        updatedAt: new Date(),
        updatedBy: req.user._id,
      });

      if (status === 'Delivered' && markPaymentCollected === true) {
        order.payment.status = 'Paid';
        order.payment.paidAt = new Date();
      }
    }
  }

  if (paymentStatus !== undefined) {
    if (!PAYMENT_STATUSES.includes(paymentStatus)) {
      throw new AppError(
        `Invalid payment status. Must be one of: ${PAYMENT_STATUSES.join(', ')}`,
        400
      );
    }
    order.payment.status = paymentStatus;
    if (paymentStatus === 'Paid' && !order.payment.paidAt) {
      order.payment.paidAt = new Date();
    } else if (paymentStatus === 'Pending') {
      order.payment.paidAt = null;
    }
  }

  if (
    trackingReference !== undefined ||
    courierName !== undefined ||
    trackingUrl !== undefined
  ) {
    order.tracking = {
      trackingReference:
        trackingReference !== undefined
          ? String(trackingReference).trim()
          : order.tracking?.trackingReference || '',
      courierName:
        courierName !== undefined
          ? String(courierName).trim()
          : order.tracking?.courierName || '',
      trackingUrl:
        trackingUrl !== undefined
          ? String(trackingUrl).trim()
          : order.tracking?.trackingUrl || '',
      updatedAt: new Date(),
    };
  }

  await order.save();

  res.json({
    success: true,
    order,
  });
});

const getCustomers = asyncHandler(async (_req, res) => {
  const [customers, orderStats] = await Promise.all([
    User.find({ role: 'customer' }).select('-password').sort({ createdAt: -1 }),
    Order.aggregate([
      {
        $group: {
          _id: '$user',
          orderCount: { $sum: 1 },
          totalSpent: {
            $sum: {
              $cond: [{ $ne: ['$status', 'Cancelled'] }, '$pricing.total', 0],
            },
          },
          lastOrderAt: { $max: '$createdAt' },
        },
      },
    ]),
  ]);

  const statsMap = new Map(orderStats.map((s) => [String(s._id), s]));

  const enriched = customers.map((c) => {
    const stats = statsMap.get(String(c._id)) || {
      orderCount: 0,
      totalSpent: 0,
      lastOrderAt: null,
    };
    return {
      id: c._id,
      name: c.name,
      email: c.email,
      phone: c.phone || '',
      createdAt: c.createdAt,
      orderCount: stats.orderCount,
      totalSpent: Math.round((stats.totalSpent || 0) * 100) / 100,
      lastOrderAt: stats.lastOrderAt,
    };
  });

  res.json({
    success: true,
    count: enriched.length,
    customers: enriched,
  });
});

module.exports = {
  getDashboardStats,
  getAllOrders,
  updateOrderStatus,
  getCustomers,
};
