import { css } from '../utils/styles';
import { api } from '../services/api';
import type { Course, Comment } from '../types/domain';

import { useEffectEvent, useState, useEffect, useRef, useLayoutEffect } from 'react';
import { create } from 'zustand';
import { invalidate, useUI } from '../store/ui';
import { state, formatINR } from '../store/state';
import { auth } from '../services/auth';
import { openCreatorChannel } from '../pages/Profile';
import { isItemSaved, toggleSaveItem, downloadMedia, openReportModal } from '../components/VideoActions';
import {
  startHostBroadcast,
  pauseHostBroadcast,
  resumeHostBroadcast,
  replaceHostBroadcastTracks,
  stopHostBroadcast,
  connectViewerToStream,
  disconnectViewerFromStream,
  getHostLiveSession,
} from '../services/liveStream';

const DISLIKED_VIDEOS_KEY = 'crditeach_disliked_video_ids';
const LIKED_VIDEOS_KEY = 'crditeach_liked_video_ids';
const COMMENTS_STORAGE_KEY = 'crditeach_video_comments_v1';

function getStoredIds(key: string): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function setStoredIds(key: string, ids: string[]) {
  localStorage.setItem(key, JSON.stringify(ids));
}

function getCourseComments(courseId: string): Comment[] {
  try {
    const all = JSON.parse(localStorage.getItem(COMMENTS_STORAGE_KEY) || '{}');
    return Array.isArray(all[courseId]) ? all[courseId] : [];
  } catch {
    return [];
  }
}

function saveCourseComment(courseId: string, commentObj: Comment) {
  try {
    const all = JSON.parse(localStorage.getItem(COMMENTS_STORAGE_KEY) || '{}');
    const existing = Array.isArray(all[courseId]) ? all[courseId] : [];
    all[courseId] = [commentObj, ...existing];
    localStorage.setItem(COMMENTS_STORAGE_KEY, JSON.stringify(all));
    return all[courseId];
  } catch {
    return [commentObj];
  }
}

export function Classroom() {
  useUI((s) => s.version);
  const targetId = state.activeCourseId;
  const [activeBottomTab, setActiveBottomTab] = useState('comments');
  const activeCourse =
    (targetId
      ? state.courses.find(
          (c) => String(c.id) === String(targetId) || String(c.streamId) === String(targetId)
        )
      : null) ||
    state.courses.find((c) => c.isLive) ||
    state.courses[0] ||
    null;

  const unresolved = targetId && activeCourse?.id !== targetId && activeCourse?.streamId !== targetId;
  useEffect(() => {
    if (!targetId || !unresolved) return;
    let current = true;
    api
      .course(targetId)
      .then((r) => r.json())
      .then((data) => {
        if (!current) return;
        if (data.success && data.course) {
          const idx = state.courses.findIndex((c) => String(c.id) === String(data.course.id));
          if (idx !== -1) state.courses[idx] = data.course;
          else state.courses.unshift(data.course);
          state.activeCourseId = data.course.id;
          invalidate();
        } else {
          state.activeCourseId = null;
          invalidate();
        }
      })
      .catch(() => {});

    return () => {
      current = false;
    };
  }, [targetId, unresolved]);
  if (unresolved) {
    return (
      <div
        style={{
          maxWidth: '640px',
          margin: '60px auto',
          textAlign: 'center',
          padding: '48px 24px',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-glass)',
          borderRadius: '18px',
        }}
      >
        <div style={{ fontSize: '2.2rem', marginBottom: '12px' }}>📡</div>
        <h2 style={{ color: 'var(--text-pure)', marginBottom: '8px' }}>Loading Stream...</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          Retrieving stream details from server.
        </p>
      </div>
    );
  }
  if (!activeCourse) {
    return (
      <div
        style={{
          maxWidth: '640px',
          margin: '60px auto',
          textAlign: 'center',
          padding: '48px 24px',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-glass)',
          borderRadius: '18px',
        }}
      >
        <div style={{ fontSize: '2.6rem', marginBottom: '12px' }}>🎬</div>
        <h2 style={{ color: 'var(--text-pure)', marginBottom: '8px' }}>No Video Selected</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '20px' }}>
          {' '}
          Select any video or live class from the Marketplace feed to start watching ad-free.{' '}
        </p>
        <button
          className="btn btn-primary"
          id="btn-classroom-go-market"
          onClick={() => {
            window.navigateTo('marketplace');
          }}
        >
          {' '}
          Browse Videos{' '}
        </button>
      </div>
    );
  }
  return (
    <Lesson
      key={activeCourse.id}
      course={activeCourse}
      activeBottomTab={activeBottomTab}
      setActiveBottomTab={setActiveBottomTab}
    />
  );
}
function Lesson({
  course,
  activeBottomTab,
  setActiveBottomTab,
}: {
  course: Course;
  activeBottomTab: string;
  setActiveBottomTab: (tab: string) => void;
}) {
  const activeCourse = course;
  const retryViewer = useRef<(() => void) | null>(null);
  const active = useUI((s) => s.view === 'classroom');
  const [follow, setFollow] = useState({ isFollowing: false, followerCount: 0 });
  const [pending, setPending] = useState(false);

  const creatorName = activeCourse.instructor?.name || 'Creator';
  const isCurrentUserVideo =
    auth.isAuthenticated() &&
    auth.user &&
    ((activeCourse.userId && String(activeCourse.userId) === String(auth.user?.id)) ||
      creatorName === auth.user.fullName);

  const fallbackAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(creatorName)}`;
  const resolvedAvatar =
    (isCurrentUserVideo && auth.user?.avatar) || activeCourse.instructor?.avatar || fallbackAvatar;

  const likedIds = getStoredIds(LIKED_VIDEOS_KEY);
  const dislikedIds = getStoredIds(DISLIKED_VIDEOS_KEY);

  const isLiked = likedIds.includes(activeCourse.id);
  const isDisliked = dislikedIds.includes(activeCourse.id);
  const isSaved = isItemSaved(activeCourse.id);
  const likeCount = activeCourse.supportCount || 0;
  const comments = getCourseComments(activeCourse.id);

  const rawSyllabus = Array.isArray(activeCourse.syllabus) ? activeCourse.syllabus : [];
  const syllabusList = rawSyllabus.filter((item) => {
    if (!item || !item.title) return false;
    const t = item.title.trim().toLowerCase();
    const isDefaultDummy =
      t === '01. foundational overview' ||
      t === '01. introduction & foundational concepts' ||
      (rawSyllabus.length === 1 && t === (activeCourse.title || '').trim().toLowerCase());
    return !isDefaultDummy;
  });

  const cleanDesc = (activeCourse.desc || '').trim();
  const cleanNotes = (activeCourse.notes || '').trim();
  const isDummyNotes = cleanNotes.startsWith('// Taught on Crditeach by ');
  const realNotes = isDummyNotes ? '' : cleanNotes;

  const liveStatus = activeCourse.liveStatus || (activeCourse.isLive ? 'LIVE' : 'ENDED');
  const isPaused = activeCourse.isLive && liveStatus === 'PAUSED';
  const hasRecordedFile = Boolean(activeCourse.videoUrl && activeCourse.videoUrl.trim());
  const canRenderVideoElement = activeCourse.isLive || hasRecordedFile;

  const isOwner = Boolean(isCurrentUserVideo);
  const live = course.isLive;
  useEffect(() => {
    const userId = course.userId;
    if (isOwner || !userId) return;
    let current = true;
    api
      .followStatus(userId, auth.getAuthHeaders())
      .then((r) => r.json())
      .then((d) => {
        if (current && d.success) setFollow(d);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [isOwner, course.userId]);
  const beginLive = useEffectEvent(() => {
    const mainVideoEl = document.querySelector<HTMLVideoElement>('#classroom-main-video');

    // Attach Host or Viewer Live Stream playback
    if (course.isLive && mainVideoEl) {
      if (isOwner) {
        disconnectViewerFromStream();
        const currentLiveStatus = course.liveStatus || 'LIVE';

        if (
          window.activeLocalLiveStream &&
          window.activeLocalLiveStream.getTracks().some((t) => t.readyState === 'live')
        ) {
          mainVideoEl.srcObject = window.activeLocalLiveStream;
          mainVideoEl.muted = true;
          mainVideoEl.play().catch((err) => console.warn('Live play retry:', err));

          if (currentLiveStatus === 'PAUSED') {
            window.activeLocalLiveStream.getTracks().forEach((t) => {
              t.enabled = false;
            });
            updateLiveStatus('PAUSED');
          } else {
            startHostBroadcast({
              courseId: course.id,
              streamId: course.streamId || course.id,
              stream: window.activeLocalLiveStream,
            });
          }
        } else if (currentLiveStatus !== 'PAUSED') {
          // Auto-start camera if owner opened their active live room without an active stream
          switchLiveBroadcastSource('camera');
        } else {
          updateLiveStatus('PAUSED');
        }
      } else {
        // Viewer mode: Connect via WebRTC to Host's active broadcast
        const overlay = document.querySelector<HTMLElement>('#viewer-live-overlay');
        const overlayIcon = document.querySelector<HTMLElement>('#viewer-live-overlay-icon');
        const overlayTitle = document.querySelector<HTMLElement>('#viewer-live-overlay-title');
        const overlayMsg = document.querySelector<HTMLElement>('#viewer-live-overlay-msg');
        const retryBtn = document.querySelector<HTMLButtonElement>('#btn-viewer-retry-live');
        const unmuteBtn = document.querySelector<HTMLButtonElement>('#btn-viewer-unmute');

        const startViewerConnection = () => {
          connectViewerToStream({
            courseId: course.id,
            streamId: course.streamId || course.id,
            liveStatus: course.liveStatus || 'LIVE',
            onStatusChange: (status, message) => {
              if (status === 'paused') {
                updateLiveStatus('PAUSED');
                if (overlay) overlay.style.display = 'flex';
                if (overlayIcon) overlayIcon.textContent = '⏸️';
                if (overlayTitle) overlayTitle.textContent = 'Stream Paused by Host';
                if (overlayMsg) overlayMsg.textContent = message || 'Waiting for host to resume...';
                if (retryBtn) retryBtn.style.display = 'none';
              } else if (status === 'ended') {
                if (overlay) overlay.style.display = 'flex';
                if (overlayIcon) overlayIcon.textContent = '⏹️';
                if (overlayTitle) overlayTitle.textContent = 'Live Stream Ended';
                if (overlayMsg) overlayMsg.textContent = message || 'This live session has ended.';
                if (retryBtn) retryBtn.style.display = 'none';
              } else if (status === 'connecting' || status === 'waiting') {
                updateLiveStatus('LIVE');
                if (overlay) overlay.style.display = 'flex';
                if (overlayIcon) overlayIcon.textContent = '📡';
                if (overlayTitle)
                  overlayTitle.textContent =
                    status === 'waiting' ? 'Waiting for Host Signal...' : 'Connecting to Live Broadcast...';
                if (overlayMsg) overlayMsg.textContent = message || 'Establishing real-time video feed...';
                if (retryBtn) retryBtn.style.display = status === 'waiting' ? 'inline-flex' : 'none';
              } else if (status === 'playing') {
                updateLiveStatus('LIVE');
                if (overlay) overlay.style.display = 'none';
                if (retryBtn) retryBtn.style.display = 'none';
              }
            },
            onStreamReady: async (remoteStream) => {
              const vid = document.querySelector<HTMLVideoElement>('#classroom-main-video');
              if (!vid) return;
              vid.srcObject = remoteStream;
              vid.muted = false;
              try {
                await vid.play();
                if (unmuteBtn) unmuteBtn.style.display = 'none';
              } catch {
                // Browser autoplay policy blocked unmuted playback -> start muted & offer 1-click unmute
                vid.muted = true;
                vid.play().catch(() => {});
                if (unmuteBtn) unmuteBtn.style.display = 'inline-flex';
              }
              if (overlay) overlay.style.display = 'none';
            },
            onError: (errMsg) => {
              if (overlay) overlay.style.display = 'flex';
              if (overlayIcon) overlayIcon.textContent = '⚠️';
              if (overlayTitle) overlayTitle.textContent = 'Connection Notice';
              if (overlayMsg) overlayMsg.textContent = errMsg || 'Unable to connect to live broadcast.';
              if (retryBtn) retryBtn.style.display = 'inline-flex';
            },
          });
        };

        retryViewer.current = startViewerConnection;
        startViewerConnection();
      }
    } else {
      disconnectViewerFromStream();
    }
  });
  useEffect(() => {
    if (!active || !live) return;
    beginLive();
    return () => {
      retryViewer.current = null;
      if (!isOwner) disconnectViewerFromStream();
    };
  }, [active, live, isOwner, course.id]);
  // Switch between: 'camera' | 'screen' | 'combo' (Screen + Circular Facecam Overlay)
  async function switchLiveBroadcastSource(mode: 'camera' | 'combo' | 'screen') {
    try {
      let finalOutputStream = null;
      const newExtraStreams = [];

      if (mode === 'combo') {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        newExtraStreams.push(screenStream, camStream);

        const screenVid = document.createElement('video');
        screenVid.srcObject = screenStream;
        screenVid.muted = true;
        screenVid.playsInline = true;
        await screenVid.play();

        const camVid = document.createElement('video');
        camVid.srcObject = camStream;
        camVid.muted = true;
        camVid.playsInline = true;
        await camVid.play();

        const canvas = document.createElement('canvas');
        canvas.width = 1280;
        canvas.height = 720;
        const ctx = canvas.getContext('2d')!;

        stopLiveCanvasMixer();
        window.activeLiveExtraStreams = newExtraStreams;

        window.activeLiveMixerTimer = setInterval(() => {
          ctx.fillStyle = '#000';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(screenVid, 0, 0, canvas.width, canvas.height);

          const radius = 92;
          const cx = canvas.width - radius - 28;
          const cy = canvas.height - radius - 28;

          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.closePath();
          ctx.clip();

          const vw = camVid.videoWidth || 640;
          const vh = camVid.videoHeight || 480;
          const size = Math.min(vw, vh);
          const sx = (vw - size) / 2;
          const sy = (vh - size) / 2;
          ctx.drawImage(camVid, sx, sy, size, size, cx - radius, cy - radius, radius * 2, radius * 2);
          ctx.restore();

          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#38bdf8';
          ctx.stroke();
        }, 33);

        const mixedStream = canvas.captureStream(30);
        camStream.getAudioTracks().forEach((track) => mixedStream.addTrack(track));
        finalOutputStream = mixedStream;
      } else {
        const singleStream =
          mode === 'screen'
            ? await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
            : await navigator.mediaDevices.getUserMedia({ video: true, audio: true });

        stopLiveCanvasMixer();
        finalOutputStream = singleStream;
      }

      if (window.activeLocalLiveStream) {
        window.activeLocalLiveStream.getTracks().forEach((t) => t.stop());
      }
      window.activeLocalLiveStream = finalOutputStream;

      const vid = document.querySelector<HTMLVideoElement>('#classroom-main-video');
      if (vid) {
        vid.srcObject = finalOutputStream;
        vid.muted = true;
        await vid.play().catch(() => {});
      }

      // Preserve existing recorded chunks and record new source cleanly
      window.liveRecordedChunks = window.liveRecordedChunks || [];
      if (window.activeLiveRecorder && window.activeLiveRecorder.state !== 'inactive') {
        try {
          window.activeLiveRecorder!.stop();
        } catch {}
      }
      try {
        const rec = new MediaRecorder(finalOutputStream, { mimeType: 'video/webm' });
        rec.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            window.liveRecordedChunks.push(ev.data);
          }
        };
        rec.start(500);
        window.activeLiveRecorder = rec;
      } catch {}

      // Push live tracks immediately to connected WebRTC viewers
      const activeHost = getHostLiveSession();
      if (activeHost.courseId && String(activeHost.courseId) === String(course.id)) {
        await replaceHostBroadcastTracks(finalOutputStream);
      } else {
        await startHostBroadcast({
          courseId: course.id,
          streamId: course.streamId || course.id,
          stream: finalOutputStream,
        });
      }
      course.liveStatus = 'LIVE';
      updateLiveStatus('LIVE');

      const toastLabels = {
        camera: ['📷 Camera Active', 'Switched to camera mode.'],
        screen: ['🖥️ Sharing Screen', 'Your full screen is now live!'],
        combo: ['🧑‍💻 Screen + Facecam Active', 'Sharing screen with your facecam in the corner!'],
      };
      window.showToast?.(toastLabels[mode][0], toastLabels[mode][1], 'success');
    } catch {
      window.showToast?.(
        'Permission Denied',
        'Please allow screen/camera permission in your browser.',
        'error'
      );
    }
  }

  async function handleHostResumeClick() {
    const ok = await resumeHostBroadcast(course);
    if (ok) {
      course.liveStatus = 'LIVE';
      const vid = document.querySelector<HTMLVideoElement>('#classroom-main-video');
      if (vid && window.activeLocalLiveStream) {
        vid.srcObject = window.activeLocalLiveStream;
        vid.muted = true;
        vid.play().catch(() => {});
      }
      updateLiveStatus('LIVE');
    }
  }

  return (
    <div style={{ maxWidth: '1120px', margin: '0 auto', padding: '20px 16px 70px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '14px',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          className="btn btn-secondary"
          id="btn-classroom-back"
          style={{ fontSize: '0.84rem', padding: '7px 14px' }}
          onClick={() => {
            window.navigateTo('marketplace');
          }}
        >
          {' '}
          ← Back to Feed{' '}
        </button>
        {activeCourse.categoryName ? (
          <span
            style={{
              fontSize: '0.76rem',
              fontWeight: '600',
              color: '#38bdf8',
              background: 'rgba(56, 189, 248, 0.12)',
              padding: '4px 12px',
              borderRadius: '999px',
            }}
          >
            {activeCourse.categoryName}
          </span>
        ) : (
          ''
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '20px' }}>
        <div
          id="classroom-player-box"
          style={{
            width: '100%',
            background: '#020617',
            borderRadius: '16px',
            overflow: 'hidden',
            border: '1px solid var(--border-glass)',
            aspectRatio: '16 / 9',
            position: 'relative',
          }}
        >
          {canRenderVideoElement ? (
            <>
              {' '}
              <video
                key={activeCourse.isLive ? 'live' : 'recorded'}
                id="classroom-main-video"
                src={hasRecordedFile && !activeCourse.isLive ? activeCourse.videoUrl : undefined}
                poster={activeCourse.thumbnail || '' || undefined}
                autoPlay={activeCourse.isLive}
                muted={Boolean(activeCourse.isLive && isCurrentUserVideo)}
                playsInline
                controls={!activeCourse.isLive || !isCurrentUserVideo}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  background: '#000',
                  display: 'block',
                }}
              />
              {activeCourse.isLive && isCurrentUserVideo ? (
                <>
                  {' '}
                  <div
                    id="host-live-status-badge"
                    style={css(
                      `position: absolute; top: 14px; left: 14px; display: inline-flex; align-items: center; gap: 6px; background: ${isPaused ? 'rgba(217, 119, 6, 0.94)' : 'rgba(220, 38, 38, 0.92)'}; color: #fff; font-size: 0.76rem; font-weight: 800; padding: 5px 12px; border-radius: 999px; letter-spacing: 0.5px; z-index: 15;`
                    )}
                  >
                    <span
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        background: '#fff',
                        display: 'inline-block',
                      }}
                    />
                    {isPaused ? 'STREAM PAUSED' : 'LIVE BROADCASTING'}
                  </div>
                  <div
                    id="host-paused-overlay"
                    style={css(
                      `display: ${isPaused ? 'flex' : 'none'}; position: absolute; inset: 0; background: rgba(2, 6, 23, 0.78); backdrop-filter: blur(4px); flex-direction: column; align-items: center; justify-content: center; gap: 12px; z-index: 12; padding: 20px; text-align: center;`
                    )}
                  >
                    <div style={{ fontSize: '2.2rem' }}>⏸️</div>
                    <div style={{ fontSize: '1.05rem', fontWeight: '700', color: '#f8fafc' }}>
                      Your Live Stream Is Paused
                    </div>
                    <div style={{ fontSize: '0.84rem', color: '#94a3b8', maxWidth: '420px' }}>
                      {' '}
                      Viewers see your stream as paused. Click below to resume broadcasting in this exact
                      session.{' '}
                    </div>
                    <button
                      type="button"
                      id="btn-live-overlay-resume"
                      className="btn btn-primary"
                      style={{ padding: '10px 22px', fontWeight: '700', fontSize: '0.9rem' }}
                      onClick={handleHostResumeClick}
                    >
                      {' '}
                      ▶ Resume Live Stream{' '}
                    </button>
                  </div>
                  <div
                    style={{
                      position: 'absolute',
                      bottom: '14px',
                      left: '14px',
                      right: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '10px',
                      background: 'rgba(15, 23, 42, 0.88)',
                      backdropFilter: 'blur(8px)',
                      padding: '10px 14px',
                      borderRadius: '12px',
                      border: '1px solid rgba(255,255,255,0.14)',
                      zIndex: '15',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        id="btn-live-switch-camera"
                        className="btn btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                        onClick={() => switchLiveBroadcastSource('camera')}
                      >
                        {' '}
                        📷 Camera{' '}
                      </button>
                      <button
                        type="button"
                        id="btn-live-switch-screen"
                        className="btn btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                        onClick={() => switchLiveBroadcastSource('screen')}
                      >
                        {' '}
                        🖥️ Share Screen{' '}
                      </button>
                      <button
                        type="button"
                        id="btn-live-switch-combo"
                        className="btn btn-primary"
                        style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                        onClick={() => switchLiveBroadcastSource('combo')}
                      >
                        {' '}
                        🧑‍💻 Screen + Facecam{' '}
                      </button>
                      <button
                        type="button"
                        id="btn-live-toggle-pause"
                        className="btn btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                        onClick={async () => {
                          const currentStatus =
                            getHostLiveSession().liveStatus === 'PAUSED' || course.liveStatus === 'PAUSED'
                              ? 'PAUSED'
                              : 'LIVE';
                          if (currentStatus === 'PAUSED') {
                            await handleHostResumeClick();
                          } else {
                            await pauseHostBroadcast('manual');
                            course.liveStatus = 'PAUSED';
                            updateLiveStatus('PAUSED');
                            window.showToast?.(
                              '⏸ Live Stream Paused',
                              'Your live session is paused. Click Resume anytime.',
                              'info'
                            );
                          }
                        }}
                      >
                        {isPaused ? '▶ Resume Live' : '⏸ Pause Live'}
                      </button>
                    </div>
                    <button
                      type="button"
                      id="btn-classroom-end-live"
                      style={{
                        background: '#dc2626',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '9px',
                        padding: '8px 16px',
                        fontSize: '0.82rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                      onClick={async () => {
                        const confirmed = window.confirm(
                          'Are you sure you want to permanently end this live stream?\n\nOnce ended, the session cannot be resumed and will be saved as a recorded video.'
                        );
                        if (!confirmed) return;

                        const endBtn = document.querySelector<HTMLButtonElement>('#btn-classroom-end-live');
                        if (endBtn) {
                          endBtn.disabled = true;
                          endBtn.textContent = '⏳ Saving Recording...';
                        }

                        try {
                          // 1. Flush & stop MediaRecorder reliably so all chunks are captured
                          if (window.activeLiveRecorder && window.activeLiveRecorder.state !== 'inactive') {
                            try {
                              window.activeLiveRecorder.requestData();
                            } catch {}
                            await new Promise((resolve) => {
                              window.activeLiveRecorder!.onstop = resolve;
                              window.activeLiveRecorder!.stop();
                              setTimeout(resolve, 800);
                            });
                          }

                          // 2. Stop WebRTC broadcast & Camera / Screen / Mixer tracks
                          stopHostBroadcast();
                          stopLiveCanvasMixer();
                          if (window.activeLocalLiveStream) {
                            window.activeLocalLiveStream.getTracks().forEach((t) => t.stop());
                            window.activeLocalLiveStream = null;
                          }

                          // 3. Upload recorded video blob to /api/upload-video
                          let recordedVideoUrl = course.videoUrl || '';
                          if (
                            Array.isArray(window.liveRecordedChunks) &&
                            window.liveRecordedChunks.length > 0
                          ) {
                            const blob = new Blob(window.liveRecordedChunks, { type: 'video/webm' });
                            window.liveRecordedChunks = [];

                            if (blob.size > 0) {
                              const fd = new FormData();
                              fd.append('videoFile', blob, `live-recording-${Date.now()}.webm`);

                              const upRes = await api.video(fd);
                              const upData = await upRes.json();
                              if (upRes.ok && upData.success && upData.videoUrl) {
                                recordedVideoUrl = upData.videoUrl;
                              }
                            }
                          }

                          // 4. Update course record in backend with recordedVideoUrl and isLive = false

                          await api.endLive(course.id, {
                            recordedVideoUrl: recordedVideoUrl,
                            duration: 'Recorded Stream',
                          });

                          course.isLive = false;
                          course.liveStatus = 'ENDED';
                          course.videoUrl = recordedVideoUrl;
                          await state.loadCoursesFromDB();

                          window.showToast?.(
                            '⏹ Live Ended & Saved',
                            'Your recorded live session is now playable on the feed!',
                            'success'
                          );
                          invalidate();
                        } catch (err) {
                          console.error('End live error:', err);
                          window.showToast?.('Error', 'Could not finalize live stream.', 'error');
                          if (endBtn) {
                            endBtn.disabled = false;
                            endBtn.textContent = '⏹ End Live Stream';
                          }
                        }
                      }}
                    >
                      {' '}
                      ⏹ End Live Stream{' '}
                    </button>
                  </div>
                </>
              ) : (
                ''
              )}
              {activeCourse.isLive && !isCurrentUserVideo ? (
                <>
                  {' '}
                  <div
                    id="viewer-live-status-badge"
                    style={css(
                      `position: absolute; top: 14px; left: 14px; display: inline-flex; align-items: center; gap: 6px; background: ${isPaused ? 'rgba(217, 119, 6, 0.94)' : 'rgba(220, 38, 38, 0.92)'}; color: #fff; font-size: 0.76rem; font-weight: 800; padding: 5px 12px; border-radius: 999px; letter-spacing: 0.5px; z-index: 15;`
                    )}
                  >
                    <span
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        background: '#fff',
                        display: 'inline-block',
                      }}
                    />
                    {isPaused ? 'PAUSED' : 'LIVE'}
                  </div>
                  <button
                    type="button"
                    id="btn-viewer-unmute"
                    style={{
                      display: 'none',
                      position: 'absolute',
                      top: '14px',
                      right: '14px',
                      background: 'rgba(15, 23, 42, 0.9)',
                      color: '#38bdf8',
                      border: '1px solid rgba(56, 189, 248, 0.5)',
                      borderRadius: '999px',
                      padding: '6px 14px',
                      fontSize: '0.78rem',
                      fontWeight: '700',
                      cursor: 'pointer',
                      zIndex: '16',
                    }}
                    onClick={(e) => {
                      const vid = document.querySelector<HTMLVideoElement>('#classroom-main-video');
                      if (vid) {
                        vid.muted = false;
                        vid.play().catch(() => {});
                      }
                      e.currentTarget.style.display = 'none';
                    }}
                  >
                    {' '}
                    🔊 Click to Unmute{' '}
                  </button>
                  <div
                    id="viewer-live-overlay"
                    style={{
                      position: 'absolute',
                      inset: '0',
                      background: 'rgba(2, 6, 23, 0.8)',
                      backdropFilter: 'blur(4px)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '12px',
                      color: '#e2e8f0',
                      padding: '24px',
                      textAlign: 'center',
                      zIndex: '14',
                    }}
                  >
                    <div id="viewer-live-overlay-icon" style={{ fontSize: '2.2rem' }}>
                      {isPaused ? '⏸️' : '📡'}
                    </div>
                    <div id="viewer-live-overlay-title" style={{ fontSize: '1rem', fontWeight: '700' }}>
                      {isPaused ? 'Stream Paused by Host' : 'Connecting to Live Broadcast...'}
                    </div>
                    <div
                      id="viewer-live-overlay-msg"
                      style={{ fontSize: '0.84rem', color: '#94a3b8', maxWidth: '420px' }}
                    >
                      {isPaused
                        ? 'The host stepped away momentarily. Playback will resume automatically when they return.'
                        : 'Establishing real-time video feed...'}
                    </div>
                    <button
                      type="button"
                      id="btn-viewer-retry-live"
                      className="btn btn-secondary"
                      style={{ display: 'none', padding: '8px 18px', fontSize: '0.82rem' }}
                      onClick={() => retryViewer.current?.()}
                    >
                      {' '}
                      🔄 Retry Connection{' '}
                    </button>
                  </div>
                </>
              ) : (
                ''
              )}
            </>
          ) : (
            <div
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#94a3b8',
                gap: '10px',
                padding: '20px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '2.2rem' }}>🎥</div>
              <div style={{ fontSize: '0.95rem', color: '#e2e8f0', fontWeight: '600' }}>
                {activeCourse.title}
              </div>
              <div style={{ fontSize: '0.82rem' }}> No video file attached to this session yet. </div>
            </div>
          )}
        </div>

        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-glass)',
            borderRadius: '16px',
            padding: '18px 20px',
          }}
        >
          <h1
            style={{
              fontSize: '1.32rem',
              fontWeight: '700',
              color: 'var(--text-pure)',
              margin: '0 0 14px',
              lineHeight: '1.35',
            }}
          >
            {activeCourse.title}
          </h1>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
              <div
                className="js-watch-open-creator"
                style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}
                title={`Visit ${creatorName}'s channel`}
                onClick={() => {
                  openCreatorChannel({
                    id: course.userId || null,
                    fullName: creatorName,
                    avatar: resolvedAvatar,
                  });
                }}
              >
                <img
                  src={resolvedAvatar || undefined}
                  onError={(e) => {
                    if (e.currentTarget.src !== fallbackAvatar) e.currentTarget.src = fallbackAvatar;
                  }}
                  alt={creatorName}
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    objectFit: 'cover',
                    border: '2px solid rgba(56, 189, 248, 0.45)',
                    background: '#1e293b',
                  }}
                />
                <div>
                  <div
                    style={{
                      fontWeight: '700',
                      fontSize: '0.96rem',
                      color: 'var(--text-pure)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <span>{creatorName}</span>
                    <span style={{ color: '#38bdf8', fontSize: '0.78rem' }}>✓</span>
                  </div>
                  <div
                    style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}
                    id="watch-channel-stats"
                  >
                    <span id="watch-follower-count-badge">{follow.followerCount}</span> followers •{' '}
                    {activeCourse.views || 0} views{' '}
                  </div>
                </div>
              </div>
              {!isCurrentUserVideo && activeCourse.userId ? (
                <button
                  type="button"
                  id="btn-watch-follow"
                  onClick={async () => {
                    if (!course.userId) return;
                    if (!auth.isAuthenticated()) {
                      window.showToast?.('Sign In Required', 'Please log in to follow creators.', 'info');
                      document.getElementById('btn-header-login')?.click();
                      return;
                    }

                    setPending(true);
                    try {
                      const res = await api.follow(course.userId);
                      const data = await res.json();
                      if (res.ok && data.success) {
                        setFollow(data);
                        window.showToast?.('Following Updated', data.message, 'success');
                      } else {
                        window.showToast?.(
                          'Notice',
                          data.error || 'Could not update follow status.',
                          'error'
                        );
                      }
                    } catch (err) {
                      window.showToast?.('Error', 'Network error following creator.', 'error');
                    } finally {
                      setPending(false);
                    }
                  }}
                  className={follow.isFollowing ? 'btn btn-secondary' : 'btn btn-primary'}
                  disabled={pending}
                  style={{
                    ...css(
                      'border-radius: 999px; padding: 7px 16px; font-size: 0.8rem; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; transition: all 0.2s;'
                    ),
                    ...(follow.isFollowing
                      ? {
                          color: '#38bdf8',
                          borderColor: 'rgba(56, 189, 248, 0.4)',
                          background: 'rgba(56, 189, 248, 0.14)',
                        }
                      : {}),
                  }}
                >
                  <span id="watch-follow-symbol">{follow.isFollowing ? '✓' : '+'}</span>
                  <span id="watch-follow-text">{follow.isFollowing ? 'Following' : 'Follow'}</span>
                </button>
              ) : (
                ''
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  background: 'rgba(255,255,255,0.07)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '999px',
                  overflow: 'hidden',
                }}
              >
                <button
                  type="button"
                  id="btn-watch-like"
                  title="Like this video"
                  style={css(
                    `background: ${isLiked ? 'rgba(56, 189, 248, 0.22)' : 'transparent'}; color: ${isLiked ? '#38bdf8' : '#f8fafc'}; border: none; padding: 8px 14px; font-size: 0.84rem; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 6px;`
                  )}
                  onClick={() => {
                    const liked = getStoredIds(LIKED_VIDEOS_KEY);
                    const disliked = getStoredIds(DISLIKED_VIDEOS_KEY);
                    const alreadyLiked = liked.includes(course.id);

                    if (alreadyLiked) {
                      setStoredIds(
                        LIKED_VIDEOS_KEY,
                        liked.filter((id) => id !== course.id)
                      );
                      course.supportCount = Math.max(0, (course.supportCount || 1) - 1);
                    } else {
                      setStoredIds(LIKED_VIDEOS_KEY, [...liked, course.id]);
                      if (disliked.includes(course.id)) {
                        setStoredIds(
                          DISLIKED_VIDEOS_KEY,
                          disliked.filter((id) => id !== course.id)
                        );
                      }
                      state.supportCourse(course.id);
                      window.showToast?.('👍 Liked!', 'Added to your liked videos.', 'success');
                    }
                    invalidate();
                  }}
                >
                  <span>👍</span>
                  <span id="watch-like-count">{likeCount}</span>
                </button>
                <div style={{ width: '1px', height: '20px', background: 'rgba(255,255,255,0.14)' }} />
                <button
                  type="button"
                  id="btn-watch-dislike"
                  title="Dislike this video"
                  style={css(
                    `background: ${isDisliked ? 'rgba(248, 113, 113, 0.22)' : 'transparent'}; color: ${isDisliked ? '#fca5a5' : '#cbd5e1'}; border: none; padding: 8px 13px; font-size: 0.84rem; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center;`
                  )}
                  onClick={() => {
                    const disliked = getStoredIds(DISLIKED_VIDEOS_KEY);
                    const liked = getStoredIds(LIKED_VIDEOS_KEY);
                    const alreadyDisliked = disliked.includes(course.id);

                    if (alreadyDisliked) {
                      setStoredIds(
                        DISLIKED_VIDEOS_KEY,
                        disliked.filter((id) => id !== course.id)
                      );
                    } else {
                      setStoredIds(DISLIKED_VIDEOS_KEY, [...disliked, course.id]);
                      if (liked.includes(course.id)) {
                        setStoredIds(
                          LIKED_VIDEOS_KEY,
                          liked.filter((id) => id !== course.id)
                        );
                        course.supportCount = Math.max(0, (course.supportCount || 1) - 1);
                      }
                      window.showToast?.('👎 Feedback Recorded', 'You disliked this video.', 'info');
                    }
                    invalidate();
                  }}
                >
                  <span>👎</span>
                </button>
              </div>
              <button
                type="button"
                id="btn-watch-share"
                style={css(actionPillStyle('#f8fafc'))}
                onClick={async () => {
                  const shareUrl = `${window.location.origin}/?video=${encodeURIComponent(course.id)}`;
                  try {
                    if (navigator.clipboard?.writeText) {
                      await navigator.clipboard.writeText(shareUrl);
                    }
                    if (navigator.share) {
                      navigator.share({ title: course.title, url: shareUrl }).catch(() => {});
                    }
                    window.showToast?.('🔗 Link Copied!', 'Video link copied to clipboard.', 'success');
                  } catch {
                    window.prompt('Copy this video link:', shareUrl);
                  }
                }}
              >
                <span>🔗</span>
                <span>Share</span>
              </button>
              <button
                type="button"
                id="btn-watch-save"
                style={css(
                  actionPillStyle(
                    isSaved ? '#38bdf8' : '#f8fafc',
                    isSaved ? 'rgba(56, 189, 248, 0.16)' : 'rgba(255,255,255,0.07)'
                  )
                )}
                onClick={async () => {
                  await toggleSaveItem(course.id, () => invalidate());
                }}
              >
                <span>{isSaved ? '✅' : '🔖'}</span>
                <span>{isSaved ? 'Saved' : 'Save'}</span>
              </button>
              <button
                type="button"
                id="btn-watch-download"
                style={css(actionPillStyle('#f8fafc'))}
                onClick={() => {
                  downloadMedia(course);
                }}
              >
                <span>⬇️</span>
                <span>Download</span>
              </button>
              <button
                type="button"
                id="btn-watch-report"
                style={css(actionPillStyle('#cbd5e1'))}
                onClick={() => {
                  openReportModal({
                    type: 'video',
                    id: course.id,
                    title: course.title,
                  });
                }}
              >
                <span>🚩</span>
                <span>Report</span>
              </button>
            </div>
          </div>
        </div>

        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-glass)',
            borderRadius: '16px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '12px 16px',
              borderBottom: '1px solid rgba(255,255,255,0.08)',
              overflowX: 'auto',
              background: 'rgba(255,255,255,0.02)',
            }}
          >
            <button
              type="button"
              className="js-watch-bottom-tab"
              data-tab="comments"
              style={css(bottomTabStyle(activeBottomTab === 'comments'))}
              onClick={(e) => setActiveBottomTab(e.currentTarget.dataset.tab || 'comments')}
            >
              {' '}
              💬 Comments & Q&A ({comments.length}){' '}
            </button>
            <button
              type="button"
              className="js-watch-bottom-tab"
              data-tab="notes"
              style={css(bottomTabStyle(activeBottomTab === 'notes'))}
              onClick={(e) => setActiveBottomTab(e.currentTarget.dataset.tab || 'comments')}
            >
              {' '}
              📝 Lesson Notes & Code{' '}
            </button>
            <button
              type="button"
              className="js-watch-bottom-tab"
              data-tab="overview"
              style={css(bottomTabStyle(activeBottomTab === 'overview'))}
              onClick={(e) => setActiveBottomTab(e.currentTarget.dataset.tab || 'comments')}
            >
              {' '}
              ℹ️ Course Overview{' '}
            </button>
          </div>
          <div style={{ padding: '18px 20px' }}>
            {activeBottomTab === 'comments' ? renderCommentsTab(comments, course) : ''}
            {activeBottomTab === 'notes' ? renderNotesTab(realNotes, activeCourse, isOwner) : ''}
            {activeBottomTab === 'overview' ? renderOverviewTab(activeCourse, cleanDesc) : ''}
          </div>
        </div>

        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-glass)',
            borderRadius: '16px',
            padding: '18px 20px',
          }}
        >
          <div
            style={css(
              `display: flex; align-items: center; justify-content: space-between; margin-bottom: ${syllabusList.length > 0 ? '12px' : '0'};`
            )}
          >
            <h3 style={{ fontSize: '1rem', fontWeight: '700', color: 'var(--text-pure)', margin: '0' }}>
              {' '}
              Session Details{' '}
            </h3>
            {syllabusList.length > 0 ? (
              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                {syllabusList.length} {syllabusList.length === 1 ? 'Module' : 'Modules'}
              </span>
            ) : (
              ''
            )}
          </div>
          {syllabusList.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {syllabusList.map((mod) => (
                <div
                  key={mod.title}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(255,255,255,0.07)',
                    borderRadius: '10px',
                  }}
                >
                  <span style={{ fontSize: '0.88rem', color: 'var(--text-pure)', fontWeight: '500' }}>
                    {mod.title}
                  </span>
                  {mod.duration ? (
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      {mod.duration}
                    </span>
                  ) : (
                    ''
                  )}
                </div>
              ))}
            </div>
          ) : (
            ''
          )}
        </div>
      </div>
    </div>
  );
}
function updateLiveStatus(status: string) {
  const course = state.courses.find((c) => c.id === state.activeCourseId);
  if (course) course.liveStatus = status;
  invalidate();
}
function bottomTabStyle(isActive: boolean) {
  return `
    background: ${isActive ? 'rgba(56, 189, 248, 0.16)' : 'transparent'};
    color: ${isActive ? '#38bdf8' : '#cbd5e1'};
    border: 1px solid ${isActive ? 'rgba(56, 189, 248, 0.4)' : 'transparent'};
    padding: 8px 14px;
    border-radius: 10px;
    font-size: 0.85rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.15s;
  `;
}

function renderCommentsTab(comments: Comment[], course: Course) {
  return (
    <div>
      <form
        id="watch-comment-form"
        style={{ display: 'flex', gap: '10px', marginBottom: '18px', flexWrap: 'wrap' }}
        onSubmit={(e) => {
          e.preventDefault();
          const input = document.querySelector<HTMLInputElement>('#watch-comment-input')!;
          const text = input?.value.trim();
          if (!text) return;

          const authorName =
            auth.isAuthenticated() && auth.user?.fullName
              ? auth.user.fullName
              : state.user?.name || 'Guest Learner';
          const authorAvatar = (auth.isAuthenticated() && auth.user?.avatar) || state.user?.avatar || '';

          saveCourseComment(course.id, {
            id: 'cmt-' + Date.now(),
            author: authorName,
            avatar: authorAvatar,
            text,
            createdAt: 'Just now',
          });

          window.showToast?.('💬 Comment Posted', 'Your comment has been added.', 'success');
          e.currentTarget.reset();
          invalidate();
        }}
      >
        <input
          type="text"
          id="watch-comment-input"
          placeholder="Ask a question or share feedback about this session..."
          required
          style={{ flex: '1', minWidth: '240px' }}
        />
        <button
          type="submit"
          className="btn btn-primary"
          style={{ padding: '9px 18px', fontSize: '0.84rem', fontWeight: '600' }}
        >
          {' '}
          Post Comment{' '}
        </button>
      </form>
      {comments.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '28px 16px',
            color: 'var(--text-secondary)',
            fontSize: '0.88rem',
            background: 'rgba(255,255,255,0.02)',
            borderRadius: '12px',
            border: '1px dashed rgba(255,255,255,0.1)',
          }}
        >
          {' '}
          No comments or questions yet. Be the first to start the discussion!{' '}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {comments.map((c) => {
            const cAvatar =
              c.avatar ||
              `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(c.author || 'Member')}`;
            return (
              <div
                key={c.id ?? c.text}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '12px',
                  padding: '12px 14px',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.07)',
                  borderRadius: '12px',
                }}
              >
                <img
                  src={cAvatar || undefined}
                  alt={c.author}
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '50%',
                    objectFit: 'cover',
                    flexShrink: '0',
                  }}
                />
                <div style={{ flex: '1', minWidth: '0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <strong style={{ fontSize: '0.86rem', color: 'var(--text-pure)' }}>{c.author}</strong>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {c.createdAt || 'Just now'}
                    </span>
                  </div>
                  <p
                    style={{
                      margin: '0',
                      fontSize: '0.88rem',
                      color: 'var(--text-secondary)',
                      lineHeight: '1.5',
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {c.text}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function renderNotesTab(realNotes: string, course: Course, isOwner: boolean) {
  const attachmentRegex = /📎 Attached File:\s*(.+?)\s*\((https?:\/\/[^\s)]+|\/uploads\/[^\s)]+)\)/g;
  const attachments = [];
  let m;
  while ((m = attachmentRegex.exec(realNotes || '')) !== null) {
    attachments.push({ name: m[1], url: m[2] });
  }
  const textOnly = (realNotes || '').replace(attachmentRegex, '').trim();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {isOwner ? (
        <form
          id="live-classroom-notes-form"
          style={{
            padding: '14px',
            background: 'rgba(56, 189, 248, 0.06)',
            border: '1px dashed rgba(56, 189, 248, 0.4)',
            borderRadius: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
          onSubmit={async (e) => {
            e.preventDefault();
            const saveBtn = document.querySelector<HTMLButtonElement>('#btn-save-classroom-notes');
            const newText =
              document.querySelector<HTMLTextAreaElement>('#classroom-live-notes-text')?.value.trim() || '';
            const fileInput = document.querySelector<HTMLInputElement>('#classroom-live-notes-file')!;
            const file = fileInput?.files?.[0];

            try {
              if (saveBtn) {
                saveBtn.disabled = true;
                saveBtn.textContent = '⏳ Uploading...';
              }

              let newAttachmentLine = '';
              if (file) {
                const fd = new FormData();
                fd.append('notesFile', file);
                const upRes = await api.attachment(fd);
                const upData = await upRes.json();
                if (!upRes.ok || !upData.success) throw new Error(upData.error || 'File upload failed');
                newAttachmentLine = `📎 Attached File: ${upData.fileName} (${window.location.origin}${upData.fileUrl})`;
              }

              const existingAttachments: string[] =
                (course.notes || '').match(/📎 Attached File:[^\n]+/g) || [];
              if (newAttachmentLine) existingAttachments.push(newAttachmentLine);

              const combinedNotes = [newText, ...existingAttachments].filter(Boolean).join('\n\n');

              const patchRes = await api.notes(course.id, combinedNotes);
              const patchData = await patchRes.json();
              if (!patchRes.ok || !patchData.success)
                throw new Error(patchData.error || 'Could not save notes');

              course.notes = combinedNotes;
              window.showToast?.('✅ Updated!', 'Lesson notes & files updated for viewers.', 'success');
              invalidate();
            } catch (err) {
              window.showToast?.(
                'Error',
                (err instanceof Error ? err.message : '') || 'Failed to update notes.',
                'error'
              );
            } finally {
              if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.textContent = '📤 Publish Notes / File';
              }
            }
          }}
        >
          <div style={{ fontSize: '0.84rem', fontWeight: '700', color: '#38bdf8' }}>
            {' '}
            ➕ Share / Update Lesson Notes or Upload File {course.isLive ? '(Live Session)' : ''}
          </div>
          <textarea
            id="classroom-live-notes-text"
            rows={3}
            placeholder="Write or update notes / code snippets for viewers..."
            style={{ width: '100%', fontFamily: 'monospace', fontSize: '0.83rem' }}
            defaultValue={textOnly}
          />
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <input
              type="file"
              id="classroom-live-notes-file"
              accept={'.pdf,.txt,.md,.doc,.docx,.js,.ts,.py,.java,.cpp,.c,.html,.css,.json,.csv,.zip,image/*'}
              style={{ fontSize: '0.8rem', color: '#cbd5e1' }}
            />
            <button
              type="submit"
              id="btn-save-classroom-notes"
              className="btn btn-primary"
              style={{ padding: '7px 16px', fontSize: '0.82rem' }}
            >
              {' '}
              📤 Publish Notes / File{' '}
            </button>
          </div>
        </form>
      ) : (
        ''
      )}
      {attachments.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {attachments.map((att) => (
            <div
              key={att.url}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px',
                padding: '11px 14px',
                background: 'rgba(56, 189, 248, 0.1)',
                border: '1px solid rgba(56, 189, 248, 0.35)',
                borderRadius: '10px',
              }}
            >
              <span style={{ fontSize: '0.86rem', fontWeight: '600', color: '#f8fafc' }}>📎 {att.name}</span>
              <a
                href={att.url}
                download={att.name}
                target={'_blank'}
                rel={'noopener noreferrer'}
                className="btn btn-primary"
                style={{ padding: '6px 12px', fontSize: '0.78rem', textDecoration: 'none' }}
              >
                {' '}
                ⬇️ Download{' '}
              </a>
            </div>
          ))}
        </div>
      ) : (
        ''
      )}
      {textOnly ? (
        <pre
          style={{
            margin: '0',
            padding: '14px',
            background: '#020617',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '10px',
            color: '#e2e8f0',
            fontSize: '0.85rem',
            overflowX: 'auto',
            whiteSpace: 'pre-wrap',
          }}
        >
          {textOnly}
        </pre>
      ) : !attachments.length ? (
        <div
          style={{
            textAlign: 'center',
            padding: '24px 16px',
            color: 'var(--text-secondary)',
            fontSize: '0.86rem',
            background: 'rgba(255,255,255,0.02)',
            borderRadius: '12px',
            border: '1px dashed rgba(255,255,255,0.1)',
          }}
        >
          {' '}
          No lesson notes or code files shared yet.{' '}
        </div>
      ) : (
        ''
      )}
    </div>
  );
}

function renderOverviewTab(course: Course, cleanDesc: string) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
        {course.categoryName ? (
          <span
            style={{
              fontSize: '0.78rem',
              padding: '4px 10px',
              borderRadius: '8px',
              background: 'rgba(255,255,255,0.06)',
              color: '#e2e8f0',
            }}
          >
            {' '}
            Category: <strong>{course.categoryName}</strong>
          </span>
        ) : (
          ''
        )}
        {course.duration ? (
          <span
            style={{
              fontSize: '0.78rem',
              padding: '4px 10px',
              borderRadius: '8px',
              background: 'rgba(255,255,255,0.06)',
              color: '#e2e8f0',
            }}
          >
            {' '}
            Duration: <strong>{course.duration}</strong>
          </span>
        ) : (
          ''
        )}
        <span
          style={{
            fontSize: '0.78rem',
            padding: '4px 10px',
            borderRadius: '8px',
            background: 'rgba(255,255,255,0.06)',
            color: '#e2e8f0',
          }}
        >
          {' '}
          Access:{' '}
          <strong>
            {course.pricingModel === 'free' || course.creditPrice === 0
              ? 'Free • Ad-Free'
              : course.cashFee
                ? formatINR(course.cashFee)
                : `₢ ${course.creditPrice}`}
          </strong>
        </span>
      </div>
      {cleanDesc ? (
        <p
          style={{
            margin: '0',
            fontSize: '0.9rem',
            color: 'var(--text-secondary)',
            lineHeight: '1.6',
            whiteSpace: 'pre-line',
          }}
        >
          {cleanDesc}
        </p>
      ) : (
        <p style={{ margin: '0', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
          {' '}
          No description provided for this session.{' '}
        </p>
      )}
    </div>
  );
}

function actionPillStyle(color = '#f8fafc', bg = 'rgba(255,255,255,0.07)') {
  return `background: ${bg}; border: 1px solid rgba(255,255,255,0.12); color: ${color}; border-radius: 999px; padding: 8px 14px; font-size: 0.84rem; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; transition: background 0.15s;`;
}

function stopLiveCanvasMixer() {
  if (window.activeLiveMixerTimer) {
    clearInterval(window.activeLiveMixerTimer);
    window.activeLiveMixerTimer = null;
  }
  if (Array.isArray(window.activeLiveExtraStreams)) {
    window.activeLiveExtraStreams.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    window.activeLiveExtraStreams = [];
  }
}

const useMini = create<{ course: Course | null; position: number }>(() => ({ course: null, position: 0 }));
export function dockVideoToMiniPlayer() {
  const mainVideo = document.querySelector<HTMLVideoElement>('#classroom-main-video');
  if (!mainVideo || mainVideo.paused || mainVideo.ended) return;

  const activeCourse = state.courses.find((c) => String(c.id) === String(state.activeCourseId));
  if (!activeCourse || !activeCourse.videoUrl) return;

  const currentTime = mainVideo.currentTime || 0;
  mainVideo.pause();

  useMini.setState({ course: activeCourse, position: currentTime });
}
export function MiniPlayer() {
  const { course: activeCourse, position } = useMini();
  const player = useRef<HTMLVideoElement>(null);
  useLayoutEffect(() => {
    if (player.current) {
      player.current.currentTime = position;
      player.current.play().catch(() => {});
    }
  }, [activeCourse, position]);
  if (!activeCourse) return null;
  const style = `
    position: fixed; right: 20px; bottom: 20px; width: 310px; background: #0f172a;
    border: 1px solid rgba(56, 189, 248, 0.45); border-radius: 14px; overflow: hidden;
    box-shadow: 0 18px 40px rgba(0,0,0,0.75); z-index: 9999;
  `;

  const contents = (
    <>
      {' '}
      <div style={{ position: 'relative', background: '#000', aspectRatio: '16 / 9' }}>
        <video
          id="mini-player-video"
          src={activeCourse.videoUrl || undefined}
          controls
          playsInline
          style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
          ref={player}
        />
        <button
          type="button"
          id="btn-close-mini-player"
          title="Close mini-player"
          style={{
            position: 'absolute',
            top: '8px',
            right: '8px',
            width: '26px',
            height: '26px',
            borderRadius: '50%',
            background: 'rgba(15, 23, 42, 0.88)',
            color: '#f8fafc',
            border: '1px solid rgba(255,255,255,0.2)',
            fontSize: '0.85rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: '10',
          }}
          onClick={(e) => {
            e.stopPropagation();
            removeFloatingMiniPlayer(true);
          }}
        >
          {' '}
          ✕{' '}
        </button>
      </div>
      <div
        id="mini-player-expand"
        style={{
          padding: '9px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: 'pointer',
        }}
        onClick={() => {
          window.navigateTo('classroom');
        }}
      >
        <span
          style={{
            fontSize: '0.8rem',
            fontWeight: '600',
            color: '#f8fafc',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            maxWidth: '220px',
          }}
        >
          {activeCourse.title}
        </span>
        <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontWeight: '600' }}>Expand ↗</span>
      </div>
    </>
  );

  return (
    <div id="floating-mini-player" style={css(style)}>
      {contents}
    </div>
  );
}
export function removeFloatingMiniPlayer(stopPlayback = false) {
  const mini = document.getElementById('floating-mini-player');
  if (!mini) return;

  const miniVid = document.querySelector<HTMLVideoElement>('#mini-player-video');
  const mainVid = document.querySelector<HTMLVideoElement>('#classroom-main-video');

  if (miniVid && mainVid && !stopPlayback) {
    const resumeTime = miniVid.currentTime || 0;
    const wasPlaying = !miniVid.paused;
    mainVid.currentTime = resumeTime;
    if (wasPlaying) mainVid.play().catch(() => {});
  }

  miniVid?.pause();
  useMini.setState({ course: null });
}
