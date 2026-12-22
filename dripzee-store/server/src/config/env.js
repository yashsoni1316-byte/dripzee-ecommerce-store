const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  port: Number(process.env.PORT) || 5001,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/dripzee_store',
  jwtSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'production'
      ? ''
      : 'dripzee_dev_only_secret_change_in_production'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  paymentMode: process.env.PAYMENT_MODE || 'sandbox_demo',
  paymentGatewayProvider: process.env.PAYMENT_GATEWAY_PROVIDER || 'razorpay_sandbox',
  paymentGatewayKeyId: process.env.PAYMENT_GATEWAY_KEY_ID || '',
  paymentGatewayKeySecret: process.env.PAYMENT_GATEWAY_KEY_SECRET || '',
};

if (env.nodeEnv === 'production' && !env.jwtSecret) {
  throw new Error('JWT_SECRET must be set in production environment');
}

module.exports = env;
