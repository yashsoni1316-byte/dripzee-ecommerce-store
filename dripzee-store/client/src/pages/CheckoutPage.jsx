import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import api, { formatINR } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

function validateCheckoutFields(shipping) {
  const errors = {};
  if (!shipping.fullName.trim()) errors.fullName = 'Customer full name is required.';
  if (!shipping.email.trim()) {
    errors.email = 'Email address is required.';
  } else if (!/^\S+@\S+\.\S+$/.test(shipping.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }

  const phoneDigits = shipping.phone.replace(/[\s\-]/g, '');
  if (!phoneDigits) {
    errors.phone = 'Indian mobile number is required.';
  } else if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
    errors.phone = 'Enter a valid 10-digit Indian mobile number (starting with 6–9).';
  }

  if (!shipping.addressLine1.trim()) {
    errors.addressLine1 = 'Address Line 1 is required.';
  }
  if (!shipping.city.trim()) errors.city = 'City is required.';
  if (!shipping.state.trim()) errors.state = 'State is required.';

  const pinDigits = shipping.pinCode.replace(/\s+/g, '');
  if (!pinDigits) {
    errors.pinCode = '6-digit Indian PIN code is required.';
  } else if (!/^[1-9]\d{5}$/.test(pinDigits)) {
    errors.pinCode = 'Enter a valid 6-digit Indian PIN code (cannot start with 0).';
  }

  return errors;
}

export default function CheckoutPage() {
  const { user } = useAuth();
  const { items: cartItems, pricing: cartPricing, storeSettings, loadCart } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  const directItems = location.state?.directItems || null;
  const checkoutItems = directItems || cartItems;

  const subtotal = checkoutItems.reduce(
    (sum, i) => sum + Number(i.unitPrice) * Number(i.quantity),
    0
  );
  const threshold = Number(
    storeSettings?.freeShippingThreshold ?? cartPricing?.freeShippingThreshold ?? 2999
  );
  const baseShipping = Number(
    storeSettings?.shippingCharge ?? cartPricing?.shippingCharge ?? 149
  );
  const qualifiesFree = subtotal === 0 || (threshold > 0 && subtotal >= threshold);
  const shippingFee = directItems
    ? qualifiesFree
      ? 0
      : baseShipping
    : cartPricing.shippingFee;
  const total = directItems ? subtotal + shippingFee : cartPricing.total;

  const [shipping, setShipping] = useState({
    fullName: user?.defaultShippingAddress?.fullName || user?.name || '',
    email: user?.email || '',
    phone: user?.defaultShippingAddress?.phone || user?.phone || '',
    addressLine1: user?.defaultShippingAddress?.addressLine1 || '',
    addressLine2: user?.defaultShippingAddress?.addressLine2 || '',
    city: user?.defaultShippingAddress?.city || '',
    state: user?.defaultShippingAddress?.state || '',
    pinCode: user?.defaultShippingAddress?.pinCode || '',
  });

  const [fieldErrors, setFieldErrors] = useState({});
  const [paymentOptions, setPaymentOptions] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [error, setError] = useState('');
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    api
      .get('/orders/payment-options')
      .then(({ data }) => setPaymentOptions(data.payment))
      .catch(() => {});
  }, []);

  const handleFieldChange = (key, value) => {
    setShipping((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError('');

    if (checkoutItems.length === 0) {
      setError('Your bag is empty.');
      return;
    }

    const errors = validateCheckoutFields(shipping);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError('Please fix the highlighted Indian shipping details below.');
      return;
    }

    setPlacing(true);
    try {
      const payload = {
        shippingAddress: {
          ...shipping,
          phone: shipping.phone.replace(/[\s\-]/g, ''),
          pinCode: shipping.pinCode.replace(/\s+/g, ''),
        },
        paymentMethod,
        directItems: directItems
          ? directItems.map((i) => ({
              productId: i.productId,
              size: i.size,
              color: i.color,
              quantity: i.quantity,
            }))
          : undefined,
      };

      const { data } = await api.post('/orders', payload);
      if (!directItems) {
        await loadCart();
      }
      navigate(`/orders/${data.order._id}`, {
        replace: true,
        state: { justPlaced: true },
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Checkout failed. Please check details.');
    } finally {
      setPlacing(false);
    }
  };

  if (checkoutItems.length === 0) {
    return (
      <div className="page-shell container section-pad">
        <div className="center-state">
          <p className="eyebrow">Checkout</p>
          <h1 className="font-display" style={{ fontSize: 44 }}>
            Your Bag Is Empty
          </h1>
          <Link to="/shop" className="btn btn-primary">
            Browse Drop 001
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page-shell container section-pad">
      <div className="section-header">
        <div>
          <p className="eyebrow">India Delivery Checkout</p>
          <h1 className="section-title">Checkout</h1>
        </div>
        <span className="badge badge-success">
          Cash on Delivery (COD) Primary
        </span>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 22 }}>
          {error}
        </div>
      )}

      <form onSubmit={handlePlaceOrder} noValidate className="two-col-layout">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div className="panel-card">
            <p className="eyebrow">Step 01</p>
            <h2 className="font-display" style={{ fontSize: 32, margin: '4px 0 18px' }}>
              Indian Shipping Address
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="chk-name">
                  Customer Full Name *
                </label>
                <input
                  id="chk-name"
                  required
                  className="form-input"
                  value={shipping.fullName}
                  onChange={(e) => handleFieldChange('fullName', e.target.value)}
                  placeholder="Enter full name"
                />
                {fieldErrors.fullName && (
                  <span style={{ fontSize: 12, color: '#fca5a5' }}>
                    {fieldErrors.fullName}
                  </span>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="chk-email">
                    Email Address *
                  </label>
                  <input
                    id="chk-email"
                    type="email"
                    required
                    className="form-input"
                    value={shipping.email}
                    onChange={(e) => handleFieldChange('email', e.target.value)}
                    placeholder="you@example.com"
                  />
                  {fieldErrors.email && (
                    <span style={{ fontSize: 12, color: '#fca5a5' }}>
                      {fieldErrors.email}
                    </span>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="chk-phone">
                    Indian Mobile Number (10 Digits) *
                  </label>
                  <input
                    id="chk-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    className="form-input"
                    value={shipping.phone}
                    onChange={(e) => handleFieldChange('phone', e.target.value)}
                    placeholder="9876543210"
                  />
                  {fieldErrors.phone && (
                    <span style={{ fontSize: 12, color: '#fca5a5' }}>
                      {fieldErrors.phone}
                    </span>
                  )}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="chk-addr1">
                  Address Line 1 *
                </label>
                <input
                  id="chk-addr1"
                  required
                  className="form-input"
                  value={shipping.addressLine1}
                  onChange={(e) => handleFieldChange('addressLine1', e.target.value)}
                  placeholder="House / Flat No., Building, Street"
                />
                {fieldErrors.addressLine1 && (
                  <span style={{ fontSize: 12, color: '#fca5a5' }}>
                    {fieldErrors.addressLine1}
                  </span>
                )}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="chk-addr2">
                  Address Line 2 (Optional)
                </label>
                <input
                  id="chk-addr2"
                  className="form-input"
                  value={shipping.addressLine2}
                  onChange={(e) => handleFieldChange('addressLine2', e.target.value)}
                  placeholder="Area, Sector, Landmark (optional)"
                />
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: 12,
                }}
              >
                <div className="form-group">
                  <label className="form-label" htmlFor="chk-city">
                    City *
                  </label>
                  <input
                    id="chk-city"
                    required
                    className="form-input"
                    value={shipping.city}
                    onChange={(e) => handleFieldChange('city', e.target.value)}
                    placeholder="Mumbai"
                  />
                  {fieldErrors.city && (
                    <span style={{ fontSize: 12, color: '#fca5a5' }}>
                      {fieldErrors.city}
                    </span>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="chk-state">
                    State *
                  </label>
                  <select
                    id="chk-state"
                    required
                    className="form-select"
                    value={shipping.state}
                    onChange={(e) => handleFieldChange('state', e.target.value)}
                  >
                    <option value="">Select State</option>
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.state && (
                    <span style={{ fontSize: 12, color: '#fca5a5' }}>
                      {fieldErrors.state}
                    </span>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="chk-pin">
                    PIN Code (6 Digits) *
                  </label>
                  <input
                    id="chk-pin"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    className="form-input"
                    value={shipping.pinCode}
                    onChange={(e) => handleFieldChange('pinCode', e.target.value)}
                    placeholder="400001"
                  />
                  {fieldErrors.pinCode && (
                    <span style={{ fontSize: 12, color: '#fca5a5' }}>
                      {fieldErrors.pinCode}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="panel-card">
            <p className="eyebrow">Step 02</p>
            <h2 className="font-display" style={{ fontSize: 32, margin: '4px 0 12px' }}>
              Payment Method
            </h2>

            <div className="alert alert-info" style={{ marginBottom: 16 }}>
              <strong>Cash on Delivery (COD):</strong> Orders placed via COD start with
              payment status <strong>Pending</strong>. Payment status is marked{' '}
              <strong>Paid</strong> once delivered and collected.
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(
                paymentOptions?.supportedMethods || [
                  {
                    id: 'COD',
                    label: 'Cash on Delivery (COD)',
                    description: 'Pay on delivery. Initial payment status: Pending.',
                    enabled: true,
                    isPrimary: true,
                  },
                ]
              ).map((method) => (
                <label
                  key={method.id}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 12,
                    padding: 14,
                    opacity: method.enabled ? 1 : 0.5,
                    border:
                      paymentMethod === method.id
                        ? '1px solid var(--text-primary)'
                        : '1px solid var(--border-subtle)',
                    background:
                      paymentMethod === method.id
                        ? 'var(--bg-surface)'
                        : 'var(--bg-primary)',
                    cursor: method.enabled ? 'pointer' : 'not-allowed',
                  }}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    disabled={!method.enabled}
                    checked={paymentMethod === method.id}
                    onChange={() => setPaymentMethod(method.id)}
                    style={{ marginTop: 4 }}
                  />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong style={{ fontSize: 13 }}>{method.label}</strong>
                      {method.isPrimary && (
                        <span className="badge badge-success">Primary</span>
                      )}
                      {method.isFutureIntegration && (
                        <span className="badge">Extensible Placeholder</span>
                      )}
                    </div>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                      {method.description}
                    </p>
                  </div>
                </label>
              ))}
            </div>
          </div>
        </div>

        <aside className="panel-card">
          <p className="eyebrow">Order Summary</p>
          <h2 className="font-display" style={{ fontSize: 32, margin: '4px 0 18px' }}>
            Review Items ({checkoutItems.reduce((s, i) => s + i.quantity, 0)})
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 18 }}>
            {checkoutItems.map((item, idx) => (
              <div
                key={item._id || idx}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 12,
                  paddingBottom: 10,
                  borderBottom: '1px solid var(--border-subtle)',
                  fontSize: 13,
                }}
              >
                <div>
                  <strong style={{ display: 'block' }}>{item.product?.title}</strong>
                  <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                    Size {item.size} · {item.color} · Qty {item.quantity}
                  </span>
                </div>
                <span style={{ fontWeight: 700 }}>
                  {formatINR(item.unitPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-silver)' }}>Subtotal</span>
              <span>{formatINR(subtotal)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-silver)' }}>Shipping Charges</span>
              <span>{shippingFee === 0 ? 'FREE' : formatINR(shippingFee)}</span>
            </div>
            {threshold > 0 && (
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Free shipping threshold: {formatINR(threshold)}
              </span>
            )}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                paddingTop: 12,
                borderTop: '1px solid var(--border-subtle)',
                fontSize: 18,
                fontWeight: 700,
              }}
            >
              <span>Total Payable (COD)</span>
              <span>{formatINR(total)}</span>
            </div>
          </div>

          <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 12 }}>
            Subtotal, shipping charges, and final total are recalculated and verified
            on the DRIPZEE server. Initial COD payment status will be recorded as
            Pending.
          </p>

          <button
            type="submit"
            className="btn btn-primary btn-full"
            style={{ marginTop: 20 }}
            disabled={placing}
          >
            {placing ? 'Placing COD Order...' : `Place COD Order · ${formatINR(total)}`}
          </button>
        </aside>
      </form>
    </div>
  );
}
