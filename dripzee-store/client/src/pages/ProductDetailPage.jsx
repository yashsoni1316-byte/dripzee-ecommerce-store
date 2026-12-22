import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api, { formatINR } from '../services/api';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useAuth } from '../context/AuthContext';
import { DZMonogram } from '../components/BrandMarks';

export default function ProductDetailPage() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { isAdmin } = useAuth();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [actionError, setActionError] = useState('');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadProduct() {
      setLoading(true);
      setError('');
      try {
        const { data } = await api.get(`/products/${idOrSlug}`);
        if (!active) return;
        const prod = data.product;
        setProduct(prod);
        setActiveImageIdx(0);
        const firstAvailable = prod.sizes?.find((s) => s.stock > 0);
        setSelectedSize(firstAvailable ? firstAvailable.size : '');
        setSelectedColor(prod.colors?.[0]?.name || '');
        setQuantity(1);
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Product not found.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadProduct();
    return () => {
      active = false;
    };
  }, [idOrSlug]);

  if (loading) {
    return (
      <div className="page-shell container section-pad">
        <div className="center-state">
          <div className="spinner" />
          <p className="eyebrow">Loading product details...</p>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="page-shell container section-pad">
        <div className="center-state">
          <p className="eyebrow">Not Found</p>
          <h1 className="font-display" style={{ fontSize: 44 }}>
            {error || 'Product Unavailable'}
          </h1>
          <Link to="/shop" className="btn btn-outline">
            Back to Catalogue
          </Link>
        </div>
      </div>
    );
  }

  const images = product.images || [];
  const mainImage = images[activeImageIdx] || images[0] || null;
  const selectedSizeEntry = product.sizes?.find((s) => s.size === selectedSize);
  const maxAvailableForSize = selectedSizeEntry ? selectedSizeEntry.stock : 0;
  const totalStock =
    product.totalStock ??
    (product.sizes || []).reduce((sum, s) => sum + (Number(s.stock) || 0), 0);
  const canPurchase =
    totalStock > 0 &&
    Boolean(selectedSize) &&
    maxAvailableForSize > 0 &&
    Boolean(selectedColor);

  const hasDiscount =
    product.discountPrice !== null &&
    product.discountPrice !== undefined &&
    Number(product.discountPrice) > 0 &&
    Number(product.discountPrice) < Number(product.price);
  const activePrice = hasDiscount ? Number(product.discountPrice) : Number(product.price);
  const discountPct = hasDiscount
    ? Math.round(((product.price - product.discountPrice) / product.price) * 100)
    : 0;

  const wishlisted = isWishlisted(product._id);

  const handleSizePick = (sizeObj) => {
    if (sizeObj.stock <= 0) return;
    setSelectedSize(sizeObj.size);
    setQuantity((prev) => Math.min(Math.max(1, prev), sizeObj.stock));
    setActionError('');
  };

  const handleAddToCart = async () => {
    if (!canPurchase) {
      setActionError('Please select an available size and colour.');
      return;
    }
    setActionError('');
    setAdding(true);
    try {
      await addToCart({
        product,
        size: selectedSize,
        color: selectedColor,
        quantity,
      });
    } catch (err) {
      setActionError(err.response?.data?.message || err.message);
    } finally {
      setAdding(false);
    }
  };

  const handleBuyNow = () => {
    if (!canPurchase) {
      setActionError('Please select an available size and colour.');
      return;
    }
    navigate('/checkout', {
      state: {
        directItems: [
          {
            productId: product._id,
            product,
            size: selectedSize,
            color: selectedColor,
            quantity,
            unitPrice: activePrice,
            lineTotal: activePrice * quantity,
          },
        ],
      },
    });
  };

  const viewLabel = (img, idx) => {
    if (img.view === 'front') return 'Front';
    if (img.view === 'back') return 'Back';
    return `View ${idx + 1}`;
  };

  return (
    <div className="page-shell container section-pad">
      <div style={{ marginBottom: 24, fontSize: 12, color: 'var(--text-muted)' }}>
        <Link to="/shop" style={{ textDecoration: 'underline' }}>
          Catalogue
        </Link>{' '}
        / <span>{product.collectionName || product.drop}</span> / <span>{product.title}</span>
      </div>

      <div className="pdp-grid">
        {/* Product Image Gallery */}
        <div className="pdp-gallery">
          <div className="pdp-thumbs">
            {images.length > 0 ? (
              images.map((img, idx) => (
                <button
                  key={`${img.url}-${idx}`}
                  type="button"
                  className={`pdp-thumb ${idx === activeImageIdx ? 'active' : ''}`}
                  onClick={() => setActiveImageIdx(idx)}
                  aria-label={`View ${viewLabel(img, idx)}`}
                >
                  <img
                    src={img.url}
                    alt={img.alt || `${product.title} ${viewLabel(img, idx)}`}
                  />
                  <span className="pdp-thumb-tag">{viewLabel(img, idx)}</span>
                </button>
              ))
            ) : (
              <>
                <div className="pdp-thumb active" style={{ display: 'grid', placeItems: 'center' }}>
                  <span style={{ fontSize: 10, letterSpacing: '0.12em', color: 'var(--text-silver)' }}>
                    FRONT
                  </span>
                </div>
                <div className="pdp-thumb" style={{ display: 'grid', placeItems: 'center' }}>
                  <span style={{ fontSize: 10, letterSpacing: '0.12em', color: 'var(--text-silver)' }}>
                    BACK
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="pdp-main-image">
            {mainImage ? (
              <img src={mainImage.url} alt={mainImage.alt || product.title} />
            ) : (
              <div className="upload-slot-frame" style={{ padding: 36 }}>
                <DZMonogram size={68} />
                <span className="eyebrow">{product.title}</span>
                <p className="upload-slot-caption" style={{ maxWidth: 320 }}>
                  {product.imageSlots?.awaitingUploadNote ||
                    'Product photography & mockups have not been uploaded yet. Upload Front View and Back View images in the Admin Dashboard.'}
                </p>
                {isAdmin && (
                  <Link to="/admin" className="btn btn-outline btn-sm" style={{ marginTop: 8 }}>
                    Upload Front &amp; Back Mockups
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Product Details & Selection */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <span className="badge">{product.collectionName || product.drop}</span>
            <span className="badge">{product.category}</span>
            {product.sku && <span className="badge">{product.sku}</span>}
            {totalStock > 0 ? (
              <span className="badge badge-success">
                In Stock ({totalStock} Total)
              </span>
            ) : (
              <span className="badge badge-danger">Out of Stock</span>
            )}
          </div>

          <div>
            <h1 className="font-display" style={{ fontSize: 'clamp(44px, 5vw, 68px)' }}>
              {product.title}
            </h1>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 8 }}>
              <span style={{ fontSize: 24, fontWeight: 700 }}>
                {formatINR(activePrice)}
              </span>
              {hasDiscount && (
                <>
                  <span
                    style={{
                      fontSize: 16,
                      color: 'var(--text-muted)',
                      textDecoration: 'line-through',
                    }}
                  >
                    {formatINR(product.price)}
                  </span>
                  <span className="badge badge-success">{discountPct}% OFF</span>
                </>
              )}
            </div>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
              Inclusive of taxes · Cash on Delivery (COD) available across India
            </p>
          </div>

          <p style={{ color: 'var(--text-silver)', fontSize: 14 }}>
            {product.description}
          </p>

          <div>
            <p className="form-label" style={{ marginBottom: 10 }}>
              Colour: <strong style={{ color: 'var(--text-primary)' }}>{selectedColor}</strong>
            </p>
            <div className="color-grid">
              {(product.colors || []).map((c) => (
                <button
                  key={c.name}
                  type="button"
                  className={`color-pill ${selectedColor === c.name ? 'selected' : ''}`}
                  onClick={() => setSelectedColor(c.name)}
                >
                  <span className="color-swatch" style={{ backgroundColor: c.hex }} />
                  <span>{c.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 10,
              }}
            >
              <span className="form-label">Select Size</span>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {selectedSizeEntry
                  ? `${selectedSizeEntry.stock} available in ${selectedSizeEntry.size}`
                  : 'Unavailable'}
              </span>
            </div>

            <div className="size-grid">
              {(product.sizes || []).map((s) => {
                const isOut = s.stock <= 0;
                const isSelected = selectedSize === s.size;
                return (
                  <button
                    key={s.size}
                    type="button"
                    disabled={isOut}
                    onClick={() => handleSizePick(s)}
                    className={`size-btn ${isSelected ? 'selected' : ''} ${
                      isOut ? 'out' : ''
                    }`}
                  >
                    {s.size}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span className="form-label">Quantity</span>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-elevated)',
              }}
            >
              <button
                type="button"
                className="btn btn-sm"
                style={{ padding: '10px 14px' }}
                disabled={!canPurchase || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
              >
                −
              </button>
              <span style={{ padding: '0 16px', fontWeight: 700 }}>{quantity}</span>
              <button
                type="button"
                className="btn btn-sm"
                style={{ padding: '10px 14px' }}
                disabled={!canPurchase || quantity >= maxAvailableForSize}
                onClick={() =>
                  setQuantity((q) => Math.min(maxAvailableForSize, q + 1))
                }
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>
          </div>

          {actionError && <div className="alert alert-error">{actionError}</div>}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 12,
              marginTop: 6,
            }}
          >
            <button
              type="button"
              className="btn btn-primary"
              disabled={!canPurchase || adding}
              onClick={handleAddToCart}
            >
              {totalStock <= 0
                ? 'Sold Out'
                : adding
                ? 'Adding...'
                : 'Add to Cart'}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              disabled={!canPurchase}
              onClick={handleBuyNow}
            >
              Buy Now
            </button>
          </div>

          <button
            type="button"
            className="btn btn-silver btn-full"
            onClick={() => toggleWishlist(product)}
          >
            {wishlisted ? '♥ Saved in Wishlist' : '♡ Save to Wishlist'}
          </button>

          {Array.isArray(product.specifications) && product.specifications.length > 0 && (
            <div
              style={{
                marginTop: 12,
                borderTop: '1px solid var(--border-subtle)',
                paddingTop: 20,
              }}
            >
              <p className="eyebrow" style={{ marginBottom: 12 }}>
                Product Specifications
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {product.specifications.map((spec, idx) => (
                  <div
                    key={`${spec.label}-${idx}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 16,
                      fontSize: 13,
                      paddingBottom: 8,
                      borderBottom: '1px solid rgba(192,192,192,0.1)',
                    }}
                  >
                    <span style={{ color: 'var(--text-muted)' }}>{spec.label}</span>
                    <span style={{ color: 'var(--text-primary)', textAlign: 'right' }}>
                      {spec.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
