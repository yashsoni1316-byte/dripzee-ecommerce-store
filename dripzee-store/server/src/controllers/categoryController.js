const Category = require('../models/Category');
const Product = require('../models/Product');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

function toSlug(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const getCategories = asyncHandler(async (req, res) => {
  const includeInactive =
    req.user && req.user.role === 'admin' && req.query.includeInactive === 'true';
  const filter = includeInactive ? {} : { active: true };
  const categories = await Category.find(filter).sort({ sortOrder: 1, name: 1 });

  res.json({
    success: true,
    count: categories.length,
    categories,
  });
});

const createCategory = asyncHandler(async (req, res) => {
  const { name, description, sortOrder, active } = req.body;
  if (!name || !String(name).trim()) {
    throw new AppError('Category name is required.', 400);
  }

  const trimmed = String(name).trim();
  const slug = toSlug(trimmed);
  const exists = await Category.findOne({
    $or: [{ slug }, { name: new RegExp(`^${trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }],
  });
  if (exists) {
    throw new AppError('A category with this name already exists.', 409);
  }

  const category = await Category.create({
    name: trimmed,
    slug,
    description: description ? String(description).trim() : '',
    sortOrder: Number(sortOrder) || 0,
    active: active === undefined ? true : Boolean(active),
  });

  res.status(201).json({
    success: true,
    category,
  });
});

const updateCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const category = await Category.findById(id);
  if (!category) {
    throw new AppError('Category not found.', 404);
  }

  const oldName = category.name;

  if (req.body.name !== undefined && String(req.body.name).trim()) {
    category.name = String(req.body.name).trim();
    category.slug = toSlug(category.name);
  }
  if (req.body.description !== undefined) {
    category.description = String(req.body.description).trim();
  }
  if (req.body.sortOrder !== undefined) {
    category.sortOrder = Number(req.body.sortOrder) || 0;
  }
  if (req.body.active !== undefined) {
    category.active = Boolean(req.body.active);
  }

  await category.save();

  if (oldName !== category.name) {
    await Product.updateMany(
      { category: oldName },
      { $set: { category: category.name } }
    );
  }

  res.json({
    success: true,
    category,
  });
});

const deleteCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const category = await Category.findById(id);
  if (!category) {
    throw new AppError('Category not found.', 404);
  }

  const assignedCount = await Product.countDocuments({ category: category.name });
  if (assignedCount > 0) {
    throw new AppError(
      `Cannot delete "${category.name}" while ${assignedCount} product(s) are assigned to it.`,
      400
    );
  }

  await category.deleteOne();
  res.json({
    success: true,
    message: 'Category deleted.',
  });
});

module.exports = {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
