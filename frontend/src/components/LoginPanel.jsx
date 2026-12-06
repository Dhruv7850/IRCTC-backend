import { useEffect, useState } from 'react';
import { loginUser, refreshSession } from '../api/authClient';

export default function LoginPanel({
  mode,
  directUrl,
  prefillCredentials,
  currentUser,
  onLog,
  onLoginSuccess,
  onClearLocalUser,
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshLoading, setRefreshLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (prefillCredentials?.email) {
      setEmail(prefillCredentials.email);
      setPassword(prefillCredentials.password || '');
    }
  }, [prefillCredentials]);

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoading(true);
    setFeedback(null);

    const result = await loginUser({
      mode,
      directUrl,
      payload: { email, password },
    });
    onLog(result);
    setLoading(false);

    if (result.ok) {
      const user = result.responseBody?.loggedInUser || null;
      onLoginSuccess?.(user);
      setFeedback({
        type: 'success',
        text:
          result.responseBody?.message ||
          'Logged in successfully. accessToken & refreshToken cookies set.',
      });
    } else {
      setFeedback({
        type: 'error',
        text:
          result.responseBody?.message ||
          `Login failed (HTTP ${result.status})`,
      });
    }
  };

  const handleRefresh = async () => {
    setRefreshLoading(true);
    setFeedback(null);

    const result = await refreshSession({ mode, directUrl });
    onLog(result);
    setRefreshLoading(false);

    if (result.ok) {
      setFeedback({
        type: 'success',
        text:
          result.responseBody?.message ||
          'Access and Refresh Token reissued via cookie rotation.',
      });
    } else {
      setFeedback({
        type: 'error',
        text:
          result.responseBody?.message ||
          `Refresh failed (HTTP ${result.status})`,
      });
    }
  };

  return (
    <div className="stack">
      <div className="card">
        <div className="card-header">
          <div>
            <h2>Login with Email &amp; Password</h2>
            <p className="muted">
              Tests <code>POST /api/v1/auth/login</code>. Issues HttpOnly{' '}
              <code>accessToken</code> and <code>refreshToken</code> cookies and
              stores session JTI in Redis keyed by device fingerprint.
            </p>
          </div>
        </div>

        {feedback && (
          <div className={`alert alert-${feedback.type}`}>{feedback.text}</div>
        )}

        <form onSubmit={handleLogin} className="form-grid">
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@example.com"
              required
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </label>

          <div className="actions">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Logging in...' : 'Login'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={refreshLoading}
              onClick={handleRefresh}
            >
              {refreshLoading ? 'Rotating...' : 'Rotate Refresh Token (/refresh)'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3>Active Session State</h3>
            <p className="muted">
              Tokens are stored as <code>HttpOnly</code> cookies by the browser (not
              accessible to JS via <code>document.cookie</code>). Use{' '}
              <strong>Rotate Refresh Token</strong> above to verify the{' '}
              <code>refreshToken</code> cookie and Redis JTI rotation.
            </p>
          </div>
          {currentUser && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={onClearLocalUser}
            >
              Clear UI State
            </button>
          )}
        </div>

        {currentUser ? (
          <pre className="code-block">
            {JSON.stringify(currentUser, null, 2)}
          </pre>
        ) : (
          <div className="empty-state">
            No logged-in user in UI state yet. Log in or register to inspect the
            user object returned by the backend.
          </div>
        )}
      </div>
    </div>
  );
}
