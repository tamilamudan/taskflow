import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleUseDemo = () => {
    setEmail('demo@taskflow.com');
    setPassword('Demo@123');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login({
        email: email.trim(),
        password,
        rememberMe,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Invalid email or password. Please try again.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-shell">
        <aside className="auth-showcase" aria-hidden="true">
          <div className="auth-showcase-inner">
            <div className="auth-brand">
              <div className="brand-mark">
                <CheckSquare size={20} strokeWidth={2.4} />
              </div>
              <span className="brand-name">TaskFlow</span>
            </div>

            <h2 className="showcase-heading">
              Focus on what matters, one clear step at a time.
            </h2>
            <p className="showcase-copy">
              A calm, Google Tasks-inspired workspace built to organize daily
              priorities, deadlines, and progress effortlessly.
            </p>

            <ul className="showcase-features">
              <li>
                <span className="showcase-icon">
                  <CalendarClock size={16} />
                </span>
                <span>Smart views for Today, Upcoming, and Completed</span>
              </li>
              <li>
                <span className="showcase-icon">
                  <CheckCircle2 size={16} />
                </span>
                <span>One-click completion with instant undo</span>
              </li>
              <li>
                <span className="showcase-icon">
                  <ShieldCheck size={16} />
                </span>
                <span>Private per-user task lists persisted in MySQL</span>
              </li>
            </ul>

            <div className="showcase-preview-card">
              <div className="preview-row">
                <span className="preview-check done" />
                <span className="preview-text done">
                  Finalize sprint roadmap
                </span>
                <span className="preview-chip blue">Done</span>
              </div>
              <div className="preview-row">
                <span className="preview-check" />
                <span className="preview-text">Review auth pull requests</span>
                <span className="preview-chip amber">Today</span>
              </div>
              <div className="preview-row">
                <span className="preview-check" />
                <span className="preview-text">Prepare demo walkthrough</span>
                <span className="preview-chip red">High</span>
              </div>
            </div>
          </div>
        </aside>

        <main className="auth-card">
          <div className="auth-brand auth-brand-mobile">
            <div className="brand-mark">
              <CheckSquare size={20} strokeWidth={2.4} />
            </div>
            <span className="brand-name">TaskFlow</span>
          </div>

          <h1 className="auth-title">Welcome back</h1>
          <p className="auth-subtitle">
            Sign in to continue to your TaskFlow workspace.
          </p>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {error ? (
              <div className="alert-error" role="alert">
                {error}
              </div>
            ) : null}

            <div className="form-group">
              <label htmlFor="login-email" className="form-label">
                Email address
              </label>
              <div className="input-with-icon">
                <Mail size={16} className="input-leading-icon" />
                <input
                  id="login-email"
                  type="email"
                  className="form-input"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="login-password" className="form-label">
                Password
              </label>
              <div className="input-with-icon input-with-toggle">
                <Lock size={16} className="input-leading-icon" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="auth-options-row">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Remember me for 30 days</span>
              </label>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              style={{ width: '100%' }}
              disabled={submitting}
            >
              {submitting ? 'Signing in...' : 'Login'}
            </button>
          </form>

          <div className="demo-box">
            <div className="demo-info">
              <strong>Demo Workspace</strong>
              <span>demo@taskflow.com / Demo@123</span>
            </div>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={handleUseDemo}
            >
              <Sparkles size={14} />
              Use Demo Account
            </button>
          </div>

          <div className="auth-footer">
            Don&apos;t have an account?{' '}
            <Link to="/register">Create an account</Link>
          </div>
        </main>
      </div>
    </div>
  );
}
