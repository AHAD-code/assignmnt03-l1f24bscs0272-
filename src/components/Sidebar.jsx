import {
  LayoutDashboard,
  Package,
  AlertTriangle,
  Database,
  HelpCircle,
  RotateCcw,
  ShieldCheck,
  LogOut,
  RefreshCw,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
  { id: 'inventory', label: 'All Products', icon: Package },
  { id: 'alerts', label: 'Low Stock Alerts', icon: AlertTriangle },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  lowStockCount,
  isFirebaseConfigured,
  user,
  onOpenSetupGuide,
  onResetDemo,
  onRotateToken,
  onSignOut,
}) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-icon">SP</div>
        <div>
          <h1>StockPulse</h1>
          <p>Inventory Dashboard</p>
        </div>
      </div>

      <nav className="nav-list" aria-label="Dashboard Navigation">
        {/* Render navigation links from a list with stable unique keys */}
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${isActive ? 'active' : ''}`}
              onClick={() => onSelectTab(item.id)}
            >
              <Icon size={18} />
              <span>{item.label}</span>
              {item.id === 'alerts' && lowStockCount > 0 && (
                <span className="nav-badge">{lowStockCount}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        {user && (
          <div className="user-card">
            <div className="user-row">
              <ShieldCheck size={16} />
              <div>
                <div className="user-name">{user.displayName}</div>
                <div className="user-email">{user.email}</div>
              </div>
            </div>
            {!user.isDemo && (
              <div className="user-actions">
                <button type="button" className="btn-link" onClick={onRotateToken}>
                  <RefreshCw size={13} />
                  <span>Rotate JWT</span>
                </button>
                <button type="button" className="btn-link secondary" onClick={onSignOut}>
                  <LogOut size={13} />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        )}

        <div className={`connection-card ${isFirebaseConfigured ? 'live' : 'demo'}`}>
          <div className="connection-header">
            <Database size={16} />
            <span>{isFirebaseConfigured ? 'Firebase Connected' : 'Local Demo Mode'}</span>
          </div>
          <p>
            {isFirebaseConfigured
              ? 'Pub/Sub real-time sync via WebChannel (Long Polling fallback).'
              : 'Saving to browser storage until Firebase .env keys are added.'}
          </p>
          <button type="button" className="btn-link" onClick={onOpenSetupGuide}>
            <HelpCircle size={14} />
            <span>{isFirebaseConfigured ? 'View Setup & Rules' : 'Connect Firebase'}</span>
          </button>
          {!isFirebaseConfigured && (
            <button type="button" className="btn-link secondary" onClick={onResetDemo}>
              <RotateCcw size={14} />
              <span>Reset Demo Items</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
