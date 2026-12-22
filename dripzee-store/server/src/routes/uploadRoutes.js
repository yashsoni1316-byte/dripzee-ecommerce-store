const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { protect, authorize } = require('../middleware/auth');
const AppError = require('../utils/AppError');

const uploadDir = path.resolve(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
    const unique = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
    cb(null, unique);
  },
});

const allowedMime = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/svg+xml',
]);

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 6 },
  fileFilter: (_req, file, cb) => {
    if (!allowedMime.has(file.mimetype)) {
      return cb(
        new AppError('Only JPG, PNG, WEBP, and SVG product images are allowed.', 400)
      );
    }
    cb(null, true);
  },
});

const router = express.Router();

router.post(
  '/',
  protect,
  authorize('admin'),
  upload.array('images', 6),
  (req, res) => {
    const files = req.files || [];
    if (files.length === 0) {
      throw new AppError('No image files uploaded.', 400);
    }

    const urls = files.map((file) => `/uploads/${file.filename}`);
    res.status(201).json({
      success: true,
      urls,
    });
  }
);

module.exports = router;
