import { css } from '../utils/styles';
import { useUI, openDialog } from '../store/ui';

import { useState, useRef, useEffect } from 'react';
import { state } from '../store/state';
import { auth } from '../services/auth';
import { openOwnProfile } from '../pages/Profile';
export function Header() {
  const { view, version } = useUI();
  const [profile, setProfile] = useState(false);
  const [create, setCreate] = useState(false);
  const amount = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const counter = amount.current;
    if (counter) {
      counter.classList.remove('num-pop');
      void counter.offsetWidth;
      counter.classList.add('num-pop');
    }
  }, [version]);
  useEffect(() => {
    const outside = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      if (!event.target.closest('.profile-dropdown-wrapper')) setProfile(false);
      if (!event.target.closest('#upload-dropdown-group')) setCreate(false);
    };
    document.addEventListener('click', outside);
    return () => document.removeEventListener('click', outside);
  }, []);
  const user = auth.isAuthenticated() ? auth.user : null;
  const displayName = user?.fullName || state.user?.name || 'Member';
  const fallbackAvatar = 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + encodeURIComponent(displayName);
  async function signOut(e: React.MouseEvent) {
    e.stopPropagation();
    setProfile(false);
    localStorage.removeItem('crditeach_user');
    await auth.logout();
    window.showToast('Signed Out', 'You have been securely signed out.', 'info');
    window.navigateTo('marketplace');
    window.location.reload();
  }
  function goLive() {
    setCreate(false);
    if (auth.isAuthenticated() && auth.user?.id) {
      const existingLive = state.courses.find(
        (c) => c.isLive && String(c.userId) === String(auth.user?.id) && c.liveStatus !== 'ENDED'
      );
      if (existingLive) {
        state.activeCourseId = existingLive.id;
        window.navigateTo('classroom');
        window.showToast?.(
          '📡 Resuming Live Session',
          'Returning to your active live session so you can resume broadcasting.',
          'info'
        );
        return;
      }
    }

    openDialog('live');
  }
  return (
    <header className="app-header">
      <div className="header-container">
        <div
          className="brand-area"
          id="brand-logo"
          role="button"
          tabIndex={0}
          onClick={() => window.navigateTo('marketplace')}
        >
          <div className="brand-icon-wrapper">
            <svg className="brand-icon" viewBox="0 0 32 32" fill="none" xmlns={'http://www.w3.org/2000/svg'}>
              <rect width="32" height="32" rx={'8'} fill="url(#brand-grad)" />
              <path
                d="M9 16C9 12.134 12.134 9 16 9C18.667 9 20.9 10.5 22 12.667"
                stroke="#FFFFFF"
                strokeWidth={'2.5'}
                strokeLinecap={'round'}
              />
              <path
                d="M23 16C23 19.866 19.866 23 16 23C13.333 23 11.1 21.5 10 19.333"
                stroke="#10B981"
                strokeWidth={'2.5'}
                strokeLinecap={'round'}
              />
              <circle cx={'16'} cy={'16'} r={'3.5'} fill="#FBBF24" />
              <defs>
                <linearGradient
                  id="brand-grad"
                  x1={'0'}
                  y1={'0'}
                  x2={'32'}
                  y2={'32'}
                  gradientUnits={'userSpaceOnUse'}
                >
                  <stop stopColor={'#4F46E5'} />
                  <stop offset={'1'} stopColor={'#06B6D4'} />
                </linearGradient>
              </defs>
            </svg>
            <span className="pulse-dot" />
          </div>
          <div className="brand-text">
            <span className="brand-name">
              Crdi<span className="highlight">teach</span>
            </span>
            <span className="brand-tagline">Teach to Learn • 0 In-Video Ads</span>
          </div>
        </div>

        <nav className="main-nav" id="main-nav" aria-label="Main Navigation">
          <button
            data-view="marketplace"
            id="nav-marketplace"
            onClick={() => window.navigateTo('marketplace')}
            className={view === 'marketplace' ? 'nav-btn active' : 'nav-btn'}
          >
            <svg className="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={'2'}>
              <rect x={'3'} y={'3'} width="7" height="7" />
              <rect x={'14'} y={'3'} width="7" height="7" />
              <rect x={'14'} y={'14'} width="7" height="7" />
              <rect x={'3'} y={'14'} width="7" height="7" />
            </svg>
            <span>Marketplace</span>
          </button>

          <button
            data-view="sponsors"
            id="nav-sponsors"
            onClick={() => window.navigateTo('sponsors')}
            className={view === 'sponsors' ? 'nav-btn active' : 'nav-btn'}
          >
            <svg className="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={'2'}>
              <polygon
                points={
                  '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2'
                }
              />
            </svg>
            <span>Sponsor Lounge</span>
            <span className="badge-ad">Dedicated Ads</span>
          </button>
        </nav>

        <div className="user-controls">
          <div
            className="credit-wallet"
            id="wallet-widget"
            title={'Click to view Credit Ledger & Economics'}
            onClick={() => openDialog('wallet')}
          >
            <div className="wallet-stat credit-stat">
              <span className="currency-symbol">₢</span>
              <span className="wallet-amount" id="user-credits" ref={amount}>
                {state.user.credits}
              </span>
              <span className="wallet-label">Credits</span>
            </div>
            <div className="wallet-divider" />
            <div className="wallet-stat cash-stat">
              <span className="currency-symbol">₹</span>
              <span className="wallet-amount" id="user-cash">
                {Math.round(state.user.cash).toLocaleString('en-IN')}
              </span>
              <span className="wallet-label">Learner INR (₹)</span>
            </div>
          </div>

          <div className="upload-action-wrapper">
            <div className="upload-dropdown-group" id="upload-dropdown-group">
              <button
                className="upload-action-btn"
                id="btn-upload-action"
                title="Upload a video or start a live stream"
                onClick={(e) => {
                  e.stopPropagation();
                  setCreate(!create);
                }}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={'2'}
                >
                  <circle cx={'12'} cy={'12'} r={'10'} />
                  <polygon points={'10 8 16 12 10 16 10 8'} />
                </svg>
                <span>Create</span>
                <svg
                  className="chevron-icon"
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={'2.5'}
                >
                  <polyline points={'6 9 12 15 18 9'} />
                </svg>
              </button>
              <div
                id="upload-dropdown-menu"
                className={'upload-dropdown-menu' + (create ? ' open' : '')}
                aria-hidden={!create}
              >
                <button
                  className="upload-option-item"
                  id="btn-upload-video"
                  onClick={() => {
                    setCreate(false);
                    openDialog('upload');
                  }}
                >
                  <div className="upload-option-icon upload-icon">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={'2'}
                    >
                      <polyline points={'16 16 12 12 8 16'} />
                      <line x1={'12'} y1={'12'} x2={'12'} y2={'21'} />
                      <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
                    </svg>
                  </div>
                  <div className="upload-option-text">
                    <span className="upload-option-title">Upload Video</span>
                    <span className="upload-option-desc">Share a recorded course or tutorial</span>
                  </div>
                </button>
                <button className="upload-option-item" id="btn-go-live" onClick={goLive}>
                  <div className="upload-option-icon live-icon">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={'2'}
                    >
                      <circle cx={'12'} cy={'12'} r={'2'} />
                      <path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14" />
                    </svg>
                  </div>
                  <div className="upload-option-text">
                    <span className="upload-option-title">
                      Go Live <span className="live-pill">LIVE</span>
                    </span>
                    <span className="upload-option-desc">Start a live stream session now</span>
                  </div>
                </button>
              </div>
            </div>
          </div>

          <div
            className="auth-guest-controls"
            id="auth-guest-controls"
            style={{ display: user ? 'none' : 'flex' }}
          >
            <button className="btn btn-outline-nav" id="btn-header-login" onClick={() => openDialog('login')}>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={'2'}
                className="nav-btn-icon"
              >
                <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                <polyline points={'10 17 15 12 10 7'} />
                <line x1={'15'} y1={'12'} x2={'3'} y2={'12'} />
              </svg>
              <span>Sign In</span>
            </button>
            <button
              className="btn btn-primary-nav"
              id="btn-header-register"
              onClick={() => openDialog('register')}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={'2'}
                className="nav-btn-icon"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx={'8.5'} cy={'7'} r={'4'} />
                <line x1={'20'} y1={'8'} x2={'20'} y2={'14'} />
                <line x1={'23'} y1={'11'} x2={'17'} y2={'11'} />
              </svg>
              <span>Register</span>
            </button>
          </div>

          <div
            className="auth-user-controls"
            id="auth-user-controls"
            style={{ display: user ? 'flex' : 'none' }}
          >
            <div className="profile-dropdown-wrapper" style={{ position: 'relative' }}>
              <button
                className="profile-nav-btn"
                id="btn-open-profile"
                title="Account Menu"
                aria-haspopup={'true'}
                onClick={(e) => {
                  e.stopPropagation();
                  setProfile(!profile);
                }}
                aria-expanded={profile}
              >
                {user ? (
                  <img
                    className="nav-user-avatar-img"
                    style={{
                      width: 28,
                      height: 28,
                      minWidth: 28,
                      borderRadius: '50%',
                      objectFit: 'cover',
                      border: '1.5px solid rgba(56, 189, 248, 0.6)',
                      display: 'inline-block',
                      verticalAlign: 'middle',
                    }}
                    src={(user.avatar || state.user.avatar || fallbackAvatar).trim()}
                    alt={displayName}
                    onError={(e) => {
                      if (e.currentTarget.src !== fallbackAvatar) e.currentTarget.src = fallbackAvatar;
                    }}
                  />
                ) : null}
                <div className="avatar-ring-sm" style={{ display: user ? 'none' : undefined }}>
                  <svg
                    style={{ display: user ? 'none' : undefined }}
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={'2'}
                  >
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx={'12'} cy={'7'} r={'4'} />
                  </svg>
                </div>
                <div className="profile-info-mini" style={{ display: user ? 'none' : undefined }}>
                  <span className="user-name" id="user-display-name">
                    {displayName}
                  </span>
                  <span className="user-role-tag">Account</span>
                </div>
                <svg
                  className="chevron-icon"
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={'2.5'}
                  style={{ marginLeft: '4px', opacity: '0.7', display: user ? 'none' : undefined }}
                >
                  <polyline points={'6 9 12 15 18 9'} />
                </svg>
              </button>

              <div
                className="profile-nav-dropdown"
                id="profile-nav-dropdown"
                style={{
                  ...css(
                    'display: none; position: absolute; right: 0; top: calc(100% + 8px); min-width: 210px; background: #0f172a; border: 1px solid rgba(255, 255, 255, 0.16); border-radius: 12px; box-shadow: 0 16px 36px rgba(0, 0, 0, 0.75); padding: 6px; z-index: 1000;'
                  ),
                  display: profile ? 'block' : 'none',
                }}
              >
                <button
                  type="button"
                  className="dropdown-item"
                  id="dropdown-view-profile"
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    background: 'transparent',
                    border: 'none',
                    color: '#f8fafc',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    fontSize: '0.88rem',
                    fontWeight: '500',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    transition: 'background 0.15s',
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setProfile(false);
                    openOwnProfile();
                  }}
                >
                  <span>👤</span>
                  <span>View Your Profile</span>
                </button>
                <div style={{ height: '1px', background: 'rgba(255, 255, 255, 0.1)', margin: '4px 6px' }} />
                <button
                  type="button"
                  className="dropdown-item"
                  id="dropdown-sign-out"
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    background: 'transparent',
                    border: 'none',
                    color: '#fca5a5',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    fontSize: '0.88rem',
                    fontWeight: '500',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    transition: 'background 0.15s',
                  }}
                  onClick={signOut}
                >
                  <span>🚪</span>
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
