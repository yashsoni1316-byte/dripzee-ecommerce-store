const jwt = require('jsonwebtoken');
const User = require('../models/User');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

function sanitizeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone || '',
    defaultShippingAddress: user.defaultShippingAddress || {},
    createdAt: user.createdAt,
  };
}

const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;

  if (!name || !email || !password) {
    throw new AppError('Name, email, and password are required.', 400);
  }
  if (String(password).length < 6) {
    throw new AppError('Password must be at least 6 characters long.', 400);
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    password: String(password),
    phone: phone ? String(phone).trim() : '',
    role: 'customer',
  });

  const token = signToken(user);

  res.status(201).json({
    success: true,
    token,
    user: sanitizeUser(user),
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new AppError('Email and password are required.', 400);
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user || !(await user.comparePassword(String(password)))) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = signToken(user);

  res.json({
    success: true,
    token,
    user: sanitizeUser(user),
  });
});

const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    user: sanitizeUser(req.user),
  });
});

const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, defaultShippingAddress } = req.body;
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  if (name !== undefined) {
    if (String(name).trim().length < 2) {
      throw new AppError('Name must be at least 2 characters.', 400);
    }
    user.name = String(name).trim();
  }
  if (phone !== undefined) {
    user.phone = String(phone).trim();
  }
  if (defaultShippingAddress && typeof defaultShippingAddress === 'object') {
    user.defaultShippingAddress = {
      fullName: String(defaultShippingAddress.fullName || user.name).trim(),
      phone: String(defaultShippingAddress.phone || user.phone || '').trim(),
      addressLine1: String(
        defaultShippingAddress.addressLine1 || defaultShippingAddress.address || ''
      ).trim(),
      addressLine2: String(defaultShippingAddress.addressLine2 || '').trim(),
      city: String(defaultShippingAddress.city || '').trim(),
      state: String(defaultShippingAddress.state || '').trim(),
      pinCode: String(defaultShippingAddress.pinCode || '').trim(),
    };
  }

  await user.save();

  res.json({
    success: true,
    user: sanitizeUser(user),
  });
});

const logout = asyncHandler(async (_req, res) => {
  res.json({
    success: true,
    message: 'Logged out successfully.',
  });
});

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
  logout,
};
