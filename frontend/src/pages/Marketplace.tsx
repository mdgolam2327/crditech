import { css } from '../utils/styles';
import { api } from '../services/api';
import { useState, useRef, useEffect } from 'react';
import { invalidate, useUI } from '../store/ui';
import { state, formatINR } from '../store/state';
import { auth } from '../services/auth';
import { openCreatorChannel } from '../pages/Profile';
import { stopHostBroadcast } from '../services/liveStream';
import { VideoMenu, toggleSaveItem, getNotInterestedIds, isItemSaved } from '../components/VideoActions';

function formatTimeAgo(dateString?: string) {
  if (!dateString) return 'Recently';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return 'Recently';

  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

function openVideoInClassroom(courseId: string) {
  const course = state.courses.find(
    (c) => String(c.id) === String(courseId) || String(c.streamId) === String(courseId)
  );
  const resolvedId = course ? course.id : courseId;
  const isFree = !course || course.pricingModel === 'free' || course.creditPrice === 0 || course.isLive;
  const isEnrolled = (state.enrolledCourseIds || []).includes(resolvedId);

  if (isFree || isEnrolled) {
    state.activeCourseId = resolvedId;
    state.saveState(false);
    state.recordCourseView(resolvedId);
    window.navigateTo('classroom');
  } else {
    const res = state.enrollWithCredits(resolvedId);
    if (res.success) {
      state.recordCourseView(resolvedId);
      window.showToast('Unlocked!', res.message, 'success');
      window.navigateTo('classroom');
    } else {
      window.showToast('Insufficient Credits', res.message, 'error');
    }
  }
}

export function Marketplace() {
  useUI((s) => s.version);
  // The feed reflects the counters at the last catalog notification.
  const [courses, setCourses] = useState(() => state.courses.map((c) => ({ ...c })));
  useEffect(() => state.subscribe((s) => setCourses(s.courses.map((c) => ({ ...c })))), []);
  const [currentPriceFilter, setPrice] = useState('all');
  const [query, setQuery] = useState('');
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [currentSearch, setSearch] = useState('');
  useEffect(() => () => clearTimeout(pending.current), []);
  function search(value: string, immediate = false) {
    setQuery(value);
    clearTimeout(pending.current);
    const load = () => {
      setSearch(value);
      void state.loadCoursesFromDB(value);
    };
    if (immediate) load();
    else pending.current = setTimeout(load, 250);
  }
  const activeLiveItems = courses.filter((c) => Boolean(c.isLive));
  const live = activeLiveItems.length > 0 && (
    <div className="live-shorts-section">
      <div className="live-shorts-header">
        <div className="live-shorts-title">
          <span style={{ color: '#ef4444', fontSize: '1.4rem' }}>⚡</span>
          <span>Live Now ({activeLiveItems.length})</span>
        </div>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
          {' '}
          Happening right now • Click to join live class{' '}
        </span>
      </div>
      <div className="live-shorts-row">
        {activeLiveItems.map((item) => {
          const isMyLive =
            auth.isAuthenticated() &&
            (String(item.userId) === String(auth.user?.id) || item.instructor?.name === auth.user?.fullName);
          const isPaused = item.liveStatus === 'PAUSED';
          return (
            <div
              key={item.id}
              className="short-live-card is-streaming"
              data-short-id={item.id}
              data-stream-id={item.streamId || item.id}
              style={{ position: 'relative' }}
              onClick={() => openVideoInClassroom(item.id)}
            >
              <img src={item.thumbnail || undefined} alt={item.title} className="short-live-thumb" />
              <div className="short-live-overlay">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    width: '100%',
                  }}
                >
                  <span
                    className="short-badge-live"
                    style={css(isPaused ? 'background: rgba(217, 119, 6, 0.95);' : '')}
                  >
                    {isPaused ? '⏸ PAUSED' : '● LIVE NOW'}
                  </span>
                  {isMyLive ? (
                    <button
                      className="btn-quick-end-live"
                      data-end-id={item.id}
                      title="End this live stream"
                      style={{
                        background: '#ef4444',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '6px',
                        padding: '3px 8px',
                        fontSize: '0.7rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                        zIndex: '5',
                      }}
                      onClick={async (e) => {
                        const btn = e.currentTarget;
                        e.stopPropagation();
                        const confirmed = window.confirm(
                          'Are you sure you want to permanently end this live stream?'
                        );
                        if (!confirmed) return;

                        const streamId = btn.getAttribute('data-end-id')!;
                        btn.disabled = true;
                        btn.textContent = '...';

                        try {
                          if (window.activeLiveRecorder && window.activeLiveRecorder.state !== 'inactive') {
                            window.activeLiveRecorder!.stop();
                          }
                          stopHostBroadcast();
                          if (window.activeLocalLiveStream) {
                            window.activeLocalLiveStream.getTracks().forEach((t) => t.stop());
                            window.activeLocalLiveStream = null;
                          }

                          const res = await api.endLive(streamId, { duration: 'Recorded Live' });

                          if (res.ok) {
                            await state.loadCoursesFromDB();
                            window.showToast('Live Ended', 'Stream moved to the main video feed!', 'success');
                          }
                        } catch (err) {
                          window.showToast('Error', 'Could not end live stream.', 'error');
                          btn.disabled = false;
                          btn.textContent = '⏹ End';
                        }
                      }}
                    >
                      {' '}
                      ⏹ End{' '}
                    </button>
                  ) : (
                    ''
                  )}
                </div>
                <div className="short-live-info">
                  <h4>{item.title}</h4>
                  <div className="short-live-meta">
                    <span>{item.instructor.name}</span>
                    <span>👁️ {item.views || 0}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const hiddenIds = getNotInterestedIds();
  const filteredCourses = courses.filter((course) => {
    if (course.isLive || hiddenIds.includes(course.id)) return false;

    let priceMatch = true;
    if (currentPriceFilter === 'free') {
      priceMatch = course.pricingModel === 'free' || course.creditPrice === 0;
    } else if (currentPriceFilter === 'credits') {
      priceMatch = course.creditPrice > 0;
    } else if (currentPriceFilter === 'paid') {
      priceMatch = (course.cashFee ?? 0) > 0;
    }

    return priceMatch;
  });

  let cards: React.ReactNode;
  if (!filteredCourses.length) {
    const emptyMsg = `No videos available yet ${currentSearch ? `for "${currentSearch}"` : ''}`;
    cards = (
      <div
        style={{
          gridColumn: '1 / -1',
          textAlign: 'center',
          padding: '50px 20px',
          background: 'var(--bg-card)',
          borderRadius: '16px',
          border: '1px solid var(--border-glass)',
        }}
      >
        <div style={{ fontSize: '2.2rem', marginBottom: '8px' }}>{'📺'}</div>
        <h3 style={{ fontSize: '1.1rem', color: 'var(--text-pure)' }}>{emptyMsg}</h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '6px' }}>
          {
            <>
              {' '}
              Click <strong>+ Create</strong> in the top bar to upload a video or start a live session!
            </>
          }
        </p>
      </div>
    );
  } else {
    cards = filteredCourses.map((course) => {
      const isFree = course.pricingModel === 'free' || course.creditPrice === 0;
      const isEnrolled = state.user.enrolledCourseIds?.includes(course.id);
      const timeAgo = formatTimeAgo(course.createdAt);

      // Resolve the freshest avatar for each video card
      const isCurrentUserVideo =
        auth.isAuthenticated() &&
        auth.user &&
        ((course.userId && String(course.userId) === String(auth.user?.id)) ||
          course.instructor?.name === auth.user.fullName);

      const fallbackAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
        course.instructor?.name || 'Creator'
      )}`;

      const resolvedAvatar =
        (isCurrentUserVideo && auth.user?.avatar) || course.instructor?.avatar || fallbackAvatar;

      return (
        <div
          key={course.id}
          className="yt-video-card"
          data-watch-id={course.id}
          onClick={() => openVideoInClassroom(course.id)}
        >
          <div className="yt-thumb-wrapper">
            <img src={course.thumbnail || undefined} alt={course.title} />
            <span className="yt-price-pill">
              {isFree || isEnrolled
                ? 'FREE • AD-FREE'
                : course.cashFee
                  ? formatINR(course.cashFee)
                  : `₢ ${course.creditPrice}`}
            </span>
            <span className="yt-duration-badge">{course.duration || 'Video'}</span>
          </div>

          <div className="yt-meta-row" style={{ alignItems: 'flex-start' }}>
            <img
              src={resolvedAvatar || undefined}
              onError={(e) => {
                if (e.currentTarget.src !== fallbackAvatar) e.currentTarget.src = fallbackAvatar;
              }}
              alt={course.instructor?.name || 'Creator'}
              className="yt-channel-avatar js-open-creator"
              data-creator-id={course.userId || ''}
              data-creator-name={course.instructor?.name || 'Creator'}
              data-creator-avatar={resolvedAvatar}
              title={`Visit ${course.instructor?.name || 'Creator'}'s channel`}
              style={{
                width: '36px',
                height: '36px',
                minWidth: '36px',
                borderRadius: '50%',
                objectFit: 'cover',
                cursor: 'pointer',
                display: 'block',
                background: '#1e293b',
              }}
              onClick={(e) => {
                e.stopPropagation();
                openCreatorChannel({
                  id: course.userId || null,
                  fullName: course.instructor?.name || 'Creator',
                  avatar: resolvedAvatar,
                });
              }}
            />
            <div className="yt-meta-text" style={{ flex: '1', minWidth: '0' }}>
              <h3 className="yt-video-title" title={course.title}>
                {course.title}
              </h3>
              <div
                className="yt-channel-name js-open-creator"
                data-creator-id={course.userId || ''}
                data-creator-name={course.instructor?.name || 'Creator'}
                data-creator-avatar={resolvedAvatar}
                title={`Visit ${course.instructor?.name || 'Creator'}'s channel`}
                style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                onClick={(e) => {
                  e.stopPropagation();
                  openCreatorChannel({
                    id: course.userId || null,
                    fullName: course.instructor?.name || 'Creator',
                    avatar: resolvedAvatar,
                  });
                }}
              >
                <span>{course.instructor?.name || 'Creator'}</span>
                <span style={{ color: '#38bdf8', fontSize: '0.72rem' }} title="Verified Instructor">
                  ✓
                </span>
                <span style={{ color: '#64748b' }}>• {course.categoryName}</span>
              </div>
              <div className="yt-stats-line" style={{ marginTop: '3px' }}>
                <span>{`${course.views || 0} views • ${timeAgo}`}</span>
              </div>
            </div>

            <button
              type="button"
              className="js-quick-save-btn"
              data-course-id={course.id}
              title={isItemSaved(course.id) ? 'Saved to bookmarks' : 'Save / Bookmark'}
              style={css(
                `background: ${isItemSaved(course.id) ? 'rgba(56, 189, 248, 0.2)' : 'transparent'}; border: none; color: ${isItemSaved(course.id) ? '#38bdf8' : '#94a3b8'}; width: 28px; height: 28px; border-radius: 50%; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; font-size: 0.95rem; margin-top: 2px; transition: all 0.15s;`
              )}
              onClick={async (e) => {
                const btn = e.currentTarget;
                e.stopPropagation();
                const courseId = btn.getAttribute('data-course-id')!;
                btn.disabled = true;
                const isSaved = await toggleSaveItem(courseId, invalidate);
                btn.disabled = false;
                btn.textContent = isSaved ? '🔖' : '📑';
                btn.title = isSaved ? 'Saved to bookmarks' : 'Save / Bookmark';
              }}
            >
              {isItemSaved(course.id) ? '🔖' : '📑'}
            </button>

            <VideoMenu course={course} />
          </div>
        </div>
      );
    });
  }
  return (
    <>
      <div id="live-shorts-mount">{live}</div>

      <div className="marketplace-toolbar">
        <div className="search-box-wrapper">
          <svg
            className="search-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={'2'}
          >
            <circle cx={'11'} cy={'11'} r={'8'} />
            <line x1={'21'} y1={'21'} x2={'16.65'} y2={'16.65'} />
          </svg>
          <input
            type="text"
            id="marketplace-search"
            placeholder="Search by skill (e.g., Python, Rust, System Design, React, AI/LLMs)..."
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <button
            className="clear-search-btn"
            id="clear-search"
            style={{ display: query ? 'block' : 'none' }}
            onClick={() => search('', true)}
          >
            ×
          </button>
        </div>
        <div className="pricing-filter-group">
          <button
            data-price-filter="all"
            className={currentPriceFilter === 'all' ? 'filter-chip active' : 'filter-chip'}
            onClick={(e) => setPrice(e.currentTarget.dataset.priceFilter!)}
          >
            All Lessons
          </button>
          <button
            data-price-filter="credits"
            className={currentPriceFilter === 'credits' ? 'filter-chip active' : 'filter-chip'}
            onClick={(e) => setPrice(e.currentTarget.dataset.priceFilter!)}
          >
            Redeemable with Credits (₢)
          </button>
          <button
            data-price-filter="free"
            className={currentPriceFilter === 'free' ? 'filter-chip active' : 'filter-chip'}
            onClick={(e) => setPrice(e.currentTarget.dataset.priceFilter!)}
          >
            Free Community
          </button>
          <button
            data-price-filter="paid"
            className={currentPriceFilter === 'paid' ? 'filter-chip active' : 'filter-chip'}
            onClick={(e) => setPrice(e.currentTarget.dataset.priceFilter!)}
          >
            Paid Learner Fee (₹)
          </button>
        </div>
      </div>

      <div className="quick-stats-strip">
        <div className="stat-bubble">
          <span className="stat-number" id="stats-total-courses">
            {state.courses.length}
          </span>
          <span className="stat-text">Active Skills Offered</span>
        </div>
        <div className="stat-bubble">
          <span className="stat-number" id="stats-students-taught">
            0
          </span>
          <span className="stat-text">Students Taught</span>
        </div>
        <div className="stat-bubble">
          <span className="stat-number" id="stats-credits-circulated">
            0 ₢
          </span>
          <span className="stat-text">Credits Circulated</span>
        </div>
        <div className="stat-bubble highlight-bubble">
          <span className="stat-number" id="stats-ad-interruptions">
            0
          </span>
          <span className="stat-text">Video Ad Interruptions</span>
        </div>
      </div>

      <div className="courses-grid" id="courses-grid">
        {cards}
      </div>
    </>
  );
}
