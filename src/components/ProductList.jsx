import { Trash2, Plus, Minus, Search, LayoutGrid, List as ListIcon, PackageOpen } from 'lucide-react';
import { PRODUCT_CATEGORIES } from '../services/inventoryService';

function getStockStatus(stock, minStock) {
  if (stock === 0) return { label: 'Out of Stock', tone: 'danger' };
  if (stock <= minStock) return { label: 'Low Stock', tone: 'warning' };
  return { label: 'In Stock', tone: 'success' };
}

export default function ProductList({
  products,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  viewMode,
  onViewModeChange,
  onUpdateStock,
  onDeleteProduct,
  onOpenAddModal,
}) {
  const categories = ['All', ...PRODUCT_CATEGORIES];

  return (
    <section className="panel inventory-panel">
      <div className="panel-header">
        <div>
          <h2>Inventory Items</h2>
          <p>
            Showing <strong>{products.length}</strong> {products.length === 1 ? 'item' : 'items'}
          </p>
        </div>

        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              type="search"
              placeholder="Search by name or SKU..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          </div>

          <div className="view-toggle" role="group" aria-label="View mode">
            <button
              type="button"
              className={`toggle-btn ${viewMode === 'table' ? 'active' : ''}`}
              onClick={() => onViewModeChange('table')}
              title="Table View"
            >
              <ListIcon size={16} />
            </button>
            <button
              type="button"
              className={`toggle-btn ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => onViewModeChange('grid')}
              title="Card Grid View"
            >
              <LayoutGrid size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Category filter pills rendered as a React list with unique key={category} */}
      <div className="category-chips" role="tablist" aria-label="Filter by category">
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            className={`chip ${selectedCategory === category ? 'active' : ''}`}
            onClick={() => onCategoryChange(category)}
          >
            {category}
          </button>
        ))}
      </div>

      {products.length === 0 ? (
        <div className="empty-state">
          <PackageOpen size={40} />
          <h3>No matching products found</h3>
          <p>Try adjusting your search or category filter, or add a new product.</p>
          <button type="button" className="btn btn-primary" onClick={onOpenAddModal}>
            <Plus size={16} />
            <span>Add Product</span>
          </button>
        </div>
      ) : viewMode === 'table' ? (
        <div className="table-wrap">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>Category</th>
                <th>Unit Price</th>
                <th>Stock</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {/*
                IMPORTANT FOR ASSIGNMENT 3:
                Each row uses a stable unique `key={product.id}` (from Firestore / UUID)
                instead of array index so React accurately tracks additions and deletions.
              */}
              {products.map((product) => {
                const status = getStockStatus(product.stock, product.minStock);
                return (
                  <tr key={product.id}>
                    <td>
                      <div className="product-name">{product.name}</div>
                    </td>
                    <td>
                      <code className="sku-badge">{product.sku}</code>
                    </td>
                    <td>{product.category}</td>
                    <td>${product.price.toFixed(2)}</td>
                    <td>
                      <div className="stock-stepper">
                        <button
                          type="button"
                          className="step-btn"
                          onClick={() => onUpdateStock(product, product.stock - 1)}
                          disabled={product.stock === 0}
                          aria-label={`Decrease stock for ${product.name}`}
                        >
                          <Minus size={13} />
                        </button>
                        <span className="stock-count">{product.stock}</span>
                        <button
                          type="button"
                          className="step-btn"
                          onClick={() => onUpdateStock(product, product.stock + 1)}
                          aria-label={`Increase stock for ${product.name}`}
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                    </td>
                    <td>
                      <span className={`status-pill ${status.tone}`}>{status.label}</span>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="delete-btn"
                        onClick={() => onDeleteProduct(product)}
                        title={`Delete ${product.name}`}
                        aria-label={`Delete ${product.name}`}
                      >
                        <Trash2 size={16} />
                        <span>Delete</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="cards-grid">
          {/* Card list also uses stable unique key={product.id} */}
          {products.map((product) => {
            const status = getStockStatus(product.stock, product.minStock);
            return (
              <article key={product.id} className="product-card">
                <div className="card-top">
                  <code className="sku-badge">{product.sku}</code>
                  <span className={`status-pill ${status.tone}`}>{status.label}</span>
                </div>
                <h3 className="card-title">{product.name}</h3>
                <p className="card-category">{product.category}</p>

                <div className="card-metrics">
                  <div>
                    <span className="metric-label">Price</span>
                    <strong>${product.price.toFixed(2)}</strong>
                  </div>
                  <div>
                    <span className="metric-label">Stock</span>
                    <div className="stock-stepper">
                      <button
                        type="button"
                        className="step-btn"
                        onClick={() => onUpdateStock(product, product.stock - 1)}
                        disabled={product.stock === 0}
                        aria-label={`Decrease stock for ${product.name}`}
                      >
                        <Minus size={13} />
                      </button>
                      <span className="stock-count">{product.stock}</span>
                      <button
                        type="button"
                        className="step-btn"
                        onClick={() => onUpdateStock(product, product.stock + 1)}
                        aria-label={`Increase stock for ${product.name}`}
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className="delete-btn full"
                  onClick={() => onDeleteProduct(product)}
                >
                  <Trash2 size={15} />
                  <span>Delete Item</span>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
