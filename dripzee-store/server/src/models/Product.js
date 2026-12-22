const mongoose = require('mongoose');

const productImageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    alt: { type: String, default: 'DRIPZEE product image', trim: true },
    view: {
      type: String,
      enum: ['front', 'back', 'gallery'],
      default: 'gallery',
    },
    isPrimary: { type: Boolean, default: false },
  },
  { _id: false }
);

const productColorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    hex: { type: String, required: true, trim: true, default: '#050505' },
  },
  { _id: false }
);

const productSizeSchema = new mongoose.Schema(
  {
    size: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    stock: {
      type: Number,
      required: true,
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },
  },
  { _id: false }
);

const productSpecSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [120, 'Product name cannot exceed 120 characters'],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    sku: {
      type: String,
      trim: true,
      uppercase: true,
      unique: true,
      sparse: true,
    },
    collectionName: {
      type: String,
      trim: true,
      default: 'DROP 001',
    },
    drop: {
      type: String,
      trim: true,
      default: 'DROP 001',
    },
    category: {
      type: String,
      required: [true, 'Product category is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Product description is required'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    price: {
      type: Number,
      required: [true, 'Price in INR is required'],
      min: [0, 'Price must be zero or greater'],
    },
    discountPrice: {
      type: Number,
      default: null,
      min: [0, 'Discount price must be zero or greater'],
      validate: {
        validator: function validateDiscount(val) {
          if (val === null || val === undefined || val === 0) return true;
          return val < this.price;
        },
        message: 'Discount price must be less than regular price',
      },
    },
    currency: {
      type: String,
      default: 'INR',
      uppercase: true,
    },
    images: {
      type: [productImageSchema],
      default: [],
    },
    imageSlots: {
      frontRequired: { type: Boolean, default: true },
      backRequired: { type: Boolean, default: true },
      awaitingUploadNote: {
        type: String,
        trim: true,
        default: 'Upload front and back product mockups via Admin Dashboard.',
      },
    },
    colors: {
      type: [productColorSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one color option is required',
      },
    },
    sizes: {
      type: [productSizeSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one size option is required',
      },
    },
    specifications: {
      type: [productSpecSchema],
      default: [],
    },
    featured: {
      type: Boolean,
      default: false,
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

productSchema.pre('validate', function syncCollectionName(next) {
  if (this.collectionName && !this.drop) {
    this.drop = this.collectionName;
  } else if (this.drop && !this.collectionName) {
    this.collectionName = this.drop;
  }
  next();
});

productSchema.virtual('effectivePrice').get(function getEffectivePrice() {
  if (
    this.discountPrice !== null &&
    this.discountPrice !== undefined &&
    this.discountPrice > 0 &&
    this.discountPrice < this.price
  ) {
    return this.discountPrice;
  }
  return this.price;
});

productSchema.virtual('totalStock').get(function getTotalStock() {
  if (!Array.isArray(this.sizes)) return 0;
  return this.sizes.reduce((sum, s) => sum + (Number(s.stock) || 0), 0);
});

productSchema.virtual('inStock').get(function getInStock() {
  return this.totalStock > 0;
});

productSchema.index({
  title: 'text',
  description: 'text',
  category: 'text',
  collectionName: 'text',
  drop: 'text',
});

module.exports = mongoose.model('Product', productSchema);
