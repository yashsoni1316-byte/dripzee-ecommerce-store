const connectDB = require('../config/db');
const User = require('../models/User');
const Product = require('../models/Product');
const Category = require('../models/Category');
const StoreSettings = require('../models/StoreSettings');

const DEFAULT_CATEGORIES = [
  { name: 'Oversized T-shirts', slug: 'oversized-t-shirts', sortOrder: 1 },
  { name: 'Graphic T-shirts', slug: 'graphic-t-shirts', sortOrder: 2 },
  { name: 'Regular-fit T-shirts', slug: 'regular-fit-t-shirts', sortOrder: 3 },
  { name: 'Hoodies', slug: 'hoodies', sortOrder: 4 },
  { name: 'Sweatshirts', slug: 'sweatshirts', sortOrder: 5 },
  { name: 'Joggers', slug: 'joggers', sortOrder: 6 },
  { name: 'Cargo pants', slug: 'cargo-pants', sortOrder: 7 },
  { name: 'Accessories', slug: 'accessories', sortOrder: 8 },
];

const DROP_001_PRODUCTS = [
  {
    title: 'HIGHER PERSPECTIVE',
    slug: 'higher-perspective',
    sku: 'DZ-001-HP',
    collectionName: 'DROP 001',
    drop: 'DROP 001',
    category: 'Oversized T-shirts',
    description:
      'Black oversized T-shirt featuring statue-inspired back artwork and a small DRIPZEE logo on the front.',
    price: 1999,
    discountPrice: null,
    currency: 'INR',
    images: [],
    imageSlots: {
      frontRequired: true,
      backRequired: true,
      awaitingUploadNote:
        'Upload Front View (Small DRIPZEE logo) and Back View (Statue-inspired artwork) mockups in Admin Dashboard.',
    },
    colors: [{ name: 'Black', hex: '#050505' }],
    sizes: [
      { size: 'S', stock: 10 },
      { size: 'M', stock: 12 },
      { size: 'L', stock: 12 },
      { size: 'XL', stock: 8 },
      { size: 'XXL', stock: 6 },
    ],
    specifications: [
      { label: 'Silhouette', value: 'Oversized T-shirt' },
      { label: 'Colour', value: 'Black' },
      { label: 'Front Detail', value: 'Small DRIPZEE logo on front' },
      { label: 'Back Artwork', value: 'Statue-inspired back artwork' },
      { label: 'Collection', value: 'DROP 001' },
    ],
    featured: true,
    active: true,
  },
  {
    title: 'REALITY CHECK',
    slug: 'reality-check',
    sku: 'DZ-001-RC',
    collectionName: 'DROP 001',
    drop: 'DROP 001',
    category: 'Oversized T-shirts',
    description:
      'Off-white oversized T-shirt featuring monochrome editorial back artwork and minimal front branding.',
    price: 1999,
    discountPrice: null,
    currency: 'INR',
    images: [],
    imageSlots: {
      frontRequired: true,
      backRequired: true,
      awaitingUploadNote:
        'Upload Front View (Minimal front branding) and Back View (Monochrome editorial artwork) mockups in Admin Dashboard.',
    },
    colors: [{ name: 'Off-White', hex: '#F3F1EC' }],
    sizes: [
      { size: 'S', stock: 10 },
      { size: 'M', stock: 12 },
      { size: 'L', stock: 12 },
      { size: 'XL', stock: 8 },
      { size: 'XXL', stock: 6 },
    ],
    specifications: [
      { label: 'Silhouette', value: 'Oversized T-shirt' },
      { label: 'Colour', value: 'Off-White' },
      { label: 'Front Detail', value: 'Minimal front branding' },
      { label: 'Back Artwork', value: 'Monochrome editorial back artwork' },
      { label: 'Collection', value: 'DROP 001' },
    ],
    featured: true,
    active: true,
  },
  {
    title: 'ABSTRAKT',
    slug: 'abstrakt',
    sku: 'DZ-001-AB',
    collectionName: 'DROP 001',
    drop: 'DROP 001',
    category: 'Oversized T-shirts',
    description:
      'Black oversized T-shirt featuring abstract chrome-inspired back artwork and the DZ monogram on the front.',
    price: 1999,
    discountPrice: null,
    currency: 'INR',
    images: [],
    imageSlots: {
      frontRequired: true,
      backRequired: true,
      awaitingUploadNote:
        'Upload Front View (DZ monogram) and Back View (Abstract chrome-inspired artwork) mockups in Admin Dashboard.',
    },
    colors: [{ name: 'Black', hex: '#050505' }],
    sizes: [
      { size: 'S', stock: 10 },
      { size: 'M', stock: 12 },
      { size: 'L', stock: 12 },
      { size: 'XL', stock: 8 },
      { size: 'XXL', stock: 6 },
    ],
    specifications: [
      { label: 'Silhouette', value: 'Oversized T-shirt' },
      { label: 'Colour', value: 'Black' },
      { label: 'Front Detail', value: 'DZ monogram on front' },
      { label: 'Back Artwork', value: 'Abstract chrome-inspired back artwork' },
      { label: 'Collection', value: 'DROP 001' },
    ],
    featured: true,
    active: true,
  },
];

async function seedDatabase() {
  await connectDB();

  await StoreSettings.getSettings();
  console.log('Verified StoreSettings (India / INR / COD / Configurable Shipping)');

  for (const cat of DEFAULT_CATEGORIES) {
    await Category.findOneAndUpdate(
      { slug: cat.slug },
      { $setOnInsert: cat },
      { upsert: true, new: true }
    );
  }
  console.log('Seeded 8 default streetwear categories');

  const adminEmail =
    process.env.SEED_ADMIN_EMAIL || 'admin@dripzee.example';
  const adminPassword =
    process.env.SEED_ADMIN_PASSWORD || 'ChangeMeAdmin123!';

  const admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    await User.create({
      name: 'DRIPZEE Admin',
      email: adminEmail,
      password: adminPassword,
      role: 'admin',
    });
    console.log(`Seeded admin account: ${adminEmail}`);
  }

  const demoCustomerEmail = 'customer@dripzee.example';
  const customer = await User.findOne({ email: demoCustomerEmail });
  if (!customer) {
    await User.create({
      name: 'Demo Customer',
      email: demoCustomerEmail,
      password: 'Customer123!',
      role: 'customer',
      phone: '9876543210',
    });
    console.log(`Seeded demo customer account: ${demoCustomerEmail}`);
  }

  // Upsert Drop 001 product records; preserve any uploaded images already saved in MongoDB
  for (const item of DROP_001_PRODUCTS) {
    const existing = await Product.findOne({ slug: item.slug });
    if (existing) {
      const hasUploadedImages = (existing.images || []).some(
        (img) => img.url && !img.url.startsWith('/placeholders/')
      );
      await Product.updateOne(
        { _id: existing._id },
        {
          $set: {
            title: item.title,
            sku: item.sku,
            collectionName: item.collectionName,
            drop: item.drop,
            category: item.category,
            description: item.description,
            colors: item.colors,
            sizes: item.sizes,
            specifications: item.specifications,
            imageSlots: item.imageSlots,
            featured: item.featured,
            active: item.active,
            ...(hasUploadedImages ? {} : { images: [] }),
          },
          $unset: { isPlaceholderData: '', placeholderNote: '' },
        }
      );
    } else {
      await Product.create(item);
    }
  }
  console.log('Synced DRIPZEE Drop 001 products (HIGHER PERSPECTIVE, REALITY CHECK, ABSTRAKT)');

  process.exit(0);
}

if (require.main === module) {
  seedDatabase().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}

module.exports = {
  DEFAULT_CATEGORIES,
  DROP_001_PRODUCTS,
  DROP_001_PLACEHOLDERS: DROP_001_PRODUCTS,
  seedDatabase,
};
