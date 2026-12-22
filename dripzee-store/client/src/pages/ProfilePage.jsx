import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api, { formatINR } from '../services/api';

export default function ProfilePage() {
  const { user, updateProfile, isAdmin } = useAuth();
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);

  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    addressLine1: user?.defaultShippingAddress?.addressLine1 || '',
    addressLine2: user?.defaultShippingAddress?.addressLine2 || '',
    city: user?.defaultShippingAddress?.city || '',
    state: user?.defaultShippingAddress?.state || '',
    pinCode: user?.defaultShippingAddress?.pinCode || '',
  });
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadOrders() {
      try {
        const { data } = await api.get('/orders/my-orders');
        if (active) setOrders(data.orders || []);
      } catch {
        if (active) setOrders([]);
      } finally {
        if (active) setOrdersLoading(false);
      }
    }
    loadOrders();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    setSaving(true);
    try {
      await updateProfile({
        name: form.name,
        phone: form.phone,
        defaultShippingAddress: {
          fullName: form.name,
          phone: form.phone,
          addressLine1: form.addressLine1,
          addressLine2: form.addressLine2,
          city: form.city,
          state: form.state,
          pinCode: form.pinCode,
        },
      });
      setMsg({ type: 'success', text: 'Profile and default Indian shipping address saved.' });
    } catch (err) {
      setMsg({
        type: 'error',
        text: err.response?.data?.message || 'Unable to update profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-shell container section-pad">
      <div className="section-header">
        <div>
          <p className="eyebrow">Customer Account</p>
          <h1 className="section-title">{user?.name}</h1>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <span className="badge">{user?.role}</span>
          {isAdmin && (
            <Link to="/admin" className="btn btn-primary btn-sm">
              Open Admin Dashboard
            </Link>
          )}
        </div>
      </div>

      <div className="two-col-layout">
        <section>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 className="font-display" style={{ fontSize: 34 }}>
              Order History
            </h2>
            <Link to="/track-order" className="btn btn-silver btn-sm">
              Track By Order ID
            </Link>
          </div>

          {ordersLoading ? (
            <div className="center-state">
              <div className="spinner" />
              <p className="eyebrow">Loading your orders...</p>
            </div>
          ) : orders.length === 0 ? (
            <div className="center-state">
              <p className="eyebrow">No Orders Yet</p>
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                Once you place an order, its tracking status and history will appear here.
              </p>
              <Link to="/shop" className="btn btn-outline btn-sm">
                Browse Drop 001
              </Link>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {orders.map((order) => (
                <div key={order._id} className="panel-card" style={{ padding: 20 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 10,
                      paddingBottom: 12,
                      borderBottom: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div>
                      <span className="eyebrow" style={{ fontSize: 10 }}>
                        Order ID
                      </span>
                      <div className="font-display" style={{ fontSize: 26 }}>
                        {order.orderNumber}
                      </div>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {new Date(order.createdAt).toLocaleString()}
                      </span>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <span
                        className={`badge ${
                          order.status === 'Delivered'
                            ? 'badge-success'
                            : order.status === 'Cancelled'
                            ? 'badge-danger'
                            : 'badge-warning'
                        }`}
                      >
                        {order.status}
                      </span>
                      <div style={{ fontWeight: 700, marginTop: 8 }}>
                        {formatINR(order.pricing?.total)}
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {order.items.map((item, idx) => (
                      <div
                        key={`${order._id}-${idx}`}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: 13,
                          color: 'var(--text-silver)',
                        }}
                      >
                        <span>
                          {item.title} ({item.size}, {item.color}) × {item.quantity}
                        </span>
                        <span>{formatINR(item.lineTotal)}</span>
                      </div>
                    ))}
                  </div>

                  <div
                    style={{
                      marginTop: 14,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10,
                    }}
                  >
                    <span className="badge">
                      {order.payment?.method} · Payment: {order.payment?.status}
                    </span>
                    <Link
                      to={`/orders/${order._id}`}
                      className="btn btn-outline btn-sm"
                    >
                      Track & Details →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <aside className="panel-card">
          <p className="eyebrow">Details & Saved Address</p>
          <h2 className="font-display" style={{ fontSize: 34, margin: '6px 0 18px' }}>
            Profile Settings
          </h2>

          {msg.text && (
            <div
              className={`alert ${
                msg.type === 'success' ? 'alert-success' : 'alert-error'
              }`}
              style={{ marginBottom: 16 }}
            >
              {msg.text}
            </div>
          )}

          <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-group">
              <label className="form-label">Email (Account ID)</label>
              <input type="email" disabled className="form-input" value={user?.email || ''} />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prof-name">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                className="form-input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prof-phone">
                Indian Mobile Number
              </label>
              <input
                id="prof-phone"
                type="tel"
                maxLength={10}
                className="form-input"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prof-addr1">
                Address Line 1
              </label>
              <input
                id="prof-addr1"
                type="text"
                className="form-input"
                value={form.addressLine1}
                onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prof-addr2">
                Address Line 2 (Optional)
              </label>
              <input
                id="prof-addr2"
                type="text"
                className="form-input"
                value={form.addressLine2}
                onChange={(e) => setForm({ ...form, addressLine2: e.target.value })}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="prof-city">
                  City
                </label>
                <input
                  id="prof-city"
                  type="text"
                  className="form-input"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="prof-state">
                  State
                </label>
                <input
                  id="prof-state"
                  type="text"
                  className="form-input"
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prof-pin">
                PIN Code
              </label>
              <input
                id="prof-pin"
                type="text"
                maxLength={6}
                className="form-input"
                value={form.pinCode}
                onChange={(e) => setForm({ ...form, pinCode: e.target.value })}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-full" disabled={saving}>
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
