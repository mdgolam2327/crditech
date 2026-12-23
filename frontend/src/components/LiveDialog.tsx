import { css } from '../utils/styles';
import { useUI, closeDialog } from '../store/ui';
import { useEffect, useState, useRef } from 'react';
import { useAttachments } from '../hooks/useAttachments';
import { publishCourseToServer } from '../services/auth';
import { state } from '../store/state';
import { uploadCustomThumbnailIfSelected, uploadNotesAttachmentFile } from '../services/media';
import { startHostBroadcast } from '../services/liveStream';
export function LiveDialog() {
  const { notes, setNotes, thumbnail, selectThumbnail } = useAttachments();
  const open = useUI((s) => s.dialog === 'live');
  const [status, setStatus] = useState('waiting');
  const [mode, setMode] = useState('camera');
  const preview = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  useEffect(() => {
    if (!open) return;
    let current = true;
    const video = preview.current;
    async function start() {
      try {
        const next = await (mode === 'screen'
          ? navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
          : navigator.mediaDevices.getUserMedia({ video: true, audio: true }));
        if (!current) {
          next.getTracks().forEach((t) => t.stop());
          return;
        }
        stream.current = next;
        if (video) video.srcObject = next;
        setStatus('ready');
      } catch {
        if (current) setStatus('blocked');
      }
    }
    void start();
    return () => {
      current = false;
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
      if (video) video.srcObject = null;
    };
  }, [open, mode]);
  async function broadcast(e: React.FormEvent<HTMLFormElement>) {
    const liveForm = e.currentTarget;
    const selectedLiveNotesFile = notes;
    const sourceType = mode;
    e.preventDefault();
    const title = document.querySelector<HTMLInputElement>('#live-title')!.value.trim();
    const rawLiveCategory = document.querySelector<HTMLInputElement>('#live-category')!.value.trim();
    const category =
      rawLiveCategory
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'general';
    const categoryName = rawLiveCategory;

    const desc = document.querySelector<HTMLTextAreaElement>('#live-desc')?.value.trim() || '';
    const tags = document.querySelector<HTMLInputElement>('#live-stream-tags')?.value.trim() || '';
    const rawLiveNotesText =
      document.querySelector<HTMLTextAreaElement>('#live-lesson-notes-text')?.value.trim() || '';

    let customLiveThumbUrl = null;
    let uploadedLiveNotesFile = null;
    try {
      customLiveThumbUrl = await uploadCustomThumbnailIfSelected('live-thumbnail-input');
      uploadedLiveNotesFile = await uploadNotesAttachmentFile(selectedLiveNotesFile);
    } catch (uploadErr) {
      window.showToast('Upload Error', uploadErr instanceof Error ? uploadErr.message : '', 'error');
      return;
    }

    let finalLiveNotesPayload = rawLiveNotesText;
    if (uploadedLiveNotesFile) {
      const attachmentLine = `📎 Attached File: ${uploadedLiveNotesFile.fileName} (${window.location.origin}${uploadedLiveNotesFile.fileUrl})`;
      finalLiveNotesPayload = finalLiveNotesPayload
        ? `${finalLiveNotesPayload}\n\n${attachmentLine}`
        : attachmentLine;
    }

    // Reuse already-active preview stream if available, else request permission

    let mediaStream = stream.current;
    stream.current = null;
    if (!mediaStream) {
      try {
        mediaStream =
          sourceType === 'screen'
            ? await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
            : await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      } catch {
        window.showToast(
          'Camera/Screen Blocked',
          'Please allow camera or screen sharing permission to go live.',
          'error'
        );
        return;
      }
    }
    window.activeLocalLiveStream = mediaStream;

    window.liveRecordedChunks = [];
    try {
      const recorder = new MediaRecorder(mediaStream, { mimeType: 'video/webm' });
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          window.liveRecordedChunks.push(event.data);
        }
      };
      recorder.start(1000);
      window.activeLiveRecorder = recorder;
    } catch (recErr) {
      console.warn('MediaRecorder fallback:', recErr);
    }

    const liveSessionData = {
      title,
      category,
      categoryName,
      desc,
      notes: finalLiveNotesPayload,
      tags,
      format: 'LIVE',
      duration: 'LIVE',
      pricingModel: 'free',
      creditPrice: 0,
      isLive: true,
      videoUrl: '',
      thumbnail: customLiveThumbUrl || '',
    };

    const res = await publishCourseToServer(liveSessionData);
    if (res.success) {
      closeDialog();
      liveForm.reset();
      setNotes(null);
      selectThumbnail();

      state.activeCourseId = res.courseId;
      if (res.course) {
        const existingIdx = state.courses.findIndex((c) => String(c.id) === String(res.course.id));
        if (existingIdx !== -1) state.courses[existingIdx] = res.course;
        else state.courses.unshift(res.course);
      }

      await state.loadCoursesFromDB();
      state.activeCourseId = res.courseId;

      await startHostBroadcast({
        courseId: res.courseId,
        streamId: res.streamId || res.courseId,
        stream: mediaStream,
      });

      window.navigateTo('classroom');
      window.showToast(
        res.resumedExisting ? '📡 Resumed Live Session!' : '🔴 You are LIVE!',
        res.resumedExisting
          ? 'Returned to your existing live broadcast!'
          : 'Your camera/screen is now broadcasting live!',
        'success'
      );
    } else {
      if (window.activeLiveRecorder && window.activeLiveRecorder.state !== 'inactive') {
        window.activeLiveRecorder!.stop();
      }
      mediaStream.getTracks().forEach((track) => track.stop());
      window.activeLocalLiveStream = null;
      window.showToast('Stream Error', res.error || 'Please log in first to go live.', 'error');
    }
  }
  return (
    <div
      id="go-live-modal"
      className={'modal-backdrop' + (open ? ' open' : '')}
      aria-hidden={!open}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeDialog();
      }}
    >
      <div className="modal-card">
        <button className="modal-close-btn" id="close-go-live-modal" onClick={closeDialog}>
          ×
        </button>
        <div className="modal-header">
          <div
            className="modal-icon-badge"
            style={{ background: 'linear-gradient(135deg, #ef4444, #dc2626)' }}
          >
            📡
          </div>
          <div>
            <h2 className="modal-title">Go Live</h2>
            <p className="modal-subtitle">
              Start a live session and teach your audience in real time — zero in-stream ads.
            </p>
          </div>
        </div>
        <form
          id="go-live-form"
          className="publish-form"
          data-yt-studio-initialized="true"
          onSubmit={broadcast}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
              gap: '18px',
              alignItems: 'start',
              marginBottom: '14px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="form-group">
                <label htmlFor="live-title">Stream Title *</label>
                <input
                  type="text"
                  id="live-title"
                  placeholder={'e.g., Live Q&A: Rust Async Deep Dive'}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="live-desc">Stream Description</label>
                <textarea
                  id="live-desc"
                  rows={3}
                  placeholder="What will you cover in this live session? Share a brief agenda..."
                />
              </div>
              <div className="form-group flex-1">
                <label htmlFor="live-category">Topic Category *</label>
                <input type="text" id="live-category" required />
              </div>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  padding: '12px',
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  borderRadius: '12px',
                }}
              >
                <div>
                  <label
                    htmlFor="live-lesson-notes-text"
                    style={{
                      display: 'block',
                      fontSize: '0.82rem',
                      fontWeight: '700',
                      color: '#f8fafc',
                      marginBottom: '4px',
                    }}
                  >
                    {' '}
                    📝 Live Lesson Notes & Code (Optional){' '}
                  </label>
                  <textarea
                    id="live-lesson-notes-text"
                    rows={3}
                    placeholder="Add notes or code snippets for viewers (you can also upload files while live)..."
                    style={{
                      width: '100%',
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                      fontSize: '0.82rem',
                      resize: 'vertical',
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="live-lesson-notes-file"
                    style={{
                      display: 'block',
                      fontSize: '0.78rem',
                      fontWeight: '600',
                      color: '#cbd5e1',
                      marginBottom: '4px',
                    }}
                  >
                    {' '}
                    📎 Attach File for Live Viewers (PDF, Code, ZIP, Image){' '}
                  </label>
                  <input
                    type="file"
                    id="live-lesson-notes-file"
                    accept={
                      '.pdf,.txt,.md,.doc,.docx,.js,.ts,.py,.java,.cpp,.c,.html,.css,.json,.csv,.zip,image/*'
                    }
                    style={{ width: '100%', fontSize: '0.78rem', color: '#cbd5e1' }}
                    onChange={(e) => setNotes(e.currentTarget.files?.[0] ?? null)}
                  />
                  <div
                    id="live-notes-file-badge"
                    style={{
                      ...css(
                        'display: none; margin-top: 6px; padding: 5px 9px; background: rgba(56, 189, 248, 0.12); border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 7px; font-size: 0.75rem; color: #38bdf8; align-items: center; justify-content: space-between; gap: 6px;'
                      ),
                      display: notes ? 'flex' : 'none',
                    }}
                  >
                    <span id="live-notes-file-name">{notes ? '📄 ' + notes.name : ''}</span>
                    <button
                      type="button"
                      id="btn-clear-live-notes-file"
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#fca5a5',
                        fontWeight: '700',
                        cursor: 'pointer',
                      }}
                      onClick={() => {
                        setNotes(null);
                        document.querySelector<HTMLInputElement>('#live-lesson-notes-file')!.value = '';
                      }}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="live-stream-tags">Live Topic Tags (Comma separated) *</label>
                <input
                  type="text"
                  id="live-stream-tags"
                  placeholder={'e.g. live coding, python, debugging, q&a'}
                  required
                />
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                background: 'rgba(2, 6, 23, 0.55)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '14px',
                padding: '14px',
              }}
            >
              <div
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}
              >
                <span
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: '700',
                    color: '#f8fafc',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      background: '#ef4444',
                      display: 'inline-block',
                    }}
                  />{' '}
                  Live Stream Preview{' '}
                </span>
                <span
                  id="live-preview-status-pill"
                  style={{
                    ...css(
                      'font-size: 0.72rem; color: #94a3b8; background: rgba(255,255,255,0.06); padding: 2px 8px; border-radius: 999px;'
                    ),
                    color: status === 'ready' ? '#34d399' : status === 'blocked' ? '#fca5a5' : '#94a3b8',
                  }}
                >
                  {status === 'blocked'
                    ? 'Permission Needed'
                    : status === 'ready'
                      ? mode === 'screen'
                        ? '● Screen Ready'
                        : '● Camera Ready'
                      : 'Initializing...'}
                </span>
              </div>
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  aspectRatio: '16 / 9',
                  background: '#000',
                  borderRadius: '10px',
                  overflow: 'hidden',
                  border: '1px solid rgba(255,255,255,0.12)',
                }}
              >
                <video
                  id="live-studio-setup-video"
                  autoPlay
                  muted
                  playsInline
                  style={{
                    ...css('width: 100%; height: 100%; object-fit: cover; display: block;'),
                    display: status === 'blocked' ? 'none' : 'block',
                  }}
                  ref={preview}
                />
                <div
                  id="live-studio-preview-fallback"
                  style={{
                    ...css(
                      'display: none; position: absolute; inset: 0; align-items: center; justify-content: center; flex-direction: column; gap: 6px; color: #94a3b8; font-size: 0.8rem; text-align: center; padding: 12px;'
                    ),
                    display: status === 'blocked' ? 'flex' : 'none',
                  }}
                >
                  <span style={{ fontSize: '1.5rem' }}>📹</span>
                  <span>Allow camera or screen permission to preview your stream</span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  id="btn-live-src-camera"
                  style={{ flex: '1', padding: '7px 10px', fontSize: '0.78rem' }}
                  className={mode === 'camera' ? 'btn btn-primary' : 'btn btn-secondary'}
                  onClick={() => setMode('camera')}
                >
                  {' '}
                  📷 Camera{' '}
                </button>
                <button
                  type="button"
                  id="btn-live-src-screen"
                  style={{ flex: '1', padding: '7px 10px', fontSize: '0.78rem' }}
                  className={mode === 'screen' ? 'btn btn-primary' : 'btn btn-secondary'}
                  onClick={() => setMode('screen')}
                >
                  {' '}
                  🖥️ Screen Share{' '}
                </button>
              </div>
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label
                  htmlFor="live-thumbnail-input"
                  style={{ display: 'block', marginBottom: '6px', fontWeight: '600' }}
                >
                  {' '}
                  🖼️ Live Stream Cover Thumbnail (Optional • 16:9 Recommended){' '}
                </label>
                <input
                  type="file"
                  id="live-thumbnail-input"
                  accept={'image/png, image/jpeg, image/webp'}
                  style={{
                    width: '100%',
                    padding: '8px',
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px dashed var(--border-glass)',
                    borderRadius: '8px',
                  }}
                  onChange={(e) => selectThumbnail(e.currentTarget.files?.[0])}
                />
                <div
                  id="live-thumb-preview-box"
                  style={{
                    ...css(
                      'display: none; margin-top: 10px; position: relative; width: 200px; aspect-ratio: 16/9; border-radius: 8px; overflow: hidden; border: 1px solid var(--border-glass);'
                    ),
                    display: thumbnail ? 'block' : 'none',
                  }}
                >
                  <img
                    id="live-thumb-preview-img"
                    alt="Live Thumbnail Preview"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    src={thumbnail || undefined}
                  />
                  <button
                    type="button"
                    id="btn-clear-live-thumb"
                    style={{
                      position: 'absolute',
                      top: '4px',
                      right: '4px',
                      background: 'rgba(0,0,0,0.8)',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '4px',
                      padding: '2px 6px',
                      fontSize: '0.72rem',
                      cursor: 'pointer',
                    }}
                    onClick={() => {
                      selectThumbnail();
                      document.querySelector<HTMLInputElement>('#live-thumbnail-input')!.value = '';
                    }}
                  >
                    ✕
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div className="form-row">
            <div className="form-group flex-1">
              <label htmlFor="live-visibility">Who Can Watch</label>
              <select id="live-visibility">
                <option value="public">🌐 Public — Open to all</option>
                <option value="credits">₢ Credits — Teachers only</option>
                <option value="paid">$ Paid — Learner fee required</option>
              </select>
            </div>
          </div>
          <div className="live-stream-key-box">
            <div className="config-header">
              <h4>Stream Connection Settings</h4>
              <span className="info-pill">Use OBS, Streamlabs, or any RTMP client</span>
            </div>
            <div className="form-group">
              <label>RTMP Server URL</label>
              <div className="input-prefix-box">
                <span className="prefix" style={{ fontSize: '0.75rem' }}>
                  URL
                </span>
                <input
                  type="text"
                  defaultValue="rtmp://live.crditeach.com/stream"
                  readOnly
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.82rem',
                    color: 'var(--text-secondary)',
                  }}
                />
              </div>
            </div>
            <div className="form-group">
              <label>
                Stream Key{' '}
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>(Keep private!)</span>
              </label>
              <div className="input-prefix-box">
                <span className="prefix" style={{ fontSize: '0.75rem' }}>
                  KEY
                </span>
                <input
                  type="password"
                  id="live-stream-key"
                  defaultValue="live_sk_••••••••••••••••"
                  readOnly
                  style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }}
                />
                <button
                  type="button"
                  className="btn btn-secondary-sm"
                  id="btn-reveal-key"
                  style={{ marginLeft: '8px', whiteSpace: 'nowrap' }}
                  onClick={(e) => {
                    const keyInput = document.querySelector<HTMLInputElement>('#live-stream-key')!;
                    if (keyInput.type === 'password') {
                      keyInput.type = 'text';
                      keyInput.value = 'live_sk_crditeach_' + Math.random().toString(36).slice(2, 18);
                      e.currentTarget.textContent = 'Hide Key';
                    } else {
                      keyInput.type = 'password';
                      keyInput.value = 'live_sk_••••••••••••••••';
                      e.currentTarget.textContent = 'Show Key';
                    }
                  }}
                >
                  Show Key
                </button>
              </div>
            </div>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" id="cancel-go-live-btn" onClick={closeDialog}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-glow"
              style={{ background: 'linear-gradient(135deg, #ef4444, #dc2626)', borderColor: '#ef4444' }}
            >
              {' '}
              📡 Start Live Stream{' '}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
