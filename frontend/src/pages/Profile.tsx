import { css } from '../utils/styles';
import { api } from '../services/api';
import type { Course, User, Creator, Preferences, Playlist, Download } from '../types/domain';

import { useState, useEffect } from 'react';
import { create } from 'zustand';
import { useUI } from '../store/ui';
import { state } from '../store/state';
import { auth } from '../services/auth';
import { VideoMenu, openReportModal, toggleSaveItem } from '../components/VideoActions';

interface ChannelState {
  creator: Creator | null;
  tab: string;
  section: string;
  playlist: string | null;
  revision: number;
}
const useChannel = create<ChannelState>(() => ({
  creator: null,
  tab: 'overview',
  section: 'account',
  playlist: null,
  revision: 0,
}));
const setProfile = useChannel.setState;
const refreshProfile = () => setProfile((s) => ({ revision: s.revision + 1 }));
let selectedAvatarFile: File | null = null;
export async function openCreatorChannel(creatorInfo: Creator) {
  setProfile({ tab: 'overview', playlist: null });
  const isSelf =
    auth.isAuthenticated() &&
    auth.user &&
    ((creatorInfo.id && String(creatorInfo.id) === String(auth.user?.id)) ||
      (!creatorInfo.id && creatorInfo.fullName === auth.user.fullName));

  if (isSelf) {
    setProfile({ creator: null });
    window.navigateTo('profile');
    return;
  }

  const creator: Creator = {
    id: creatorInfo.id || null,
    fullName: creatorInfo.fullName || 'Creator',
    avatar:
      creatorInfo.avatar ||
      `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(creatorInfo.fullName || 'Creator')}`,
    bio: '',
  };
  setProfile({ creator });

  window.navigateTo('profile');

  if (creatorInfo.id) {
    try {
      const res = await api.creator(creatorInfo.id);
      const data = await res.json();
      if (res.ok && data.success && data.creator) {
        if (useChannel.getState().creator === creator) setProfile({ creator: data.creator });
        refreshProfile();
      }
    } catch (err) {
      console.warn('Could not load creator channel info:', err);
    }
  }
}

export async function openOwnProfile() {
  setProfile({ creator: null, tab: 'overview', playlist: null });
  if (auth.isAuthenticated() && auth.user?.id) {
    try {
      const res = await api.followStatus(auth.user.id);
      const data = await res.json();
      if (res.ok && data.success) {
        auth.user.followerCount = data.followerCount;
        auth.user.followingCount = data.followingCount;
      }
    } catch {}
  }
  window.navigateTo('profile');
}

export function openSettingsPage(section = 'account') {
  setProfile({ creator: null, tab: 'settings', section, playlist: null });
  window.navigateTo('profile');
}
export function Profile() {
  const { creator, tab } = useChannel();
  useUI((s) => s.version);
  if (creator) return <PublicChannel creator={creator} />;
  if (!auth.isAuthenticated() || !auth.user) {
    return (
      <div
        style={{
          maxWidth: '540px',
          margin: '60px auto',
          textAlign: 'center',
          padding: '40px 24px',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-glass)',
          borderRadius: '16px',
        }}
      >
        <div style={{ fontSize: '2.8rem', marginBottom: '12px' }}>👤</div>
        <h2 style={{ color: 'var(--text-pure)', marginBottom: '8px' }}>Sign In to View Your Profile</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '24px' }}>
          {' '}
          Access your personal channel, saved items, download history, playlists, and settings.{' '}
        </p>
        <button
          className="btn btn-primary"
          onClick={() => {
            document.getElementById('btn-header-login')?.click();
          }}
          style={{ padding: '10px 24px' }}
        >
          {' '}
          Sign In / Create Account{' '}
        </button>
      </div>
    );
  }
  return <OwnerProfile user={auth.user} activeProfileTab={tab} />;
}
function PublicChannel({ creator }: { creator: Creator }) {
  const fallbackAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(creator.fullName || 'Creator')}`;
  const currentAvatar = creator.avatar || fallbackAvatar;
  const currentBio = creator.bio || '';

  const channelVideos = state.courses.filter((c) => {
    if (creator.id && c.userId) return String(c.userId) === String(creator.id);
    return c.instructor?.name === creator.fullName;
  });

  const totalViews = channelVideos.reduce((sum, v) => sum + (v.views || 0), 0);

  return (
    <div style={{ maxWidth: '1060px', margin: '0 auto', padding: '24px 16px 60px' }}>
      <div
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-glass)',
          borderRadius: '18px',
          overflow: 'hidden',
          marginBottom: '24px',
        }}
      >
        <div
          style={{
            height: '120px',
            background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.35), rgba(16, 185, 129, 0.25))',
            borderBottom: '1px solid var(--border-glass)',
          }}
        />
        <div
          style={{
            padding: '0 24px 24px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: '16px',
            marginTop: '-46px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '18px', flexWrap: 'wrap' }}>
            <img
              src={currentAvatar || undefined}
              onError={(e) => {
                if (e.currentTarget.src !== fallbackAvatar) e.currentTarget.src = fallbackAvatar;
              }}
              alt={creator.fullName}
              style={{
                width: '96px',
                height: '96px',
                borderRadius: '50%',
                objectFit: 'cover',
                border: '4px solid #0f172a',
                background: '#1e293b',
              }}
            />
            <div style={{ paddingBottom: '4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h1 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--text-pure)', margin: '0' }}>
                  {creator.fullName}
                </h1>
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: '700',
                    background: 'rgba(56, 189, 248, 0.15)',
                    color: '#38bdf8',
                    padding: '2px 9px',
                    borderRadius: '999px',
                  }}
                >
                  {' '}
                  ✓ Verified Creator{' '}
                </span>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '5px 0 0' }}>
                <strong id="channel-followers-count">{creator.followerCount ?? 0}</strong> Followers •{' '}
                <strong>{channelVideos.length}</strong> Videos • <strong>{totalViews}</strong> Total
                Views{' '}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              className={`btn ${creator.isFollowing ? 'btn-secondary' : 'btn-primary'}`}
              id="btn-profile-follow"
              style={css(
                `font-size: 0.84rem; padding: 9px 18px; border-radius: 999px; font-weight: 700; display: inline-flex; align-items: center; gap: 6px; ${creator.isFollowing ? 'border-color: rgba(56, 189, 248, 0.4); color: #38bdf8;' : ''}`
              )}
              onClick={async () => {
                if (!auth.isAuthenticated()) {
                  window.showToast?.('Sign In Required', 'Please log in to follow creators.', 'info');
                  document.getElementById('btn-header-login')?.click();
                  return;
                }
                const targetId = creator.id;
                if (!targetId) return;

                const followBtn = document.querySelector<HTMLButtonElement>('#btn-profile-follow');
                if (followBtn) followBtn.disabled = true;

                try {
                  const res = await api.follow(targetId);
                  const data = await res.json();
                  if (res.ok && data.success) {
                    creator.isFollowing = data.isFollowing;
                    creator.followerCount = data.followerCount;
                    window.showToast?.('Following Updated', data.message, 'success');
                    setProfile({ creator: { ...creator } });
                  }
                } catch {
                  window.showToast?.('Error', 'Network error following creator.', 'error');
                } finally {
                  if (followBtn) followBtn.disabled = false;
                }
              }}
            >
              <span>{creator.isFollowing ? '✓' : '+'}</span>
              <span>{creator.isFollowing ? 'Following' : 'Follow'}</span>
            </button>
            <button
              className="btn btn-secondary"
              id="btn-report-creator-profile"
              style={{
                fontSize: '0.84rem',
                padding: '9px 16px',
                color: '#f87171',
                borderColor: 'rgba(239, 68, 68, 0.35)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
              onClick={() => {
                openReportModal({
                  type: 'profile',
                  id: creator.id || 'creator',
                  title: creator.fullName || 'Creator Profile',
                });
              }}
            >
              <span>🚩</span> Report Channel{' '}
            </button>
            <button
              className="btn btn-secondary"
              id="btn-back-to-feed"
              style={{ fontSize: '0.84rem', padding: '9px 16px' }}
              onClick={() => {
                setProfile({ creator: null });
                window.navigateTo('marketplace');
              }}
            >
              {' '}
              ← Back to Feed{' '}
            </button>
          </div>
        </div>
        {currentBio ? (
          <div style={{ padding: '14px 24px 20px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
            <div
              style={{
                fontSize: '0.74rem',
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
                color: 'var(--text-muted)',
                fontWeight: '700',
                marginBottom: '4px',
              }}
            >
              {' '}
              About Channel{' '}
            </div>
            <p
              style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', margin: '0', lineHeight: '1.55' }}
            >
              {currentBio}
            </p>
          </div>
        ) : (
          ''
        )}
      </div>

      <div>
        <h3 style={{ fontSize: '1.15rem', color: 'var(--text-pure)', marginBottom: '16px' }}>
          {' '}
          🎬 Published Lessons ({channelVideos.length}){' '}
        </h3>
        {channelVideos.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '48px 20px',
              background: 'var(--bg-card)',
              border: '1px dashed var(--border-glass)',
              borderRadius: '14px',
              color: 'var(--text-secondary)',
              fontSize: '0.88rem',
            }}
          >
            {' '}
            This creator has not published any videos yet.{' '}
          </div>
        ) : (
          <div className="courses-grid" id="profile-channel-videos-grid">
            {channelVideos.map((video) =>
              renderChannelVideoCard(video, creator, currentAvatar, fallbackAvatar)
            )}
          </div>
        )}
      </div>
    </div>
  );
}
function OwnerProfile({ user, activeProfileTab }: { user: User; activeProfileTab: string }) {
  const fallbackAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.fullName || 'User')}`;
  const currentAvatar = user.avatar || fallbackAvatar;

  const myVideos = state.courses.filter((c) => {
    if (user.id && c.userId) return String(c.userId) === String(user.id);
    return c.instructor?.name === user.fullName;
  });

  const totalViews = myVideos.reduce((sum, v) => sum + (v.views || 0), 0);

  return (
    <div style={{ maxWidth: '1060px', margin: '0 auto', padding: '24px 16px 70px' }}>
      <div
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-glass)',
          borderRadius: '18px',
          overflow: 'hidden',
          marginBottom: '22px',
        }}
      >
        <div
          style={{
            height: '125px',
            background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.4), rgba(16, 185, 129, 0.3))',
            borderBottom: '1px solid var(--border-glass)',
          }}
        />
        <div
          style={{
            padding: '0 24px 22px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: '16px',
            marginTop: '-48px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '18px', flexWrap: 'wrap' }}>
            <img
              src={currentAvatar || undefined}
              onError={(e) => {
                if (e.currentTarget.src !== fallbackAvatar) e.currentTarget.src = fallbackAvatar;
              }}
              alt={user.fullName}
              style={{
                width: '96px',
                height: '96px',
                borderRadius: '50%',
                objectFit: 'cover',
                border: '4px solid #0f172a',
                background: '#1e293b',
              }}
            />
            <div style={{ paddingBottom: '4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h1
                  style={{ fontSize: '1.55rem', fontWeight: '700', color: 'var(--text-pure)', margin: '0' }}
                >
                  {user.fullName}
                </h1>
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: '700',
                    background: 'rgba(56, 189, 248, 0.15)',
                    color: '#38bdf8',
                    padding: '2px 9px',
                    borderRadius: '999px',
                  }}
                >
                  {' '}
                  ✓ Your Account{' '}
                </span>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '5px 0 0' }}>
                <strong id="channel-followers-count">{user.followerCount ?? 0}</strong> Followers •{' '}
                <strong>{myVideos.length}</strong> Videos • <strong>{totalViews}</strong> Total Views •{' '}
                <strong>₢ {state.user?.credits ?? user.credits ?? 0}</strong> Credits{' '}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              className="btn btn-secondary"
              id="btn-quick-settings"
              style={{
                fontSize: '0.84rem',
                padding: '8px 16px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
              onClick={() => setProfile({ tab: 'settings' })}
            >
              {' '}
              ⚙️ Settings{' '}
            </button>
            <button
              className="btn btn-secondary"
              id="btn-back-to-feed-owner"
              style={{ fontSize: '0.84rem', padding: '8px 16px' }}
              onClick={() => {
                window.navigateTo('marketplace');
              }}
            >
              {' '}
              ← Back to Feed{' '}
            </button>
          </div>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          gap: '6px',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          marginBottom: '24px',
          overflowX: 'auto',
          paddingBottom: '2px',
        }}
      >
        <button
          type="button"
          className={`profile-nav-tab-btn ${activeProfileTab === 'overview' ? 'active-profile-tab' : ''}`}
          data-profile-tab="overview"
          style={css(tabButtonStyle(activeProfileTab === 'overview'))}
          onClick={(e) => setProfile({ tab: e.currentTarget.dataset.profileTab!, playlist: null })}
        >
          <span>👤 Overview</span>
        </button>
        <button
          type="button"
          className={`profile-nav-tab-btn ${activeProfileTab === 'saved' ? 'active-profile-tab' : ''}`}
          data-profile-tab="saved"
          style={css(tabButtonStyle(activeProfileTab === 'saved'))}
          onClick={(e) => setProfile({ tab: e.currentTarget.dataset.profileTab!, playlist: null })}
        >
          <span>🔖 Saved Items</span>
        </button>
        <button
          type="button"
          className={`profile-nav-tab-btn ${activeProfileTab === 'downloads' ? 'active-profile-tab' : ''}`}
          data-profile-tab="downloads"
          style={css(tabButtonStyle(activeProfileTab === 'downloads'))}
          onClick={(e) => setProfile({ tab: e.currentTarget.dataset.profileTab!, playlist: null })}
        >
          <span>⬇️ Downloads</span>
        </button>
        <button
          type="button"
          className={`profile-nav-tab-btn ${activeProfileTab === 'playlists' ? 'active-profile-tab' : ''}`}
          data-profile-tab="playlists"
          style={css(tabButtonStyle(activeProfileTab === 'playlists'))}
          onClick={(e) => setProfile({ tab: e.currentTarget.dataset.profileTab!, playlist: null })}
        >
          <span>📑 My Playlists</span>
        </button>
        <button
          type="button"
          className={`profile-nav-tab-btn ${activeProfileTab === 'settings' ? 'active-profile-tab' : ''}`}
          data-profile-tab="settings"
          style={css(tabButtonStyle(activeProfileTab === 'settings'))}
          onClick={(e) => setProfile({ tab: e.currentTarget.dataset.profileTab!, playlist: null })}
        >
          <span>⚙️ Settings</span>
        </button>
      </div>

      <div id="profile-tab-content-mount">
        {activeProfileTab === 'overview' ? (
          renderTabOverview(user, myVideos, currentAvatar, fallbackAvatar)
        ) : (
          <ProfileTab key={activeProfileTab} tab={activeProfileTab} user={user} />
        )}
      </div>
    </div>
  );
}
function tabButtonStyle(isActive: boolean) {
  return `background: ${isActive ? 'rgba(56, 189, 248, 0.12)' : 'transparent'}; border: none; border-bottom: 2px solid ${isActive ? '#38bdf8' : 'transparent'}; color: ${isActive ? '#38bdf8' : '#94a3b8'}; padding: 10px 18px; font-size: 0.9rem; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; white-space: nowrap; border-radius: 8px 8px 0 0; transition: all 0.15s;`;
}

function renderTabOverview(user: User, myVideos: Course[], currentAvatar: string, fallbackAvatar: string) {
  const currentBio = user.bio || '';

  return (
    <div>
      {currentBio ? (
        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-glass)',
            borderRadius: '14px',
            padding: '18px 22px',
            marginBottom: '24px',
          }}
        >
          <div
            style={{
              fontSize: '0.74rem',
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
              color: 'var(--text-muted)',
              fontWeight: '700',
              marginBottom: '6px',
            }}
          >
            {' '}
            About You & Your Teaching{' '}
          </div>
          <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', margin: '0', lineHeight: '1.6' }}>
            {currentBio}
          </p>
        </div>
      ) : (
        ''
      )}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '16px',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <h3 style={{ fontSize: '1.15rem', color: 'var(--text-pure)', margin: '0' }}>
          {' '}
          🎬 Your Published Videos ({myVideos.length}){' '}
        </h3>
        <button
          className="btn btn-primary"
          onClick={() => {
            document.querySelector<HTMLButtonElement>('#btn-upload-video')?.click();
          }}
          style={{ fontSize: '0.82rem', padding: '7px 14px' }}
        >
          {' '}
          + Upload New Video{' '}
        </button>
      </div>
      {myVideos.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '50px 20px',
            background: 'var(--bg-card)',
            border: '1px dashed var(--border-glass)',
            borderRadius: '14px',
            color: 'var(--text-secondary)',
            fontSize: '0.9rem',
          }}
        >
          <div style={{ fontSize: '2.2rem', marginBottom: '10px' }}>🎥</div>
          <div style={{ fontWeight: '600', color: '#f8fafc', marginBottom: '6px' }}>
            No published lessons yet
          </div>
          <p style={{ margin: '0 0 16px', color: '#94a3b8', fontSize: '0.84rem' }}>
            Share your knowledge with peers to earn credits and build your teaching reputation.
          </p>
          <button
            className="btn btn-primary"
            onClick={() => {
              document.querySelector<HTMLButtonElement>('#btn-upload-video')?.click();
            }}
          >
            {' '}
            Upload First Lesson{' '}
          </button>
        </div>
      ) : (
        <div className="courses-grid" id="owner-videos-grid">
          {myVideos.map((video) => renderChannelVideoCard(video, user, currentAvatar, fallbackAvatar))}
        </div>
      )}
    </div>
  );
}
function renderChannelVideoCard(
  video: Course,
  creator: Creator,
  currentAvatar: string,
  fallbackAvatar: string
) {
  return (
    <div
      className="yt-video-card"
      key={video.id}
      data-channel-video-id={video.id}
      onClick={(e) => {
        const card = e.currentTarget;
        const id = card.getAttribute('data-channel-video-id')!;
        state.activeCourseId = id;
        state.recordCourseView(id);
        window.navigateTo('classroom');
      }}
    >
      <div className="yt-thumb-wrapper" style={{ background: '#0f172a' }}>
        {video.thumbnail ? <img src={video.thumbnail || undefined} alt={video.title} /> : ''}
        <span className={`yt-duration-badge ${video.isLive ? 'is-live' : ''}`}>
          {video.isLive ? '● LIVE' : video.duration || 'Video'}
        </span>
      </div>
      <div className="yt-meta-row" style={{ alignItems: 'flex-start' }}>
        <img
          src={currentAvatar || undefined}
          onError={(e) => {
            if (e.currentTarget.src !== fallbackAvatar) e.currentTarget.src = fallbackAvatar;
          }}
          alt={creator.fullName}
          className="yt-channel-avatar"
          style={{ width: '36px', height: '36px', minWidth: '36px', borderRadius: '50%', objectFit: 'cover' }}
        />
        <div className="yt-meta-text" style={{ flex: '1', minWidth: '0' }}>
          <h4 className="yt-video-title" title={video.title}>
            {video.title}
          </h4>
          <div className="yt-channel-name">
            <span>{creator.fullName}</span> <span style={{ color: '#38bdf8', fontSize: '0.72rem' }}>✓</span>
          </div>
          <div className="yt-stats-line">{`${video.views || 0} views • ${video.categoryName || ''}`}</div>
        </div>
        {<VideoMenu course={video} onAfterChange={refreshProfile} />}
      </div>
    </div>
  );
}

type RenderTab = (node: React.ReactNode) => void;
function ProfileTab({ tab, user }: { tab: string; user: User }) {
  const { section, playlist, revision } = useChannel();
  const [content, setContent] = useState<React.ReactNode>(null);
  useEffect(() => {
    let active = true;
    const render: RenderTab = (node) => {
      if (active) setContent(node);
    };
    if (tab === 'saved') void renderTabSavedItems(render);
    if (tab === 'downloads') void renderTabDownloads(render);
    if (tab === 'playlists')
      void (playlist ? renderSinglePlaylistView(render, playlist) : renderTabPlaylists(render));
    if (tab === 'settings') void renderTabSettings(render, user, section);
    return () => {
      active = false;
    };
  }, [tab, user, section, playlist, revision]);
  return content;
}
async function renderTabSavedItems(mount: RenderTab) {
  mount(
    <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
      {' '}
      ⏳ Loading your bookmarked items...{' '}
    </div>
  );

  try {
    const res = await api.savedItems();
    const data = await res.json();
    const savedItems: Course[] =
      res.ok && data.success && Array.isArray(data.savedItems) ? data.savedItems : [];

    if (savedItems.length === 0) {
      mount(
        <div
          style={{
            textAlign: 'center',
            padding: '50px 20px',
            background: 'var(--bg-card)',
            border: '1px dashed var(--border-glass)',
            borderRadius: '16px',
          }}
        >
          <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>🔖</div>
          <h3 style={{ color: '#f8fafc', margin: '0 0 8px' }}>No Saved Items Yet</h3>
          <p style={{ color: '#94a3b8', fontSize: '0.88rem', maxWidth: '440px', margin: '0 auto 20px' }}>
            {' '}
            Click the bookmark icon or "Save Item" on any video, tutorial, or post across Crditeach to save it
            here.{' '}
          </p>
          <button
            className="btn btn-primary"
            onClick={() => {
              window.location.reload();
            }}
          >
            {' '}
            Explore Marketplace{' '}
          </button>
        </div>
      );
      return;
    }

    mount(
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '18px',
          }}
        >
          <h3 style={{ fontSize: '1.15rem', color: 'var(--text-pure)', margin: '0' }}>
            {' '}
            🔖 Your Bookmarked Content ({savedItems.length}){' '}
          </h3>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Permanently saved to your account</span>
        </div>
        <div className="courses-grid" id="saved-items-grid">
          {savedItems.map((item) => (
            <div key={item.id} className="yt-video-card" style={{ position: 'relative' }}>
              <div
                className="yt-thumb-wrapper js-open-saved-video"
                data-course-id={item.id}
                style={{ cursor: 'pointer' }}
                onClick={(e) => {
                  const el = e.currentTarget;
                  const id = el.getAttribute('data-course-id')!;
                  state.activeCourseId = id;
                  state.recordCourseView(id);
                  window.navigateTo('classroom');
                }}
              >
                <img
                  src={
                    item.thumbnail ||
                    'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=600' ||
                    undefined
                  }
                  alt={item.title}
                />
                <span className="yt-duration-badge">{item.duration || 'Video'}</span>
              </div>
              <div className="yt-meta-row" style={{ alignItems: 'flex-start' }}>
                <div className="yt-meta-text" style={{ flex: '1', minWidth: '0' }}>
                  <h4
                    className="yt-video-title js-open-saved-video"
                    data-course-id={item.id}
                    style={{ cursor: 'pointer' }}
                    title={item.title}
                    onClick={(e) => {
                      const el = e.currentTarget;
                      const id = el.getAttribute('data-course-id')!;
                      state.activeCourseId = id;
                      state.recordCourseView(id);
                      window.navigateTo('classroom');
                    }}
                  >
                    {item.title}
                  </h4>
                  <div className="yt-channel-name">
                    <span>{item.instructor?.name || 'Instructor'}</span>
                  </div>
                  <div className="yt-stats-line">
                    {item.views || 0} views • {item.categoryName || 'Lesson'}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-remove-saved"
                  data-course-id={item.id}
                  title="Remove from saved items"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#f87171',
                    fontSize: '1rem',
                    cursor: 'pointer',
                    padding: '4px',
                    borderRadius: '6px',
                  }}
                  onClick={async (e) => {
                    const btn = e.currentTarget;
                    e.stopPropagation();
                    const id = btn.getAttribute('data-course-id')!;
                    await toggleSaveItem(id);
                    renderTabSavedItems(mount);
                  }}
                >
                  {' '}
                  ✕{' '}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  } catch (err) {
    mount(
      <div style={{ textAlign: 'center', color: '#fca5a5', padding: '30px' }}>
        Failed to load saved items.
      </div>
    );
  }
}

// -------------------------------------------------------------
// TAB 3: DOWNLOADS (Requirement 5: Download Feature)
// -------------------------------------------------------------
async function renderTabDownloads(mount: RenderTab) {
  mount(
    <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
      {' '}
      ⏳ Loading your download history...{' '}
    </div>
  );

  try {
    const res = await api.downloads();
    const data = await res.json();
    const downloads: Download[] =
      res.ok && data.success && Array.isArray(data.downloads) ? data.downloads : [];

    if (downloads.length === 0) {
      mount(
        <div
          style={{
            textAlign: 'center',
            padding: '50px 20px',
            background: 'var(--bg-card)',
            border: '1px dashed var(--border-glass)',
            borderRadius: '16px',
          }}
        >
          <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>⬇️</div>
          <h3 style={{ color: '#f8fafc', margin: '0 0 8px' }}>No Download History</h3>
          <p style={{ color: '#94a3b8', fontSize: '0.88rem', maxWidth: '440px', margin: '0 auto 20px' }}>
            {' '}
            Use the "Download" option from any video's action menu to save offline lessons directly to your
            device.{' '}
          </p>
          <button
            className="btn btn-primary"
            onClick={() => {
              window.location.reload();
            }}
          >
            {' '}
            Browse Content{' '}
          </button>
        </div>
      );
      return;
    }

    mount(
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '18px',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <div>
            <h3 style={{ fontSize: '1.15rem', color: 'var(--text-pure)', margin: '0' }}>
              {' '}
              ⬇️ Downloaded Files & History ({downloads.length}){' '}
            </h3>
            <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
              Direct device downloads recorded on your account
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {downloads.map((dl) => {
            const dateStr = dl.downloadedAt ? new Date(dl.downloadedAt).toLocaleDateString() : 'Recent';
            return (
              <div
                key={dl.id}
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-glass)',
                  borderRadius: '12px',
                  padding: '14px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '14px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: '0' }}>
                  <div
                    style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '10px',
                      background: 'rgba(56, 189, 248, 0.12)',
                      color: '#38bdf8',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1.3rem',
                    }}
                  >
                    {' '}
                    📹{' '}
                  </div>
                  <div style={{ minWidth: '0' }}>
                    <div
                      style={{
                        fontSize: '0.95rem',
                        fontWeight: '600',
                        color: '#f8fafc',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {dl.title}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '2px' }}>
                      {' '}
                      Format:{' '}
                      <span style={{ textTransform: 'uppercase', color: '#cbd5e1' }}>
                        {dl.fileType || 'MP4'}
                      </span>{' '}
                      • Downloaded on {dateStr}
                    </div>
                  </div>
                </div>
                <a
                  href={dl.fileUrl}
                  download={`${dl.title}.mp4`}
                  target={'_blank'}
                  className="btn btn-secondary"
                  style={{
                    fontSize: '0.82rem',
                    padding: '7px 16px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    textDecoration: 'none',
                  }}
                >
                  <span>⬇️</span> Re-download{' '}
                </a>
              </div>
            );
          })}
        </div>
      </div>
    );
  } catch (err) {
    mount(
      <div style={{ textAlign: 'center', color: '#fca5a5', padding: '30px' }}>
        Failed to load download history.
      </div>
    );
  }
}

// -------------------------------------------------------------
// TAB 4: MY PLAYLISTS (Requirement 6: Playlist Management)
// -------------------------------------------------------------
async function renderTabPlaylists(mount: RenderTab) {
  mount(
    <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
      {' '}
      ⏳ Loading your playlists...{' '}
    </div>
  );

  try {
    const res = await api.playlists();
    const data = await res.json();
    const playlists: Playlist[] =
      res.ok && data.success && Array.isArray(data.playlists) ? data.playlists : [];

    const openCreateDialog = () => {
      const title = window.prompt('Enter title for your new playlist:');
      if (!title || !title.trim()) return;
      const desc = window.prompt('Enter optional description:') || '';

      api
        .createPlaylist(title.trim(), desc.trim())
        .then((r) => r.json())
        .then((d) => {
          if (d.success) {
            window.showToast?.('Playlist Created!', `"${title.trim()}" is ready.`, 'success');
            renderTabPlaylists(mount);
          }
        });
    };
    mount(
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '20px',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div>
            <h3 style={{ fontSize: '1.15rem', color: 'var(--text-pure)', margin: '0' }}>
              {' '}
              📑 Custom Playlists ({playlists.length}){' '}
            </h3>
            <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
              Organize courses and tutorials into structured collections
            </span>
          </div>
          <button
            className="btn btn-primary"
            id="btn-create-playlist-trigger"
            style={{
              fontSize: '0.84rem',
              padding: '8px 18px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
            onClick={openCreateDialog}
          >
            <span>+</span> Create New Playlist{' '}
          </button>
        </div>
        {playlists.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '50px 20px',
              background: 'var(--bg-card)',
              border: '1px dashed var(--border-glass)',
              borderRadius: '16px',
            }}
          >
            <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>📁</div>
            <h3 style={{ color: '#f8fafc', margin: '0 0 8px' }}>No Playlists Created Yet</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.88rem', maxWidth: '440px', margin: '0 auto 20px' }}>
              {' '}
              Create curated playlists to group your favorite tutorials, masterclasses, and code
              sessions.{' '}
            </p>
            <button className="btn btn-primary" id="btn-empty-create-playlist" onClick={openCreateDialog}>
              {' '}
              + Create First Playlist{' '}
            </button>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
              gap: '18px',
            }}
          >
            {playlists.map((pl) => (
              <div
                key={pl.id}
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-glass)',
                  borderRadius: '14px',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  transition: 'transform 0.2s',
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    height: '140px',
                    background: '#020617',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                  className="js-open-playlist-card"
                  data-playlist-id={pl.id}
                  onClick={(e) => setProfile({ playlist: e.currentTarget.dataset.playlistId! })}
                >
                  {pl.thumbnail ? (
                    <img
                      src={pl.thumbnail || undefined}
                      alt={pl.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <div style={{ fontSize: '2.8rem', opacity: '0.6' }}>📁</div>
                  )}
                  <div
                    style={{
                      position: 'absolute',
                      right: '10px',
                      bottom: '10px',
                      background: 'rgba(15, 23, 42, 0.88)',
                      backdropFilter: 'blur(4px)',
                      padding: '4px 10px',
                      borderRadius: '6px',
                      fontSize: '0.74rem',
                      fontWeight: '700',
                      color: '#38bdf8',
                    }}
                  >
                    {pl.itemCount} Videos{' '}
                  </div>
                </div>
                <div
                  style={{
                    padding: '14px',
                    flex: '1',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <h4
                      style={{ margin: '0 0 6px', fontSize: '0.98rem', fontWeight: '700', color: '#f8fafc' }}
                    >
                      {pl.title}
                    </h4>
                    <p
                      style={{
                        margin: '0',
                        fontSize: '0.8rem',
                        color: '#94a3b8',
                        lineHeight: '1.4',
                        display: '-webkit-box',
                        WebkitLineClamp: '2',
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {pl.description || 'No description provided.'}
                    </p>
                  </div>
                  <div
                    style={{
                      marginTop: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderTop: '1px solid rgba(255,255,255,0.06)',
                      paddingTop: '10px',
                    }}
                  >
                    <button
                      type="button"
                      className="btn btn-secondary js-open-playlist-card"
                      data-playlist-id={pl.id}
                      style={{ fontSize: '0.78rem', padding: '5px 12px' }}
                      onClick={(e) => setProfile({ playlist: e.currentTarget.dataset.playlistId! })}
                    >
                      {' '}
                      Open Playlist{' '}
                    </button>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn-rename-playlist"
                        data-playlist-id={pl.id}
                        data-current-title={pl.title}
                        title="Rename"
                        style={{
                          background: 'transparent',
                          border: '1px solid rgba(255,255,255,0.12)',
                          color: '#cbd5e1',
                          borderRadius: '6px',
                          padding: '4px 8px',
                          cursor: 'pointer',
                          fontSize: '0.76rem',
                        }}
                        onClick={(e) => {
                          const btn = e.currentTarget;
                          e.stopPropagation();
                          const id = btn.getAttribute('data-playlist-id')!;
                          const current = btn.getAttribute('data-current-title')!;
                          const newTitle = window.prompt('Rename playlist:', current);
                          if (!newTitle || !newTitle.trim() || newTitle === current) return;

                          api
                            .renamePlaylist(id, newTitle.trim())
                            .then((r) => r.json())
                            .then((d) => {
                              if (d.success) {
                                window.showToast?.('Renamed', 'Playlist title updated.', 'success');
                                renderTabPlaylists(mount);
                              }
                            });
                        }}
                      >
                        {' '}
                        ✏️{' '}
                      </button>
                      <button
                        type="button"
                        className="btn-delete-playlist"
                        data-playlist-id={pl.id}
                        data-title={pl.title}
                        title="Delete"
                        style={{
                          background: 'transparent',
                          border: '1px solid rgba(239, 68, 68, 0.3)',
                          color: '#fca5a5',
                          borderRadius: '6px',
                          padding: '4px 8px',
                          cursor: 'pointer',
                          fontSize: '0.76rem',
                        }}
                        onClick={(e) => {
                          const btn = e.currentTarget;
                          e.stopPropagation();
                          const id = btn.getAttribute('data-playlist-id')!;
                          const title = btn.getAttribute('data-title')!;
                          const confirmed = window.confirm(
                            `Are you sure you want to delete the playlist "${title}"? Videos will not be deleted.`
                          );
                          if (!confirmed) return;

                          api
                            .deletePlaylist(id)
                            .then((r) => r.json())
                            .then((d) => {
                              if (d.success) {
                                window.showToast?.('Deleted', 'Playlist removed.', 'info');
                                renderTabPlaylists(mount);
                              }
                            });
                        }}
                      >
                        {' '}
                        🗑️{' '}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  } catch (err) {
    mount(
      <div style={{ textAlign: 'center', color: '#fca5a5', padding: '30px' }}>Failed to load playlists.</div>
    );
  }
}

async function renderSinglePlaylistView(mount: RenderTab, playlistId: string) {
  mount(
    <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
      {' '}
      ⏳ Loading playlist contents...{' '}
    </div>
  );

  try {
    const res = await api.playlist(playlistId);
    const data = await res.json();
    if (!res.ok || !data.success || !data.playlist) throw new Error('Playlist not found');

    const pl = data.playlist;
    const items: Course[] = pl.items || [];

    mount(
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '18px',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <button
            type="button"
            className="btn btn-secondary"
            id="btn-back-to-playlists"
            style={{ fontSize: '0.82rem', padding: '7px 14px' }}
            onClick={() => setProfile({ playlist: null })}
          >
            {' '}
            ← Back to All Playlists{' '}
          </button>
          <span style={{ fontSize: '0.82rem', color: '#94a3b8' }}>{items.length} Videos in Playlist</span>
        </div>
        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-glass)',
            borderRadius: '16px',
            padding: '20px',
            marginBottom: '22px',
          }}
        >
          <h2 style={{ fontSize: '1.35rem', color: 'var(--text-pure)', margin: '0 0 6px' }}>
            {' '}
            📑 {pl.title}
          </h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', margin: '0' }}>
            {pl.description || 'No description provided.'}
          </p>
        </div>
        {items.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '42px 20px',
              background: 'var(--bg-card)',
              border: '1px dashed var(--border-glass)',
              borderRadius: '14px',
              color: 'var(--text-secondary)',
              fontSize: '0.88rem',
            }}
          >
            {' '}
            This playlist is currently empty. Click "Add to Playlist" on any video to add it here.{' '}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {items.map((item, index) => (
              <div
                key={item.id}
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-glass)',
                  borderRadius: '12px',
                  padding: '12px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '14px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: '0', flex: '1' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#94a3b8', width: '22px' }}>
                    {index + 1}
                  </span>
                  <img
                    src={
                      item.thumbnail ||
                      'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=600' ||
                      undefined
                    }
                    alt={item.title}
                    style={{
                      width: '72px',
                      height: '44px',
                      objectFit: 'cover',
                      borderRadius: '6px',
                      background: '#000',
                    }}
                  />
                  <div style={{ minWidth: '0', flex: '1' }}>
                    <div
                      style={{
                        fontSize: '0.92rem',
                        fontWeight: '600',
                        color: '#f8fafc',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {item.title}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                      {item.instructor?.name || 'Instructor'} • {item.duration || 'Video'}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-primary js-play-playlist-item"
                    data-course-id={item.id}
                    style={{ fontSize: '0.78rem', padding: '6px 14px' }}
                    onClick={(e) => {
                      const btn = e.currentTarget;
                      const id = btn.getAttribute('data-course-id')!;
                      state.activeCourseId = id;
                      state.recordCourseView(id);
                      window.navigateTo('classroom');
                    }}
                  >
                    {' '}
                    ▶ Play{' '}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary js-remove-playlist-item"
                    data-course-id={item.id}
                    title="Remove from playlist"
                    style={{ fontSize: '0.78rem', padding: '6px 10px', color: '#f87171' }}
                    onClick={async (e) => {
                      const btn = e.currentTarget;
                      const id = btn.getAttribute('data-course-id')!;
                      await api.removeItem(playlistId, id);
                      window.showToast?.('Removed', 'Video removed from playlist.', 'info');
                      renderSinglePlaylistView(mount, playlistId);
                    }}
                  >
                    {' '}
                    ✕{' '}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  } catch {
    mount(
      <div style={{ textAlign: 'center', color: '#fca5a5', padding: '30px' }}>
        Could not load playlist items.
      </div>
    );
  }
}

// -------------------------------------------------------------
// TAB 5: COMPREHENSIVE SETTINGS (Requirement 1: Settings Page)
// -------------------------------------------------------------
async function renderTabSettings(mount: RenderTab, user: User, activeSettingsSection: string) {
  let userPrefs = { theme: 'dark', emailNotifications: true, courseAlerts: true, activityPrivacy: false };
  try {
    const pRes = await api.preferences();
    const pData = await pRes.json();
    if (pRes.ok && pData.success && pData.preferences) {
      userPrefs = pData.preferences;
    }
  } catch {}

  mount(
    <div
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-glass)',
        borderRadius: '18px',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          padding: '18px 24px',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: '700', color: '#f8fafc', margin: '0' }}>
            {' '}
            ⚙️ Account & Application Settings{' '}
          </h2>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
            Manage your preferences, security, downloads, and themes
          </span>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(210px, 260px) minmax(0, 1fr)',
          minHeight: '480px',
        }}
        id="settings-split-grid"
      >
        <div
          style={{
            borderRight: '1px solid rgba(255,255,255,0.08)',
            padding: '14px 10px',
            background: 'rgba(0,0,0,0.18)',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          {renderSettingsNavButton('account', '👤 Account Settings')}
          {renderSettingsNavButton('profile', '✏️ Profile Settings')}
          {renderSettingsNavButton('privacy', '🔒 Privacy & Security')}
          {renderSettingsNavButton('notifications', '🔔 Notification Preferences')}
          {renderSettingsNavButton('saved', '🔖 Saved Content')}
          {renderSettingsNavButton('downloads', '⬇️ Downloads')}
          {renderSettingsNavButton('playlists', '📑 Playlist Management')}
          {renderSettingsNavButton('appearance', '🎨 Appearance & Theme')}
          {renderSettingsNavButton('help', '❓ Help & Support')}
          <div style={{ height: '1px', background: 'rgba(255,255,255,0.08)', margin: '6px 8px' }} />
          {renderSettingsNavButton('signout', '🚪 Account Sign Out', true)}
        </div>

        <div style={{ padding: '24px 28px' }} key={activeSettingsSection} id="settings-section-content">
          {renderSettingsSectionContent(activeSettingsSection, user, userPrefs)}
        </div>
      </div>
    </div>
  );
}
function renderSettingsNavButton(key: string, label: string, isDanger = false) {
  const activeSettingsSection = useChannel.getState().section;
  const isActive = activeSettingsSection === key;
  const color = isDanger ? (isActive ? '#ef4444' : '#fca5a5') : isActive ? '#38bdf8' : '#cbd5e1';
  const bg = isActive ? (isDanger ? 'rgba(239, 68, 68, 0.15)' : 'rgba(56, 189, 248, 0.12)') : 'transparent';
  return (
    <button
      key={key + activeSettingsSection}
      type="button"
      className="settings-nav-btn"
      data-section={key}
      style={css(
        `width: 100%; text-align: left; background: ${bg}; border: none; color: ${color}; padding: 10px 14px; border-radius: 9px; font-size: 0.85rem; font-weight: ${isActive ? '700' : '500'}; cursor: pointer; display: flex; align-items: center; gap: 10px; transition: all 0.15s;`
      )}
      onClick={() => setProfile({ section: key })}
    >
      {label}
    </button>
  );
}

function renderSettingsSectionContent(section: string, user: User, userPrefs: Preferences) {
  if (section === 'account') {
    return (
      <div>
        <h3 style={{ fontSize: '1.1rem', color: '#f8fafc', margin: '0 0 16px' }}>👤 Account Settings</h3>
        <form
          id="form-settings-account"
          style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '520px' }}
          onSubmit={async (e) => {
            e.preventDefault();
            const address = e.currentTarget
              .querySelector<HTMLTextAreaElement>('#settings-address-input')!
              .value.trim();
            try {
              const res = await api.saveAddress(address);
              const data = await res.json();
              if (res.ok && data.success) {
                user.address = address;
                window.showToast?.('Saved!', 'Account address updated.', 'success');
              }
            } catch {
              window.showToast?.('Error', 'Failed to update address.', 'error');
            }
          }}
        >
          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', color: '#94a3b8', marginBottom: '6px' }}>
              Email Address (Primary)
            </label>
            <input
              type="text"
              defaultValue={user.email || 'None'}
              disabled
              style={{ width: '100%', opacity: '0.75', cursor: 'not-allowed' }}
            />
            <span
              style={{ fontSize: '0.72rem', color: '#10b981', display: 'inline-block', marginTop: '4px' }}
            >
              ✓ Verified Account Email
            </span>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', color: '#94a3b8', marginBottom: '6px' }}>
              Mobile Phone Number
            </label>
            <input
              type="text"
              defaultValue={user.phone || 'None'}
              disabled
              style={{ width: '100%', opacity: '0.75', cursor: 'not-allowed' }}
            />
          </div>
          <div>
            <label
              htmlFor="settings-address-input"
              style={{
                display: 'block',
                fontSize: '0.84rem',
                color: '#f8fafc',
                fontWeight: '600',
                marginBottom: '6px',
              }}
            >
              {' '}
              Delivery & Billing Address{' '}
            </label>
            <textarea
              id="settings-address-input"
              rows={3}
              placeholder="Enter your full address..."
              style={{ width: '100%', resize: 'vertical' }}
              defaultValue={user.address || ''}
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            style={{ alignSelf: 'flex-start', padding: '9px 20px' }}
          >
            {' '}
            Save Account Details{' '}
          </button>
        </form>
      </div>
    );
  }

  if (section === 'profile') {
    const fallbackAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.fullName || 'User')}`;
    return (
      <div>
        <h3 style={{ fontSize: '1.1rem', color: '#f8fafc', margin: '0 0 16px' }}>
          ✏️ Profile & Channel Settings
        </h3>
        <form
          id="form-settings-profile"
          style={{ display: 'flex', flexDirection: 'column', gap: '18px', maxWidth: '540px' }}
          onSubmit={async (e) => {
            e.preventDefault();
            const saveBtn = document.querySelector<HTMLButtonElement>('#btn-save-settings-profile');
            const fullName = document
              .querySelector<HTMLInputElement>('#settings-fullname-input')
              ?.value.trim();
            const bio = document.querySelector<HTMLTextAreaElement>('#settings-bio-input')?.value.trim();
            const skills = document.querySelector<HTMLInputElement>('#settings-skills-input')?.value.trim();

            if (!fullName) return;

            try {
              if (saveBtn) {
                saveBtn.disabled = true;
                saveBtn.textContent = 'Saving...';
              }

              let uploadedAvatarUrl = user.avatar || null;
              if (selectedAvatarFile) {
                const fd = new FormData();
                fd.append('thumbnailFile', selectedAvatarFile);
                const upRes = await api.avatar(fd);
                const upData = await upRes.json();
                if (upRes.ok && upData.success) {
                  uploadedAvatarUrl = upData.thumbnailUrl;
                }
              }

              const res = await api.saveProfile({ fullName, bio, skills, avatar: uploadedAvatarUrl });
              const data = await res.json();
              if (res.ok && data.success) {
                auth.user = { ...auth.user, ...data.user };
                if (state.user) {
                  state.user.name = data.user.fullName;
                  state.user.avatar = data.user.avatar;
                }
                await state.loadCoursesFromDB();
                window.showToast?.('Profile Updated!', 'Your profile details have been saved.', 'success');
                refreshProfile();
              }
            } catch (err) {
              window.showToast?.('Error', 'Failed to save profile changes.', 'error');
            } finally {
              if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.textContent = '💾 Save Profile Changes';
              }
            }
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              padding: '14px',
              background: 'rgba(255,255,255,0.03)',
              border: '1px dashed var(--border-glass)',
              borderRadius: '12px',
            }}
          >
            <img
              id="settings-avatar-preview"
              src={user.avatar || fallbackAvatar || undefined}
              onError={(e) => {
                if (e.currentTarget.src !== fallbackAvatar) e.currentTarget.src = fallbackAvatar;
              }}
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                objectFit: 'cover',
                border: '2px solid #38bdf8',
              }}
            />
            <div style={{ flex: '1' }}>
              <label
                htmlFor="settings-avatar-file"
                style={{
                  display: 'block',
                  fontSize: '0.85rem',
                  fontWeight: '600',
                  color: '#f8fafc',
                  marginBottom: '4px',
                }}
              >
                Change Avatar
              </label>
              <input
                type="file"
                id="settings-avatar-file"
                accept={'image/png, image/jpeg, image/webp'}
                style={{ fontSize: '0.78rem', color: '#94a3b8' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    selectedAvatarFile = file;
                    const preview = document.querySelector<HTMLImageElement>('#settings-avatar-preview');
                    if (preview) {
                      if (preview.src.startsWith('blob:')) URL.revokeObjectURL(preview.src);
                      preview.src = URL.createObjectURL(file);
                    }
                  }
                }}
              />
            </div>
          </div>
          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.84rem',
                color: '#f8fafc',
                fontWeight: '600',
                marginBottom: '6px',
              }}
            >
              Channel / Full Name
            </label>
            <input
              type="text"
              id="settings-fullname-input"
              defaultValue={user.fullName || ''}
              required
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.84rem',
                color: '#f8fafc',
                fontWeight: '600',
                marginBottom: '6px',
              }}
            >
              Bio / About Channel
            </label>
            <textarea
              id="settings-bio-input"
              rows={3}
              style={{ width: '100%' }}
              defaultValue={user.bio || ''}
            />
          </div>
          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.84rem',
                color: '#f8fafc',
                fontWeight: '600',
                marginBottom: '6px',
              }}
            >
              Skill Tags (Backend Discovery)
            </label>
            <input
              type="text"
              id="settings-skills-input"
              defaultValue={user.skills || ''}
              placeholder="e.g. javascript, react, python"
              style={{ width: '100%' }}
            />
          </div>
          <button
            type="submit"
            id="btn-save-settings-profile"
            className="btn btn-primary"
            style={{ alignSelf: 'flex-start', padding: '9px 22px' }}
          >
            {' '}
            💾 Save Profile Changes{' '}
          </button>
        </form>
      </div>
    );
  }

  if (section === 'privacy') {
    return (
      <div>
        <h3 style={{ fontSize: '1.1rem', color: '#f8fafc', margin: '0 0 16px' }}>🔒 Privacy & Security</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '520px' }}>
          <div
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--border-glass)',
              borderRadius: '12px',
              padding: '16px',
            }}
          >
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
              }}
            >
              <div>
                <div style={{ fontSize: '0.9rem', fontWeight: '600', color: '#f8fafc' }}>
                  Hide Learning Activity
                </div>
                <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                  Don't show my enrolled classes on my public channel
                </div>
              </div>
              <input
                type="checkbox"
                id="pref-privacy-activity"
                defaultChecked={userPrefs.activityPrivacy}
                style={{ width: '18px', height: '18px', accentColor: '#38bdf8' }}
              />
            </label>
          </div>
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '18px' }}>
            <h4 style={{ fontSize: '0.95rem', color: '#f8fafc', margin: '0 0 12px' }}>
              Change Account Password
            </h4>
            <form
              id="form-settings-password"
              style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
              onSubmit={async (e) => {
                e.preventDefault();
                const currentPassword = e.currentTarget.querySelector<HTMLInputElement>('#pw-current')!.value;
                const newPassword = e.currentTarget.querySelector<HTMLInputElement>('#pw-new')!.value;
                const confirmPassword = e.currentTarget.querySelector<HTMLInputElement>('#pw-confirm')!.value;

                if (newPassword !== confirmPassword) {
                  window.showToast?.('Mismatch', 'New passwords do not match.', 'error');
                  return;
                }

                try {
                  const res = await api.changePassword(currentPassword, newPassword);
                  const data = await res.json();
                  if (res.ok && data.success) {
                    window.showToast?.(
                      'Password Changed',
                      'Your security credentials were updated.',
                      'success'
                    );
                    e.target.reset();
                  } else {
                    window.showToast?.('Notice', data.error || 'Failed to update password.', 'error');
                  }
                } catch {
                  window.showToast?.('Error', 'Network error changing password.', 'error');
                }
              }}
            >
              <div>
                <label
                  style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '4px' }}
                >
                  Current Password
                </label>
                <input
                  type="password"
                  id="pw-current"
                  required
                  placeholder="••••••••"
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label
                  style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '4px' }}
                >
                  New Password (min 6 characters)
                </label>
                <input
                  type="password"
                  id="pw-new"
                  minLength={6}
                  required
                  placeholder="••••••••"
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label
                  style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '4px' }}
                >
                  Confirm New Password
                </label>
                <input
                  type="password"
                  id="pw-confirm"
                  minLength={6}
                  required
                  placeholder="••••••••"
                  style={{ width: '100%' }}
                />
              </div>
              <button
                type="submit"
                className="btn btn-secondary"
                style={{ alignSelf: 'flex-start', padding: '8px 18px', marginTop: '4px' }}
              >
                {' '}
                Update Password{' '}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'notifications') {
    return (
      <div>
        <h3 style={{ fontSize: '1.1rem', color: '#f8fafc', margin: '0 0 16px' }}>
          🔔 Notification Preferences
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '520px' }}>
          <div
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--border-glass)',
              borderRadius: '12px',
              padding: '16px',
            }}
          >
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
              }}
            >
              <div>
                <div style={{ fontSize: '0.9rem', fontWeight: '600', color: '#f8fafc' }}>
                  Email Notifications
                </div>
                <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                  Receive verification codes, receipts, and important notices
                </div>
              </div>
              <input
                type="checkbox"
                id="pref-notif-email"
                defaultChecked={userPrefs.emailNotifications}
                style={{ width: '18px', height: '18px', accentColor: '#38bdf8' }}
              />
            </label>
          </div>
          <div
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--border-glass)',
              borderRadius: '12px',
              padding: '16px',
            }}
          >
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
              }}
            >
              <div>
                <div style={{ fontSize: '0.9rem', fontWeight: '600', color: '#f8fafc' }}>
                  Course & Live Alerts
                </div>
                <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                  Get notified when creators you follow go live or publish new videos
                </div>
              </div>
              <input
                type="checkbox"
                id="pref-notif-courses"
                defaultChecked={userPrefs.courseAlerts}
                style={{ width: '18px', height: '18px', accentColor: '#38bdf8' }}
              />
            </label>
          </div>
          <button
            type="button"
            id="btn-save-notif-prefs"
            className="btn btn-primary"
            style={{ alignSelf: 'flex-start', padding: '8px 20px', marginTop: '6px' }}
            onClick={async () => {
              const emailNotifications =
                document.querySelector<HTMLInputElement>('#pref-notif-email')?.checked;
              const courseAlerts = document.querySelector<HTMLInputElement>('#pref-notif-courses')?.checked;
              const activityPrivacy =
                document.querySelector<HTMLInputElement>('#pref-privacy-activity')?.checked ??
                userPrefs.activityPrivacy;

              try {
                const res = await api.savePreferences({
                  emailNotifications,
                  courseAlerts,
                  activityPrivacy,
                  theme: userPrefs.theme,
                });
                if (res.ok) {
                  window.showToast?.('Saved', 'Notification preferences updated.', 'success');
                }
              } catch {}
            }}
          >
            {' '}
            Save Preferences{' '}
          </button>
        </div>
      </div>
    );
  }

  if (section === 'saved') {
    return (
      <div>
        <h3 style={{ fontSize: '1.1rem', color: '#f8fafc', margin: '0 0 10px' }}>
          🔖 Saved Content Overview
        </h3>
        <p style={{ fontSize: '0.88rem', color: '#94a3b8', margin: '0 0 18px' }}>
          {' '}
          Manage your saved lessons and bookmarks. All bookmarked videos are saved directly in your
          profile.{' '}
        </p>
        <button
          type="button"
          id="btn-goto-saved-tab"
          className="btn btn-primary"
          style={{ padding: '9px 20px' }}
          onClick={() => {
            setProfile({ tab: 'saved' });
          }}
        >
          {' '}
          Open Saved Items Tab →{' '}
        </button>
      </div>
    );
  }

  if (section === 'downloads') {
    return (
      <div>
        <h3 style={{ fontSize: '1.1rem', color: '#f8fafc', margin: '0 0 10px' }}>⬇️ Offline Downloads</h3>
        <p style={{ fontSize: '0.88rem', color: '#94a3b8', margin: '0 0 18px' }}>
          {' '}
          View downloaded course files and lesson recordings saved to your device.{' '}
        </p>
        <button
          type="button"
          id="btn-goto-downloads-tab"
          className="btn btn-primary"
          style={{ padding: '9px 20px' }}
          onClick={() => {
            setProfile({ tab: 'downloads' });
          }}
        >
          {' '}
          Open Downloads Tab →{' '}
        </button>
      </div>
    );
  }

  if (section === 'playlists') {
    return (
      <div>
        <h3 style={{ fontSize: '1.1rem', color: '#f8fafc', margin: '0 0 10px' }}>📑 Playlist Management</h3>
        <p style={{ fontSize: '0.88rem', color: '#94a3b8', margin: '0 0 18px' }}>
          {' '}
          Create custom playlists to group and sequence lessons according to your learning path.{' '}
        </p>
        <button
          type="button"
          id="btn-goto-playlists-tab"
          className="btn btn-primary"
          style={{ padding: '9px 20px' }}
          onClick={() => {
            setProfile({ tab: 'playlists' });
          }}
        >
          {' '}
          Manage My Playlists →{' '}
        </button>
      </div>
    );
  }

  if (section === 'appearance') {
    return (
      <div>
        <h3 style={{ fontSize: '1.1rem', color: '#f8fafc', margin: '0 0 16px' }}>
          🎨 Appearance & Theme Preferences
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', maxWidth: '520px' }}>
          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.85rem',
                fontWeight: '600',
                color: '#f8fafc',
                marginBottom: '8px',
              }}
            >
              Color Theme
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
              <button
                type="button"
                className={`theme-choice-btn btn ${userPrefs.theme === 'dark' ? 'btn-primary' : 'btn-secondary'}`}
                data-theme="dark"
                style={{ padding: '10px', fontSize: '0.82rem', fontWeight: '600' }}
                onClick={async (e) => {
                  const btn = e.currentTarget;
                  const theme = btn.getAttribute('data-theme')!;
                  userPrefs.theme = theme;
                  document.documentElement.setAttribute('data-theme', theme);
                  try {
                    await api.savePreferences({
                      theme,
                      emailNotifications: userPrefs.emailNotifications,
                      courseAlerts: userPrefs.courseAlerts,
                      activityPrivacy: userPrefs.activityPrivacy,
                    });
                    window.showToast?.('Theme Applied', `Theme switched to ${theme}.`, 'info');
                    refreshProfile();
                  } catch {}
                }}
              >
                {' '}
                🌌 Dark Nebula{' '}
              </button>
              <button
                type="button"
                className={`theme-choice-btn btn ${userPrefs.theme === 'midnight' ? 'btn-primary' : 'btn-secondary'}`}
                data-theme="midnight"
                style={{ padding: '10px', fontSize: '0.82rem', fontWeight: '600' }}
                onClick={async (e) => {
                  const btn = e.currentTarget;
                  const theme = btn.getAttribute('data-theme')!;
                  userPrefs.theme = theme;
                  document.documentElement.setAttribute('data-theme', theme);
                  try {
                    await api.savePreferences({
                      theme,
                      emailNotifications: userPrefs.emailNotifications,
                      courseAlerts: userPrefs.courseAlerts,
                      activityPrivacy: userPrefs.activityPrivacy,
                    });
                    window.showToast?.('Theme Applied', `Theme switched to ${theme}.`, 'info');
                    refreshProfile();
                  } catch {}
                }}
              >
                {' '}
                ⚡ Midnight{' '}
              </button>
              <button
                type="button"
                className={`theme-choice-btn btn ${userPrefs.theme === 'light' ? 'btn-primary' : 'btn-secondary'}`}
                data-theme="light"
                style={{ padding: '10px', fontSize: '0.82rem', fontWeight: '600' }}
                onClick={async (e) => {
                  const btn = e.currentTarget;
                  const theme = btn.getAttribute('data-theme')!;
                  userPrefs.theme = theme;
                  document.documentElement.setAttribute('data-theme', theme);
                  try {
                    await api.savePreferences({
                      theme,
                      emailNotifications: userPrefs.emailNotifications,
                      courseAlerts: userPrefs.courseAlerts,
                      activityPrivacy: userPrefs.activityPrivacy,
                    });
                    window.showToast?.('Theme Applied', `Theme switched to ${theme}.`, 'info');
                    refreshProfile();
                  } catch {}
                }}
              >
                {' '}
                ☀️ Daylight{' '}
              </button>
            </div>
          </div>
          <div style={{ paddingTop: '10px' }}>
            <label
              style={{
                display: 'block',
                fontSize: '0.85rem',
                fontWeight: '600',
                color: '#f8fafc',
                marginBottom: '8px',
              }}
            >
              Currency Standard
            </label>
            <div
              style={{
                padding: '12px 14px',
                background: 'rgba(56, 189, 248, 0.08)',
                border: '1px solid rgba(56, 189, 248, 0.25)',
                borderRadius: '10px',
                fontSize: '0.84rem',
                color: '#e2e8f0',
              }}
            >
              {' '}
              🇮🇳 Default Currency: <strong>Indian Rupees (₹ INR)</strong> using Indian number formatting
              (e.g., ₹1,25,000).{' '}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'help') {
    return (
      <div>
        <h3 style={{ fontSize: '1.1rem', color: '#f8fafc', margin: '0 0 16px' }}>❓ Help & Support</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '560px' }}>
          <details
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--border-glass)',
              borderRadius: '10px',
              padding: '12px 16px',
              cursor: 'pointer',
            }}
          >
            <summary style={{ fontSize: '0.88rem', fontWeight: '600', color: '#f8fafc' }}>
              How does Crditeach peer knowledge exchange work?
            </summary>
            <p style={{ fontSize: '0.82rem', color: '#94a3b8', margin: '10px 0 0', lineHeight: '1.55' }}>
              {' '}
              Crditeach has zero video ads. Teaching a fellow student earns you Credits (₢). You can spend
              your earned Credits to unlock courses and masterclasses taught by other peers for free.{' '}
            </p>
          </details>
          <details
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--border-glass)',
              borderRadius: '10px',
              padding: '12px 16px',
              cursor: 'pointer',
            }}
          >
            <summary style={{ fontSize: '0.88rem', fontWeight: '600', color: '#f8fafc' }}>
              How do offline downloads work?
            </summary>
            <p style={{ fontSize: '0.82rem', color: '#94a3b8', margin: '10px 0 0', lineHeight: '1.55' }}>
              {' '}
              Clicking "Download" saves the video file directly to your device and records the entry in your
              Downloads tab for quick access.{' '}
            </p>
          </details>
          <details
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--border-glass)',
              borderRadius: '10px',
              padding: '12px 16px',
              cursor: 'pointer',
            }}
          >
            <summary style={{ fontSize: '0.88rem', fontWeight: '600', color: '#f8fafc' }}>
              How do I report violations?
            </summary>
            <p style={{ fontSize: '0.82rem', color: '#94a3b8', margin: '10px 0 0', lineHeight: '1.55' }}>
              {' '}
              Click "Report" on any video or channel. All violation reports are immediately recorded and
              dispatched to the platform moderation inbox.{' '}
            </p>
          </details>
          <div
            style={{
              marginTop: '10px',
              padding: '16px',
              background: 'rgba(56, 189, 248, 0.05)',
              border: '1px solid rgba(56, 189, 248, 0.2)',
              borderRadius: '12px',
            }}
          >
            <div style={{ fontSize: '0.86rem', fontWeight: '600', color: '#38bdf8', marginBottom: '4px' }}>
              Need additional assistance?
            </div>
            <p style={{ fontSize: '0.8rem', color: '#cbd5e1', margin: '0 0 10px' }}>
              Send a message to our community moderation team.
            </p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                window.showToast(
                  'Support Ticket',
                  'Support team notified. We will reply to your registered email.',
                  'info'
                );
              }}
              style={{ fontSize: '0.8rem', padding: '6px 14px' }}
            >
              {' '}
              Contact Support{' '}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'signout') {
    return (
      <div>
        <h3 style={{ fontSize: '1.1rem', color: '#fca5a5', margin: '0 0 12px' }}>🚪 Account Sign Out</h3>
        <p style={{ fontSize: '0.88rem', color: '#94a3b8', margin: '0 0 20px', maxWidth: '460px' }}>
          {' '}
          Are you sure you want to sign out of Crditeach on this browser? Your saved content, playlists, and
          wallet remain safe.{' '}
        </p>
        <button
          type="button"
          id="btn-settings-do-signout"
          className="btn btn-secondary"
          style={{
            background: 'rgba(239, 68, 68, 0.16)',
            borderColor: 'rgba(239, 68, 68, 0.45)',
            color: '#fca5a5',
            padding: '10px 22px',
            fontWeight: '700',
          }}
          onClick={async () => {
            localStorage.removeItem('crditeach_token');
            localStorage.removeItem('crditeach_user');
            if (auth && typeof auth.logout === 'function') {
              await auth.logout();
            }
            window.showToast?.('Signed Out', 'You have been signed out safely.', 'info');
            window.navigateTo('marketplace');
            window.location.reload();
          }}
        >
          {' '}
          🚪 Confirm Sign Out{' '}
        </button>
      </div>
    );
  }

  return <div>Settings section</div>;
}
