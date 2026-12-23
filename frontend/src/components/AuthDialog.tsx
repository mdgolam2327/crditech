import { useUI, closeDialog, openDialog } from '../store/ui';

import { useState, useEffect } from 'react';
import { auth } from '../services/auth';
export function AuthDialog() {
  const dialog = useUI((s) => s.dialog);
  const [busy, setBusy] = useState('');
  const [error, showAuthError] = useState('');
  const register = dialog === 'register';
  const open = register || dialog === 'login';
  useEffect(() => {
    showAuthError('');
  }, [dialog]);
  useEffect(() => {
    if (!open) return;
    const register = useUI.getState().dialog === 'register';
    const timer = setTimeout(
      () => document.getElementById(register ? 'reg-name' : 'login-identifier')?.focus(),
      100
    );
    return () => clearTimeout(timer);
  }, [open]);
  async function login(e: React.FormEvent<HTMLFormElement>) {
    const loginForm = e.currentTarget;
    e.preventDefault();
    showAuthError('');
    const identifier = document.querySelector<HTMLInputElement>('#login-identifier')?.value.trim();
    const password = document.querySelector<HTMLInputElement>('#login-password')?.value;
    if (!identifier) {
      showAuthError('Please enter your email address or mobile number.');
      return;
    }
    if (!password) {
      showAuthError('Please enter your password.');
      return;
    }

    try {
      setBusy('login');
      const res = await auth.login({ identifier, password });
      closeDialog();
      loginForm.reset();

      window.showToast?.('Welcome Back!', `Logged in as ${res.user.fullName || 'User'}.`, 'success');
    } catch (err) {
      showAuthError(
        (err instanceof Error ? err.message : '') || 'Login failed. Please check your credentials.'
      );
    } finally {
      setBusy('');
    }
  }
  async function demo() {
    showAuthError('');
    setBusy('demo');
    try {
      const demoUser = {
        fullName: 'Maya Patel',
        email: 'maya.patel@crditeach.org',
        phone: '+880 1712-345678',
        password: 'demoPassword123',
        address: 'House 42, Road 11, Banani, Dhaka, Bangladesh',
      };

      try {
        await auth.register(demoUser);
      } catch (e) {
        await auth.login({ identifier: demoUser.email, password: demoUser.password });
      }

      closeDialog();
      window.showToast?.('Demo Sign In', 'Logged in as Maya Patel! Opening full profile.', 'success');
      if (window.navigateTo) window.navigateTo('profile');
    } catch (err) {
      showAuthError((err instanceof Error ? err.message : '') || 'Demo sign in failed.');
    } finally {
      setBusy('');
    }
  }
  async function signup(e: React.FormEvent<HTMLFormElement>) {
    const regForm = e.currentTarget;
    e.preventDefault();
    showAuthError('');
    const fullName = document.querySelector<HTMLInputElement>('#reg-name')?.value.trim();
    const email = document.querySelector<HTMLInputElement>('#reg-email')?.value.trim();
    const phone = document.querySelector<HTMLInputElement>('#reg-phone')?.value.trim();
    const password = document.querySelector<HTMLInputElement>('#reg-password')?.value;
    if (!fullName || fullName.length < 2) {
      showAuthError('Please enter your full name (minimum 2 characters).');
      return;
    }
    if (!email || !email.includes('@')) {
      showAuthError('Please enter a valid email address.');
      return;
    }
    if (!phone || phone.length < 6) {
      showAuthError('Please enter a valid mobile number.');
      return;
    }
    if (!password || password.length < 6) {
      showAuthError('Password must be at least 6 characters long.');
      return;
    }

    try {
      setBusy('register');
      const res = await auth.register({ fullName, email, phone, password });
      closeDialog();
      regForm.reset();

      window.showToast?.('Registration Complete!', `Welcome to Crditeach, ${res.user.fullName}!`, 'success');
    } catch (err) {
      showAuthError((err instanceof Error ? err.message : '') || 'Registration failed. Please try again.');
    } finally {
      setBusy('');
    }
  }
  return (
    <div
      id="auth-modal"
      className={'modal-backdrop' + (open ? ' open' : '')}
      aria-hidden={!open}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeDialog();
      }}
    >
      <div className="modal-card modal-card-auth">
        <button
          className="modal-close-btn"
          id="close-auth-modal"
          aria-label="Close modal"
          onClick={closeDialog}
        >
          ×
        </button>

        <div className="modal-header auth-modal-header">
          <div className="modal-icon-badge auth-glow">🔐</div>
          <div>
            <h2 className="modal-title" id="auth-modal-title">
              {register ? 'Create your Crditeach Account' : 'Sign In to Crditeach'}
            </h2>
            <p className="modal-subtitle" id="auth-modal-subtitle">
              {register
                ? 'Join the peer knowledge-sharing network'
                : 'Access your courses, teaching credits, and ad-free learning'}
            </p>
          </div>
        </div>
        <div className="auth-tabs-strip">
          <button
            id="auth-tab-login"
            type="button"
            className={'auth-tab-btn' + (register ? '' : ' active')}
            onClick={() => openDialog('login')}
          >
            Sign In
          </button>
          <button
            id="auth-tab-register"
            type="button"
            className={'auth-tab-btn' + (register ? ' active' : '')}
            onClick={() => openDialog('register')}
          >
            Register
          </button>
        </div>

        <div
          className="auth-alert error-alert"
          id="auth-error-alert"
          style={{ display: error ? 'block' : 'none' }}
        >
          {error}
        </div>
        <div className="auth-alert success-alert" id="auth-success-alert" style={{ display: 'none' }} />

        <form
          id="auth-login-form"
          className="auth-form"
          autoComplete="on"
          style={{ display: register ? 'none' : 'block' }}
          onSubmit={login}
        >
          <div className="form-group">
            <label htmlFor="login-identifier">Email Address or Mobile Number *</label>
            <div className="input-with-icon">
              <span className="field-icon">👤</span>
              <input
                type="text"
                id="login-identifier"
                placeholder="e.g. name@example.com or +8801700000000"
                required
              />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="login-password">Password *</label>
            <div className="input-with-icon">
              <span className="field-icon">🔒</span>
              <input type="password" id="login-password" placeholder="Enter your password" required />
            </div>
          </div>
          <button
            type="submit"
            className="btn btn-primary btn-glow btn-block"
            id="btn-submit-login"
            disabled={busy === 'login'}
          >
            {busy === 'login' ? 'Signing In...' : 'Sign In to Account'}
          </button>
          <div className="auth-divider-strip">
            <span>or explore demo</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-block btn-demo-shortcut"
            id="btn-demo-login"
            onClick={demo}
            disabled={busy === 'demo'}
          >
            {busy === 'demo' ? '⚡ Signing In as Demo User...' : '⚡ One-Click Demo Sign In (Maya Patel)'}
          </button>
          <div className="auth-switch-footer">
            <span>Don't have an account?</span>{' '}
            <a
              href={'#'}
              id="link-to-register"
              onClick={(e) => {
                e.preventDefault();
                openDialog('register');
              }}
            >
              Register
            </a>
          </div>
        </form>

        <form
          id="auth-register-form"
          className="auth-form"
          autoComplete="on"
          style={{ display: register ? 'block' : 'none' }}
          onSubmit={signup}
        >
          <div className="form-group">
            <label htmlFor="reg-name">Full Name *</label>
            <div className="input-with-icon">
              <span className="field-icon">👤</span>
              <input type="text" id="reg-name" placeholder="e.g. Jane Doe" required />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="reg-email">Email Address *</label>
            <div className="input-with-icon">
              <span className="field-icon">✉️</span>
              <input type="email" id="reg-email" placeholder="e.g. name@example.com" required />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="reg-phone">Mobile Number *</label>
            <div className="input-with-icon">
              <span className="field-icon">📱</span>
              <input type="tel" id="reg-phone" placeholder="e.g. +880 1712-345678" required />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="reg-password">Password (min 6 characters) *</label>
            <div className="input-with-icon">
              <span className="field-icon">🔒</span>
              <input type="password" id="reg-password" placeholder="••••••••" required />
            </div>
          </div>
          <button
            type="submit"
            className="btn btn-primary btn-glow btn-block"
            id="btn-submit-register"
            disabled={busy === 'register'}
          >
            {busy === 'register' ? 'Creating Account...' : 'Create Account & Register'}
          </button>
          <div className="auth-switch-footer">
            <span>Already have an account?</span>{' '}
            <a
              href={'#'}
              id="link-to-login"
              onClick={(e) => {
                e.preventDefault();
                openDialog('login');
              }}
            >
              Sign In
            </a>
          </div>
        </form>
      </div>
    </div>
  );
}
