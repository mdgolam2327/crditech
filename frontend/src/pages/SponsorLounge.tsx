import { state } from '../store/state';
import { useUI } from '../store/ui';
export function SponsorLounge() {
  useUI((s) => s.version);
  const sponsorsList = state.sponsors;
  function claim(id: string) {
    const res = state.claimSponsorReward(id);
    if (res.success) {
      window.showToast('Bonus Credits Claimed!', res.message, 'success');
    } else {
      window.showToast('Perk Info', res.message, 'info');
    }
  }
  function inquire(e: React.FormEvent<HTMLFormElement>) {
    const inquiryForm = e.currentTarget;
    e.preventDefault();
    const comp = document.querySelector<HTMLInputElement>('#sponsor-company')!.value;
    window.showToast(
      'Inquiry Received!',
      `Thank you! The Crditeach partnerships team will reach out regarding ${comp}.`,
      'success'
    );
    inquiryForm.reset();
  }
  return (
    <div className="sponsor-lounge-container" style={{ maxWidth: '1140px', margin: '0 auto' }}>
      <div className="sponsor-hero" style={{ padding: '28px 24px', marginBottom: '24px' }}>
        <div className="sponsor-hero-badge">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={'2.5'}
          >
            <polygon
              points={
                '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2'
              }
            />
          </svg>{' '}
          Dedicated Sponsor & Partner Lounge{' '}
        </div>
        <h2 style={{ fontSize: '1.55rem', marginBottom: '8px' }}>
          Zero In-Video Ads. Curated Partner Deals Here.
        </h2>
        <p style={{ fontSize: '0.9rem', maxWidth: '680px', margin: '0 auto' }}>
          {' '}
          Video lessons on Crditeach are 100% ad-free. All verified partner deals and developer perks live
          quietly in this dedicated space.{' '}
        </p>
      </div>

      {sponsorsList.length > 0 ? (
        <div
          className="sponsors-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
            gap: '18px',
            marginBottom: '32px',
          }}
        >
          {sponsorsList.map((sp) => (
            <div
              key={sp.id}
              className="sponsor-card"
              data-sponsor-id={sp.id}
              style={{
                padding: '18px',
                borderRadius: '14px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '14px',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                  <img
                    src={sp.logo || undefined}
                    alt={sp.brand}
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '10px',
                      objectFit: 'cover',
                      flexShrink: '0',
                      border: '1px solid var(--border-glass)',
                    }}
                  />
                  <div style={{ minWidth: '0' }}>
                    <h4
                      style={{
                        fontSize: '0.98rem',
                        color: 'var(--text-pure)',
                        margin: '0',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {sp.brand}
                    </h4>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        color: 'var(--text-muted)',
                        display: 'block',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {sp.category}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid var(--border-glass)',
                    borderRadius: '10px',
                    padding: '12px',
                    marginBottom: '12px',
                  }}
                >
                  <div
                    style={{
                      fontSize: '0.88rem',
                      fontWeight: '700',
                      color: 'var(--text-pure)',
                      marginBottom: '4px',
                      lineHeight: '1.35',
                    }}
                  >
                    {sp.headline}
                  </div>
                  <p
                    style={{
                      fontSize: '0.8rem',
                      color: 'var(--text-secondary)',
                      lineHeight: '1.45',
                      margin: '0',
                      display: '-webkit-box',
                      WebkitLineClamp: '3',
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {sp.desc}
                  </p>
                </div>
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '10px',
                    fontSize: '0.76rem',
                  }}
                >
                  <span style={{ color: 'var(--text-secondary)' }}>Partner Bonus:</span>
                  <span className="reward-tag" style={{ padding: '2px 8px', fontSize: '0.74rem' }}>
                    +{sp.bonusCredits} ₢
                  </span>
                </div>
                <button
                  className={`btn ${sp.claimed ? 'btn-secondary' : 'btn-emerald'} btn-claim-perk`}
                  data-sp-id={sp.id}
                  style={{ width: '100%', padding: '8px 14px', fontSize: '0.82rem' }}
                  disabled={sp.claimed}
                  onClick={() => claim(sp.id)}
                >
                  {sp.claimed ? '✓ Claimed' : `Claim Deal (+${sp.bonusCredits} ₢)`}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div
          style={{
            textAlign: 'center',
            padding: '44px 20px',
            marginBottom: '32px',
            background: 'var(--bg-card)',
            border: '1px dashed var(--border-glass)',
            borderRadius: '16px',
          }}
        >
          <div style={{ fontSize: '2rem', marginBottom: '8px' }}>🤝</div>
          <h3 style={{ fontSize: '1.1rem', color: 'var(--text-pure)', marginBottom: '6px' }}>
            No Active Sponsors Yet
          </h3>
          <p
            style={{
              fontSize: '0.85rem',
              color: 'var(--text-secondary)',
              maxWidth: '460px',
              margin: '0 auto',
            }}
          >
            {' '}
            Verified partner offers and developer perks will appear here in compact cards once sponsors join
            Crditeach.{' '}
          </p>
        </div>
      )}

      <div
        style={{
          background: 'var(--bg-card)',
          backdropFilter: 'blur(16px)',
          border: '1px solid var(--border-glass)',
          borderRadius: 'var(--radius-lg)',
          padding: '26px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '24px',
          alignItems: 'center',
        }}
      >
        <div>
          <span className="info-pill" style={{ marginBottom: '8px', display: 'inline-block' }}>
            Partner With Crditeach
          </span>
          <h3 style={{ fontSize: '1.25rem', marginBottom: '8px' }}>
            Feature Your Brand Without Disrupting Videos
          </h3>
          <p
            style={{
              fontSize: '0.84rem',
              color: 'var(--text-secondary)',
              lineHeight: '1.55',
              marginBottom: '12px',
            }}
          >
            {' '}
            Reach high-intent developers and learners who opt-in to explore your tools, cloud infrastructure,
            and APIs in a clean, respected environment.{' '}
          </p>
          <ul
            style={{
              fontSize: '0.8rem',
              color: 'var(--text-secondary)',
              paddingLeft: '18px',
              lineHeight: '1.7',
              margin: '0',
            }}
          >
            <li>Compact, non-intrusive card showcase</li>
            <li>Direct developer trial activations</li>
            <li>Fund learner credits to support peer education</li>
          </ul>
        </div>
        <div
          style={{
            background: 'rgba(0, 0, 0, 0.25)',
            border: '1px solid var(--border-glass)',
            borderRadius: 'var(--radius-md)',
            padding: '20px',
          }}
        >
          <h4 style={{ fontSize: '1rem', marginBottom: '12px', color: 'var(--text-pure)' }}>
            Inquire for a Sponsor Showcase
          </h4>
          <form id="sponsor-inquiry-form" onSubmit={inquire}>
            <div className="form-group" style={{ marginBottom: '10px' }}>
              <label htmlFor="sponsor-company" style={{ fontSize: '0.8rem' }}>
                Company / Product Name
              </label>
              <input type="text" id="sponsor-company" placeholder="e.g. CloudScale AI" required />
            </div>
            <div className="form-group" style={{ marginBottom: '12px' }}>
              <label htmlFor="sponsor-email" style={{ fontSize: '0.8rem' }}>
                Work Email
              </label>
              <input type="email" id="sponsor-email" placeholder="partners@company.com" required />
            </div>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '9px 14px', fontSize: '0.85rem' }}
            >
              {' '}
              Submit Sponsorship Inquiry{' '}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
