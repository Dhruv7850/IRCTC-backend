import { useState } from 'react';

function maskSensitive(obj, revealSecrets) {
  if (!obj || typeof obj !== 'object' || revealSecrets) return obj;
  const clone = { ...obj };
  for (const key of ['password', 'confirmPassword', 'idToken']) {
    if (typeof clone[key] === 'string' && clone[key].length > 0) {
      clone[key] =
        key === 'idToken'
          ? `${clone[key].slice(0, 18)}...(${clone[key].length} chars)`
          : '••••••••';
    }
  }
  return clone;
}

export default function NetworkLogPanel({ logs, onClear }) {
  const [revealSecrets, setRevealSecrets] = useState(false);

  return (
    <aside className="card inspector-card">
      <div className="card-header">
        <div>
          <h2>Request / Response Inspector</h2>
          <p className="muted">
            Live trace of requests sent with <code>credentials: &apos;include&apos;</code>
          </p>
        </div>
        <div className="actions">
          <label className="checkbox-inline">
            <input
              type="checkbox"
              checked={revealSecrets}
              onChange={(e) => setRevealSecrets(e.target.checked)}
            />
            <span>Show secrets</span>
          </label>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onClear}
            disabled={logs.length === 0}
          >
            Clear
          </button>
        </div>
      </div>

      {logs.length === 0 ? (
        <div className="empty-state">
          No requests yet. Trigger Send OTP, Verify OTP, Login, or Refresh to
          inspect the backend responses here.
        </div>
      ) : (
        <div className="log-list">
          {logs.map((entry) => (
            <div key={entry.id} className="log-item">
              <div className="log-meta">
                <span
                  className={`status-badge ${
                    entry.ok ? 'status-ok' : 'status-err'
                  }`}
                >
                  {entry.status || 'ERR'}
                </span>
                <span className="mono method-tag">{entry.method}</span>
                <span className="mono url-text" title={entry.url}>
                  {entry.url}
                </span>
                <span className="muted mono">
                  {entry.durationMs}ms &middot; {entry.timestamp}
                </span>
              </div>

              {entry.requestBody && (
                <details>
                  <summary>Request Body</summary>
                  <pre className="code-block">
                    {JSON.stringify(
                      maskSensitive(entry.requestBody, revealSecrets),
                      null,
                      2
                    )}
                  </pre>
                </details>
              )}

              <details open>
                <summary>Response Body</summary>
                <pre className="code-block">
                  {typeof entry.responseBody === 'string'
                    ? entry.responseBody
                    : JSON.stringify(entry.responseBody, null, 2)}
                </pre>
              </details>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
