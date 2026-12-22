const mongoose = require('mongoose');

const storeSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true,
    },
    market: {
      type: String,
      default: 'India',
    },
    currency: {
      type: String,
      default: 'INR',
      uppercase: true,
    },
    shippingCharge: {
      type: Number,
      default: 149,
      min: [0, 'Shipping charge cannot be negative'],
    },
    freeShippingThreshold: {
      type: Number,
      default: 2999,
      min: [0, 'Free shipping threshold cannot be negative'],
    },
    codEnabled: {
      type: Boolean,
      default: true,
    },
    onlineGatewayEnabled: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

storeSettingsSchema.statics.getSettings = async function getSettings() {
  let settings = await this.findOne({ key: 'default' });
  if (!settings) {
    settings = await this.create({ key: 'default' });
  }
  return settings;
};

module.exports = mongoose.model('StoreSettings', storeSettingsSchema);
