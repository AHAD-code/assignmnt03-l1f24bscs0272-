import { History, PlusCircle, Trash2, RefreshCw } from 'lucide-react';

const ACTION_ICON = {
  added: PlusCircle,
  deleted: Trash2,
  updated: RefreshCw,
};

export default function ActivityFeed({ activities }) {
  return (
    <aside className="panel activity-panel">
      <div className="panel-header compact">
        <div className="activity-title">
          <History size={18} />
          <h2>Recent Activity</h2>
        </div>
      </div>

      {activities.length === 0 ? (
        <p className="activity-empty">
          Add, update, or delete a product to see live dashboard activity here.
        </p>
      ) : (
        <ul className="activity-list">
          {/* Activity list rendered with unique key={entry.id} */}
          {activities.map((entry) => {
            const Icon = ACTION_ICON[entry.type] || RefreshCw;
            return (
              <li key={entry.id} className={`activity-item ${entry.type}`}>
                <div className="activity-icon">
                  <Icon size={15} />
                </div>
                <div className="activity-body">
                  <p>{entry.message}</p>
                  <span>{entry.time}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
