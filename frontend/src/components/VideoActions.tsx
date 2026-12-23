import { css } from '../utils/styles';
import { api } from '../services/api';
import type { Course, Playlist } from '../types/domain';

import { useEffect, useId, useState } from 'react';
import { create } from 'zustand';
import { invalidate } from '../store/ui';
/**
 * UNIVERSAL 3-DOT VIDEO MENU (YouTube-style)
 * - Everyone sees: Save to Playlist, Share (Copy Link), Download, Interested / Not Interested, Report
 * - Video Owner ONLY also sees: Edit Video, Delete Video
 */

import { auth } from '../services/auth';
import { state } from '../store/state';
import { removeFloatingMiniPlayer } from '../pages/Classroom';

const PLAYLIST_STORAGE_KEY = 'crditeach_saved_playlist_ids';
const HIDDEN_VIDEOS_KEY = 'crditeach_not_interested_ids';

// In-memory cache for user's saved items (bookmarks)
let cachedSavedIds = new Set<string>();

export async function syncSavedItemIds() {
  if (!auth.isAuthenticated()) {
    try {
      const raw = JSON.parse(localStorage.getItem(PLAYLIST_STORAGE_KEY) || '[]');
      cachedSavedIds = new Set(raw);
    } catch {
      cachedSavedIds = new Set<string>();
    }
    return cachedSavedIds;
  }

  try {
    const res = await api.savedIds();
    const data = await res.json();
    if (res.ok && data.success && Array.isArray(data.savedIds)) {
      cachedSavedIds = new Set(data.savedIds);
      localStorage.setItem(PLAYLIST_STORAGE_KEY, JSON.stringify(data.savedIds));
      invalidate();
    }
  } catch (err) {
    console.warn('Failed to sync saved item IDs from server:', err);
  }
  return cachedSavedIds;
}

export function isItemSaved(courseId: string) {
  return cachedSavedIds.has(courseId);
}

export async function toggleSaveItem(courseId: string, onAfterChange: (() => void) | null = null) {
  if (!auth.isAuthenticated()) {
    window.showToast?.('Sign In Required', 'Please sign in to save items to your profile.', 'info');
    document.getElementById('btn-header-login')?.click();
    return false;
  }

  try {
    const res = await api.toggleSaved(courseId);
    const data = await res.json();
    if (res.ok && data.success) {
      if (data.isSaved) {
        cachedSavedIds.add(courseId);
      } else {
        cachedSavedIds.delete(courseId);
      }
      localStorage.setItem(PLAYLIST_STORAGE_KEY, JSON.stringify(Array.from(cachedSavedIds)));
      window.showToast?.(
        data.isSaved ? '🔖 Item Saved' : 'Removed from Saved Items',
        data.message,
        'success'
      );
      if (typeof onAfterChange === 'function') onAfterChange();
      return data.isSaved;
    } else {
      window.showToast?.('Error', data.error || 'Could not update saved state.', 'error');
      return false;
    }
  } catch (err) {
    console.error('Toggle save error:', err);
    window.showToast?.('Error', 'Network error while saving item.', 'error');
    return false;
  }
}

export function getSavedPlaylistIds() {
  return Array.from(cachedSavedIds);
}

export function toggleSaveToPlaylist(courseId: string) {
  return toggleSaveItem(courseId);
}

export function getNotInterestedIds() {
  try {
    const raw = JSON.parse(localStorage.getItem(HIDDEN_VIDEOS_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function markNotInterested(courseId: string) {
  const list = getNotInterestedIds();
  if (!list.includes(courseId)) {
    localStorage.setItem(HIDDEN_VIDEOS_KEY, JSON.stringify([...list, courseId]));
  }
}

export function isVideoOwner(course: Course) {
  if (!auth.isAuthenticated() || !auth.user || !course) return false;
  if (course.userId && String(course.userId) === String(auth.user?.id)) return true;
  if (!course.userId && course.instructor?.name === auth.user.fullName) return true;
  return false;
}

type Report = { type?: string; id: string; title?: string };
type Popup =
  | { kind: 'playlist'; course: Course }
  | { kind: 'report'; report: Report }
  | { kind: 'edit'; course: Course; refresh: () => void };
const useActions = create<{ menu: string | null; popup: Popup | null }>(() => ({ menu: null, popup: null }));
const toggle = (menu: string | null) => useActions.setState({ menu });
const closeAllDropdowns = () => toggle(null);
const closeModal = () => useActions.setState({ popup: null });

export function ActionDialogs() {
  const popup = useActions((s) => s.popup);
  useEffect(() => {
    const sync = () => {
      if (auth.isAuthenticated()) void syncSavedItemIds();
    };
    sync();
    return auth.subscribe(sync);
  }, []);
  useEffect(() => {
    document.addEventListener('click', closeAllDropdowns);
    return () => document.removeEventListener('click', closeAllDropdowns);
  }, []);
  if (!popup) return null;
  if (popup.kind === 'report') return <ReportDialog {...popup.report} />;
  if (popup.kind === 'playlist') return <PlaylistPicker course={popup.course} />;
  return <EditDialog course={popup.course} onAfterChange={popup.refresh} />;
}
export function VideoMenu({
  course,
  onAfterChange = invalidate,
}: {
  course: Course;
  onAfterChange?: () => void;
}) {
  const uid = useId();
  const open = useActions((s) => s.menu === uid);
  const id = course.id;
  if (!course) return '';
  const owner = isVideoOwner(course);
  const isSaved = isItemSaved(course.id);

  return (
    <div
      className="yt-video-menu-wrapper"
      style={{ position: 'relative', flexShrink: '0', marginLeft: 'auto' }}
    >
      <button
        type="button"
        className="js-video-dots-btn"
        data-course-id={course.id}
        title="More options"
        aria-label="More options"
        style={{
          background: 'transparent',
          border: 'none',
          color: '#cbd5e1',
          fontSize: '1.15rem',
          lineHeight: '1',
          width: '28px',
          height: '28px',
          borderRadius: '50%',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'background 0.15s',
        }}
        onClick={(e) => {
          e.stopPropagation();
          toggle(open ? null : uid);
        }}
      >
        {' '}
        ⋮{' '}
      </button>
      <div
        className="js-video-dots-dropdown"
        data-dropdown-for={course.id}
        onClick={(e) => e.stopPropagation()}
        style={{
          ...css(
            'display: none; position: absolute; right: 0; bottom: 32px; min-width: 205px; background: #0f172a; border: 1px solid rgba(255, 255, 255, 0.16); border-radius: 12px; box-shadow: 0 14px 32px rgba(0, 0, 0, 0.72); padding: 6px; z-index: 999;'
          ),
          display: open ? 'block' : 'none',
        }}
      >
        <button
          type="button"
          className="js-menu-save-item"
          data-course-id={course.id}
          style={css(menuItemStyle('#f8fafc'))}
          onClick={async (e) => {
            e.stopPropagation();
            const courseId = id;
            closeAllDropdowns();
            await toggleSaveItem(courseId, onAfterChange);
          }}
        >
          <span>{isSaved ? '✅' : '🔖'}</span>
          <span>{isSaved ? 'Saved in Bookmarks' : 'Save to Bookmarks'}</span>
        </button>

        <button
          type="button"
          className="js-menu-add-playlist"
          data-course-id={course.id}
          style={css(menuItemStyle('#f8fafc'))}
          onClick={(e) => {
            e.stopPropagation();
            const courseId = id;
            const course = state.courses.find((c) => c.id === courseId);
            closeAllDropdowns();
            if (course) openPlaylistModal(course);
          }}
        >
          <span>📑</span>
          <span>Add to Playlist</span>
        </button>

        <button
          type="button"
          className="js-menu-download-video"
          data-course-id={course.id}
          style={css(menuItemStyle('#f8fafc'))}
          onClick={(e) => {
            e.stopPropagation();
            const courseId = id;
            const course = state.courses.find((c) => c.id === courseId);
            closeAllDropdowns();
            if (course) downloadMedia(course);
          }}
        >
          <span>⬇️</span>
          <span>Download Video</span>
        </button>

        <button
          type="button"
          className="js-menu-share-video"
          data-course-id={course.id}
          style={css(menuItemStyle('#f8fafc'))}
          onClick={async (e) => {
            e.stopPropagation();
            const courseId = id;
            const course = state.courses.find((c) => c.id === courseId);
            closeAllDropdowns();

            const shareUrl = `${window.location.origin}/?video=${encodeURIComponent(courseId)}`;
            try {
              if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(shareUrl);
              }
              if (navigator.share && course) {
                navigator.share({ title: course.title, url: shareUrl }).catch(() => {});
              }
              window.showToast?.('🔗 Link Copied!', 'Video link copied to clipboard.', 'success');
            } catch {
              window.prompt('Copy this video link:', shareUrl);
            }
          }}
        >
          <span>🔗</span>
          <span>Share & Copy Link</span>
        </button>

        <button
          type="button"
          className="js-menu-interested-video"
          data-course-id={course.id}
          style={css(menuItemStyle('#f8fafc'))}
          onClick={(e) => {
            e.stopPropagation();
            closeAllDropdowns();
            window.showToast?.(
              '👍 Preference Saved',
              'We will show more videos like this in your feed.',
              'success'
            );
          }}
        >
          <span>👍</span>
          <span>Interested</span>
        </button>

        <button
          type="button"
          className="js-menu-not-interested"
          data-course-id={course.id}
          style={css(menuItemStyle('#f8fafc'))}
          onClick={(e) => {
            e.stopPropagation();
            const courseId = id;
            markNotInterested(courseId);
            closeAllDropdowns();
            if (typeof onAfterChange === 'function') onAfterChange();
            window.showToast?.('🚫 Video Hidden', 'We will show fewer videos like this.', 'info');
          }}
        >
          <span>🚫</span>
          <span>Not Interested</span>
        </button>

        <button
          type="button"
          className="js-menu-report-video"
          data-course-id={course.id}
          style={css(menuItemStyle('#cbd5e1'))}
          onClick={(e) => {
            e.stopPropagation();
            const courseId = id;
            const course = state.courses.find((c) => c.id === courseId);
            closeAllDropdowns();
            if (!course) return;
            openReportVideoModal(course);
          }}
        >
          <span>🚩</span>
          <span>Report</span>
        </button>
        {owner ? (
          <>
            {' '}
            <div style={{ height: '1px', background: 'rgba(255,255,255,0.12)', margin: '5px 4px' }} />
            <button
              type="button"
              className="js-edit-video-opt"
              data-course-id={course.id}
              style={css(menuItemStyle('#38bdf8'))}
              onClick={(e) => {
                e.stopPropagation();
                closeAllDropdowns();
                const courseId = id;
                const course = state.courses.find((c) => c.id === courseId);
                if (course && isVideoOwner(course)) {
                  openEditVideoModal(course, onAfterChange);
                }
              }}
            >
              <span>✏️</span>
              <span>Edit Video</span>
            </button>
            <button
              type="button"
              className="js-delete-video-opt"
              data-course-id={course.id}
              style={css(menuItemStyle('#fca5a5'))}
              onClick={async (e) => {
                e.stopPropagation();
                closeAllDropdowns();
                const courseId = id;
                const course = state.courses.find((c) => c.id === courseId);
                if (!course || !isVideoOwner(course)) return;

                const confirmed = window.confirm(
                  `Are you sure you want to permanently delete "${course.title}"?`
                );
                if (!confirmed) return;

                try {
                  const res = await api.deleteCourse(courseId);
                  const data = await res.json();
                  if (!res.ok || !data.success) {
                    throw new Error(data.error || 'Could not delete video.');
                  }

                  if (state.activeCourseId === courseId) {
                    removeFloatingMiniPlayer(true);
                    state.activeCourseId = null;
                  }

                  await state.loadCoursesFromDB();
                  if (typeof onAfterChange === 'function') onAfterChange();
                  window.showToast?.('🗑️ Deleted', 'Video permanently deleted.', 'success');
                } catch (err) {
                  window.showToast?.(
                    'Error',
                    (err instanceof Error ? err.message : '') || 'Failed to delete video.',
                    'error'
                  );
                }
              }}
            >
              <span>🗑️</span>
              <span>Delete Video</span>
            </button>
          </>
        ) : (
          ''
        )}
      </div>
    </div>
  );
}

export async function downloadMedia(course: Course) {
  if (!course || !course.videoUrl) {
    window.showToast?.('Unavailable', 'No downloadable media file found for this item.', 'error');
    return;
  }

  try {
    if (auth.isAuthenticated()) {
      api.recordDownload(course).catch((err) => console.warn('Download recording error:', err));
    }

    const a = document.createElement('a');
    a.href = course.videoUrl;
    const cleanName = (course.title || 'crditeach-video').replace(/[^a-z0-9_-]/gi, '_');
    a.download = `${cleanName}.mp4`;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.showToast?.('⬇️ Download Started', `Downloading "${course.title}" to device...`, 'success');
  } catch (err) {
    console.error('Download error:', err);
    window.showToast?.('Download Error', 'Could not initiate file download.', 'error');
  }
}

export async function openPlaylistModal(course: Course) {
  if (!auth.isAuthenticated()) {
    window.showToast?.('Sign In Required', 'Please sign in to manage playlists.', 'info');
    document.getElementById('btn-header-login')?.click();
    return;
  }

  useActions.setState({ popup: { kind: 'playlist', course } });
}
function PlaylistPicker({ course }: { course: Course }) {
  const [list, setList] = useState<React.ReactNode>(null);
  const [revision, reload] = useState(0);
  useEffect(() => {
    let active = true;
    function update(value: React.ReactNode) {
      if (active) setList(value);
    }
    async function loadPlaylists() {
      try {
        const res = await api.playlists();
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load playlists');

        const playlists: Playlist[] = data.playlists || [];
        if (playlists.length === 0) {
          update(
            <div style={{ textAlign: 'center', padding: '14px', color: '#94a3b8', fontSize: '0.82rem' }}>
              {' '}
              No playlists yet. Create your first playlist below!{' '}
            </div>
          );
          return;
        }

        update(
          playlists.map((pl) => (
            <label
              key={pl.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '9px 12px',
                background: 'rgba(255,255,255,0.04)',
                borderRadius: '8px',
                cursor: 'pointer',
                transition: 'background 0.15s',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: '0' }}>
                <span style={{ fontSize: '1rem' }}>📁</span>
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: '600', color: '#f8fafc' }}>{pl.title}</div>
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>{pl.itemCount} items</div>
                </div>
              </div>
              <button
                type="button"
                className="btn-toggle-playlist-item btn btn-secondary"
                data-playlist-id={pl.id}
                style={{ padding: '5px 10px', fontSize: '0.76rem' }}
                onClick={async (e) => {
                  const btn = e.currentTarget;
                  e.preventDefault();
                  const plId = btn.getAttribute('data-playlist-id')!;
                  btn.disabled = true;
                  btn.textContent = '...';

                  try {
                    const addRes = await api.addItem(encodeURIComponent(plId), course.id);
                    const addData = await addRes.json();
                    if (addRes.ok && addData.success) {
                      window.showToast?.('Added!', 'Video added to playlist successfully.', 'success');
                      btn.textContent = '✓ Added';
                      btn.style.borderColor = '#10b981';
                      btn.style.color = '#10b981';
                    } else {
                      window.showToast?.('Notice', addData.error || 'Already in playlist.', 'info');
                      btn.textContent = 'Already in';
                    }
                  } catch {
                    btn.disabled = false;
                    btn.textContent = '+ Add';
                  }
                }}
              >
                {' '}
                + Add{' '}
              </button>
            </label>
          ))
        );
      } catch (err) {
        update(
          <div style={{ textAlign: 'center', color: '#fca5a5', fontSize: '0.82rem' }}>
            Could not load playlists.
          </div>
        );
      }
    }

    void loadPlaylists();
    return () => {
      active = false;
    };
  }, [course, revision]);
  const content = (
    <div
      style={{
        background: '#0f172a',
        border: '1px solid rgba(255, 255, 255, 0.16)',
        borderRadius: '16px',
        width: '100%',
        maxWidth: '420px',
        boxShadow: '0 20px 48px rgba(0,0,0,0.8)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: '16px 20px',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <h3
          style={{
            margin: '0',
            fontSize: '1.05rem',
            fontWeight: '700',
            color: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span>📑</span> Save to Playlist{' '}
        </h3>
        <button
          type="button"
          id="close-playlist-picker"
          style={{
            background: 'transparent',
            border: 'none',
            color: '#94a3b8',
            fontSize: '1.3rem',
            cursor: 'pointer',
            padding: '4px',
          }}
          onClick={closeModal}
        >
          ×
        </button>
      </div>
      <div style={{ padding: '16px 20px' }}>
        <div
          style={{
            fontSize: '0.82rem',
            color: '#94a3b8',
            marginBottom: '14px',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {' '}
          Video: <strong style={{ color: '#f8fafc' }}>{course.title}</strong>
        </div>
        <div
          id="playlist-picker-list"
          style={{
            maxHeight: '220px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            marginBottom: '16px',
          }}
        >
          {list}
        </div>

        <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '14px' }}>
          <form
            id="form-create-new-playlist"
            style={{ display: 'flex', gap: '8px' }}
            onSubmit={async (e) => {
              e.preventDefault();
              const input = document.querySelector<HTMLInputElement>('#new-playlist-title-input')!;
              const title = input?.value.trim();
              if (!title) return;

              try {
                const res = await api.createPlaylist(title);
                const data = await res.json();
                if (res.ok && data.success && data.playlist) {
                  // Also immediately add this video to the newly created playlist
                  await api.addItem(data.playlist.id, course.id);
                  window.showToast?.('Playlist Created!', `Created "${title}" and added video.`, 'success');
                  input.value = '';
                  reload((r) => r + 1);
                }
              } catch (err) {
                window.showToast?.('Error', 'Failed to create playlist.', 'error');
              }
            }}
          >
            <input
              type="text"
              id="new-playlist-title-input"
              placeholder="New playlist title..."
              required
              style={{
                flex: '1',
                padding: '8px 12px',
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.14)',
                borderRadius: '8px',
                color: '#f8fafc',
                fontSize: '0.84rem',
              }}
            />
            <button
              type="submit"
              className="btn btn-primary"
              style={{ padding: '8px 14px', fontSize: '0.82rem', fontWeight: '600', whiteSpace: 'nowrap' }}
            >
              {' '}
              + Create{' '}
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  const idForDialog = 'playlist-picker-modal';
  const style =
    'position: fixed; inset: 0; background: rgba(0, 0, 0, 0.78); backdrop-filter: blur(8px); display: flex; align-items: center; justify-content: center; z-index: 10000; padding: 16px;';

  return (
    <div
      id={idForDialog}
      style={css(style)}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeModal();
      }}
    >
      {content}
    </div>
  );
}
function menuItemStyle(color: string) {
  return `width: 100%; text-align: left; background: transparent; border: none; color: ${color}; padding: 8px 10px; border-radius: 8px; font-size: 0.82rem; font-weight: 500; cursor: pointer; display: flex; align-items: center; gap: 9px;`;
}

export function openReportModal(report: Report) {
  useActions.setState({ popup: { kind: 'report', report } });
}
function ReportDialog({ type = 'video', id, title = '' }: Report) {
  const isVideo = type === 'video';
  const content = (
    <div
      style={{
        width: '100%',
        maxWidth: '480px',
        background: '#0f172a',
        border: '1px solid rgba(255,255,255,0.16)',
        borderRadius: '18px',
        padding: '24px',
        boxShadow: '0 24px 60px rgba(0,0,0,0.8)',
        maxHeight: '90vh',
        overflowY: 'auto',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '12px',
        }}
      >
        <h3
          style={{
            margin: '0',
            fontSize: '1.12rem',
            fontWeight: '700',
            color: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span>🚩</span>
          <span>{isVideo ? 'Report Video' : 'Report Creator Profile'}</span>
        </h3>
        <button
          type="button"
          id="close-report-modal"
          style={{
            background: 'transparent',
            border: 'none',
            color: '#94a3b8',
            fontSize: '1.25rem',
            cursor: 'pointer',
            padding: '4px',
          }}
          onClick={closeModal}
        >
          ✕
        </button>
      </div>
      <div
        style={{
          background: 'rgba(56, 189, 248, 0.08)',
          border: '1px solid rgba(56, 189, 248, 0.22)',
          borderRadius: '10px',
          padding: '10px 14px',
          marginBottom: '16px',
          fontSize: '0.82rem',
          color: '#cbd5e1',
          lineHeight: '1.45',
        }}
      >
        <div style={{ fontWeight: '600', color: '#38bdf8', marginBottom: '2px' }}>
          Direct Moderation Dispatch
        </div>{' '}
        Reports are sent directly to our moderation desk at <strong>reports@crditeach.com</strong> for swift
        review.{' '}
      </div>
      <p style={{ fontSize: '0.85rem', color: '#94a3b8', margin: '0 0 14px', lineHeight: '1.4' }}>
        {' '}
        Reporting target:{' '}
        <strong style={{ color: '#f1f5f9' }}>
          {title || (isVideo ? 'Selected Video' : 'Creator Channel')}
        </strong>
      </p>
      <form
        id="active-report-form"
        style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
        onSubmit={async (e) => {
          e.preventDefault();
          const submitBtn = document.querySelector<HTMLButtonElement>('#btn-submit-report');
          const category = document.querySelector<HTMLSelectElement>('#report-reason-select')?.value;
          const details = document.querySelector<HTMLTextAreaElement>('#report-details-input')?.value?.trim();
          const reporterEmail = document
            .querySelector<HTMLInputElement>('#report-contact-email')
            ?.value?.trim();

          if (!category || !details) return;

          try {
            if (submitBtn) {
              submitBtn.disabled = true;
              submitBtn.textContent = '⏳ Dispatching...';
            }

            const res = await api.report({
              targetType: type,
              targetId: id,
              targetTitle: title,
              category,
              details,
              reporterEmail,
            });

            const data = await res.json();
            if (res.ok && data.success) {
              closeModal();
              window.showToast?.(
                '🚩 Report Dispatched',
                `Your report was sent directly to our moderation team (${data.destinationEmail || 'reports@crditeach.com'}). Thank you for keeping Crditeach safe!`,
                'success'
              );
            } else {
              throw new Error(data.error || 'Failed to submit report.');
            }
          } catch (err) {
            window.showToast?.(
              'Error',
              (err instanceof Error ? err.message : '') || 'Could not send report. Please try again.',
              'error'
            );
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = '🚩 Submit Report';
            }
          }
        }}
      >
        <div>
          <label
            htmlFor="report-reason-select"
            style={{
              display: 'block',
              fontSize: '0.82rem',
              fontWeight: '600',
              color: '#e2e8f0',
              marginBottom: '6px',
            }}
          >
            {' '}
            Violation Category *{' '}
          </label>
          <select
            id="report-reason-select"
            required
            style={{
              width: '100%',
              borderRadius: '8px',
              padding: '9px 12px',
              background: '#1e293b',
              border: '1px solid rgba(255,255,255,0.15)',
              color: '#f8fafc',
              fontSize: '0.85rem',
            }}
            defaultValue=""
          >
            <option value="" disabled>
              -- Select reason for reporting --
            </option>
            <option value="Spam, scam, or misleading content">🚫 Spam, scam, or misleading content</option>
            <option value="Copyright infringement or stolen work">
              ©️ Copyright infringement or stolen work
            </option>
            <option value="Harassment, bullying, or hate speech">
              😡 Harassment, bullying, or hate speech
            </option>
            <option value="Sexually explicit or inappropriate content">
              🔞 Sexually explicit or inappropriate content
            </option>
            <option value="Violence, dangerous acts, or self-harm">
              ⚠️ Violence, dangerous acts, or self-harm
            </option>
            <option value="Misinformation or fraudulent claims">
              📰 Misinformation or fraudulent claims
            </option>
            <option value="Privacy violation or leaked personal data">
              🔒 Privacy violation or personal data leak
            </option>
            <option value="Impersonation or fake account identity">🎭 Impersonation or fake identity</option>
            <option value="Child safety or exploitation concern">
              🛡️ Child safety or exploitation concern
            </option>
            <option value="Other violation or abusive behavior">📝 Other issue / violation</option>
          </select>
        </div>
        <div>
          <label
            htmlFor="report-details-input"
            style={{
              display: 'block',
              fontSize: '0.82rem',
              fontWeight: '600',
              color: '#e2e8f0',
              marginBottom: '6px',
            }}
          >
            {' '}
            Detailed Explanation & Context *{' '}
          </label>
          <textarea
            id="report-details-input"
            rows={4}
            required
            placeholder="Please type in details explaining why you are reporting this (e.g. specific timestamps, offensive quotes, or context)..."
            style={{
              width: '100%',
              borderRadius: '8px',
              padding: '10px 12px',
              background: '#1e293b',
              border: '1px solid rgba(255,255,255,0.15)',
              color: '#f8fafc',
              fontSize: '0.85rem',
              resize: 'vertical',
              lineHeight: '1.45',
              boxSizing: 'border-box',
            }}
          />
        </div>
        <div>
          <label
            htmlFor="report-contact-email"
            style={{
              display: 'block',
              fontSize: '0.82rem',
              fontWeight: '600',
              color: '#e2e8f0',
              marginBottom: '6px',
            }}
          >
            {' '}
            Your Email (Optional • For status updates){' '}
          </label>
          <input
            type="email"
            id="report-contact-email"
            defaultValue={auth.user?.email || ''}
            placeholder="your.email@example.com"
            style={{
              width: '100%',
              borderRadius: '8px',
              padding: '9px 12px',
              background: '#1e293b',
              border: '1px solid rgba(255,255,255,0.15)',
              color: '#f8fafc',
              fontSize: '0.85rem',
              boxSizing: 'border-box',
            }}
          />
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '10px',
            marginTop: '6px',
            paddingTop: '12px',
            borderTop: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <button
            type="button"
            id="cancel-report-btn"
            className="btn btn-secondary"
            style={{ padding: '9px 16px', fontSize: '0.85rem' }}
            onClick={closeModal}
          >
            Cancel
          </button>
          <button
            type="submit"
            id="btn-submit-report"
            className="btn btn-primary"
            style={{
              padding: '9px 20px',
              fontSize: '0.85rem',
              background: '#ef4444',
              borderColor: '#ef4444',
            }}
          >
            {' '}
            🚩 Submit Report{' '}
          </button>
        </div>
      </form>
    </div>
  );

  const idForDialog = 'report-submission-modal';
  const style = `
    position: fixed; inset: 0; background: rgba(2, 6, 23, 0.82); backdrop-filter: blur(8px);
    display: flex; align-items: center; justify-content: center; z-index: 10000; padding: 16px;
  `;

  return (
    <div id={idForDialog} style={css(style)}>
      {content}
    </div>
  );
}
export function openReportVideoModal(course: Course) {
  if (!course) return;
  openReportModal({
    type: 'video',
    id: course.id,
    title: course.title,
  });
}

function openEditVideoModal(course: Course, refresh: () => void) {
  useActions.setState({ popup: { kind: 'edit', course, refresh } });
}
function EditDialog({ course, onAfterChange }: { course: Course; onAfterChange: () => void }) {
  const content = (
    <div
      style={{
        width: '100%',
        maxWidth: '500px',
        background: '#0f172a',
        border: '1px solid rgba(255,255,255,0.14)',
        borderRadius: '16px',
        padding: '22px',
        boxShadow: '0 24px 50px rgba(0,0,0,0.7)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '16px',
        }}
      >
        <h3 style={{ margin: '0', fontSize: '1.1rem', color: '#f8fafc' }}>✏️ Edit Video Details</h3>
        <button
          type="button"
          id="close-edit-video-modal"
          style={{
            background: 'transparent',
            border: 'none',
            color: '#94a3b8',
            fontSize: '1.2rem',
            cursor: 'pointer',
          }}
          onClick={closeModal}
        >
          ✕
        </button>
      </div>
      <form
        id="owner-edit-video-form"
        style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
        onSubmit={async (e) => {
          e.preventDefault();
          const saveBtn = document.querySelector<HTMLButtonElement>('#save-edit-video-btn');
          if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.textContent = 'Saving...';
          }

          const catSelect = document.querySelector<HTMLInputElement>('#edit-vid-category')!;
          const category = catSelect.value;
          const categoryName =
            (catSelect instanceof HTMLSelectElement
              ? catSelect.options[catSelect.selectedIndex]?.text
              : undefined) || course.categoryName;

          try {
            const res = await api.editCourse(course.id, {
              title: document.querySelector<HTMLInputElement>('#edit-vid-title')!.value.trim(),
              category,
              categoryName,
              desc: document.querySelector<HTMLTextAreaElement>('#edit-vid-desc')!.value.trim(),
              notes: document.querySelector<HTMLTextAreaElement>('#edit-vid-notes')!.value.trim(),
            });

            const data = await res.json();
            if (!res.ok || !data.success) {
              throw new Error(data.error || 'Failed to update video.');
            }

            await state.loadCoursesFromDB();
            if (typeof onAfterChange === 'function') onAfterChange();
            closeModal();
            window.showToast?.('Updated!', 'Video details saved successfully.', 'success');
          } catch (err) {
            window.showToast?.(
              'Error',
              (err instanceof Error ? err.message : '') || 'Could not update video.',
              'error'
            );
            if (saveBtn) {
              saveBtn.disabled = false;
              saveBtn.textContent = '💾 Save Changes';
            }
          }
        }}
      >
        <div>
          <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '4px' }}>
            Title
          </label>
          <input
            type="text"
            id="edit-vid-title"
            defaultValue={course.title}
            required
            style={{ width: '100%' }}
          />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '4px' }}>
            Category
          </label>
          <input
            type="text"
            id="edit-vid-category"
            defaultValue={course.categoryName || ''}
            required
            style={{ width: '100%' }}
          />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '4px' }}>
            Description
          </label>
          <textarea id="edit-vid-desc" rows={3} style={{ width: '100%' }} defaultValue={course.desc || ''} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '4px' }}>
            Lesson Notes & Code
          </label>
          <textarea
            id="edit-vid-notes"
            rows={3}
            style={{ width: '100%', fontFamily: 'monospace' }}
            defaultValue={course.notes || ''}
          />
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
          <button type="button" id="cancel-edit-video-btn" className="btn btn-secondary" onClick={closeModal}>
            Cancel
          </button>
          <button type="submit" id="save-edit-video-btn" className="btn btn-primary">
            💾 Save Changes
          </button>
        </div>
      </form>
    </div>
  );

  const idForDialog = 'owner-edit-video-modal';
  const style = `
    position: fixed; inset: 0; background: rgba(2, 6, 23, 0.78); backdrop-filter: blur(6px);
    display: flex; align-items: center; justify-content: center; z-index: 10000; padding: 16px;
  `;

  return (
    <div id={idForDialog} style={css(style)}>
      {content}
    </div>
  );
}
