import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { BrandWordmark, DZGlobe, DZMonogram } from '../components/BrandMarks';
import ProductCard from '../components/ProductCard';

export default function HomePage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterMsg, setNewsletterMsg] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadFeatured() {
      try {
        const { data } = await api.get('/products');
        if (active) setProducts(data.products || []);
      } catch {
        if (active) setProducts([]);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadFeatured();
    return () => {
      active = false;
    };
  }, []);

  const drop001 = products
    .filter((p) => (p.collectionName || p.drop) === 'DROP 001')
    .slice(0, 3);
  const featured = products.filter((p) => p.featured).slice(0, 3);
  const displayProducts = featured.length > 0 ? featured : products.slice(0, 3);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    setNewsletterMsg({ type: '', text: '' });
    setSubmitting(true);
    try {
      const { data } = await api.post('/newsletter/subscribe', {
        email: newsletterEmail,
      });
      setNewsletterMsg({ type: 'success', text: data.message });
      setNewsletterEmail('');
    } catch (err) {
      setNewsletterMsg({
        type: 'error',
        text: err.response?.data?.message || 'Unable to subscribe right now.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ paddingTop: 'var(--nav-height)' }}>
      {/* Full-Screen Editorial Hero */}
      <section className="hero">
        <div className="hero-editorial-grid" aria-hidden="true" />
        <div className="hero-monogram-backdrop" aria-hidden="true">
          <DZGlobe size={420} />
        </div>
        <div className="hero-overlay" />

        <div className="container hero-content">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
            <DZGlobe size={34} />
            <span className="badge">Drop 001 // Monochrome Archive</span>
          </div>

          <BrandWordmark height={54} />

          <h1 className="hero-tagline">WEAR YOUR ATTITUDE.</h1>

          <p className="hero-subcopy">
            Contemporary Indian streetwear engineered in sharp black, stark white, and
            metallic silver. Introducing Drop 001 — Higher Perspective, Reality Check,
            and Abstrakt.
          </p>

          <div className="hero-cta-row">
            <Link to="/shop" className="btn btn-primary">
              Shop Now
            </Link>
            <Link to="/shop?drop=DROP%20001" className="btn btn-outline">
              Explore Drop 001
            </Link>
          </div>

          <div className="hero-meta-strip">
            <span>01 // Higher Perspective</span>
            <span>02 // Reality Check</span>
            <span>03 // Abstrakt</span>
            <span>Cash on Delivery Across India</span>
          </div>
        </div>
      </section>

      {/* Ticker Strip */}
      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          <span>DRIPZEE</span>
          <span>WEAR YOUR ATTITUDE.</span>
          <span>DROP 001 NOW LIVE</span>
          <span>HIGHER PERSPECTIVE</span>
          <span>REALITY CHECK</span>
          <span>ABSTRAKT</span>
          <span>BLACK / WHITE / SILVER</span>
          <span>DRIPZEE</span>
          <span>WEAR YOUR ATTITUDE.</span>
          <span>DROP 001 NOW LIVE</span>
          <span>HIGHER PERSPECTIVE</span>
          <span>REALITY CHECK</span>
          <span>ABSTRAKT</span>
        </div>
      </div>

      {/* New Drop 001 Section */}
      <section className="section-pad">
        <div className="container">
          <div className="section-header">
            <div>
              <p className="eyebrow">Capsule Release</p>
              <h2 className="section-title">New Drop 001</h2>
            </div>
            <Link to="/shop?drop=DROP%20001" className="btn btn-outline btn-sm">
              View Full Drop
            </Link>
          </div>

          {loading ? (
            <div className="center-state">
              <div className="spinner" />
              <p className="eyebrow">Loading Drop 001 pieces...</p>
            </div>
          ) : drop001.length === 0 ? (
            <div className="center-state">
              <p className="eyebrow">No Drop 001 items available</p>
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                Add products in the Admin Dashboard.
              </p>
            </div>
          ) : (
            <div className="product-grid">
              {drop001.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Featured Products */}
      <section
        className="section-pad"
        style={{ borderTop: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)' }}
      >
        <div className="container">
          <div className="section-header">
            <div>
              <p className="eyebrow">Curated Rotation</p>
              <h2 className="section-title">Featured Pieces</h2>
            </div>
            <Link to="/shop" className="btn btn-silver btn-sm">
              Browse All Products →
            </Link>
          </div>

          <div className="product-grid">
            {displayProducts.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* Brand Story */}
      <section className="section-pad" style={{ borderTop: '1px solid var(--border-subtle)' }}>
        <div className="container story-grid">
          <div className="story-media upload-slot-frame">
            <DZGlobe size={110} />
            <BrandWordmark height={34} />
            <p className="eyebrow" style={{ marginTop: 8 }}>
              WEAR YOUR ATTITUDE.
            </p>
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
              <DZMonogram size={42} />
              <span className="eyebrow">Brand Manifesto</span>
            </div>
            <h2 className="section-title" style={{ marginBottom: 20 }}>
              Built For Unapologetic Presence
            </h2>
            <p style={{ color: 'var(--text-silver)', marginBottom: 16 }}>
              DRIPZEE is an independent contemporary streetwear label shaped around stark
              monochrome discipline and expressive graphic storytelling. Every release
              is conceived as a wearable statement — stripping away noise so silhouette,
              attitude, and identity lead.
            </p>
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
              Drop 001 introduces three oversized tees — Higher Perspective, Reality Check,
              and Abstrakt — engineered in black and off-white with front branding and
              expressive back artwork.
            </p>

            <div className="story-pillars">
              <div className="pillar-box">
                <strong>Monochrome Code</strong>
                <span>Black, white, and metallic silver architectural contrast.</span>
              </div>
              <div className="pillar-box">
                <strong>Drop-First Cadence</strong>
                <span>Focused numbered capsules with tracked inventory per size.</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Newsletter */}
      <section className="section-pad" style={{ paddingTop: 12 }}>
        <div className="container">
          <div className="newsletter-box">
            <div>
              <p className="eyebrow">Dispatch List</p>
              <h2 className="section-title" style={{ fontSize: 'clamp(36px, 4.5vw, 56px)' }}>
                Early Access To Future Drops
              </h2>
              <p style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 8 }}>
                Receive Drop 001 restock alerts, campaign previews, and private release
                links directly in your inbox.
              </p>
            </div>

            <div>
              <form onSubmit={handleSubscribe} className="newsletter-form">
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="form-input"
                  aria-label="Newsletter email address"
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                >
                  {submitting ? 'Joining...' : 'Join List'}
                </button>
              </form>
              {newsletterMsg.text && (
                <div
                  className={`alert ${
                    newsletterMsg.type === 'success' ? 'alert-success' : 'alert-error'
                  }`}
                  style={{ marginTop: 12 }}
                >
                  {newsletterMsg.text}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
