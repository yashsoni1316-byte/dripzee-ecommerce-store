const mongoose = require('mongoose');

const ORDER_STATUSES = [
  'Placed',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const PAYMENT_STATUSES = ['Pending', 'Paid', 'Failed', 'Refunded'];

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    title: { type: String, required: true, trim: true },
    slug: { type: String, trim: true },
    image: { type: String, trim: true },
    size: { type: String, required: true, trim: true, uppercase: true },
    color: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    originalUnitPrice: { type: Number, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ORDER_STATUSES,
      required: true,
    },
    note: { type: String, trim: true, default: '' },
    updatedAt: { type: Date, default: Date.now },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Order must contain at least one item',
      },
    },
    shippingAddress: {
      fullName: { type: String, required: true, trim: true },
      email: { type: String, required: true, trim: true, lowercase: true },
      phone: { type: String, required: true, trim: true },
      addressLine1: { type: String, required: true, trim: true },
      addressLine2: { type: String, trim: true, default: '' },
      city: { type: String, required: true, trim: true },
      state: { type: String, required: true, trim: true },
      pinCode: { type: String, required: true, trim: true },
    },
    pricing: {
      subtotal: { type: Number, required: true, min: 0 },
      shippingFee: { type: Number, required: true, min: 0, default: 0 },
      freeShippingThreshold: { type: Number, default: 2999 },
      total: { type: Number, required: true, min: 0 },
      currency: { type: String, default: 'INR', uppercase: true },
    },
    payment: {
      method: {
        type: String,
        enum: ['COD', 'ONLINE_SANDBOX'],
        required: true,
        default: 'COD',
      },
      provider: { type: String, default: 'cod' },
      mode: {
        type: String,
        enum: ['cod', 'sandbox_demo', 'live'],
        default: 'cod',
      },
      status: {
        type: String,
        enum: PAYMENT_STATUSES,
        default: 'Pending',
      },
      transactionId: { type: String, trim: true, default: '' },
      paidAt: { type: Date, default: null },
    },
    tracking: {
      trackingReference: { type: String, trim: true, default: '' },
      courierName: { type: String, trim: true, default: '' },
      trackingUrl: { type: String, trim: true, default: '' },
      updatedAt: { type: Date },
    },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'Placed',
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = {
  Order: mongoose.model('Order', orderSchema),
  ORDER_STATUSES,
  PAYMENT_STATUSES,
};
