import React from 'react';
import { Link } from 'react-router-dom';
import { useWishlist } from '../context/WishlistContext';
import ProductCard from '../components/ProductCard';

export default function WishlistPage() {
  const { items, loading } = useWishlist();

  return (
    <div className="page-shell container section-pad">
      <div className="section-header">
        <div>
          <p className="eyebrow">Saved Rotation</p>
          <h1 className="section-title">Wishlist ({items.length})</h1>
        </div>
        <Link to="/shop" className="btn btn-outline btn-sm">
          Explore Catalogue
        </Link>
      </div>

      {loading ? (
        <div className="center-state">
          <div className="spinner" />
          <p className="eyebrow">Loading saved pieces...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="center-state">
          <p className="eyebrow">Wishlist Empty</p>
          <h2 className="font-display" style={{ fontSize: 42 }}>
            Save Your Drop 001 Favorites
          </h2>
          <p style={{ color: 'var(--text-muted)', maxWidth: 440 }}>
            Tap the wishlist icon on Higher Perspective, Reality Check, or Abstrakt to
            keep track of pieces for your rotation.
          </p>
          <Link to="/shop" className="btn btn-primary">
            Browse Drop 001
          </Link>
        </div>
      ) : (
        <div className="product-grid">
          {items.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
