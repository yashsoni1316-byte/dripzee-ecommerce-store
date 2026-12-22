import React from 'react';
import { Link } from 'react-router-dom';
import { BrandWordmark, DZGlobe, DZMonogram } from './BrandMarks';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <BrandWordmark height={28} />
              <DZGlobe size={28} />
            </div>
            <p className="eyebrow" style={{ color: 'var(--text-primary)' }}>
              WEAR YOUR ATTITUDE.
            </p>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 340 }}>
              Contemporary Indian streetwear forged in monochrome contrast — black,
              white, and metallic silver. Drop 001 &amp; full streetwear collection.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4 }}>
              <DZMonogram size={32} />
              <span style={{ fontSize: 11, color: 'var(--text-muted)', letterSpacing: '0.14em' }}>
                DROP 001 ARCHIVE // DRIPZEE INDIA
              </span>
            </div>
          </div>

          <div>
            <p className="eyebrow" style={{ marginBottom: 16 }}>
              Storefront
            </p>
            <div className="footer-links">
              <Link to="/shop">All Products</Link>
              <Link to="/shop?drop=DROP%20001">Drop 001 Collection</Link>
              <Link to="/product/higher-perspective">Higher Perspective</Link>
              <Link to="/product/reality-check">Reality Check</Link>
              <Link to="/product/abstrakt">Abstrakt</Link>
            </div>
          </div>

          <div>
            <p className="eyebrow" style={{ marginBottom: 16 }}>
              Customer Care
            </p>
            <div className="footer-links">
              <Link to="/wishlist">Wishlist</Link>
              <Link to="/cart">Shopping Bag</Link>
              <Link to="/track-order">Order Tracking</Link>
              <Link to="/profile">Account &amp; Orders</Link>
              <Link to="/login">Customer Sign In</Link>
            </div>
          </div>

          <div>
            <p className="eyebrow" style={{ marginBottom: 16 }}>
              India Dispatch
            </p>
            <div className="footer-links">
              <span>Market: India (Pan-India PIN Delivery)</span>
              <span>Primary Payment: Cash on Delivery (COD)</span>
              <span>Currency: INR (₹)</span>
              <span>Support: support@dripzee.example</span>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} DRIPZEE. ALL RIGHTS RESERVED.</span>
          <span>WEAR YOUR ATTITUDE. // INDIA STREETWEAR</span>
        </div>
      </div>
    </footer>
  );
}
