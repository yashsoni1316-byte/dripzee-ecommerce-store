const Newsletter = require('../models/Newsletter');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const subscribeNewsletter = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email || !/^\S+@\S+\.\S+$/.test(String(email).trim())) {
    throw new AppError('Please enter a valid email address.', 400);
  }

  const normalized = String(email).trim().toLowerCase();
  const existing = await Newsletter.findOne({ email: normalized });
  if (existing) {
    return res.json({
      success: true,
      message: 'You are already on the DRIPZEE Drop 001 dispatch list.',
    });
  }

  await Newsletter.create({ email: normalized });

  res.status(201).json({
    success: true,
    message: 'Welcome to DRIPZEE. You are subscribed for future drops.',
  });
});

module.exports = {
  subscribeNewsletter,
};
