import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { formatINR } from '../services/api';
import { useAuth } from '../context/AuthContext';

const TRACKING_STAGES = [
  'Placed',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

export default function TrackOrderPage() {
  const { isAuthenticated } = useAuth();
  const [orderNumber, setOrderNumber] = useState('');
  const [order, setOrder] = useState(null);
  const [myOrders, setMyOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAuthenticated) return;
    api
      .get('/orders/my-orders')
      .then(({ data }) => setMyOrders(data.orders || []))
      .catch(() => {});
  }, [isAuthenticated]);

  const handleTrack = async (e) => {
    e.preventDefault();
    if (!orderNumber.trim()) return;
    setError('');
    setLoading(true);
    setOrder(null);
    try {
      const { data } = await api.get(
        `/orders/track/${encodeURIComponent(orderNumber.trim())}`
      );
      setOrder(data.order);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to locate an order with that ID.'
      );
    } finally {
      setLoading(false);
    }
  };

  const stageIdx = order ? TRACKING_STAGES.indexOf(order.status) : -1;

  return (
    <div className="page-shell container section-pad">
      <div className="section-header">
        <div>
          <p className="eyebrow">India Dispatch Status</p>
          <h1 className="section-title">Track Your Order</h1>
        </div>
      </div>

      {!isAuthenticated ? (
        <div className="center-state">
          <p className="eyebrow">Customer Authentication Required</p>
          <p style={{ color: 'var(--text-muted)', maxWidth: 460 }}>
            Sign in to securely look up and track your DRIPZEE orders.
          </p>
          <Link to="/login" state={{ from: '/track-order' }} className="btn btn-primary">
            Sign In to Track Orders
          </Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          <form
            onSubmit={handleTrack}
            className="panel-card"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
              alignItems: 'flex-end',
            }}
          >
            <div className="form-group" style={{ flex: 1, minWidth: 240 }}>
              <label className="form-label" htmlFor="track-order-id">
                Enter Unique Order ID
              </label>
              <input
                id="track-order-id"
                type="text"
                required
                className="form-input"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="e.g. DZ-2026-A1B2C3"
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Searching...' : 'Track Status'}
            </button>
          </form>

          {error && <div className="alert alert-error">{error}</div>}

          {order && (
            <div className="panel-card">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <div>
                  <span className="eyebrow">Order Found</span>
                  <h2 className="font-display" style={{ fontSize: 38 }}>
                    {order.orderNumber}
                  </h2>
                  {order.tracking?.trackingReference && (
                    <span className="badge">
                      Tracking Ref: {order.tracking.trackingReference}
                    </span>
                  )}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span className="badge badge-warning">{order.status}</span>
                  <div style={{ fontWeight: 700, marginTop: 6 }}>
                    {formatINR(order.pricing?.total)} ({order.payment?.method} ·{' '}
                    {order.payment?.status})
                  </div>
                </div>
              </div>

              {order.status === 'Cancelled' ? (
                <div className="alert alert-error" style={{ marginTop: 16 }}>
                  This order was cancelled.
                </div>
              ) : (
                <div
                  className="tracking-steps"
                  style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}
                >
                  {TRACKING_STAGES.map((stage, idx) => (
                    <div
                      key={stage}
                      className={`tracking-step ${stageIdx >= idx ? 'reached' : ''} ${
                        stageIdx === idx ? 'current' : ''
                      }`}
                    >
                      <div style={{ fontSize: 10, opacity: 0.7 }}>0{idx + 1}</div>
                      <div>{stage}</div>
                    </div>
                  ))}
                </div>
              )}

              <Link to={`/orders/${order._id}`} className="btn btn-outline btn-sm">
                Open Full Order Receipt →
              </Link>
            </div>
          )}

          {myOrders.length > 0 && (
            <div>
              <p className="eyebrow" style={{ marginBottom: 14 }}>
                Your Recent Orders
              </p>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Date</th>
                      <th>Total</th>
                      <th>Payment</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myOrders.map((o) => (
                      <tr key={o._id}>
                        <td>
                          <strong>{o.orderNumber}</strong>
                        </td>
                        <td>{new Date(o.createdAt).toLocaleDateString()}</td>
                        <td>{formatINR(o.pricing?.total)}</td>
                        <td>
                          <span className="badge">
                            {o.payment?.method} · {o.payment?.status}
                          </span>
                        </td>
                        <td>
                          <span className="badge">{o.status}</span>
                        </td>
                        <td>
                          <Link
                            to={`/orders/${o._id}`}
                            className="btn btn-silver btn-sm"
                          >
                            View Status
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
