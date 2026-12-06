import { useEffect, useState } from 'react';
import { sendOtp, verifyOtp } from '../api/authClient';

const INITIAL_FORM = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
};

export default function SignUpOtpPanel({
  mode,
  directUrl,
  onLog,
  onRegistered,
}) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('details'); // 'details' | 'otp'
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const handleFieldChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSendOtp = async (event) => {
    event.preventDefault();
    setLoading(true);
    setFeedback(null);

    const result = await sendOtp({ mode, directUrl, payload: form });
    onLog(result);
    setLoading(false);

    if (result.ok) {
      setStep('otp');
      setSecondsLeft(300);
      setFeedback({
        type: 'success',
        text:
          result.responseBody?.message ||
          'OTP sent successfully. Check your email (otp_session cookie set).',
      });
    } else {
      setFeedback({
        type: 'error',
        text:
          result.responseBody?.message ||
          `Failed with HTTP ${result.status} (${result.statusText})`,
      });
    }
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    setLoading(true);
    setFeedback(null);

    const result = await verifyOtp({ mode, directUrl, otp: otp.trim() });
    onLog(result);
    setLoading(false);

    if (result.ok) {
      const createdUser = result.responseBody?.data || null;
      setFeedback({
        type: 'success',
        text:
          result.responseBody?.message ||
          'User Account created successfully! You can now log in.',
      });
      onRegistered?.({
        email: form.email,
        password: form.password,
        user: createdUser,
      });
    } else {
      setFeedback({
        type: 'error',
        text:
          result.responseBody?.message ||
          `OTP verification failed (HTTP ${result.status})`,
      });
    }
  };

  const handleResend = async () => {
    setLoading(true);
    setFeedback(null);
    const result = await sendOtp({ mode, directUrl, payload: form });
    onLog(result);
    setLoading(false);

    if (result.ok) {
      setSecondsLeft(300);
      setFeedback({
        type: 'success',
        text: 'New OTP sent. Previous otp_session cookie refreshed.',
      });
    } else {
      setFeedback({
        type: 'error',
        text: result.responseBody?.message || `Resend failed (HTTP ${result.status})`,
      });
    }
  };

  const formatTimer = (sec) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2>Sign Up &amp; Email OTP Verification</h2>
          <p className="muted">
            Tests <code>POST /api/v1/auth/send-otp</code> &rarr;{' '}
            <code>POST /api/v1/auth/verify-otp</code> using HttpOnly{' '}
            <code>otp_session</code> cookie.
          </p>
        </div>
        <div className="step-pills">
          <span className={`pill ${step === 'details' ? 'pill-active' : 'pill-done'}`}>
            1. Details
          </span>
          <span className={`pill ${step === 'otp' ? 'pill-active' : ''}`}>
            2. Verify OTP
          </span>
        </div>
      </div>

      {feedback && (
        <div className={`alert alert-${feedback.type}`}>{feedback.text}</div>
      )}

      {step === 'details' ? (
        <form onSubmit={handleSendOtp} className="form-grid">
          <div className="row-2">
            <label className="field">
              <span>First Name</span>
              <input
                name="firstName"
                value={form.firstName}
                onChange={handleFieldChange}
                placeholder="Yash"
                required
              />
            </label>
            <label className="field">
              <span>Last Name</span>
              <input
                name="lastName"
                value={form.lastName}
                onChange={handleFieldChange}
                placeholder="Kumar"
                required
              />
            </label>
          </div>

          <label className="field">
            <span>Email</span>
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleFieldChange}
              placeholder="user@example.com"
              required
            />
          </label>

          <div className="row-2">
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={handleFieldChange}
                placeholder="••••••••"
                required
              />
            </label>
            <label className="field">
              <span>Confirm Password</span>
              <input
                type="password"
                name="confirmPassword"
                value={form.confirmPassword}
                onChange={handleFieldChange}
                placeholder="••••••••"
                required
              />
            </label>
          </div>

          <div className="actions">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Sending OTP...' : 'Send OTP'}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setStep('otp')}
            >
              Already have OTP?
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="form-grid">
          <div className="info-banner">
            <div>
              OTP sent to <strong>{form.email || 'your email'}</strong>
            </div>
            {secondsLeft > 0 && (
              <span className="mono">Expires in {formatTimer(secondsLeft)}</span>
            )}
          </div>

          <label className="field">
            <span>One-Time Password (OTP)</span>
            <input
              name="otp"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="Enter OTP from email"
              autoFocus
              required
            />
          </label>

          <div className="actions">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Verifying...' : 'Verify OTP & Create Account'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={loading || !form.email}
              onClick={handleResend}
            >
              Resend OTP
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setStep('details');
                setFeedback(null);
              }}
            >
              Back
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
