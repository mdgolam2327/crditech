import { useState } from 'react';
export function Banner() {
  const [closing, setClosing] = useState(false);
  const [hidden, setHidden] = useState(false);
  return (
    <section
      className="flywheel-banner"
      id="flywheel-banner"
      style={{ opacity: closing ? 0 : undefined, display: hidden ? 'none' : undefined }}
    >
      <div className="banner-inner">
        <div className="flywheel-header">
          <div className="flywheel-badge">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={'2.5'}
            >
              <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
            </svg>{' '}
            The Crditeach Economy{' '}
          </div>
          <button
            className="banner-close-btn"
            id="banner-close"
            aria-label="Dismiss banner"
            onClick={() => {
              setClosing(true);
              setTimeout(() => setHidden(true), 300);
            }}
          >
            ×
          </button>
        </div>
        <div className="flywheel-steps">
          <div className="flywheel-step">
            <div className="step-num">1</div>
            <div className="step-content">
              <h4>Teach & Share Knowledge</h4>
              <p>
                Teach peers for free. Every student you teach earns you valuable <strong>Credits (₢)</strong>.
              </p>
            </div>
          </div>
          <div className="flywheel-arrow">➔</div>
          <div className="flywheel-step active-step">
            <div className="step-num">2</div>
            <div className="step-content">
              <h4>Learn for Free</h4>
              <p>
                Spend your earned Credits to unlock any masterclass or 1-on-1 coaching without spending cash.
              </p>
            </div>
          </div>
          <div className="flywheel-arrow">➔</div>
          <div className="flywheel-step">
            <div className="step-num">3</div>
            <div className="step-content">
              <h4>Learner Fee for Non-Teachers</h4>
              <p>
                Pure learners who don't teach pay the fee set by teachers—rewarding creators with direct
                income.
              </p>
            </div>
          </div>
          <div className="flywheel-arrow">➔</div>
          <div className="flywheel-step ad-free-step">
            <div className="step-num">4</div>
            <div className="step-content">
              <h4>0 Ads in Videos</h4>
              <p>
                Distraction-free learning. All sponsor deals are cleanly housed in our separate{' '}
                <strong>Sponsor Lounge</strong>.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
export function Footer() {
  return (
    <footer className="app-footer">
      <div className="footer-container">
        <div className="footer-brand">
          <div className="brand-text">
            <span className="brand-name">
              Crdi<span className="highlight">teach</span>
            </span>
            <p className="footer-desc">
              The knowledge-sharing economy where teaching pays forward to your own learning. Zero ads in
              videos. Sustainable, peer-driven growth.
            </p>
          </div>
        </div>
        <div className="footer-meta">
          <div className="footer-pill">
            <span className="live-pulse" />
            <span>Economy Status: Day 0 Genesis • Started at Zero</span>
          </div>
          <div className="footer-links">
            <span className="footer-copy">© 2026 Crditeach. Designed for collaborative minds.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
export function EnrollmentDialog() {
  return (
    <div className="modal-backdrop" id="enroll-modal" aria-hidden={'true'}>
      <div className="modal-card">
        <button
          className="modal-close-btn"
          id="close-enroll-modal"
          onClick={(e) => e.currentTarget.closest('.modal-backdrop')?.classList.remove('open')}
        >
          ×
        </button>
        <div id="enroll-modal-content" />
      </div>
    </div>
  );
}
