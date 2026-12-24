import { useEffect } from 'react';
import { X, Database } from 'lucide-react';

export default function FirebaseGuideModal({ isOpen, onClose, isFirebaseConfigured }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="guide-title">
      <div className="modal-card">
        <div className="modal-header">
          <div className="activity-title">
            <Database size={20} />
            <div>
              <h2 id="guide-title">Firebase Setup &amp; Security</h2>
              <p>
                Current mode:{' '}
                <strong>{isFirebaseConfigured ? 'Firebase Live' : 'Local Demo Mode'}</strong>
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <div className="guide-body">
          <ol className="guide-steps">
            <li>
              Open the <strong>Firebase Console</strong> and create a new project.
            </li>
            <li>
              Enable <strong>Authentication &rarr; Sign-in method &rarr; Google</strong> for OAuth
              2.0 login and automatic JWT token rotation.
            </li>
            <li>
              Go to <strong>Build &rarr; Firestore Database</strong>, create your database, and
              publish the schema-validated rules from <code>firestore.rules</code>.
            </li>
            <li>
              Copy <code>.env.example</code> to <code>.env</code> and paste your{' '}
              <code>VITE_FIREBASE_*</code> keys from Project Settings.
            </li>
            <li>
              Restart <code>npm run dev</code>. Real-time Pub/Sub sync, idempotency, retries, and
              optimistic rollback will run against Cloud Firestore.
            </li>
          </ol>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
