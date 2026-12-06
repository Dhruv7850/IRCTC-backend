import { useEffect, useState } from 'react';
import { pingBackend } from './api/authClient';
import SignUpOtpPanel from './components/SignUpOtpPanel';
import LoginPanel from './components/LoginPanel';
import GoogleAuthPanel from './components/GoogleAuthPanel';
import NetworkLogPanel from './components/NetworkLogPanel';

const TABS = [
  { id: 'signup', label: '1. Sign Up & OTP' },
  { id: 'login', label: '2. Login & Refresh' },
  { id: 'google', label: '3. Google OAuth' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('signup');
  const [mode, setMode] = useState(
    import.meta.env.VITE_API_MODE === 'direct' ? 'direct' : 'proxy'
  );
  const [directUrl, setDirectUrl] = useState(
    import.meta.env.VITE_DIRECT_BACKEND_URL || 'http://localhost:4001'
  );
  const [backendStatus, setBackendStatus] = useState({
    state: 'idle',
    text: 'Checking...',
  });
  const [logs, setLogs] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [prefillCredentials, setPrefillCredentials] = useState(null);

  const appendLog = (entry) => {
    setLogs((prev) => [entry, ...prev].slice(0, 30));
  };

  const checkHealth = async (logResult = false) => {
    setBackendStatus({ state: 'checking', text: 'Pinging...' });
    const res = await pingBackend({ mode, directUrl });
    if (logResult) appendLog(res);

    if (res.ok) {
      setBackendStatus({
        state: 'up',
        text:
          typeof res.responseBody === 'string'
            ? res.responseBody
            : 'User Service Online',
      });
    } else {
      setBackendStatus({
        state: 'down',
        text: res.status ? `HTTP ${res.status}` : 'Offline / Unreachable',
      });
    }
  };

  useEffect(() => {
    checkHealth(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, directUrl]);

  const handleRegistered = ({ email, password, user }) => {
    setPrefillCredentials({ email, password });
    if (user) {
      setCurrentUser(user);
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-badge">IRCTC</div>
          <div>
            <h1>Authentication Workflow Tester</h1>
            <p className="muted">
              Connected to <code>user-service</code> (<code>/api/v1/auth</code>)
            </p>
          </div>
        </div>

        <div className="connection-bar">
          <div className={`health-pill health-${backendStatus.state}`}>
            <span className="dot" />
            <span>{backendStatus.text}</span>
          </div>

          <label className="inline-control">
            <span className="muted">Transport:</span>
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="proxy">Vite Proxy (/api &rarr; :4001)</option>
              <option value="direct">Direct CORS URL</option>
            </select>
          </label>

          {mode === 'direct' && (
            <input
              className="url-input"
              value={directUrl}
              onChange={(e) => setDirectUrl(e.target.value)}
              placeholder="http://localhost:4001"
            />
          )}

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => checkHealth(true)}
          >
            Ping Backend
          </button>
        </div>
      </header>

      <main className="workspace">
        <section className="left-pane">
          <nav className="tabs" aria-label="Authentication flows">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`tab ${activeTab === tab.id ? 'tab-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {activeTab === 'signup' && (
            <SignUpOtpPanel
              mode={mode}
              directUrl={directUrl}
              onLog={appendLog}
              onRegistered={handleRegistered}
            />
          )}

          {activeTab === 'login' && (
            <LoginPanel
              mode={mode}
              directUrl={directUrl}
              prefillCredentials={prefillCredentials}
              currentUser={currentUser}
              onLog={appendLog}
              onLoginSuccess={(user) => setCurrentUser(user)}
              onClearLocalUser={() => setCurrentUser(null)}
            />
          )}

          {activeTab === 'google' && (
            <GoogleAuthPanel
              mode={mode}
              directUrl={directUrl}
              onLog={appendLog}
              onLoginSuccess={(user) => setCurrentUser(user)}
            />
          )}
        </section>

        <section className="right-pane">
          <NetworkLogPanel logs={logs} onClear={() => setLogs([])} />
        </section>
      </main>
    </div>
  );
}
