const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');
const Product = require('../src/models/Product');
const Category = require('../src/models/Category');
const StoreSettings = require('../src/models/StoreSettings');
const { Order } = require('../src/models/Order');
const Cart = require('../src/models/Cart');
const { DEFAULT_CATEGORIES, DROP_001_PLACEHOLDERS } = require('../src/seeds/seed');

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/dripzee_test_suite';

let server;
let baseUrl;
let customerToken;
let adminToken;
let seededProducts = [];
let createdOrderId;
let createdOrderNumber;
const uploadedFilesToClean = [];

async function request(method, reqPath, body = null, token = '') {
  const res = await fetch(`${baseUrl}${reqPath}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

test.before(async () => {
  await mongoose.connect(TEST_DB_URI);
  await Promise.all([
    User.deleteMany({}),
    Product.deleteMany({}),
    Category.deleteMany({}),
    StoreSettings.deleteMany({}),
    Order.deleteMany({}),
    Cart.deleteMany({}),
  ]);

  await StoreSettings.create({
    key: 'default',
    shippingCharge: 149,
    freeShippingThreshold: 2999,
    codEnabled: true,
  });

  await Category.insertMany(DEFAULT_CATEGORIES);

  await User.create({
    name: 'Test Admin',
    email: 'admin@test.dripzee',
    password: 'AdminPassword123!',
    role: 'admin',
  });

  seededProducts = await Product.insertMany(DROP_001_PLACEHOLDERS);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}/api`;
});

test.after(async () => {
  for (const relUrl of uploadedFilesToClean) {
    const filePath = path.resolve(__dirname, '..', relUrl.replace(/^\//, ''));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Health check & 8 dynamic streetwear categories', async () => {
  const { status, data } = await request('GET', '/health');
  assert.equal(status, 200);
  assert.equal(data.brand, 'DRIPZEE');
  assert.equal(data.currency, 'INR');

  const catRes = await request('GET', '/categories');
  assert.equal(catRes.status, 200);
  assert.equal(catRes.data.categories.length, 8);
});

test('Customer registration, login, and role-based admin protection', async () => {
  const regRes = await request('POST', '/auth/register', {
    name: 'Aarav Street',
    email: 'customer@test.dripzee',
    password: 'Password123!',
    role: 'admin',
  });
  assert.equal(regRes.status, 201);
  assert.equal(regRes.data.user.role, 'customer');

  const loginRes = await request('POST', '/auth/login', {
    email: 'customer@test.dripzee',
    password: 'Password123!',
  });
  assert.equal(loginRes.status, 200);
  customerToken = loginRes.data.token;

  const blockedStats = await request('GET', '/admin/stats', null, customerToken);
  assert.equal(blockedStats.status, 403);

  const blockedSettings = await request(
    'PUT',
    '/settings',
    { shippingCharge: 0 },
    customerToken
  );
  assert.equal(blockedSettings.status, 403);

  const adminLogin = await request('POST', '/auth/login', {
    email: 'admin@test.dripzee',
    password: 'AdminPassword123!',
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.data.user.role, 'admin');
  adminToken = adminLogin.data.token;
});

test('Browse Drop 001 Oversized T-shirts, Wishlist toggle, size selection S-XXL, and cart flow', async () => {
  const listRes = await request('GET', '/products?category=Oversized%20T-shirts');
  assert.equal(listRes.status, 200);
  assert.equal(listRes.data.products.length, 3);

  const higher = listRes.data.products.find((p) => p.slug === 'higher-perspective');
  const reality = listRes.data.products.find((p) => p.slug === 'reality-check');
  const abstrakt = listRes.data.products.find((p) => p.slug === 'abstrakt');

  assert.equal(higher.title, 'HIGHER PERSPECTIVE');
  assert.equal(higher.colors[0].name, 'Black');
  assert.equal(reality.title, 'REALITY CHECK');
  assert.equal(reality.colors[0].name, 'Off-White');
  assert.equal(abstrakt.title, 'ABSTRAKT');
  assert.equal(abstrakt.colors[0].name, 'Black');
  assert.deepEqual(
    higher.sizes.map((s) => s.size),
    ['S', 'M', 'L', 'XL', 'XXL']
  );

  // Wishlist toggle & get
  const wishToggle = await request(
    'POST',
    `/wishlist/toggle/${reality._id}`,
    null,
    customerToken
  );
  assert.equal(wishToggle.status, 200);
  assert.equal(wishToggle.data.added, true);
  assert.equal(wishToggle.data.count, 1);

  const wishGet = await request('GET', '/wishlist', null, customerToken);
  assert.equal(wishGet.status, 200);
  assert.equal(wishGet.data.products[0].slug, 'reality-check');

  // Out-of-stock / unavailable size check
  const invalidSizeRes = await request(
    'POST',
    '/cart/items',
    {
      productId: abstrakt._id,
      size: 'XXXL',
      color: abstrakt.colors[0].name,
      quantity: 1,
    },
    customerToken
  );
  assert.equal(invalidSizeRes.status, 400);

  // Add size XXL on HIGHER PERSPECTIVE
  const addRes = await request(
    'POST',
    '/cart/items',
    {
      productId: higher._id,
      size: 'XXL',
      color: higher.colors[0].name,
      quantity: 1,
    },
    customerToken
  );
  assert.equal(addRes.status, 201);
  assert.equal(addRes.data.pricing.subtotal, 1999);
  assert.equal(addRes.data.pricing.shippingFee, 149);
  assert.equal(addRes.data.pricing.total, 2148);
});

test('Indian checkout validation rejects bad mobile/PIN and places COD order with Pending payment', async () => {
  const badPhone = await request(
    'POST',
    '/orders',
    {
      shippingAddress: {
        fullName: 'Aarav Street',
        email: 'customer@test.dripzee',
        phone: '12345',
        addressLine1: '101 Linking Road',
        city: 'Mumbai',
        state: 'Maharashtra',
        pinCode: '400050',
      },
      paymentMethod: 'COD',
    },
    customerToken
  );
  assert.equal(badPhone.status, 400);

  const badPin = await request(
    'POST',
    '/orders',
    {
      shippingAddress: {
        fullName: 'Aarav Street',
        email: 'customer@test.dripzee',
        phone: '9876543210',
        addressLine1: '101 Linking Road',
        city: 'Mumbai',
        state: 'Maharashtra',
        pinCode: '000123',
      },
      paymentMethod: 'COD',
    },
    customerToken
  );
  assert.equal(badPin.status, 400);

  const orderRes = await request(
    'POST',
    '/orders',
    {
      shippingAddress: {
        fullName: 'Aarav Street',
        email: 'customer@test.dripzee',
        phone: '9876543210',
        addressLine1: '101 Linking Road, Bandra West',
        addressLine2: 'Near National College',
        city: 'Mumbai',
        state: 'Maharashtra',
        pinCode: '400050',
      },
      paymentMethod: 'COD',
    },
    customerToken
  );
  assert.equal(orderRes.status, 201);
  assert.equal(orderRes.data.order.status, 'Placed');
  assert.equal(orderRes.data.order.payment.method, 'COD');
  assert.equal(orderRes.data.order.payment.status, 'Pending');
  assert.equal(orderRes.data.order.payment.paidAt, null);
  assert.equal(orderRes.data.order.pricing.subtotal, 1999);
  assert.equal(orderRes.data.order.pricing.shippingFee, 149);
  assert.equal(orderRes.data.order.pricing.total, 2148);

  createdOrderId = orderRes.data.order._id;
  createdOrderNumber = orderRes.data.order.orderNumber;

  const historyRes = await request('GET', '/orders/my-orders', null, customerToken);
  assert.equal(historyRes.status, 200);
  assert.equal(historyRes.data.orders.length, 1);

  const trackRes = await request(
    'GET',
    `/orders/track/${createdOrderNumber}`,
    null,
    customerToken
  );
  assert.equal(trackRes.status, 200);
  assert.equal(trackRes.data.order.status, 'Placed');
});

test('Admin manages categories, uploads product image, updates shipping, and completes COD delivery', async () => {
  // Dynamic category
  const catRes = await request(
    'POST',
    '/categories',
    { name: 'Varsity Jackets', sortOrder: 9 },
    adminToken
  );
  assert.equal(catRes.status, 201);

  // Image upload via multipart form-data
  const form = new FormData();
  form.append(
    'images',
    new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>'], {
      type: 'image/svg+xml',
    }),
    'test-garment.svg'
  );
  const uploadRes = await fetch(`${baseUrl}/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: form,
  });
  const uploadJson = await uploadRes.json();
  assert.equal(uploadRes.status, 201);
  assert.ok(uploadJson.urls[0].startsWith('/uploads/'));
  uploadedFilesToClean.push(uploadJson.urls[0]);

  // Create product in new dynamic category using uploaded image
  const prodRes = await request(
    'POST',
    '/products',
    {
      title: 'Archive Varsity Sample',
      sku: 'SAMPLE-VJ-01',
      collectionName: 'DROP 001',
      category: 'Varsity Jackets',
      description: 'Sample varsity jacket',
      price: 4999,
      discountPrice: 4499,
      images: [{ url: uploadJson.urls[0], alt: 'Uploaded test', isPrimary: true }],
      colors: [{ name: 'Black', hex: '#050505' }],
      sizes: [{ size: 'L', stock: 5 }],
    },
    adminToken
  );
  assert.equal(prodRes.status, 201);
  assert.equal(prodRes.data.product.effectivePrice, 4499);

  // Update inventory
  const invRes = await request(
    'PATCH',
    `/products/${prodRes.data.product._id}/inventory`,
    { sizes: [{ size: 'L', stock: 9 }] },
    adminToken
  );
  assert.equal(invRes.status, 200);
  assert.equal(invRes.data.product.totalStock, 9);

  // Update shipping charges
  const setRes = await request(
    'PUT',
    '/settings',
    { shippingCharge: 99, freeShippingThreshold: 2499 },
    adminToken
  );
  assert.equal(setRes.status, 200);
  assert.equal(setRes.data.settings.shippingCharge, 99);

  // Update order tracking & progress through Out for Delivery -> Delivered + COD Paid
  const shipRes = await request(
    'PATCH',
    `/admin/orders/${createdOrderId}/status`,
    {
      status: 'Out for Delivery',
      trackingReference: 'DLV-IND-998877',
      courierName: 'Delhivery',
    },
    adminToken
  );
  assert.equal(shipRes.status, 200);
  assert.equal(shipRes.data.order.status, 'Out for Delivery');
  assert.equal(shipRes.data.order.tracking.trackingReference, 'DLV-IND-998877');
  assert.equal(shipRes.data.order.payment.status, 'Pending');

  const delivRes = await request(
    'PATCH',
    `/admin/orders/${createdOrderId}/status`,
    {
      status: 'Delivered',
      markPaymentCollected: true,
    },
    adminToken
  );
  assert.equal(delivRes.status, 200);
  assert.equal(delivRes.data.order.status, 'Delivered');
  assert.equal(delivRes.data.order.payment.status, 'Paid');
  assert.ok(delivRes.data.order.payment.paidAt);

  const statsRes = await request('GET', '/admin/stats', null, adminToken);
  assert.equal(statsRes.status, 200);
  assert.equal(statsRes.data.stats.collectedRevenue, 2148);
  assert.equal(statsRes.data.stats.pendingCodAmount, 0);
});
