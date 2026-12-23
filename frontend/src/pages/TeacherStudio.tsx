import { css } from '../utils/styles';
import { useUI, closeDialog, openDialog } from '../store/ui';
import { useState } from 'react';
import { state, formatINR } from '../store/state';

const STUDENT_NAMES = [
  'Liam Zhang',
  'Zara Morales',
  'Carlos Mendoza',
  'Aoi Tanaka',
  'Chloe Dubois',
  'David Okafor',
  'Elena Rossi',
  'Kavita Sharma',
];

const SKILL_TOPICS = [
  'Next.js 15 Server Actions',
  'Rust Concurrency',
  'Production K8s',
  'Tailwind to Vanilla CSS Architecture',
  'LangChain RAG Pipeline',
  'Figma Design Tokens',
];

// The original studio is kept available without introducing a new navigation entry.
export function TeacherStudio() {
  useUI((s) => s.version);
  const openPublish = () => openDialog('publish');
  function teach() {
    const randomStudent = STUDENT_NAMES[Math.floor(Math.random() * STUDENT_NAMES.length)];
    const randomSkill = SKILL_TOPICS[Math.floor(Math.random() * SKILL_TOPICS.length)];

    const result = state.teachStudentSimulation(randomStudent, randomSkill);

    // Celebratory Toast Notification
    window.showToast(
      '🎉 Student Taught!',
      `You taught ${result.studentName} "${randomSkill}". You earned +${result.earnedCredits} Credits & +${formatINR(result.earnedCash)}!`,
      'success'
    );
  }
  const user = state.user;
  const myCourses = state.courses.filter((c) => c.instructor.name === user.name);

  return (
    <div className="studio-container">
      <div className="studio-header">
        <div className="studio-title-group">
          <h2>Teacher Studio & Economics Engine</h2>
          <p>
            Teach peers to earn Credits, gain platform recognition, and learn anything on Crditeach for free.
          </p>
        </div>
        <div className="studio-actions">
          <button className="btn btn-primary btn-glow" id="btn-open-publish-modal" onClick={openPublish}>
            {' '}
            + Publish New Skill Session{' '}
          </button>
        </div>
      </div>

      <div className="simulation-hero-banner">
        <div className="sim-text">
          <h3>⚡ Test the Economic Flywheel: Teach a Student</h3>
          <p>
            Click below to simulate conducting a 45-minute live mentorship or code review session. Watch your{' '}
            <strong>Credits</strong>, <strong>teaching rank</strong>, and <strong>cash revenue</strong>{' '}
            increase immediately!
          </p>
        </div>
        <button
          className="btn btn-emerald btn-glow"
          id="btn-simulate-teach"
          style={{ padding: '14px 24px', fontSize: '0.95rem', whiteSpace: 'nowrap' }}
          onClick={teach}
        >
          {' '}
          ⚡ Simulate Teaching a Student (+50 ₢){' '}
        </button>
      </div>

      <div className="studio-stats-grid">
        <div className="studio-stat-card">
          <div className="stat-card-top">
            <span className="s-label">Students Taught</span>
            <div className="stat-icon green-icon">🎓</div>
          </div>
          <div className="s-value" id="studio-stat-students">
            {user.studentsTaught}
          </div>
          <div className="s-change up">↑ Teaching peers actively</div>
        </div>

        <div className="studio-stat-card">
          <div className="stat-card-top">
            <span className="s-label">Available Credits</span>
            <div className="stat-icon green-icon">₢</div>
          </div>
          <div className="s-value" id="studio-stat-credits">
            {user.credits}
          </div>
          <div className="s-change up">Redeemable for free courses</div>
        </div>

        <div className="studio-stat-card">
          <div className="stat-card-top">
            <span className="s-label">Learner Fee Earnings (INR)</span>
            <div className="stat-icon blue-icon">₹</div>
          </div>
          <div className="s-value" id="studio-stat-cash">
            {formatINR(user.totalCashEarned)}
          </div>
          <div className="s-change up">From pure non-teaching learners</div>
        </div>

        <div className="studio-stat-card">
          <div className="stat-card-top">
            <span className="s-label">Teacher Recognition</span>
            <div className="stat-icon gold-icon">👑</div>
          </div>
          <div className="s-value" style={{ fontSize: '1.35rem' }} id="studio-stat-tier">
            {user.tier}
          </div>
          <div className="s-change" style={{ color: 'var(--gold-amber-light)' }}>
            Platform Verified Mentor
          </div>
        </div>
      </div>

      <div className="tier-progress-card">
        <div className="tier-header">
          <div>
            <h3 style={{ fontSize: '1.15rem', color: 'var(--text-pure)', marginBottom: '2px' }}>
              {' '}
              Teaching Honor Tier: <span style={{ color: 'var(--gold-amber-light)' }}>{user.tier}</span>
            </h3>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              {user.studentsTaught < 5 ? (
                <>
                  {' '}
                  Teach {5 - user.studentsTaught} more peer{5 - user.studentsTaught > 1 ? 's' : ''} to unlock{' '}
                  <strong>Senior Mentor</strong> honor rank
                </>
              ) : user.studentsTaught < 10 ? (
                <>
                  {' '}
                  Teach {10 - user.studentsTaught} more peer{10 - user.studentsTaught > 1 ? 's' : ''} to
                  unlock <strong>Master Mentor</strong> honor rank
                </>
              ) : user.studentsTaught < 15 ? (
                <>
                  {' '}
                  Teach {15 - user.studentsTaught} more peer{15 - user.studentsTaught > 1 ? 's' : ''} to
                  unlock <strong>Knowledge Titan</strong> rank
                </>
              ) : (
                'Highest prestige tier unlocked! You are a Crditeach Titan.'
              )}
            </span>
          </div>
          <span
            style={{
              fontFamily: 'var(--font-heading)',
              fontSize: '1.1rem',
              fontWeight: '700',
              color: 'var(--credit-green-light)',
            }}
          >
            {user.tierProgress}%{' '}
          </span>
        </div>
        <div className="tier-progress-track">
          <div className="tier-progress-fill" style={css(`width: ${user.tierProgress}%;`)} />
        </div>
        <div className="tier-perks-row">
          <div className="tier-perk-item">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={'2.5'}
            >
              <polyline points={'20 6 9 17 4 12'} />
            </svg>
            <span>100% Free Platform Access</span>
          </div>
          <div className="tier-perk-item">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={'2.5'}
            >
              <polyline points={'20 6 9 17 4 12'} />
            </svg>
            <span>Priority Peer Matching</span>
          </div>
          <div className="tier-perk-item">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={'2.5'}
            >
              <polyline points={'20 6 9 17 4 12'} />
            </svg>
            <span>Custom Fee Setting</span>
          </div>
          <div className="tier-perk-item">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={'2.5'}
            >
              <polyline points={'20 6 9 17 4 12'} />
            </svg>
            <span>Verified Creator Badge</span>
          </div>
        </div>
      </div>

      <div className="my-sessions-section">
        <div className="section-title-row">
          <div>
            <h3 style={{ fontSize: '1.2rem', color: 'var(--text-pure)' }}>
              Your Published Teaching Sessions
            </h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
              Manage pricing models, student enrollments, and syllabus content.
            </p>
          </div>
          <span className="info-pill">{myCourses.length} Active Classes</span>
        </div>
        {myCourses.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '42px 24px',
              background: 'rgba(255, 255, 255, 0.02)',
              borderRadius: 'var(--radius-md)',
              border: '1px dashed var(--border-glass)',
            }}
          >
            <div style={{ fontSize: '2rem', marginBottom: '8px' }}>🎓</div>
            <h4 style={{ color: 'var(--text-pure)', marginBottom: '4px' }}>Zero Published Classes</h4>
            <p
              style={{
                color: 'var(--text-secondary)',
                fontSize: '0.86rem',
                maxWidth: '480px',
                margin: '0 auto 16px',
              }}
            >
              {' '}
              You haven't published any skill sessions yet. Share your expertise to start earning Credits and
              Learner Fees!{' '}
            </p>
            <button className="btn btn-primary btn-glow" id="btn-empty-publish-trigger" onClick={openPublish}>
              {' '}
              + Publish Your First Skill Session{' '}
            </button>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="sessions-table">
              <thead>
                <tr>
                  <th>Skill Title</th>
                  <th>Topic</th>
                  <th>Pricing Model</th>
                  <th>Fee for Learners</th>
                  <th>Credits for Peers</th>
                  <th>Students Taught</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {myCourses.map((course) => (
                  <tr key={course.id}>
                    <td style={{ fontWeight: '600', color: 'var(--text-pure)' }}>{course.title}</td>
                    <td>
                      <span className="cat-pill" style={{ padding: '4px 10px', fontSize: '0.72rem' }}>
                        {course.categoryName}
                      </span>
                    </td>
                    <td style={{ textTransform: 'capitalize' }}>{course.pricingModel}</td>
                    <td>{course.cashFee ? formatINR(course.cashFee) : 'Free / N/A'}</td>
                    <td style={{ color: 'var(--credit-green-light)', fontWeight: '700' }}>
                      ₢ {course.creditPrice}
                    </td>
                    <td>
                      <strong>{course.instructor.studentsTaught}</strong> students
                    </td>
                    <td>
                      <span
                        style={{ color: 'var(--credit-green-light)', fontSize: '0.78rem', fontWeight: '700' }}
                      >
                        ● Active
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
export function PublishDialog() {
  const open = useUI((s) => s.dialog === 'publish');
  const [price, setPrice] = useState('dual');
  function choose(type: string) {
    setPrice(type);
    const radio = document.querySelector<HTMLInputElement>(
      'input[name="pricing-model"][value="' + type + '"]'
    );
    if (radio) radio.checked = true;
    const cash = document.querySelector<HTMLInputElement>('#new-course-fee')!;
    const credits = document.querySelector<HTMLInputElement>('#new-course-credits')!;
    if (type === 'free') {
      cash.value = '0';
      credits.value = '0';
    } else {
      const group = cash.closest<HTMLElement>('.form-group');
      if (group) group.style.display = type === 'credit-only' ? 'none' : 'flex';
    }
  }
  function publish(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const cashFeeInput = document.querySelector<HTMLInputElement>('#new-course-fee')!;
    const creditPriceInput = document.querySelector<HTMLInputElement>('#new-course-credits')!;
    const title = document.querySelector<HTMLInputElement>('#new-course-title')!.value.trim();
    const category = document.querySelector<HTMLSelectElement>('#new-course-category')!.value;
    const desc = document.querySelector<HTMLTextAreaElement>('#new-course-desc')!.value.trim();
    const format = document.querySelector<HTMLSelectElement>('#new-course-format')!.value;
    const duration = document.querySelector<HTMLInputElement>('#new-course-duration')!.value.trim();
    const pricingModel =
      document.querySelector<HTMLInputElement>('input[name="pricing-model"]:checked')?.value || 'dual';
    const cashFee = parseFloat(cashFeeInput.value) || 0;
    const creditPrice = parseInt(creditPriceInput.value, 10) || 0;
    const videoUrl = document.querySelector<HTMLInputElement>('#new-course-video')!.value.trim();

    const newCourse = state.publishCourse({
      title,
      category,
      desc,
      format,
      duration,
      pricingModel,
      cashFee,
      creditPrice,
      videoUrl,
    });

    closeDialog();
    form.reset();

    window.showToast(
      '🚀 Class Published!',
      `"${newCourse.title}" is now live in the marketplace with 0 in-video ads!`,
      'success'
    );
  }
  return (
    <div
      id="publish-modal"
      className={'modal-backdrop' + (open ? ' open' : '')}
      aria-hidden={!open}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeDialog();
      }}
    >
      <div className="modal-card modal-card-lg">
        <button className="modal-close-btn" id="close-publish-modal" onClick={closeDialog}>
          ×
        </button>
        <div className="modal-header">
          <div className="modal-icon-badge">🎓</div>
          <div>
            <h2 className="modal-title">Publish a New Skill Session</h2>
            <p className="modal-subtitle">
              Share what you know, teach fellow peers, and earn Credits or Learner Fees.
            </p>
          </div>
        </div>
        <form id="publish-form" className="publish-form" onSubmit={publish}>
          <div className="form-row">
            <div className="form-group flex-2">
              <label htmlFor="new-course-title">Skill / Course Title *</label>
              <input
                type="text"
                id="new-course-title"
                placeholder={'e.g., Practical Kubernetes & Docker for Developers'}
                required
              />
            </div>
            <div className="form-group flex-1">
              <label htmlFor="new-course-category">Topic Category *</label>
              <select id="new-course-category" required>
                <option value="backend-system">Backend & Systems</option>
                <option value="web-dev">Web & Frontend</option>
                <option value="ai-ml">AI & Machine Learning</option>
                <option value="devops-cloud">DevOps & Cloud</option>
                <option value="mobile">Mobile Dev</option>
                <option value="design">UI/UX & Product</option>
              </select>
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="new-course-desc">What will students learn? *</label>
            <textarea
              id="new-course-desc"
              rows={3}
              placeholder="Briefly describe the key takeaways, prerequisites, and hands-on exercises..."
              required
            />
          </div>
          <div className="form-row">
            <div className="form-group flex-1">
              <label htmlFor="new-course-format">Format *</label>
              <select id="new-course-format">
                <option value="Masterclass">On-Demand Masterclass (Ad-Free Video)</option>
                <option value="Live 1:1">Live 1-on-1 Mentorship Session</option>
                <option value="Code Review">Peer Code Review Workshop</option>
                <option value="Cohort">Interactive Weekend Cohort</option>
              </select>
            </div>
            <div className="form-group flex-1">
              <label htmlFor="new-course-duration">Estimated Duration *</label>
              <input
                type="text"
                id="new-course-duration"
                placeholder="e.g. 45 mins / 4 modules"
                defaultValue="45 mins"
                required
              />
            </div>
          </div>

          <div className="pricing-config-box">
            <div className="config-header">
              <h4>Configure Your Pricing & Economics</h4>
              <span className="info-pill">You teach = You earn Credits & recognition</span>
            </div>
            <div className="pricing-options-grid">
              <div
                data-pricing-type="dual"
                className={'pricing-card' + (price === 'dual' ? ' selected' : '')}
                onClick={() => choose('dual')}
              >
                <input type="radio" name="pricing-model" id="price-dual" value="dual" defaultChecked />
                <label htmlFor="price-dual">
                  <strong>Standard Fair-Share (Recommended)</strong>
                  <span>
                    Learners pay your custom fee ($) OR fellow teachers can redeem your class using Credits
                    (₢).
                  </span>
                </label>
              </div>
              <div
                data-pricing-type="credit-only"
                className={'pricing-card' + (price === 'credit-only' ? ' selected' : '')}
                onClick={() => choose('credit-only')}
              >
                <input type="radio" name="pricing-model" id="price-credits" value="credit-only" />
                <label htmlFor="price-credits">
                  <strong>Peer Credits Only</strong>
                  <span>
                    Strictly exclusive for teachers who exchange knowledge. No cash payments accepted.
                  </span>
                </label>
              </div>
              <div
                data-pricing-type="free"
                className={'pricing-card' + (price === 'free' ? ' selected' : '')}
                onClick={() => choose('free')}
              >
                <input type="radio" name="pricing-model" id="price-free" value="free" />
                <label htmlFor="price-free">
                  <strong>Free Community Gift</strong>
                  <span>Open to all. You still earn Teacher Reputation & platform badges for teaching!</span>
                </label>
              </div>
            </div>
            <div
              className="rates-inputs"
              id="rates-inputs-wrapper"
              style={{ display: price === 'free' ? 'none' : 'grid' }}
            >
              <div className="form-group">
                <label htmlFor="new-course-fee">Learner Cash Fee (₹ INR)</label>
                <div className="input-prefix-box">
                  <span className="prefix">₹</span>
                  <input
                    type="number"
                    id="new-course-fee"
                    min={'0'}
                    max={'50000'}
                    defaultValue="499"
                    step={'50'}
                  />
                </div>
                <small>Charged to pure learners who don't teach on Crditeach.</small>
              </div>
              <div className="form-group">
                <label htmlFor="new-course-credits">Credit Cost for Fellow Teachers (₢)</label>
                <div className="input-prefix-box">
                  <span className="prefix">₢</span>
                  <input
                    type="number"
                    id="new-course-credits"
                    min={'0'}
                    max={'200'}
                    defaultValue="35"
                    step={'5'}
                  />
                </div>
                <small>Fellow teachers can redeem this with credits they earned by teaching.</small>
              </div>
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="new-course-video">Video Preview / Stream Embed URL</label>
            <input
              type="url"
              id="new-course-video"
              placeholder="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4"
              defaultValue="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
            />
            <small className="text-muted">Will be streamed with 0 in-video advertisements guaranteed.</small>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" id="cancel-publish-btn" onClick={closeDialog}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-glow">
              🚀 Publish Skill & Open for Students
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
