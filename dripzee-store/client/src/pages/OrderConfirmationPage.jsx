import React, { useEffect, useState } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import api, { formatINR } from '../services/api';

const TRACKING_STAGES = [
  'Placed',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

export default function OrderConfirmationPage() {
  const { id } = useParams();
  const location = useLocation();
  const justPlaced = Boolean(location.state?.justPlaced);

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadOrder() {
      try {
        const { data } = await api.get(`/orders/${id}`);
        if (active) setOrder(data.order);
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Unable to load order.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadOrder();
    return () => {
      active = false;
    };
  }, [id]);

  const handleCancelOrder = async () => {
    if (!window.confirm('Cancel this order? Reserved stock will be restored.')) return;
    setCancelling(true);
    setError('');
    try {
      const { data } = await api.patch(`/orders/${order._id}/cancel`);
      setOrder(data.order);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to cancel order.');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="page-shell container section-pad">
        <div className="center-state">
          <div className="spinner" />
          <p className="eyebrow">Loading order confirmation...</p>
        </div>
      </div>
    );
  }

  if (error && !order) {
    return (
      <div className="page-shell container section-pad">
        <div className="center-state">
          <p className="eyebrow">Order Unavailable</p>
          <p style={{ color: 'var(--text-muted)' }}>{error}</p>
          <Link to="/profile" className="btn btn-outline">
            View My Orders
          </Link>
        </div>
      </div>
    );
  }

  const stageIdx = TRACKING_STAGES.indexOf(order.status);
  const isCancelled = order.status === 'Cancelled';
  const canCancel = ['Placed', 'Confirmed'].includes(order.status);

  return (
    <div className="page-shell container section-pad">
      {justPlaced && (
        <div className="alert alert-success" style={{ marginBottom: 24 }}>
          Order placed! Your unique Order ID is <strong>{order.orderNumber}</strong>.
          Payment Method: <strong>{order.payment?.method}</strong> (Status:{' '}
          <strong>{order.payment?.status}</strong>).
        </div>
      )}

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 20 }}>
          {error}
        </div>
      )}

      <div className="section-header">
        <div>
          <p className="eyebrow">Order Record</p>
          <h1 className="section-title">{order.orderNumber}</h1>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <span
            className={`badge ${
              isCancelled
                ? 'badge-danger'
                : order.status === 'Delivered'
                ? 'badge-success'
                : 'badge-warning'
            }`}
          >
            {order.status}
          </span>
          {canCancel && (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              disabled={cancelling}
              onClick={handleCancelOrder}
            >
              {cancelling ? 'Cancelling...' : 'Cancel Order'}
            </button>
          )}
          <Link to="/profile" className="btn btn-outline btn-sm">
            All Orders
          </Link>
        </div>
      </div>

      <div className="panel-card" style={{ marginBottom: 28 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <p className="eyebrow">Live Delivery Progress</p>
          {order.tracking?.trackingReference && (
            <span className="badge">
              Tracking Ref: {order.tracking.trackingReference}
              {order.tracking.courierName ? ` (${order.tracking.courierName})` : ''}
            </span>
          )}
        </div>

        {isCancelled ? (
          <div className="alert alert-error" style={{ marginTop: 14 }}>
            This order has been marked as <strong>Cancelled</strong>.
          </div>
        ) : (
          <div
            className="tracking-steps"
            style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}
          >
            {TRACKING_STAGES.map((stage, idx) => {
              const reached = stageIdx >= idx;
              const current = stageIdx === idx;
              return (
                <div
                  key={stage}
                  className={`tracking-step ${reached ? 'reached' : ''} ${
                    current ? 'current' : ''
                  }`}
                >
                  <div style={{ fontSize: 10, opacity: 0.7 }}>0{idx + 1}</div>
                  <div>{stage}</div>
                </div>
              );
            })}
          </div>
        )}

        {order.tracking?.trackingUrl && (
          <p style={{ fontSize: 12, marginBottom: 14 }}>
            Courier Tracking Link:{' '}
            <a
              href={order.tracking.trackingUrl}
              target="_blank"
              rel="noreferrer"
              style={{ textDecoration: 'underline' }}
            >
              {order.tracking.trackingUrl}
            </a>
          </p>
        )}

        {Array.isArray(order.statusHistory) && order.statusHistory.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <p className="form-label" style={{ marginBottom: 10 }}>
              Status Timeline
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {order.statusHistory.map((entry, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 12,
                    fontSize: 12,
                    paddingBottom: 8,
                    borderBottom: '1px solid var(--border-subtle)',
                  }}
                >
                  <span>
                    <strong>{entry.status}</strong> — {entry.note}
                  </span>
                  <span style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                    {new Date(entry.updatedAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="two-col-layout">
        <div className="panel-card">
          <p className="eyebrow" style={{ marginBottom: 14 }}>
            Items Ordered
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {order.items.map((item, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 14,
                  paddingBottom: 12,
                  borderBottom: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', gap: 12 }}>
                  {item.image && (
                    <img
                      src={item.image}
                      alt={item.title}
                      style={{
                        width: 58,
                        height: 72,
                        objectFit: 'cover',
                        border: '1px solid var(--border-subtle)',
                      }}
                    />
                  )}
                  <div>
                    <strong>{item.title}</strong>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Size {item.size} · {item.color} · Qty {item.quantity}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-silver)' }}>
                      {formatINR(item.unitPrice)} each
                    </div>
                  </div>
                </div>
                <strong>{formatINR(item.lineTotal)}</strong>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="panel-card">
            <p className="eyebrow" style={{ marginBottom: 12 }}>
              Shipping Destination
            </p>
            <p style={{ fontWeight: 700 }}>{order.shippingAddress?.fullName}</p>
            <p style={{ fontSize: 13, color: 'var(--text-silver)' }}>
              {order.shippingAddress?.addressLine1}
            </p>
            {order.shippingAddress?.addressLine2 && (
              <p style={{ fontSize: 13, color: 'var(--text-silver)' }}>
                {order.shippingAddress.addressLine2}
              </p>
            )}
            <p style={{ fontSize: 13, color: 'var(--text-silver)' }}>
              {order.shippingAddress?.city}, {order.shippingAddress?.state} —{' '}
              {order.shippingAddress?.pinCode}
            </p>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>
              +91 {order.shippingAddress?.phone} · {order.shippingAddress?.email}
            </p>
          </div>

          <div className="panel-card">
            <p className="eyebrow" style={{ marginBottom: 12 }}>
              Payment & Totals
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Method</span>
                <span>{order.payment?.method}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Payment Status</span>
                <span
                  className={`badge ${
                    order.payment?.status === 'Paid' ? 'badge-success' : 'badge-warning'
                  }`}
                >
                  {order.payment?.status}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Reference</span>
                <code>{order.payment?.transactionId}</code>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  paddingTop: 10,
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                <span>Subtotal</span>
                <span>{formatINR(order.pricing?.subtotal)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Shipping</span>
                <span>
                  {order.pricing?.shippingFee === 0
                    ? 'FREE'
                    : formatINR(order.pricing?.shippingFee)}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 17,
                  fontWeight: 700,
                }}
              >
                <span>Total</span>
                <span>{formatINR(order.pricing?.total)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
