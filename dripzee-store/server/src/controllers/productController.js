const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

function toSlug(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function resolveCategoryName(categoryInput) {
  const trimmed = String(categoryInput || '').trim();
  if (!trimmed) {
    throw new AppError('Product category is required.', 400);
  }
  const existing = await Category.findOne({
    name: new RegExp(`^${trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
  });
  if (existing) {
    return existing.name;
  }
  const count = await Category.countDocuments();
  if (count === 0) {
    return trimmed;
  }
  throw new AppError(
    `Category "${trimmed}" does not exist. Create it in Category Management first.`,
    400
  );
}

const getProducts = asyncHandler(async (req, res) => {
  const {
    search,
    category,
    drop,
    collectionName,
    size,
    color,
    inStock,
    featured,
    sort = 'newest',
    includeInactive,
  } = req.query;

  const filter = {};
  const isAdmin = req.user && req.user.role === 'admin';
  if (!(isAdmin && includeInactive === 'true')) {
    filter.active = true;
  }

  if (category && category !== 'ALL') {
    filter.category = category;
  }
  const targetCollection = collectionName || drop;
  if (targetCollection && targetCollection !== 'ALL') {
    filter.$or = [
      { collectionName: targetCollection },
      { drop: targetCollection },
    ];
  }
  if (featured === 'true') {
    filter.featured = true;
  }
  if (size) {
    filter.sizes = {
      $elemMatch: { size: String(size).toUpperCase(), stock: { $gt: 0 } },
    };
  }
  if (color) {
    filter['colors.name'] = new RegExp(
      `^${String(color).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
      'i'
    );
  }
  if (inStock === 'true') {
    filter['sizes.stock'] = { $gt: 0 };
  }
  if (search && String(search).trim()) {
    const escaped = String(search)
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(escaped, 'i');
    const searchOr = [
      { title: rx },
      { description: rx },
      { category: rx },
      { collectionName: rx },
      { drop: rx },
      { sku: rx },
    ];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
      delete filter.$or;
    } else {
      filter.$or = searchOr;
    }
  }

  let sortOption = { createdAt: -1 };
  if (sort === 'price_asc') sortOption = { price: 1 };
  else if (sort === 'price_desc') sortOption = { price: -1 };
  else if (sort === 'title_asc') sortOption = { title: 1 };
  else if (sort === 'oldest') sortOption = { createdAt: 1 };

  const products = await Product.find(filter).sort(sortOption);

  res.json({
    success: true,
    count: products.length,
    products,
  });
});

const getProductByIdOrSlug = asyncHandler(async (req, res) => {
  const { idOrSlug } = req.params;
  let product = null;

  if (mongoose.Types.ObjectId.isValid(idOrSlug)) {
    product = await Product.findById(idOrSlug);
  }
  if (!product) {
    product = await Product.findOne({ slug: String(idOrSlug).toLowerCase() });
  }

  if (!product || (!product.active && (!req.user || req.user.role !== 'admin'))) {
    throw new AppError('Product not found.', 404);
  }

  res.json({
    success: true,
    product,
  });
});

const createProduct = asyncHandler(async (req, res) => {
  const {
    title,
    slug,
    sku,
    collectionName,
    drop,
    category,
    description,
    price,
    discountPrice,
    images,
    colors,
    sizes,
    specifications,
    featured,
    active,
    isPlaceholderData,
    placeholderNote,
  } = req.body;

  if (!title || !description || price === undefined) {
    throw new AppError('Product name, description, and price are required.', 400);
  }

  const resolvedCategory = await resolveCategoryName(category || 'Oversized T-shirts');

  const baseSlug = toSlug(slug || title);
  let uniqueSlug = baseSlug;
  if (await Product.exists({ slug: uniqueSlug })) {
    uniqueSlug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
  }

  const normalizedSizes = Array.isArray(sizes)
    ? sizes.map((s) => ({
        size: String(s.size).trim().toUpperCase(),
        stock: Math.max(0, Number(s.stock) || 0),
      }))
    : [];

  const resolvedCollection = collectionName || drop || 'DROP 001';
  const parsedDiscount =
    discountPrice === null || discountPrice === undefined || discountPrice === ''
      ? null
      : Number(discountPrice);

  const product = await Product.create({
    title: String(title).trim(),
    slug: uniqueSlug,
    sku: sku ? String(sku).trim().toUpperCase() : undefined,
    collectionName: String(resolvedCollection).trim(),
    drop: String(resolvedCollection).trim(),
    category: resolvedCategory,
    description: String(description).trim(),
    price: Number(price),
    discountPrice: parsedDiscount,
    images,
    colors,
    sizes: normalizedSizes,
    specifications: Array.isArray(specifications) ? specifications : [],
    featured: Boolean(featured),
    active: active === undefined ? true : Boolean(active),
    isPlaceholderData: Boolean(isPlaceholderData),
    placeholderNote: placeholderNote ? String(placeholderNote).trim() : '',
  });

  res.status(201).json({
    success: true,
    product,
  });
});

const updateProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const product = await Product.findById(id);
  if (!product) {
    throw new AppError('Product not found.', 404);
  }

  if (req.body.category !== undefined) {
    product.category = await resolveCategoryName(req.body.category);
  }

  const allowedFields = [
    'title',
    'sku',
    'collectionName',
    'drop',
    'description',
    'price',
    'discountPrice',
    'images',
    'colors',
    'sizes',
    'specifications',
    'featured',
    'active',
    'isPlaceholderData',
    'placeholderNote',
  ];

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      if (field === 'sizes' && Array.isArray(req.body.sizes)) {
        product.sizes = req.body.sizes.map((s) => ({
          size: String(s.size).trim().toUpperCase(),
          stock: Math.max(0, Number(s.stock) || 0),
        }));
      } else if (field === 'price') {
        product.price = Number(req.body.price);
      } else if (field === 'discountPrice') {
        product.discountPrice =
          req.body.discountPrice === null || req.body.discountPrice === ''
            ? null
            : Number(req.body.discountPrice);
      } else {
        product[field] = req.body[field];
      }
    }
  }

  if (req.body.collectionName !== undefined && req.body.drop === undefined) {
    product.drop = req.body.collectionName;
  } else if (req.body.drop !== undefined && req.body.collectionName === undefined) {
    product.collectionName = req.body.drop;
  }

  if (req.body.slug) {
    product.slug = toSlug(req.body.slug);
  }

  await product.save();

  res.json({
    success: true,
    product,
  });
});

const updateProductInventory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { sizes } = req.body;

  if (!Array.isArray(sizes) || sizes.length === 0) {
    throw new AppError('Sizes array with stock counts is required.', 400);
  }

  const product = await Product.findById(id);
  if (!product) {
    throw new AppError('Product not found.', 404);
  }

  product.sizes = sizes.map((s) => {
    const stock = Number(s.stock);
    if (Number.isNaN(stock) || stock < 0) {
      throw new AppError(`Invalid stock value for size ${s.size}`, 400);
    }
    return {
      size: String(s.size).trim().toUpperCase(),
      stock,
    };
  });

  await product.save();

  res.json({
    success: true,
    product,
  });
});

const deleteProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const product = await Product.findByIdAndDelete(id);
  if (!product) {
    throw new AppError('Product not found.', 404);
  }

  res.json({
    success: true,
    message: 'Product deleted successfully.',
  });
});

module.exports = {
  getProducts,
  getProductByIdOrSlug,
  createProduct,
  updateProduct,
  updateProductInventory,
  deleteProduct,
};
