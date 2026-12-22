import React, { useEffect, useState, useCallback } from 'react';
import api, { formatINR } from '../services/api';

const ORDER_STATUSES = [
  'Placed',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const PAYMENT_STATUSES = ['Pending', 'Paid', 'Failed', 'Refunded'];

const EMPTY_PRODUCT_FORM = {
  title: '',
  sku: '',
  collectionName: 'DROP 001',
  category: 'Oversized T-shirts',
  description: '',
  price: 1999,
  discountPrice: '',
  featured: false,
  active: true,
  frontImageUrl: '',
  backImageUrl: '',
  galleryImageUrls: '',
  colorsText: 'Black:#050505',
  sizesText: 'S:10, M:12, L:12, XL:8, XXL:6',
};

function parseSizesText(text) {
  return String(text || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [size, stock] = part.split(':').map((x) => x.trim());
      return {
        size: (size || 'M').toUpperCase(),
        stock: Math.max(0, Number(stock) || 0),
      };
    });
}

function formatSizesText(sizes = []) {
  return sizes.map((s) => `${s.size}:${s.stock}`).join(', ');
}

function parseColorsText(text) {
  return String(text || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [name, hex] = part.split(':').map((x) => x.trim());
      return {
        name: name || 'Black',
        hex: hex || '#050505',
      };
    });
}

function formatColorsText(colors = []) {
  return colors.map((c) => `${c.name}:${c.hex}`).join(', ');
}

export default function AdminDashboardPage() {
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [settingsForm, setSettingsForm] = useState({
    shippingCharge: 149,
    freeShippingThreshold: 2999,
    codEnabled: true,
    onlineGatewayEnabled: false,
  });

  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Product editor
  const [editingId, setEditingId] = useState(null);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
  const [showForm, setShowForm] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);

  // Category editor
  const [newCategory, setNewCategory] = useState({
    name: '',
    description: '',
    sortOrder: 0,
  });

  // Inventory inline edits
  const [inventoryDrafts, setInventoryDrafts] = useState({});

  // Order tracking inline edits: { [orderId]: { trackingReference, courierName, trackingUrl } }
  const [orderTrackingDrafts, setOrderTrackingDrafts] = useState({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, prodRes, catRes, ordersRes, custRes, setRes] =
        await Promise.all([
          api.get('/admin/stats'),
          api.get('/products?includeInactive=true'),
          api.get('/categories?includeInactive=true'),
          api.get('/admin/orders'),
          api.get('/admin/customers'),
          api.get('/settings'),
        ]);
      setStats(statsRes.data.stats);
      setRecentOrders(statsRes.data.recentOrders || []);
      const loadedProducts = prodRes.data.products || [];
      setProducts(loadedProducts);
      setCategories(catRes.data.categories || []);
      const loadedOrders = ordersRes.data.orders || [];
      setOrders(loadedOrders);
      setCustomers(custRes.data.customers || []);

      if (setRes.data.settings) {
        setSettingsForm({
          shippingCharge: setRes.data.settings.shippingCharge ?? 149,
          freeShippingThreshold: setRes.data.settings.freeShippingThreshold ?? 2999,
          codEnabled: setRes.data.settings.codEnabled !== false,
          onlineGatewayEnabled: Boolean(setRes.data.settings.onlineGatewayEnabled),
        });
      }

      const invDrafts = {};
      for (const p of loadedProducts) {
        invDrafts[p._id] = (p.sizes || []).map((s) => ({
          size: s.size,
          stock: s.stock,
        }));
      }
      setInventoryDrafts(invDrafts);

      const trkDrafts = {};
      for (const o of loadedOrders) {
        trkDrafts[o._id] = {
          trackingReference: o.tracking?.trackingReference || '',
          courierName: o.tracking?.courierName || '',
          trackingUrl: o.tracking?.trackingUrl || '',
        };
      }
      setOrderTrackingDrafts(trkDrafts);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to load admin metrics.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const startCreateProduct = () => {
    setEditingId(null);
    setProductForm({
      ...EMPTY_PRODUCT_FORM,
      category: categories[0]?.name || 'Oversized T-shirts',
    });
    setShowForm(true);
    setTab('products');
  };

  const startEditProduct = (product) => {
    const imgs = product.images || [];
    const front =
      imgs.find((i) => i.view === 'front') ||
      imgs.find((i) => i.isPrimary) ||
      null;
    const back =
      imgs.find((i) => i.view === 'back') ||
      imgs.find((i) => i.url !== front?.url) ||
      null;
    const gallery = imgs.filter(
      (i) => i.url !== front?.url && i.url !== back?.url
    );

    setEditingId(product._id);
    setProductForm({
      title: product.title || '',
      sku: product.sku || '',
      collectionName: product.collectionName || product.drop || 'DROP 001',
      category: product.category || categories[0]?.name || 'Oversized T-shirts',
      description: product.description || '',
      price: product.price ?? 0,
      discountPrice:
        product.discountPrice !== null && product.discountPrice !== undefined
          ? product.discountPrice
          : '',
      featured: Boolean(product.featured),
      active: product.active !== false,
      frontImageUrl: front?.url || '',
      backImageUrl: back?.url || '',
      galleryImageUrls: gallery.map((i) => i.url).join(', '),
      colorsText: formatColorsText(product.colors || []),
      sizesText: formatSizesText(product.sizes || []),
    });
    setShowForm(true);
    setTab('products');
  };

  const handleImageSlotUpload = async (e, slot) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingImages(true);
    setFeedback({ type: '', text: '' });
    try {
      const formData = new FormData();
      for (const file of files) {
        formData.append('images', file);
      }
      const { data } = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const uploaded = data.urls || [];
      if (slot === 'front' && uploaded[0]) {
        setProductForm((prev) => ({ ...prev, frontImageUrl: uploaded[0] }));
      } else if (slot === 'back' && uploaded[0]) {
        setProductForm((prev) => ({ ...prev, backImageUrl: uploaded[0] }));
      } else if (slot === 'gallery') {
        const existing = productForm.galleryImageUrls
          ? productForm.galleryImageUrls
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [];
        setProductForm((prev) => ({
          ...prev,
          galleryImageUrls: [...existing, ...uploaded].join(', '),
        }));
      }
      setFeedback({
        type: 'success',
        text: `Uploaded ${uploaded.length} image(s) to ${slot} slot.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Image upload failed.',
      });
    } finally {
      setUploadingImages(false);
      e.target.value = '';
    }
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });

    const images = [];
    if (productForm.frontImageUrl.trim()) {
      images.push({
        url: productForm.frontImageUrl.trim(),
        alt: `${productForm.title} front view`,
        view: 'front',
        isPrimary: true,
      });
    }
    if (productForm.backImageUrl.trim()) {
      images.push({
        url: productForm.backImageUrl.trim(),
        alt: `${productForm.title} back view`,
        view: 'back',
        isPrimary: images.length === 0,
      });
    }
    const extraGallery = String(productForm.galleryImageUrls || '')
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);
    for (const [idx, url] of extraGallery.entries()) {
      images.push({
        url,
        alt: `${productForm.title} gallery view ${idx + 1}`,
        view: 'gallery',
        isPrimary: images.length === 0,
      });
    }

    const sizes = parseSizesText(productForm.sizesText);
    const colors = parseColorsText(productForm.colorsText);

    if (sizes.length === 0 || colors.length === 0) {
      setFeedback({
        type: 'error',
        text: 'At least one colour and one size:stock entry are required.',
      });
      return;
    }

    const payload = {
      title: productForm.title,
      sku: productForm.sku || undefined,
      collectionName: productForm.collectionName,
      drop: productForm.collectionName,
      category: productForm.category,
      description: productForm.description,
      price: Number(productForm.price),
      discountPrice:
        productForm.discountPrice === '' ? null : Number(productForm.discountPrice),
      featured: productForm.featured,
      active: productForm.active,
      images,
      colors,
      sizes,
    };

    try {
      if (editingId) {
        await api.put(`/products/${editingId}`, payload);
        setFeedback({ type: 'success', text: 'Product updated successfully.' });
      } else {
        await api.post('/products', payload);
        setFeedback({ type: 'success', text: 'New product created successfully.' });
      }
      setShowForm(false);
      setEditingId(null);
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Unable to save product.',
      });
    }
  };

  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`Delete "${product.title}" permanently?`)) return;
    setFeedback({ type: '', text: '' });
    try {
      await api.delete(`/products/${product._id}`);
      setFeedback({ type: 'success', text: `Deleted "${product.title}".` });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Unable to delete product.',
      });
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    try {
      await api.post('/categories', newCategory);
      setNewCategory({ name: '', description: '', sortOrder: 0 });
      setFeedback({ type: 'success', text: 'Category added.' });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Unable to add category.',
      });
    }
  };

  const handleToggleCategory = async (cat) => {
    try {
      await api.put(`/categories/${cat._id}`, { active: !cat.active });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Unable to update category.',
      });
    }
  };

  const handleDeleteCategory = async (cat) => {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    try {
      await api.delete(`/categories/${cat._id}`);
      setFeedback({ type: 'success', text: `Deleted category "${cat.name}".` });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Unable to delete category.',
      });
    }
  };

  const handleStockChange = (productId, sizeIdx, value) => {
    setInventoryDrafts((prev) => {
      const nextList = [...(prev[productId] || [])];
      nextList[sizeIdx] = {
        ...nextList[sizeIdx],
        stock: Math.max(0, Number(value) || 0),
      };
      return { ...prev, [productId]: nextList };
    });
  };

  const handleSaveInventory = async (productId) => {
    setFeedback({ type: '', text: '' });
    try {
      await api.patch(`/products/${productId}/inventory`, {
        sizes: inventoryDrafts[productId],
      });
      setFeedback({ type: 'success', text: 'Inventory stock updated.' });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Unable to update inventory.',
      });
    }
  };

  const handleOrderUpdate = async (orderId, payload, successMessage) => {
    setFeedback({ type: '', text: '' });
    try {
      await api.patch(`/admin/orders/${orderId}/status`, payload);
      setFeedback({ type: 'success', text: successMessage || 'Order updated.' });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update order.',
      });
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    try {
      await api.put('/settings', settingsForm);
      setFeedback({
        type: 'success',
        text: 'Shipping charges & store settings updated.',
      });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to save settings.',
      });
    }
  };

  return (
    <div className="page-shell container section-pad">
      <div className="section-header">
        <div>
          <p className="eyebrow">Role-Protected Control Room</p>
          <h1 className="section-title">Admin Dashboard</h1>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={startCreateProduct}
        >
          + Add Product
        </button>
      </div>

      {feedback.text && (
        <div
          className={`alert ${
            feedback.type === 'success' ? 'alert-success' : 'alert-error'
          }`}
          style={{ marginBottom: 20 }}
        >
          {feedback.text}
        </div>
      )}

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="eyebrow">Products & Categories</span>
          <div className="kpi-value">{stats?.totalProducts ?? '—'}</div>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {stats?.totalCategories ?? 0} categories · {stats?.lowStockCount ?? 0} low stock
          </span>
        </div>
        <div className="kpi-card">
          <span className="eyebrow">Total Orders</span>
          <div className="kpi-value">{stats?.totalOrders ?? '—'}</div>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {stats?.totalCustomers ?? 0} registered customers
          </span>
        </div>
        <div className="kpi-card">
          <span className="eyebrow">Recorded Order Value</span>
          <div className="kpi-value">
            {stats ? formatINR(stats.revenue) : '—'}
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Excludes cancelled orders
          </span>
        </div>
        <div className="kpi-card">
          <span className="eyebrow">COD Collected / Pending</span>
          <div className="kpi-value">
            {stats ? formatINR(stats.collectedRevenue) : '—'}
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Pending COD: {stats ? formatINR(stats.pendingCodAmount) : '—'}
          </span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="admin-tabs" role="tablist">
        {[
          ['overview', 'Overview'],
          ['products', `Products (${products.length})`],
          ['categories', `Categories (${categories.length})`],
          ['inventory', 'Inventory'],
          ['orders', `Orders (${orders.length})`],
          ['shipping', 'Shipping & Settings'],
          ['customers', `Customers (${customers.length})`],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={`btn btn-sm ${tab === key ? 'btn-primary' : 'btn-silver'}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="center-state">
          <div className="spinner" />
          <p className="eyebrow">Loading admin workspace...</p>
        </div>
      ) : (
        <>
          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              <div className="panel-card">
                <p className="eyebrow" style={{ marginBottom: 14 }}>
                  Order Status Distribution
                </p>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                    gap: 12,
                  }}
                >
                  {ORDER_STATUSES.map((status) => (
                    <div
                      key={status}
                      style={{
                        padding: 14,
                        border: '1px solid var(--border-subtle)',
                        background: 'var(--bg-primary)',
                      }}
                    >
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {status}
                      </div>
                      <div className="font-display" style={{ fontSize: 32, marginTop: 4 }}>
                        {stats?.statusBreakdown?.[status] ?? 0}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <p className="eyebrow" style={{ marginBottom: 12 }}>
                  Recent Orders
                </p>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Customer</th>
                        <th>Total</th>
                        <th>COD Payment</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentOrders.length === 0 ? (
                        <tr>
                          <td colSpan={5} style={{ color: 'var(--text-muted)' }}>
                            No orders recorded yet.
                          </td>
                        </tr>
                      ) : (
                        recentOrders.map((o) => (
                          <tr key={o._id}>
                            <td>
                              <strong>{o.orderNumber}</strong>
                            </td>
                            <td>{o.shippingAddress?.fullName || o.user?.name}</td>
                            <td>{formatINR(o.pricing?.total)}</td>
                            <td>
                              {o.payment?.method} · {o.payment?.status}
                            </td>
                            <td>
                              <span className="badge">{o.status}</span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* PRODUCTS CRUD + IMAGE UPLOAD */}
          {tab === 'products' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              {showForm && (
                <form onSubmit={handleSaveProduct} className="panel-card">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 18,
                    }}
                  >
                    <h2 className="font-display" style={{ fontSize: 34 }}>
                      {editingId ? 'Edit Product' : 'Create New Product'}
                    </h2>
                    <button
                      type="button"
                      className="btn btn-silver btn-sm"
                      onClick={() => setShowForm(false)}
                    >
                      Cancel
                    </button>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                      gap: 14,
                    }}
                  >
                    <div className="form-group">
                      <label className="form-label">Product Name *</label>
                      <input
                        required
                        className="form-input"
                        value={productForm.title}
                        onChange={(e) =>
                          setProductForm({ ...productForm, title: e.target.value })
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">SKU</label>
                      <input
                        className="form-input"
                        value={productForm.sku}
                        onChange={(e) =>
                          setProductForm({ ...productForm, sku: e.target.value })
                        }
                        placeholder="e.g. DZ-001-TEE"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Collection Name</label>
                      <input
                        className="form-input"
                        value={productForm.collectionName}
                        onChange={(e) =>
                          setProductForm({
                            ...productForm,
                            collectionName: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Category *</label>
                      <select
                        className="form-select"
                        value={productForm.category}
                        onChange={(e) =>
                          setProductForm({ ...productForm, category: e.target.value })
                        }
                      >
                        {categories.map((c) => (
                          <option key={c._id} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Price in INR (₹) *</label>
                      <input
                        type="number"
                        min={0}
                        required
                        className="form-input"
                        value={productForm.price}
                        onChange={(e) =>
                          setProductForm({ ...productForm, price: e.target.value })
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Discount Price in INR (Optional)</label>
                      <input
                        type="number"
                        min={0}
                        className="form-input"
                        value={productForm.discountPrice}
                        onChange={(e) =>
                          setProductForm({
                            ...productForm,
                            discountPrice: e.target.value,
                          })
                        }
                        placeholder="Leave empty for no discount"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Colours (Name:#Hex, comma-sep) *</label>
                      <input
                        required
                        className="form-input"
                        value={productForm.colorsText}
                        onChange={(e) =>
                          setProductForm({ ...productForm, colorsText: e.target.value })
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Sizes & Stock (S:10, M:12) *</label>
                      <input
                        required
                        className="form-input"
                        value={productForm.sizesText}
                        onChange={(e) =>
                          setProductForm({ ...productForm, sizesText: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                      gap: 14,
                      marginTop: 18,
                      padding: 16,
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-primary)',
                    }}
                  >
                    <div className="form-group">
                      <label className="form-label">Front View Mockup URL / Upload</label>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          className="form-input"
                          value={productForm.frontImageUrl}
                          onChange={(e) =>
                            setProductForm({
                              ...productForm,
                              frontImageUrl: e.target.value,
                            })
                          }
                          placeholder="/uploads/front-mockup.png"
                        />
                        <label
                          className="btn btn-outline btn-sm"
                          style={{ cursor: 'pointer' }}
                        >
                          Upload
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/svg+xml"
                            hidden
                            disabled={uploadingImages}
                            onChange={(e) => handleImageSlotUpload(e, 'front')}
                          />
                        </label>
                      </div>
                      {productForm.frontImageUrl && (
                        <img
                          src={productForm.frontImageUrl}
                          alt="Front preview"
                          style={{
                            width: 72,
                            height: 90,
                            objectFit: 'cover',
                            marginTop: 6,
                            border: '1px solid var(--border-subtle)',
                          }}
                        />
                      )}
                    </div>

                    <div className="form-group">
                      <label className="form-label">Back View Mockup URL / Upload</label>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          className="form-input"
                          value={productForm.backImageUrl}
                          onChange={(e) =>
                            setProductForm({
                              ...productForm,
                              backImageUrl: e.target.value,
                            })
                          }
                          placeholder="/uploads/back-mockup.png"
                        />
                        <label
                          className="btn btn-outline btn-sm"
                          style={{ cursor: 'pointer' }}
                        >
                          Upload
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/svg+xml"
                            hidden
                            disabled={uploadingImages}
                            onChange={(e) => handleImageSlotUpload(e, 'back')}
                          />
                        </label>
                      </div>
                      {productForm.backImageUrl && (
                        <img
                          src={productForm.backImageUrl}
                          alt="Back preview"
                          style={{
                            width: 72,
                            height: 90,
                            objectFit: 'cover',
                            marginTop: 6,
                            border: '1px solid var(--border-subtle)',
                          }}
                        />
                      )}
                    </div>

                    <div className="form-group">
                      <label className="form-label">Additional Gallery Images (Optional)</label>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          className="form-input"
                          value={productForm.galleryImageUrls}
                          onChange={(e) =>
                            setProductForm({
                              ...productForm,
                              galleryImageUrls: e.target.value,
                            })
                          }
                          placeholder="Comma-separated URLs"
                        />
                        <label
                          className="btn btn-outline btn-sm"
                          style={{ cursor: 'pointer' }}
                        >
                          Upload
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/svg+xml"
                            multiple
                            hidden
                            disabled={uploadingImages}
                            onChange={(e) => handleImageSlotUpload(e, 'gallery')}
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="form-group" style={{ marginTop: 14 }}>
                    <label className="form-label">Description *</label>
                    <textarea
                      rows={3}
                      required
                      className="form-textarea"
                      value={productForm.description}
                      onChange={(e) =>
                        setProductForm({ ...productForm, description: e.target.value })
                      }
                    />
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 18,
                      marginTop: 14,
                      fontSize: 13,
                    }}
                  >
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <input
                        type="checkbox"
                        checked={productForm.featured}
                        onChange={(e) =>
                          setProductForm({ ...productForm, featured: e.target.checked })
                        }
                      />
                      Featured Product
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <input
                        type="checkbox"
                        checked={productForm.active}
                        onChange={(e) =>
                          setProductForm({ ...productForm, active: e.target.checked })
                        }
                      />
                      Product Available (Visible in Storefront)
                    </label>
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ marginTop: 18 }}
                  >
                    {editingId ? 'Save Product Changes' : 'Create Product'}
                  </button>
                </form>
              )}

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Collection / Category</th>
                      <th>Mockups</th>
                      <th>Price / Discount</th>
                      <th>Stock</th>
                      <th>Availability</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p._id}>
                        <td>
                          <strong>{p.title}</strong>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            {p.sku || p.slug}
                          </div>
                        </td>
                        <td>
                          {p.collectionName || p.drop} · {p.category}
                        </td>
                        <td>
                          {(p.images || []).length > 0 ? (
                            <span className="badge badge-success">
                              {p.images.length} uploaded
                            </span>
                          ) : (
                            <span className="badge badge-warning">
                              Awaiting Upload
                            </span>
                          )}
                        </td>
                        <td>
                          {p.discountPrice ? (
                            <>
                              <strong>{formatINR(p.discountPrice)}</strong>{' '}
                              <span
                                style={{
                                  fontSize: 11,
                                  color: 'var(--text-muted)',
                                  textDecoration: 'line-through',
                                }}
                              >
                                {formatINR(p.price)}
                              </span>
                            </>
                          ) : (
                            formatINR(p.price)
                          )}
                        </td>
                        <td>{p.totalStock}</td>
                        <td>
                          <span
                            className={`badge ${
                              p.active ? 'badge-success' : 'badge-danger'
                            }`}
                          >
                            {p.active ? 'Available' : 'Hidden'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => startEditProduct(p)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDeleteProduct(p)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* DYNAMIC CATEGORIES */}
          {tab === 'categories' && (
            <div className="two-col-layout">
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Slug</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((cat) => (
                      <tr key={cat._id}>
                        <td>
                          <strong>{cat.name}</strong>
                          {cat.description && (
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                              {cat.description}
                            </div>
                          )}
                        </td>
                        <td>
                          <code>{cat.slug}</code>
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              cat.active ? 'badge-success' : 'badge-danger'
                            }`}
                          >
                            {cat.active ? 'Active' : 'Disabled'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              type="button"
                              className="btn btn-silver btn-sm"
                              onClick={() => handleToggleCategory(cat)}
                            >
                              {cat.active ? 'Disable' : 'Enable'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDeleteCategory(cat)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <form onSubmit={handleCreateCategory} className="panel-card">
                <p className="eyebrow">Dynamic Categories</p>
                <h2 className="font-display" style={{ fontSize: 32, margin: '6px 0 18px' }}>
                  Add Category
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="form-group">
                    <label className="form-label">Category Name *</label>
                    <input
                      required
                      className="form-input"
                      value={newCategory.name}
                      onChange={(e) =>
                        setNewCategory({ ...newCategory, name: e.target.value })
                      }
                      placeholder="e.g. Varsity Jackets"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Description (Optional)</label>
                    <input
                      className="form-input"
                      value={newCategory.description}
                      onChange={(e) =>
                        setNewCategory({ ...newCategory, description: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Sort Order</label>
                    <input
                      type="number"
                      className="form-input"
                      value={newCategory.sortOrder}
                      onChange={(e) =>
                        setNewCategory({
                          ...newCategory,
                          sortOrder: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </div>
                  <button type="submit" className="btn btn-primary btn-full">
                    Create Category
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* INVENTORY MANAGEMENT */}
          {tab === 'inventory' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {products.map((p) => {
                const draftSizes = inventoryDrafts[p._id] || [];
                return (
                  <div key={p._id} className="panel-card" style={{ padding: 20 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 12,
                        marginBottom: 14,
                      }}
                    >
                      <div>
                        <span className="eyebrow" style={{ fontSize: 10 }}>
                          {p.collectionName || p.drop} · {p.sku || p.slug}
                        </span>
                        <h3 className="font-display" style={{ fontSize: 28 }}>
                          {p.title}
                        </h3>
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleSaveInventory(p._id)}
                      >
                        Save Stock Levels
                      </button>
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                        gap: 12,
                      }}
                    >
                      {draftSizes.map((s, idx) => (
                        <div key={s.size} className="form-group">
                          <label className="form-label">Size {s.size}</label>
                          <input
                            type="number"
                            min={0}
                            className="form-input"
                            value={s.stock}
                            onChange={(e) =>
                              handleStockChange(p._id, idx, e.target.value)
                            }
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ORDERS MANAGEMENT + COD PAYMENT + TRACKING REFERENCE */}
          {tab === 'orders' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {orders.length === 0 ? (
                <div className="center-state">
                  <p className="eyebrow">No Orders Yet</p>
                </div>
              ) : (
                orders.map((o) => {
                  const trk = orderTrackingDrafts[o._id] || {
                    trackingReference: '',
                    courierName: '',
                    trackingUrl: '',
                  };
                  return (
                    <div key={o._id} className="panel-card" style={{ padding: 20 }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: 12,
                          paddingBottom: 14,
                          borderBottom: '1px solid var(--border-subtle)',
                        }}
                      >
                        <div>
                          <strong style={{ fontSize: 18 }}>{o.orderNumber}</strong>
                          <div style={{ fontSize: 12, color: 'var(--text-silver)' }}>
                            {o.shippingAddress?.fullName} · +91 {o.shippingAddress?.phone} ·{' '}
                            {o.shippingAddress?.email}
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {o.shippingAddress?.addressLine1}
                            {o.shippingAddress?.addressLine2
                              ? `, ${o.shippingAddress.addressLine2}`
                              : ''}
                            , {o.shippingAddress?.city}, {o.shippingAddress?.state} —{' '}
                            {o.shippingAddress?.pinCode}
                          </div>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <strong style={{ fontSize: 18 }}>
                            {formatINR(o.pricing?.total)}
                          </strong>
                          <div style={{ marginTop: 6, display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                            <span className="badge">{o.status}</span>
                            <span
                              className={`badge ${
                                o.payment?.status === 'Paid'
                                  ? 'badge-success'
                                  : 'badge-warning'
                              }`}
                            >
                              {o.payment?.method}: {o.payment?.status}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                          gap: 12,
                          marginTop: 14,
                        }}
                      >
                        <div className="form-group">
                          <label className="form-label">Delivery Status</label>
                          <select
                            aria-label={`Order status for ${o.orderNumber}`}
                            className="form-select"
                            value={o.status}
                            onChange={(e) =>
                              handleOrderUpdate(
                                o._id,
                                { status: e.target.value },
                                `Order ${o.orderNumber} updated to ${e.target.value}.`
                              )
                            }
                          >
                            {ORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="form-group">
                          <label className="form-label">COD Payment Status</label>
                          <select
                            aria-label={`Payment status for ${o.orderNumber}`}
                            className="form-select"
                            value={o.payment?.status || 'Pending'}
                            onChange={(e) =>
                              handleOrderUpdate(
                                o._id,
                                { paymentStatus: e.target.value },
                                `Payment status updated to ${e.target.value}.`
                              )
                            }
                          >
                            {PAYMENT_STATUSES.map((ps) => (
                              <option key={ps} value={ps}>
                                {ps}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="form-group">
                          <label className="form-label">Shipping Tracking Reference</label>
                          <input
                            className="form-input"
                            value={trk.trackingReference}
                            onChange={(e) =>
                              setOrderTrackingDrafts((prev) => ({
                                ...prev,
                                [o._id]: { ...trk, trackingReference: e.target.value },
                              }))
                            }
                            placeholder="AWB / Tracking ID"
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label">Courier Name</label>
                          <input
                            className="form-input"
                            value={trk.courierName}
                            onChange={(e) =>
                              setOrderTrackingDrafts((prev) => ({
                                ...prev,
                                [o._id]: { ...trk, courierName: e.target.value },
                              }))
                            }
                            placeholder="e.g. Delhivery / BlueDart"
                          />
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: 10,
                          marginTop: 14,
                        }}
                      >
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() =>
                            handleOrderUpdate(
                              o._id,
                              trk,
                              `Tracking reference saved for ${o.orderNumber}.`
                            )
                          }
                        >
                          Save Tracking Reference
                        </button>

                        {o.status === 'Placed' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() =>
                              handleOrderUpdate(
                                o._id,
                                { status: 'Confirmed' },
                                `Order ${o.orderNumber} confirmed.`
                              )
                            }
                          >
                            Confirm Order
                          </button>
                        )}

                        {o.status !== 'Delivered' && o.status !== 'Cancelled' && (
                          <button
                            type="button"
                            className="btn btn-silver btn-sm"
                            onClick={() =>
                              handleOrderUpdate(
                                o._id,
                                {
                                  status: 'Delivered',
                                  markPaymentCollected: true,
                                },
                                `Order ${o.orderNumber} delivered & COD payment collected (Paid).`
                              )
                            }
                          >
                            Mark Delivered + COD Collected
                          </button>
                        )}

                        {o.status !== 'Cancelled' && o.status !== 'Delivered' && (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() =>
                              handleOrderUpdate(
                                o._id,
                                { status: 'Cancelled' },
                                `Order ${o.orderNumber} cancelled & stock restored.`
                              )
                            }
                          >
                            Cancel Order
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* SHIPPING & STORE SETTINGS */}
          {tab === 'shipping' && (
            <form
              onSubmit={handleSaveSettings}
              className="panel-card"
              style={{ maxWidth: 620 }}
            >
              <p className="eyebrow">India Logistics & Payment Config</p>
              <h2 className="font-display" style={{ fontSize: 34, margin: '6px 0 18px' }}>
                Shipping Charges & Rules
              </h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="set-ship">
                    Standard Shipping Charge (INR ₹)
                  </label>
                  <input
                    id="set-ship"
                    type="number"
                    min={0}
                    required
                    className="form-input"
                    value={settingsForm.shippingCharge}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        shippingCharge: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="set-thresh">
                    Free-Shipping Threshold (INR ₹) (0 disables free shipping)
                  </label>
                  <input
                    id="set-thresh"
                    type="number"
                    min={0}
                    required
                    className="form-input"
                    value={settingsForm.freeShippingThreshold}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        freeShippingThreshold: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={settingsForm.codEnabled}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        codEnabled: e.target.checked,
                      })
                    }
                  />
                  Cash on Delivery (COD) Enabled (Primary Payment Method)
                </label>

                <button type="submit" className="btn btn-primary">
                  Save Shipping Configuration
                </button>
              </div>
            </form>
          )}

          {/* CUSTOMER MANAGEMENT */}
          {tab === 'customers' && (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Orders</th>
                    <th>Total Order Value</th>
                    <th>Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ color: 'var(--text-muted)' }}>
                        No registered customers found.
                      </td>
                    </tr>
                  ) : (
                    customers.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <strong>{c.name}</strong>
                        </td>
                        <td>{c.email}</td>
                        <td>{c.phone || '—'}</td>
                        <td>{c.orderCount}</td>
                        <td>{formatINR(c.totalSpent)}</td>
                        <td>{new Date(c.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
