import { useUI, closeDialog } from '../store/ui';
import { state, formatINR } from '../store/state';
export function Wallet() {
  const open = useUI((s) => s.dialog === 'wallet');
  useUI((s) => s.version);
  function teach() {
    const res = state.teachStudentSimulation('Sarah Connor', 'Distributed Systems & Go');
    window.showToast(
      'Teaching Complete!',
      `Taught Sarah Connor. Earned +${res.earnedCredits} Credits!`,
      'success'
    );

    closeDialog();
    window.navigateTo('studio');
  }
  const ledger =
    state.ledger.length === 0 ? (
      <div
        style={{
          textAlign: 'center',
          padding: '24px 14px',
          background: 'rgba(255, 255, 255, 0.02)',
          borderRadius: 'var(--radius-sm)',
          border: '1px dashed var(--border-glass)',
        }}
      >
        <div style={{ fontSize: '1.5rem', marginBottom: '6px' }}>📜</div>
        <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: '0' }}>
          No activity ledger recorded yet.
        </p>
        <small style={{ color: 'var(--text-muted)', display: 'block', marginTop: '4px' }}>
          Teach a peer or claim sponsor perks to start circulating credits!
        </small>
      </div>
    ) : (
      state.ledger.map((item) => (
        <div key={item.id} className={`ledger-item ${item.type}`}>
          <div className="l-info">
            <strong>{item.title}</strong>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{item.date}</div>
          </div>
          <span className="l-amt">{item.amount}</span>
        </div>
      ))
    );

  return (
    <div
      id="wallet-modal"
      className={'modal-backdrop' + (open ? ' open' : '')}
      aria-hidden={!open}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeDialog();
      }}
    >
      <div className="modal-card">
        <button className="modal-close-btn" id="close-wallet-modal" onClick={closeDialog}>
          ×
        </button>
        <div className="modal-header">
          <div className="modal-icon-badge credit-glow">₢</div>
          <div>
            <h2 className="modal-title">Crditeach Wallet & Economics</h2>
            <p className="modal-subtitle">Track your earned credits, teaching payouts, and platform perks.</p>
          </div>
        </div>
        <div className="wallet-modal-balances">
          <div className="balance-card credits-bg">
            <span className="b-label">Your Available Credits</span>
            <div className="b-val">
              <span className="b-sym">₢</span>
              <span id="modal-wallet-credits">{state.user.credits}</span>
            </div>
            <span
              className="b-sub"
              id="modal-teaching-sub"
            >{`Earned by teaching ${state.user.studentsTaught} student${state.user.studentsTaught === 1 ? '' : 's'}`}</span>
          </div>
          <div className="balance-card cash-bg">
            <span className="b-label">Learner Cash Balance</span>
            <div className="b-val">
              <span className="b-sym">$</span>
              <span id="modal-wallet-cash">{formatINR(state.user.cash)}</span>
            </div>
            <span className="b-sub">Available for courses or payout</span>
          </div>
        </div>
        <div className="wallet-explanation-card">
          <h4>💡 How Crditeach Credits Work:</h4>
          <ul>
            <li>
              <strong>Teach to Earn:</strong> Every student you teach awards you Credits and increases your
              Teacher Tier.
            </li>
            <li>
              <strong>Spend to Learn:</strong> Use your credits to unlock courses from other teachers
              completely free!{' '}
            </li>
            <li>
              <strong>No Ad Interruption:</strong> Unlike other video sites, your learning is 100% ad-free.
            </li>
          </ul>
        </div>
        <div className="ledger-section">
          <h4 className="ledger-title">Recent Activity Ledger</h4>
          <div className="ledger-list" id="ledger-entries">
            {ledger}
          </div>
        </div>
        <div className="modal-actions">
          <button className="btn btn-secondary" id="btn-close-wallet-done" onClick={closeDialog}>
            Done
          </button>
          <button className="btn btn-emerald" id="quick-teach-shortcut" onClick={teach}>
            ⚡ Teach a Student to Earn +50 ₢
          </button>
        </div>
      </div>
    </div>
  );
}
