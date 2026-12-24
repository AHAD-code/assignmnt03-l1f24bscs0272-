import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, LogIn } from 'lucide-react';
import { isFirebaseConfigured } from './firebase/config';
import {
  rotateJwtToken,
  signInWithGoogle,
  signOutUser,
  subscribeAuthState,
} from './services/authService';
import {
  addProduct,
  clearProductCache,
  deleteProduct,
  resetDemoProducts,
  subscribeProducts,
  updateProductStock,
} from './services/inventoryService';
import Sidebar from './components/Sidebar';
import StatsGrid from './components/StatsGrid';
import ProductList from './components/ProductList';
import ActivityFeed from './components/ActivityFeed';
import AddProductModal from './components/AddProductModal';
import FirebaseGuideModal from './components/FirebaseGuideModal';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState(null);

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [activeTab, setActiveTab] = useState('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [viewMode, setViewMode] = useState('table');

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [activities, setActivities] = useState([]);
  const [toast, setToast] = useState('');

  const isMountedRef = useRef(true);
  const productsRef = useRef(products);
  productsRef.current = products;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Subscribe to OAuth + JWT token rotation lifecycle with cleanup
  useEffect(() => {
    const unsubscribeAuth = subscribeAuthState(({ user: nextUser }) => {
      if (!isMountedRef.current) return;
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        clearProductCache();
        setProducts([]);
        setLoading(false);
      }
    });

    return () => unsubscribeAuth();
  }, []);

  // Subscribe to Firestore Pub/Sub (or Local Demo storage) only while authenticated
  useEffect(() => {
    if (!authReady) return undefined;
    if (isFirebaseConfigured && !user) return undefined;

    setLoading(true);
    const unsubscribeProducts = subscribeProducts(
      (items) => {
        if (!isMountedRef.current) return;
        setProducts(items);
        setLoading(false);
        setLoadError('');
      },
      (error) => {
        if (!isMountedRef.current) return;
        setLoadError(error?.message || 'Unable to connect to Firestore.');
        setLoading(false);
      }
    );

    return () => unsubscribeProducts();
  }, [authReady, user]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  function pushActivity(type, message) {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      message,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setActivities((prev) => [entry, ...prev].slice(0, 8));
  }

  const lowStockCount = useMemo(
    () => products.filter((item) => item.stock <= item.minStock).length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const queryText = deferredSearch.trim().toLowerCase();

    return products.filter((product) => {
      if (activeTab === 'alerts' && product.stock > product.minStock) {
        return false;
      }
      if (selectedCategory !== 'All' && product.category !== selectedCategory) {
        return false;
      }
      if (queryText) {
        const matchesName = product.name.toLowerCase().includes(queryText);
        const matchesSku = product.sku.toLowerCase().includes(queryText);
        return matchesName || matchesSku;
      }
      return true;
    });
  }, [products, activeTab, selectedCategory, deferredSearch]);

  async function handleAddProduct(formData, idempotencyKey) {
    const created = await addProduct(formData, idempotencyKey);
    if (!isMountedRef.current) return;
    pushActivity('added', `Added "${created.name}" (${created.sku})`);
    setToast(`Added "${created.name}" to inventory`);
  }

  async function handleUpdateStock(product, nextStock) {
    const safeStock = Math.max(0, nextStock);
    const previousProducts = productsRef.current;

    // Optimistic UI update with rollback snapshot
    setProducts((prev) =>
      prev.map((item) => (item.id === product.id ? { ...item, stock: safeStock } : item))
    );

    try {
      await updateProductStock(product.id, safeStock);
      if (!isMountedRef.current) return;
      pushActivity('updated', `Updated "${product.name}" stock to ${safeStock}`);
    } catch (err) {
      if (!isMountedRef.current) return;
      // Roll back optimistic state on failure
      setProducts(previousProducts);
      pushActivity('deleted', `Rolled back stock change for "${product.name}"`);
      setToast(err?.message || 'Stock update failed — changes rolled back');
    }
  }

  async function handleDeleteProduct(product) {
    const previousProducts = productsRef.current;

    // Optimistic removal with rollback snapshot
    setProducts((prev) => prev.filter((item) => item.id !== product.id));

    try {
      await deleteProduct(product.id);
      if (!isMountedRef.current) return;
      pushActivity('deleted', `Deleted "${product.name}" (${product.sku})`);
      setToast(`Deleted "${product.name}"`);
    } catch (err) {
      if (!isMountedRef.current) return;
      // Roll back optimistic delete on failure
      setProducts(previousProducts);
      pushActivity('updated', `Rolled back delete for "${product.name}"`);
      setToast(err?.message || 'Delete failed — item restored');
    }
  }

  function handleResetDemo() {
    resetDemoProducts();
    pushActivity('updated', 'Restored starter demo inventory');
    setToast('Starter demo items restored');
  }

  async function handleGoogleSignIn() {
    try {
      await signInWithGoogle();
      setToast('Signed in with Google OAuth');
    } catch (err) {
      setToast(err?.message || 'Google Sign-In failed');
    }
  }

  async function handleRotateToken() {
    try {
      const meta = await rotateJwtToken();
      if (meta) {
        pushActivity('updated', 'Rotated Firebase JWT session token');
        setToast('JWT session token rotated');
      }
    } catch (err) {
      setToast(err?.message || 'Unable to rotate token');
    }
  }

  async function handleSignOut() {
    clearProductCache();
    await signOutUser();
    setToast('Signed out cleanly');
  }

  const pageTitle =
    activeTab === 'alerts'
      ? 'Low Stock Alerts'
      : activeTab === 'inventory'
        ? 'All Products'
        : 'Dashboard Overview';

  const requiresSignIn = isFirebaseConfigured && authReady && !user;

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        lowStockCount={lowStockCount}
        isFirebaseConfigured={isFirebaseConfigured}
        user={user}
        onOpenSetupGuide={() => setIsGuideOpen(true)}
        onResetDemo={handleResetDemo}
        onRotateToken={handleRotateToken}
        onSignOut={handleSignOut}
      />

      <main className="main-content">
        <header className="top-header">
          <div>
            <h2>{pageTitle}</h2>
            <p className="subtitle">
              Manage products, track stock thresholds, and add or remove inventory items.
            </p>
          </div>

          <div className="header-actions">
            <span className={`mode-pill ${isFirebaseConfigured ? 'live' : 'demo'}`}>
              <span className="dot" />
              {isFirebaseConfigured ? 'Firebase Live' : 'Local Demo Mode'}
            </span>
            {!requiresSignIn && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setIsAddModalOpen(true)}
              >
                <Plus size={17} />
                <span>Add Product</span>
              </button>
            )}
          </div>
        </header>

        {loadError && <div className="alert-banner">{loadError}</div>}

        {requiresSignIn ? (
          <section className="panel empty-state">
            <h3>Sign in to Access Firebase Inventory</h3>
            <p>
              Firebase Security Rules require an authenticated Google OAuth session with JWT token
              verification.
            </p>
            <button type="button" className="btn btn-primary" onClick={handleGoogleSignIn}>
              <LogIn size={16} />
              <span>Sign in with Google</span>
            </button>
          </section>
        ) : (
          <>
            {activeTab === 'overview' && <StatsGrid products={products} />}

            {loading ? (
              <div className="panel loading-panel">Loading inventory...</div>
            ) : (
              <div className={`content-grid ${activeTab === 'overview' ? 'with-aside' : ''}`}>
                <ProductList
                  products={filteredProducts}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  selectedCategory={selectedCategory}
                  onCategoryChange={setSelectedCategory}
                  viewMode={viewMode}
                  onViewModeChange={setViewMode}
                  onUpdateStock={handleUpdateStock}
                  onDeleteProduct={handleDeleteProduct}
                  onOpenAddModal={() => setIsAddModalOpen(true)}
                />

                {activeTab === 'overview' && <ActivityFeed activities={activities} />}
              </div>
            )}
          </>
        )}
      </main>

      <AddProductModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAddProduct={handleAddProduct}
      />

      <FirebaseGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        isFirebaseConfigured={isFirebaseConfigured}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
