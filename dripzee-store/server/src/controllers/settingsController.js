const StoreSettings = require('../models/StoreSettings');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const getSettings = asyncHandler(async (_req, res) => {
  const settings = await StoreSettings.getSettings();
  res.json({
    success: true,
    settings,
  });
});

const updateSettings = asyncHandler(async (req, res) => {
  const { shippingCharge, freeShippingThreshold, codEnabled, onlineGatewayEnabled } =
    req.body;

  const settings = await StoreSettings.getSettings();

  if (shippingCharge !== undefined) {
    const val = Number(shippingCharge);
    if (Number.isNaN(val) || val < 0) {
      throw new AppError('Shipping charge must be 0 or greater.', 400);
    }
    settings.shippingCharge = val;
  }

  if (freeShippingThreshold !== undefined) {
    const val = Number(freeShippingThreshold);
    if (Number.isNaN(val) || val < 0) {
      throw new AppError('Free-shipping threshold must be 0 or greater.', 400);
    }
    settings.freeShippingThreshold = val;
  }

  if (codEnabled !== undefined) {
    settings.codEnabled = Boolean(codEnabled);
  }

  if (onlineGatewayEnabled !== undefined) {
    settings.onlineGatewayEnabled = Boolean(onlineGatewayEnabled);
  }

  await settings.save();

  res.json({
    success: true,
    settings,
  });
});

module.exports = {
  getSettings,
  updateSettings,
};
