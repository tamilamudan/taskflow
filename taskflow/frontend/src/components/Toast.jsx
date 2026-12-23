import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, RotateCcw, X } from 'lucide-react';

export default function Toast({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      onDismiss();
    }, 5000);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isError = toast.variant === 'error';

  return (
    <div className="toast-container" role="status" aria-live="polite">
      <div className={`toast${isError ? ' error' : ''}`}>
        {isError ? (
          <AlertCircle size={18} className="toast-icon" />
        ) : (
          <CheckCircle2 size={18} className="toast-icon success" />
        )}
        <span className="toast-message">{toast.message}</span>
        {toast.onUndo ? (
          <button
            type="button"
            className="toast-undo-btn"
            onClick={() => {
              toast.onUndo();
              onDismiss();
            }}
          >
            <RotateCcw size={13} />
            Undo
          </button>
        ) : null}
        <button
          type="button"
          className="toast-close-btn"
          onClick={onDismiss}
          aria-label="Dismiss notification"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
