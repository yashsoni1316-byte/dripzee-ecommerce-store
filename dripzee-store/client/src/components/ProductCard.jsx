import React from 'react';
import { Link } from 'react-router-dom';
import { formatINR } from '../services/api';
import { useWishlist } from '../context/WishlistContext';
import { DZMonogram } from './BrandMarks';

export default function ProductCard({ product }) {
  const { isWishlisted, toggleWishlist } = useWishlist();
  const wishlisted = isWishlisted(product._id);

  const images = product.images || [];
  const frontImage =
    images.find((img) => img.view === 'front') ||
    images.find((img) => img.isPrimary) ||
    images[0];
  const backImage =
    images.find((img) => img.view === 'back') ||
    images.find((img) => img.url !== frontImage?.url);

  const totalStock =
    product.totalStock ??
    (product.sizes || []).reduce((sum, s) => sum + (Number(s.stock) || 0), 0);
  const availableSizes = (product.sizes || [])
    .filter((s) => s.stock > 0)
    .map((s) => s.size);

  const hasDiscount =
    product.discountPrice !== null &&
    product.discountPrice !== undefined &&
    Number(product.discountPrice) > 0 &&
    Number(product.discountPrice) < Number(product.price);
  const activePrice = hasDiscount ? product.discountPrice : product.price;

  const handleWishlistClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    await toggleWishlist(product);
  };

  return (
    <Link to={`/product/${product.slug || product._id}`} className="product-card">
      <div className="product-card-media">
        {frontImage ? (
          <>
            <img
              src={frontImage.url}
              alt={frontImage.alt || `${product.title} front view`}
              className="primary-img"
              loading="lazy"
            />
            {backImage && (
              <img
                src={backImage.url}
                alt={backImage.alt || `${product.title} back view`}
                className="hover-img"
                loading="lazy"
              />
            )}
          </>
        ) : (
          <div className="upload-slot-frame">
            <DZMonogram size={46} />
            <span className="eyebrow" style={{ fontSize: 10 }}>
              {product.title}
            </span>
            <p className="upload-slot-caption">
              Image Upload Slot — Upload Front &amp; Back Mockups via Admin
            </p>
          </div>
        )}

        <div className="product-card-badges">
          <span className="badge">
            {product.collectionName || product.drop || 'DROP 001'}
          </span>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', pointerEvents: 'auto' }}>
            {totalStock <= 0 && <span className="badge badge-danger">Sold Out</span>}
            <button
              type="button"
              onClick={handleWishlistClick}
              aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
              className={`wishlist-icon-btn ${wishlisted ? 'active' : ''}`}
              title={wishlisted ? 'Saved to Wishlist' : 'Save to Wishlist'}
            >
              {wishlisted ? '♥' : '♡'}
            </button>
          </div>
        </div>
      </div>

      <div className="product-card-body">
        <div className="product-card-meta">
          <span>{product.category}</span>
          <span>{availableSizes.length ? availableSizes.join(' · ') : 'Out of stock'}</span>
        </div>

        <h3 className="product-card-title">{product.title}</h3>

        <p
          style={{
            fontSize: 12,
            color: 'var(--text-muted)',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {product.description}
        </p>

        <div className="product-card-footer">
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span className="product-price">{formatINR(activePrice)}</span>
            {hasDiscount && (
              <span
                style={{
                  fontSize: 12,
                  color: 'var(--text-muted)',
                  textDecoration: 'line-through',
                }}
              >
                {formatINR(product.price)}
              </span>
            )}
          </div>
          <span className="eyebrow" style={{ fontSize: 10 }}>
            View Piece →
          </span>
        </div>
      </div>
    </Link>
  );
}
