const crypto = require('crypto');
const env = require('../config/env');
const AppError = require('./AppError');

/**
 * Payment service with Cash on Delivery (COD) as the primary Indian payment method.
 * Keeps an extensible structure for future online gateway integration (e.g. Razorpay/UPI).
 */
function getPaymentConfig(settings = null) {
  const hasGatewayCredentials = Boolean(
    env.paymentGatewayKeyId && env.paymentGatewayKeySecret
  );
  const onlineEnabled = Boolean(settings?.onlineGatewayEnabled && hasGatewayCredentials);

  const supportedMethods = [
    {
      id: 'COD',
      label: 'Cash on Delivery (COD)',
      description:
        'Primary payment method. Pay in cash or UPI upon delivery. Payment status remains Pending until collected.',
      isPrimary: true,
      enabled: settings ? settings.codEnabled !== false : true,
    },
  ];

  // Extensible structure for future online payment gateway integration
  supportedMethods.push({
    id: 'ONLINE_SANDBOX',
    label: 'Online Payment (Future Gateway / Sandbox)',
    description: onlineEnabled
      ? 'Configured gateway test mode.'
      : 'Gateway integration ready — disabled until live/sandbox merchant credentials are configured.',
    isPrimary: false,
    enabled: onlineEnabled,
    isFutureIntegration: !onlineEnabled,
  });

  return {
    market: 'India',
    currency: 'INR',
    primaryMethod: 'COD',
    mode: env.paymentMode,
    provider: env.paymentGatewayProvider,
    liveChargesEnabled: false,
    hasGatewayCredentials,
    supportedMethods,
  };
}

async function createSandboxIntent({ amount, currency = 'INR', method, userId }) {
  if (method !== 'ONLINE_SANDBOX') {
    throw new AppError('Payment intent is only used for online gateway methods.', 400);
  }
  const intentId = `sbx_intent_${crypto.randomBytes(8).toString('hex')}`;
  return {
    intentId,
    amount,
    currency,
    method,
    provider: env.paymentGatewayProvider,
    mode: 'sandbox_demo',
    userId: String(userId),
  };
}

async function processOrderPayment({ method = 'COD', sandboxToken, settings = null }) {
  if (method === 'COD') {
    if (settings && settings.codEnabled === false) {
      throw new AppError('Cash on Delivery is currently disabled.', 400);
    }
    return {
      method: 'COD',
      provider: 'cod',
      mode: 'cod',
      // Always Pending on order placement until delivered and collected
      status: 'Pending',
      transactionId: `COD-${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
      paidAt: null,
    };
  }

  if (method === 'ONLINE_SANDBOX') {
    const hasGatewayCredentials = Boolean(
      env.paymentGatewayKeyId && env.paymentGatewayKeySecret
    );
    if (!settings?.onlineGatewayEnabled || !hasGatewayCredentials) {
      throw new AppError(
        'Online payment gateway is not enabled yet. Please select Cash on Delivery (COD).',
        400
      );
    }
    if (!sandboxToken || !String(sandboxToken).startsWith('sbx_')) {
      throw new AppError('Gateway authorization token missing.', 400);
    }
    return {
      method: 'ONLINE_SANDBOX',
      provider: env.paymentGatewayProvider,
      mode: 'sandbox_demo',
      status: 'Pending',
      transactionId: `SBX-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
      paidAt: null,
    };
  }

  throw new AppError('Unsupported payment method. Use Cash on Delivery (COD).', 400);
}

module.exports = {
  getPaymentConfig,
  createSandboxIntent,
  processOrderPayment,
};
