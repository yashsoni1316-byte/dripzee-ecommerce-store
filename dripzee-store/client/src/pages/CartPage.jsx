import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { formatINR } from '../services/api';

export default function CartPage() {
  const { items, pricing, itemCount, updateCartItem, removeFromCart, clearCart } =
    useCart();
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleQty = async (item, nextQty) => {
    setError('');
    try {
      if (nextQty < 1) {
        await removeFromCart(item._id);
      } else {
        await updateCartItem(item._id, { quantity: nextQty });
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    }
  };

  const handleSizeChange = async (item, nextSize) => {
    setError('');
    try {
      await updateCartItem(item._id, { size: nextSize });
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    }
  };

  return (
    <div className="page-shell container section-pad">
      <div className="section-header">
        <div>
          <p className="eyebrow">Shopping Bag</p>
          <h1 className="section-title">Your Bag ({itemCount})</h1>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            className="btn btn-silver btn-sm"
            onClick={() => clearCart()}
          >
            Clear Bag
          </button>
        )}
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 20 }}>
          {error}
        </div>
      )}

      {items.length === 0 ? (
        <div className="center-state">
          <p className="eyebrow">Nothing In Your Bag</p>
          <h2 className="font-display" style={{ fontSize: 42 }}>
            Explore Drop 001
          </h2>
          <p style={{ color: 'var(--text-muted)', maxWidth: 440 }}>
            Add Higher Perspective, Reality Check, or Abstrakt to begin checkout.
          </p>
          <Link to="/shop" className="btn btn-primary">
            Shop Catalogue
          </Link>
        </div>
      ) : (
        <div className="two-col-layout">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {items.map((item) => {
              const product = item.product || {};
              const img =
                product.images?.find((i) => i.isPrimary)?.url ||
                product.images?.[0]?.url;
              const availableSizes = (product.sizes || []).filter(
                (s) => s.stock > 0
              );

              return (
                <div
                  key={item._id}
                  className="panel-card"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '110px 1fr',
                    gap: 20,
                    padding: 18,
                  }}
                >
                  <img
                    src={img}
                    alt={product.title}
                    style={{
                      width: 110,
                      height: 138,
                      objectFit: 'cover',
                      border: '1px solid var(--border-subtle)',
                    }}
                  />

                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 12,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <span className="eyebrow" style={{ fontSize: 10 }}>
                          {product.collectionName || product.drop} · {product.category}
                        </span>
                        <Link
                          to={`/product/${product.slug || product._id}`}
                          className="font-display"
                          style={{ display: 'block', fontSize: 28, marginTop: 2 }}
                        >
                          {product.title}
                        </Link>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          Colour: {item.color} · Unit: {formatINR(item.unitPrice)}
                        </span>
                      </div>
                      <strong style={{ fontSize: 17 }}>
                        {formatINR(item.lineTotal)}
                      </strong>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: 12,
                      }}
                    >
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                        <span style={{ color: 'var(--text-muted)' }}>Size:</span>
                        <select
                          className="form-select"
                          style={{ width: 'auto', padding: '7px 10px', fontSize: 12 }}
                          value={item.size}
                          onChange={(e) => handleSizeChange(item, e.target.value)}
                        >
                          {availableSizes.map((s) => (
                            <option key={s.size} value={s.size}>
                              {s.size} ({s.stock} left)
                            </option>
                          ))}
                        </select>
                      </label>

                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          border: '1px solid var(--border-subtle)',
                          background: 'var(--bg-primary)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleQty(item, item.quantity - 1)}
                          style={{
                            padding: '6px 12px',
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                          }}
                          aria-label="Decrease quantity"
                        >
                          −
                        </button>
                        <span style={{ padding: '0 10px', fontSize: 13 }}>
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQty(item, item.quantity + 1)}
                          style={{
                            padding: '6px 12px',
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                          }}
                          aria-label="Increase quantity"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        className="btn btn-silver btn-sm"
                        style={{ marginLeft: 'auto' }}
                        onClick={() => removeFromCart(item._id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <aside className="panel-card">
            <p className="eyebrow">Order Summary</p>
            <h2 className="font-display" style={{ fontSize: 34, margin: '8px 0 20px' }}>
              Bag Totals
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-silver)' }}>Subtotal</span>
                <span>{formatINR(pricing.subtotal)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-silver)' }}>Shipping</span>
                <span>
                  {pricing.shippingFee === 0 ? 'FREE' : formatINR(pricing.shippingFee)}
                </span>
              </div>
              <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {pricing.freeShippingThreshold > 0
                  ? `Free India shipping on orders of ${formatINR(
                      pricing.freeShippingThreshold
                    )} or more.`
                  : 'Standard India shipping applies.'}{' '}
                Final totals are verified server-side during checkout.
              </p>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  paddingTop: 14,
                  borderTop: '1px solid var(--border-subtle)',
                  fontSize: 18,
                  fontWeight: 700,
                }}
              >
                <span>Total</span>
                <span>{formatINR(pricing.total)}</span>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-full"
              style={{ marginTop: 24 }}
              onClick={() => navigate('/checkout')}
            >
              Proceed to Checkout (COD)
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
