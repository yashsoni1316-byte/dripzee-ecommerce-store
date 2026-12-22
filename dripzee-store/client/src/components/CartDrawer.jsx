import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { formatINR } from '../services/api';

export default function CartDrawer() {
  const {
    items,
    pricing,
    itemCount,
    drawerOpen,
    setDrawerOpen,
    updateCartItem,
    removeFromCart,
  } = useCart();
  const [error, setError] = useState('');
  const navigate = useNavigate();

  if (!drawerOpen) return null;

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
    <div
      className="drawer-backdrop"
      onClick={() => setDrawerOpen(false)}
      role="presentation"
    >
      <aside
        className="drawer-panel"
        onClick={(e) => e.stopPropagation()}
        aria-label="Shopping Bag"
      >
        <div className="drawer-header">
          <div>
            <p className="eyebrow">Your Bag</p>
            <h2 className="font-display" style={{ fontSize: 32 }}>
              {itemCount} {itemCount === 1 ? 'Item' : 'Items'}
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-silver btn-sm"
            onClick={() => setDrawerOpen(false)}
          >
            Close
          </button>
        </div>

        <div className="drawer-body">
          {error && <div className="alert alert-error">{error}</div>}

          {items.length === 0 ? (
            <div className="center-state" style={{ padding: 36 }}>
              <p className="eyebrow">Bag Empty</p>
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                Explore Drop 001 to add pieces to your bag.
              </p>
              <Link
                to="/shop"
                className="btn btn-primary btn-sm"
                onClick={() => setDrawerOpen(false)}
              >
                Shop Drop 001
              </Link>
            </div>
          ) : (
            items.map((item) => {
              const product = item.product || {};
              const img =
                product.images?.find((i) => i.isPrimary)?.url ||
                product.images?.[0]?.url;
              const availableSizes = (product.sizes || []).filter((s) => s.stock > 0);

              return (
                <div
                  key={item._id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '76px 1fr',
                    gap: 14,
                    paddingBottom: 16,
                    borderBottom: '1px solid var(--border-subtle)',
                  }}
                >
                  <img
                    src={img}
                    alt={product.title}
                    style={{
                      width: 76,
                      height: 96,
                      objectFit: 'cover',
                      border: '1px solid var(--border-subtle)',
                    }}
                  />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <Link
                        to={`/product/${product.slug || product._id}`}
                        onClick={() => setDrawerOpen(false)}
                        className="font-display"
                        style={{ fontSize: 22 }}
                      >
                        {product.title}
                      </Link>
                      <span style={{ fontSize: 13, fontWeight: 700 }}>
                        {formatINR(item.lineTotal)}
                      </span>
                    </div>

                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      Color: {item.color}
                    </span>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                        marginTop: 4,
                      }}
                    >
                      <select
                        aria-label={`Size for ${product.title}`}
                        className="form-select"
                        style={{ width: 'auto', padding: '5px 8px', fontSize: 11 }}
                        value={item.size}
                        onChange={(e) => handleSizeChange(item, e.target.value)}
                      >
                        {availableSizes.map((s) => (
                          <option key={s.size} value={s.size}>
                            Size {s.size}
                          </option>
                        ))}
                      </select>

                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleQty(item, item.quantity - 1)}
                          style={{
                            padding: '4px 10px',
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                          }}
                          aria-label="Decrease quantity"
                        >
                          −
                        </button>
                        <span style={{ padding: '0 8px', fontSize: 12 }}>
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQty(item, item.quantity + 1)}
                          style={{
                            padding: '4px 10px',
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
                        onClick={() => removeFromCart(item._id)}
                        style={{
                          marginLeft: 'auto',
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-muted)',
                          fontSize: 11,
                          textDecoration: 'underline',
                          cursor: 'pointer',
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="drawer-footer">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 13,
                color: 'var(--text-silver)',
              }}
            >
              <span>Subtotal</span>
              <span>{formatINR(pricing.subtotal)}</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 13,
                color: 'var(--text-muted)',
              }}
            >
              <span>Estimated Shipping</span>
              <span>
                {pricing.shippingFee === 0 ? 'FREE' : formatINR(pricing.shippingFee)}
              </span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 15,
                fontWeight: 700,
                paddingTop: 8,
                borderTop: '1px solid var(--border-subtle)',
              }}
            >
              <span>Total</span>
              <span>{formatINR(pricing.total)}</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 6 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/cart');
                }}
              >
                View Bag
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/checkout');
                }}
              >
                Checkout
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
