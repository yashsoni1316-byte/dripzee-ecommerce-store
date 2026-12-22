const app = require('./app');
const connectDB = require('./config/db');
const env = require('./config/env');

async function startServer() {
  try {
    await connectDB();
    console.log('Connected to MongoDB');
    app.listen(env.port, () => {
      console.log(`DRIPZEE API server listening on port ${env.port} (${env.nodeEnv})`);
    });
  } catch (err) {
    console.error('Failed to start DRIPZEE server:', err.message);
    process.exit(1);
  }
}

startServer();
