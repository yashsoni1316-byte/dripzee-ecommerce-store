import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import ProductCard from '../components/ProductCard';

const SIZES = ['ALL', 'S', 'M', 'L', 'XL', 'XXL'];

export default function CataloguePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'ALL');
  const [drop, setDrop] = useState(searchParams.get('drop') || 'ALL');
  const [size, setSize] = useState(searchParams.get('size') || 'ALL');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');
  const [inStockOnly, setInStockOnly] = useState(
    searchParams.get('inStock') === 'true'
  );

  useEffect(() => {
    api
      .get('/categories')
      .then(({ data }) => setCategories(data.categories || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const nextDrop = searchParams.get('drop') || 'ALL';
    setDrop(nextDrop);
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const params = {};
        if (search.trim()) params.search = search.trim();
        if (category !== 'ALL') params.category = category;
        if (drop !== 'ALL') params.drop = drop;
        if (size !== 'ALL') params.size = size;
        if (inStockOnly) params.inStock = 'true';
        if (sort) params.sort = sort;

        const { data } = await api.get('/products', { params });
        if (active) setProducts(data.products || []);
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Failed to load catalogue.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, category, drop, size, sort, inStockOnly]);

  const resetFilters = () => {
    setSearch('');
    setCategory('ALL');
    setDrop('ALL');
    setSize('ALL');
    setSort('newest');
    setInStockOnly(false);
    setSearchParams({});
  };

  return (
    <div className="page-shell container section-pad">
      <div className="section-header">
        <div>
          <p className="eyebrow">Streetwear Collection</p>
          <h1 className="section-title">Product Catalogue</h1>
        </div>
        <span className="badge">
          {products.length} {products.length === 1 ? 'Piece' : 'Pieces'}
        </span>
      </div>

      <div className="catalogue-toolbar">
        <input
          type="search"
          className="form-input"
          placeholder="Search name, collection, category, SKU..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search products"
        />

        <select
          className="form-select"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by category"
        >
          <option value="ALL">All Categories</option>
          {categories.map((c) => (
            <option key={c._id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          className="form-select"
          value={drop}
          onChange={(e) => setDrop(e.target.value)}
          aria-label="Filter by collection"
        >
          <option value="ALL">All Collections</option>
          <option value="DROP 001">DROP 001</option>
        </select>

        <select
          className="form-select"
          value={size}
          onChange={(e) => setSize(e.target.value)}
          aria-label="Filter by size"
        >
          {SIZES.map((s) => (
            <option key={s} value={s}>
              {s === 'ALL' ? 'All Sizes' : `Size ${s}`}
            </option>
          ))}
        </select>

        <select
          className="form-select"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort products"
        >
          <option value="newest">Sort: Newest</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="title_asc">Name: A–Z</option>
        </select>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 24,
        }}
      >
        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 12,
            color: 'var(--text-silver)',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
          />
          Show in-stock items only
        </label>

        <button type="button" className="btn btn-silver btn-sm" onClick={resetFilters}>
          Reset Filters
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="center-state">
          <div className="spinner" />
          <p className="eyebrow">Loading catalogue...</p>
        </div>
      ) : products.length === 0 ? (
        <div className="center-state">
          <p className="eyebrow">No Matching Pieces</p>
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            Try adjusting your search query or clearing active filters.
          </p>
          <button type="button" className="btn btn-outline btn-sm" onClick={resetFilters}>
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
