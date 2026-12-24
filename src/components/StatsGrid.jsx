import { Boxes, DollarSign, AlertCircle, Layers } from 'lucide-react';

export default function StatsGrid({ products }) {
  const totalProducts = products.length;
  const totalUnits = products.reduce((sum, item) => sum + item.stock, 0);
  const lowStockItems = products.filter((item) => item.stock <= item.minStock).length;
  const totalValue = products.reduce((sum, item) => sum + item.price * item.stock, 0);

  const statCards = [
    {
      id: 'total-products',
      label: 'Total Products',
      value: totalProducts,
      hint: 'Unique SKUs tracked',
      icon: Boxes,
      tone: 'indigo',
    },
    {
      id: 'total-units',
      label: 'Total Stock Units',
      value: totalUnits.toLocaleString(),
      hint: 'Available across warehouse',
      icon: Layers,
      tone: 'emerald',
    },
    {
      id: 'low-stock',
      label: 'Low / Out of Stock',
      value: lowStockItems,
      hint: 'At or below threshold',
      icon: AlertCircle,
      tone: lowStockItems > 0 ? 'amber' : 'emerald',
    },
    {
      id: 'inventory-value',
      label: 'Inventory Value',
      value: `$${totalValue.toLocaleString(undefined, {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      })}`,
      hint: 'Estimated retail value',
      icon: DollarSign,
      tone: 'blue',
    },
  ];

  return (
    <section className="stats-grid" aria-label="Inventory Summary">
      {/* React list rendering with unique key={stat.id} */}
      {statCards.map((stat) => {
        const Icon = stat.icon;
        return (
          <article key={stat.id} className={`stat-card tone-${stat.tone}`}>
            <div className="stat-top">
              <span className="stat-label">{stat.label}</span>
              <div className="stat-icon">
                <Icon size={18} />
              </div>
            </div>
            <div className="stat-value">{stat.value}</div>
            <div className="stat-hint">{stat.hint}</div>
          </article>
        );
      })}
    </section>
  );
}
