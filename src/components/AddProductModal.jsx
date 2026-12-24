import { useEffect, useRef, useState } from 'react';
import { X, Plus } from 'lucide-react';
import { PRODUCT_CATEGORIES } from '../services/inventoryService';
import { createIdempotencyKey } from '../utils/resilience';

const INITIAL_FORM = {
  name: '',
  sku: '',
  category: PRODUCT_CATEGORIES[0],
  price: '',
  stock: '',
  minStock: '5',
};

export default function AddProductModal({ isOpen, onClose, onAddProduct }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Keep one idempotency key per submission attempt so retries never duplicate the item
  const idempotencyKeyRef = useRef(createIdempotencyKey('prod'));
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;

    idempotencyKeyRef.current = createIdempotencyKey('prod');

    function handleKeyDown(event) {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, submitting]);

  if (!isOpen) return null;

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (error) setError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    if (!form.name.trim()) {
      setError('Please enter a product name.');
      return;
    }
    if (!form.sku.trim()) {
      setError('Please enter a SKU code (e.g., ELC-205).');
      return;
    }
    if (Number(form.price) < 0 || form.price === '') {
      setError('Please enter a valid price.');
      return;
    }
    if (Number(form.stock) < 0 || form.stock === '') {
      setError('Please enter a valid stock quantity.');
      return;
    }

    try {
      setSubmitting(true);
      await onAddProduct(form, idempotencyKeyRef.current);
      if (isMountedRef.current) {
        idempotencyKeyRef.current = createIdempotencyKey('prod');
        setForm(INITIAL_FORM);
        onClose();
      }
    } catch (err) {
      if (isMountedRef.current) {
        setError(err?.message || 'Failed to add product. Check your Firebase rules or connection.');
      }
    } finally {
      if (isMountedRef.current) {
        setSubmitting(false);
      }
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="add-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 id="add-modal-title">Add New Product</h2>
            <p>Idempotent submission with automatic retry protection.</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          {error && <div className="form-error">{error}</div>}

          <div className="form-grid">
            <label className="form-field full">
              <span>Product Name *</span>
              <input
                type="text"
                name="name"
                maxLength={80}
                placeholder="e.g. Wireless Noise-Canceling Headphones"
                value={form.name}
                onChange={handleChange}
                autoFocus
              />
            </label>

            <label className="form-field">
              <span>SKU Code *</span>
              <input
                type="text"
                name="sku"
                maxLength={24}
                placeholder="e.g. ELC-709"
                value={form.sku}
                onChange={handleChange}
              />
            </label>

            <label className="form-field">
              <span>Category</span>
              <select name="category" value={form.category} onChange={handleChange}>
                {/* Category options list using unique key={category} */}
                {PRODUCT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>Unit Price ($) *</span>
              <input
                type="number"
                name="price"
                min="0"
                max="1000000"
                step="0.01"
                placeholder="0.00"
                value={form.price}
                onChange={handleChange}
              />
            </label>

            <label className="form-field">
              <span>Initial Stock *</span>
              <input
                type="number"
                name="stock"
                min="0"
                max="1000000"
                step="1"
                placeholder="0"
                value={form.stock}
                onChange={handleChange}
              />
            </label>

            <label className="form-field full">
              <span>Low-Stock Alert Threshold</span>
              <input
                type="number"
                name="minStock"
                min="1"
                max="100000"
                step="1"
                value={form.minStock}
                onChange={handleChange}
              />
            </label>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Plus size={16} />
              <span>{submitting ? 'Saving...' : 'Add Product'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
