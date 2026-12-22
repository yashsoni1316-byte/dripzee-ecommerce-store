import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, requireAdmin = false }) {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="page-shell container section-pad">
        <div className="center-state">
          <div className="spinner" />
          <p className="eyebrow">Verifying session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requireAdmin && !isAdmin) {
    return (
      <div className="page-shell container section-pad">
        <div className="center-state">
          <span className="badge badge-danger">403 — Restricted Access</span>
          <h1 className="font-display" style={{ fontSize: 48 }}>
            Admin Authorization Required
          </h1>
          <p style={{ color: 'var(--text-muted)', maxWidth: 460 }}>
            Customer accounts cannot access the DRIPZEE Admin Dashboard or inventory
            controls.
          </p>
          <Link to="/" className="btn btn-outline">
            Return to Storefront
          </Link>
        </div>
      </div>
    );
  }

  return children;
}
