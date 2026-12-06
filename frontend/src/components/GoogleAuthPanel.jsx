import { useEffect, useRef, useState } from 'react';
import { verifyGoogleIdToken } from '../api/authClient';

function decodeJwtPreview(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const decodePart = (str) =>
      JSON.parse(atob(str.replace(/-/g, '+').replace(/_/g, '/')));
    return {
      header: decodePart(parts[0]),
      payload: decodePart(parts[1]),
    };
  } catch {
    return null;
  }
}

export default function GoogleAuthPanel({
  mode,
  directUrl,
  onLog,
  onLoginSuccess,
}) {
  const buttonContainerRef = useRef(null);
  const [clientId, setClientId] = useState(
    import.meta.env.VITE_GOOGLE_CLIENT_ID || ''
  );
  const [routePath, setRoutePath] = useState('/google');
  const [idToken, setIdToken] = useState('');
  const [gsiReady, setGsiReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const checkGsi = () => Boolean(window.google?.accounts?.id);
    if (checkGsi()) {
      setGsiReady(true);
      return undefined;
    }
    const interval = setInterval(() => {
      if (checkGsi()) {
        setGsiReady(true);
        clearInterval(interval);
      }
    }, 300);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!gsiReady || !clientId || !buttonContainerRef.current) return;
    try {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          if (response?.credential) {
            setIdToken(response.credential);
            setFeedback({
              type: 'success',
              text: 'Google ID Token captured from Google Identity Services.',
            });
          }
        },
      });
      buttonContainerRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(buttonContainerRef.current, {
        theme: 'filled_black',
        size: 'large',
        width: 300,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: `Google Sign-In init error: ${err.message}`,
      });
    }
  }, [gsiReady, clientId]);

  const handleSendToBackend = async (event) => {
    event.preventDefault();
    if (!idToken.trim()) return;
    setLoading(true);
    setFeedback(null);

    const result = await verifyGoogleIdToken({
      mode,
      directUrl,
      idToken: idToken.trim(),
      routePath: routePath.startsWith('/') ? routePath : `/${routePath}`,
    });
    onLog(result);
    setLoading(false);

    if (result.ok) {
      if (result.responseBody?.loggedInUser) {
        onLoginSuccess?.(result.responseBody.loggedInUser);
      }
      setFeedback({
        type: 'success',
        text: result.responseBody?.message || 'Google login successful.',
      });
    } else {
      setFeedback({
        type: 'error',
        text:
          result.status === 404
            ? `HTTP 404: ${result.url} is not mounted yet on the backend.`
            : result.responseBody?.message ||
              `Google verification failed (HTTP ${result.status})`,
      });
    }
  };

  const decoded = idToken ? decodeJwtPreview(idToken.trim()) : null;

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2>Google OAuth Token Tester</h2>
          <p className="muted">
            Captures a Google <code>idToken</code> via Google Identity Services and
            sends <code>{`{ idToken }`}</code> to your backend.
          </p>
        </div>
      </div>

      <div className="alert alert-warning">
        <strong>Backend note:</strong> <code>verifyGoogleToken</code> exists in{' '}
        <code>auth.controller.js</code>, but <code>auth.route.js</code> currently
        only mounts <code>/send-otp</code>, <code>/verify-otp</code>,{' '}
        <code>/login</code>, and <code>/refresh</code>. Sending to{' '}
        <code>/google</code> will return <code>404</code> until you mount the route
        on the backend.
      </div>

      {feedback && (
        <div className={`alert alert-${feedback.type}`}>{feedback.text}</div>
      )}

      <div className="form-grid">
        <div className="row-2">
          <label className="field">
            <span>Google Client ID</span>
            <input
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              placeholder="Google OAuth Client ID"
            />
          </label>
          <label className="field">
            <span>Backend Route Path (under /api/v1/auth)</span>
            <input
              value={routePath}
              onChange={(e) => setRoutePath(e.target.value)}
              placeholder="/google"
            />
          </label>
        </div>

        <div className="gsi-box">
          <span className="muted">1. Sign in with Google to obtain an ID Token:</span>
          <div ref={buttonContainerRef} className="gsi-button-slot" />
          {!gsiReady && (
            <span className="muted">Loading Google Identity script...</span>
          )}
        </div>

        <form onSubmit={handleSendToBackend} className="form-grid">
          <label className="field">
            <span>2. Captured or Pasted Google ID Token</span>
            <textarea
              rows={3}
              value={idToken}
              onChange={(e) => setIdToken(e.target.value)}
              placeholder="Paste or capture a Google JWT idToken here..."
            />
          </label>

          {decoded && (
            <div>
              <div className="muted" style={{ marginBottom: '0.4rem' }}>
                Decoded ID Token Payload Preview:
              </div>
              <pre className="code-block">
                {JSON.stringify(decoded.payload, null, 2)}
              </pre>
            </div>
          )}

          <div className="actions">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || !idToken.trim()}
            >
              {loading ? 'Sending...' : `POST /api/v1/auth${routePath}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
