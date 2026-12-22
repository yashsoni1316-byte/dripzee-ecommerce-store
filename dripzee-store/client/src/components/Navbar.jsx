import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { BrandWordmark, DZGlobe } from './BrandMarks';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';

export default function Navbar() {
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const { itemCount, setDrawerOpen } = useCart();
  const { wishlistCount } = useWishlist();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <>
      <header className="navbar">
        <div className="container navbar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? 'Close' : 'Menu'}
            </button>
            <Link to="/" className="navbar-brand" onClick={() => setMobileOpen(false)}>
              <DZGlobe size={28} />
              <BrandWordmark height={24} />
            </Link>
          </div>

          <nav className="navbar-links" aria-label="Main navigation">
            <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Home
            </NavLink>
            <NavLink
              to="/shop"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Catalogue
            </NavLink>
            <NavLink to="/shop?drop=DROP%20001" className="nav-link">
              Drop 001
            </NavLink>
            <NavLink
              to="/wishlist"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Wishlist ({wishlistCount})
            </NavLink>
            <NavLink
              to="/track-order"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Track Order
            </NavLink>
            {isAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                Admin
              </NavLink>
            )}
          </nav>

          <div className="navbar-actions">
            {isAuthenticated ? (
              <>
                <Link to="/profile" className="nav-link hide-mobile">
                  {user?.name?.split(' ')[0] || 'Account'}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn btn-silver btn-sm hide-mobile"
                >
                  Logout
                </button>
              </>
            ) : (
              <Link to="/login" className="nav-link hide-mobile">
                Sign In
              </Link>
            )}

            <button
              type="button"
              className="cart-trigger"
              onClick={() => setDrawerOpen(true)}
              aria-label={`Open shopping bag (${itemCount} items)`}
            >
              <span>Bag</span>
              <span className="cart-count-pill">{itemCount}</span>
            </button>
          </div>
        </div>
      </header>

      {mobileOpen && (
        <div className="mobile-drawer" role="dialog" aria-label="Mobile Navigation">
          <Link to="/" onClick={() => setMobileOpen(false)}>
            Home
          </Link>
          <Link to="/shop" onClick={() => setMobileOpen(false)}>
            Catalogue
          </Link>
          <Link to="/wishlist" onClick={() => setMobileOpen(false)}>
            Wishlist ({wishlistCount})
          </Link>
          <Link to="/cart" onClick={() => setMobileOpen(false)}>
            Shopping Bag ({itemCount})
          </Link>
          <Link to="/track-order" onClick={() => setMobileOpen(false)}>
            Track Order
          </Link>
          {isAuthenticated ? (
            <>
              <Link to="/profile" onClick={() => setMobileOpen(false)}>
                Account & Orders
              </Link>
              {isAdmin && (
                <Link to="/admin" onClick={() => setMobileOpen(false)}>
                  Admin Dashboard
                </Link>
              )}
              <button type="button" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" onClick={() => setMobileOpen(false)}>
                Sign In
              </Link>
              <Link to="/register" onClick={() => setMobileOpen(false)}>
                Create Account
              </Link>
            </>
          )}
        </div>
      )}
    </>
  );
}
