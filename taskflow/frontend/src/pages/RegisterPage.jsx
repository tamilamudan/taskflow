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
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const errors = {};
    if (!name.trim()) {
      errors.name = 'Full name is required.';
    }
    if (!email.trim()) {
      errors.email = 'Email is required.';
    } else if (!EMAIL_REGEX.test(email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }
    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your password.';
    } else if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    return errors;
  };

  const clearFieldError = (field) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (apiError) setApiError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        confirmPassword,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Registration failed. Please check your details and try again.';
      setApiError(message);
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
              Build momentum with a workspace designed for clarity.
            </h2>
            <p className="showcase-copy">
              Create your personal TaskFlow account in seconds and keep every
              deadline, priority, and milestone in sync.
            </p>

            <ul className="showcase-features">
              <li>
                <span className="showcase-icon">
                  <CalendarClock size={16} />
                </span>
                <span>Automatic Today &amp; Upcoming scheduling</span>
              </li>
              <li>
                <span className="showcase-icon">
                  <CheckCircle2 size={16} />
                </span>
                <span>Priority levels, statuses, and overdue alerts</span>
              </li>
              <li>
                <span className="showcase-icon">
                  <ShieldCheck size={16} />
                </span>
                <span>Protected with bcrypt hashing &amp; JWT sessions</span>
              </li>
            </ul>
          </div>
        </aside>

        <main className="auth-card">
          <div className="auth-brand auth-brand-mobile">
            <div className="brand-mark">
              <CheckSquare size={20} strokeWidth={2.4} />
            </div>
            <span className="brand-name">TaskFlow</span>
          </div>

          <h1 className="auth-title">Create your account</h1>
          <p className="auth-subtitle">
            Start organizing your daily work in seconds.
          </p>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {apiError ? (
              <div className="alert-error" role="alert">
                {apiError}
              </div>
            ) : null}

            <div className="form-group">
              <label htmlFor="register-name" className="form-label">
                Full name
              </label>
              <div className="input-with-icon">
                <User size={16} className="input-leading-icon" />
                <input
                  id="register-name"
                  type="text"
                  className={`form-input${fieldErrors.name ? ' has-error' : ''}`}
                  placeholder="Alex Morgan"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    clearFieldError('name');
                  }}
                  autoComplete="name"
                  required
                />
              </div>
              {fieldErrors.name ? (
                <span className="field-error">{fieldErrors.name}</span>
              ) : null}
            </div>

            <div className="form-group">
              <label htmlFor="register-email" className="form-label">
                Email address
              </label>
              <div className="input-with-icon">
                <Mail size={16} className="input-leading-icon" />
                <input
                  id="register-email"
                  type="email"
                  className={`form-input${fieldErrors.email ? ' has-error' : ''}`}
                  placeholder="alex@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearFieldError('email');
                  }}
                  autoComplete="email"
                  required
                />
              </div>
              {fieldErrors.email ? (
                <span className="field-error">{fieldErrors.email}</span>
              ) : null}
            </div>

            <div className="form-group">
              <label htmlFor="register-password" className="form-label">
                Password
              </label>
              <div className="input-with-icon input-with-toggle">
                <Lock size={16} className="input-leading-icon" />
                <input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  className={`form-input${
                    fieldErrors.password ? ' has-error' : ''
                  }`}
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearFieldError('password');
                  }}
                  autoComplete="new-password"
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
              {fieldErrors.password ? (
                <span className="field-error">{fieldErrors.password}</span>
              ) : null}
            </div>

            <div className="form-group">
              <label htmlFor="register-confirm-password" className="form-label">
                Confirm password
              </label>
              <div className="input-with-icon input-with-toggle">
                <Lock size={16} className="input-leading-icon" />
                <input
                  id="register-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  className={`form-input${
                    fieldErrors.confirmPassword ? ' has-error' : ''
                  }`}
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    clearFieldError('confirmPassword');
                  }}
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword
                      ? 'Hide confirm password'
                      : 'Show confirm password'
                  }
                >
                  {showConfirmPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
              {fieldErrors.confirmPassword ? (
                <span className="field-error">
                  {fieldErrors.confirmPassword}
                </span>
              ) : null}
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              style={{ width: '100%' }}
              disabled={submitting}
            >
              {submitting ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <div className="auth-footer">
            Already have an account? <Link to="/login">Sign in</Link>
          </div>
        </main>
      </div>
    </div>
  );
}
