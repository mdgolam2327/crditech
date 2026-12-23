import { css } from '../utils/styles';
import { api } from '../services/api';
import { useUI, closeDialog } from '../store/ui';
import { useEffect, useState, useRef } from 'react';
import { useAttachments } from '../hooks/useAttachments';
import { publishCourseToServer } from '../services/auth';
import { state } from '../store/state';
import { uploadCustomThumbnailIfSelected, uploadNotesAttachmentFile } from '../services/media';
import { uploadThumbnailBlobOrFile, captureVideoFrameBlob, extractVideoDuration } from '../services/media';
function stepStyle(n: number, step: number) {
  const pill = {
    style: css(
      'padding: 8px 10px; border-radius: 8px; text-align: center; font-size: 0.78rem; font-weight: 700; cursor: pointer; background: rgba(56, 189, 248, 0.2); color: rgb(56, 189, 248); border: 1px solid rgba(56, 189, 248, 0.45);'
    ),
  };
  const s = n;
  if (s === step) {
    pill.style.background = 'rgba(56, 189, 248, 0.2)';
    pill.style.color = '#38bdf8';
    pill.style.border = '1px solid rgba(56, 189, 248, 0.45)';
  } else if (s < step) {
    pill.style.background = 'rgba(16, 185, 129, 0.14)';
    pill.style.color = '#34d399';
    pill.style.border = '1px solid rgba(16, 185, 129, 0.3)';
  } else {
    pill.style.background = 'transparent';
    pill.style.color = '#94a3b8';
    pill.style.border = '1px solid transparent';
  }

  return pill.style;
}
export function UploadDialog() {
  const open = useUI((s) => s.dialog === 'upload');
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [ready, setReady] = useState('');
  const [detectedVideoDuration, setDuration] = useState('');
  const video = useRef<File | null>(null);
  const { notes, setNotes, thumbnail, selectThumbnail } = useAttachments();
  useEffect(() => {
    if (open) setStep(1);
  }, [open]);
  function validateStep1() {
    const titleInput = document.querySelector<HTMLInputElement>('#upload-video-title')!;
    if (titleInput && !titleInput.value.trim()) {
      titleInput.focus();
      window.showToast?.('Required', 'Please enter a video title before continuing.', 'error');
      return false;
    }
    return true;
  }

  function validateStep2() {
    const catInput = document.querySelector<HTMLInputElement>('#upload-video-category')!;
    if (catInput && !catInput.value.trim()) {
      catInput.focus();
      window.showToast?.('Required', 'Please type a topic category before continuing.', 'error');
      return false;
    }
    return true;
  }

  function advance(target: number) {
    if (target > 1 && !validateStep1()) return;
    if (target > 2 && !validateStep2()) return;
    setStep(target);
  }
  async function selectVideo(file?: File) {
    if (!file) return;
    video.current = file;
    const duration = await extractVideoDuration(file);
    if (video.current !== file) return;
    setDuration(duration);
    const detectedVideoDuration = duration;
    const durLabel = detectedVideoDuration ? ` • ⏱️ ${detectedVideoDuration}` : '';

    setReady(`📄 ${file.name} (${(file.size / (1024 * 1024)).toFixed(2)} MB)${durLabel}`);
  }
  async function publish(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const uploadForm = e.currentTarget;
    const selectedVideoFile = video.current;
    const selectedNotesFile = notes;
    const title = document.querySelector<HTMLInputElement>('#upload-video-title')!.value.trim();
    const rawCategory = document.querySelector<HTMLInputElement>('#upload-video-category')!.value.trim();
    const category =
      rawCategory
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'general';
    const categoryName = rawCategory;

    const desc = document.querySelector<HTMLTextAreaElement>('#upload-video-desc')!.value.trim();
    const tags = document.querySelector<HTMLInputElement>('#upload-video-tags')?.value.trim() || '';
    const visibility =
      document.querySelector<HTMLSelectElement>('#upload-video-visibility')?.value || 'public';
    const rawNotesText =
      document.querySelector<HTMLTextAreaElement>('#upload-lesson-notes-text')?.value.trim() || '';

    const duration =
      detectedVideoDuration || (selectedVideoFile ? await extractVideoDuration(selectedVideoFile) : '');
    const pricingModel = visibility === 'public' ? 'free' : visibility === 'credits' ? 'credit-only' : 'dual';
    const creditPrice = visibility === 'public' ? 0 : 25;

    let finalVideoUrl = '';

    try {
      setBusy(true);
      let finalThumbUrl = await uploadCustomThumbnailIfSelected('upload-thumbnail-input');
      if (!finalThumbUrl && selectedVideoFile) {
        const frameBlob = await captureVideoFrameBlob(selectedVideoFile);
        if (frameBlob) {
          finalThumbUrl = await uploadThumbnailBlobOrFile(frameBlob, `frame-${Date.now()}.jpg`).catch(
            () => null
          );
        }
      }

      const uploadedNotesAttachment = await uploadNotesAttachmentFile(selectedNotesFile);
      let finalNotesPayload = rawNotesText;
      if (uploadedNotesAttachment) {
        const attachmentLine = `📎 Attached File: ${uploadedNotesAttachment.fileName} (${window.location.origin}${uploadedNotesAttachment.fileUrl})`;
        finalNotesPayload = finalNotesPayload ? `${finalNotesPayload}\n\n${attachmentLine}` : attachmentLine;
      }

      if (selectedVideoFile) {
        setUploading(true);
        const formData = new FormData();
        formData.append('videoFile', selectedVideoFile);

        const uploadRes = await api.video(formData);
        const uploadData = await uploadRes.json();

        if (!uploadRes.ok || !uploadData.success) {
          throw new Error(uploadData.error || 'Video file upload failed.');
        }
        finalVideoUrl = uploadData.videoUrl;
      }

      const newCourseData = {
        title,
        category,
        categoryName,
        desc,
        notes: finalNotesPayload,
        tags,
        format: 'Video Lesson',
        duration,
        pricingModel,
        creditPrice,
        isLive: false,
        videoUrl: finalVideoUrl,
        thumbnail: finalThumbUrl || '',
      };

      const res = await publishCourseToServer(newCourseData);
      if (res.success) {
        closeDialog();
        uploadForm.reset();
        video.current = null;
        setStep(1);
        setNotes(null);
        setReady('');
        setDuration('');
        selectThumbnail();
        setUploading(false);
        await state.loadCoursesFromDB();
        window.showToast(
          'Video Published!',
          'Your video, notes, and thumbnail are live on the feed!',
          'success'
        );
      } else {
        window.showToast('Publish Failed', res.error || 'Please log in first to upload videos.', 'error');
      }
    } catch (err) {
      window.showToast(
        'Upload Error',
        (err instanceof Error ? err.message : '') || 'Could not upload video.',
        'error'
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      id="upload-video-modal"
      className={'modal-backdrop' + (open ? ' open' : '')}
      aria-hidden={!open}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeDialog();
      }}
    >
      <div className="modal-card modal-card-lg">
        <button className="modal-close-btn" id="close-upload-video-modal" onClick={closeDialog}>
          ×
        </button>
        <div className="modal-header">
          <div className="modal-icon-badge">📤</div>
          <div>
            <h2 className="modal-title">Upload a Video</h2>
            <p className="modal-subtitle">
              Share a recorded course, tutorial, or skill session with the community.
            </p>
          </div>
        </div>
        <form
          id="upload-video-form"
          className="publish-form"
          data-wizard-initialized="true"
          onSubmit={publish}
        >
          <div
            id="upload-wizard-stepper"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '8px',
              marginBottom: '18px',
              padding: '10px',
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '12px',
            }}
          >
            <div
              data-step="1"
              className="js-wiz-step-pill"
              onClick={() => advance(1)}
              style={stepStyle(1, step)}
            >
              {' '}
              1. Video, Title & Description{' '}
            </div>
            <div
              data-step="2"
              className="js-wiz-step-pill"
              onClick={() => advance(2)}
              style={stepStyle(2, step)}
            >
              {' '}
              2. Thumbnail & Category{' '}
            </div>
            <div
              data-step="3"
              className="js-wiz-step-pill"
              onClick={() => advance(3)}
              style={stepStyle(3, step)}
            >
              {' '}
              3. Notes, Code & Publish{' '}
            </div>
          </div>
          <div
            id="upload-step-page-1"
            style={{
              ...css('display: flex; flex-direction: column; gap: 14px;'),
              display: step === 1 ? 'flex' : 'none',
            }}
          >
            <div
              id="upload-drop-zone"
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const file = e.dataTransfer.files[0];
                if (file?.type.startsWith('video/')) selectVideo(file);
              }}
              className={'upload-drop-zone' + (dragging ? ' drag-over' : '')}
            >
              <div className="drop-zone-inner">
                <svg
                  width="48"
                  height="48"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={'1.5'}
                  style={{ color: 'var(--text-secondary)', marginBottom: '12px' }}
                >
                  <polyline points={'16 16 12 12 8 16'} />
                  <line x1={'12'} y1={'12'} x2={'12'} y2={'21'} />
                  <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
                </svg>
                <p className="drop-zone-title">Drag & drop your video here</p>
                <p className="drop-zone-sub">or</p>
                <label className="btn btn-secondary" htmlFor="video-file-input" style={{ cursor: 'pointer' }}>
                  {' '}
                  Select Video File{' '}
                </label>
                <input
                  type="file"
                  id="video-file-input"
                  accept={'video/*'}
                  style={{ display: 'none' }}
                  onChange={(e) => selectVideo(e.currentTarget.files?.[0])}
                />
                <p className="drop-zone-formats">MP4, MOV, AVI, MKV • Max 2GB</p>
              </div>
              <div
                className="upload-progress-wrapper"
                id="upload-progress-wrapper"
                style={{ display: ready ? 'block' : 'none' }}
              >
                <div className="upload-file-info" id="upload-file-info">
                  {ready}
                </div>
                <div className="upload-progress-track">
                  <div
                    className="upload-progress-fill"
                    id="upload-progress-fill"
                    style={{ width: ready ? '100%' : undefined }}
                  />
                </div>
                <span className="upload-progress-pct" id="upload-progress-pct">
                  {uploading ? 'Uploading to server...' : ready ? '✓ Ready to Publish' : '0%'}
                </span>
              </div>
            </div>
            <div className="form-group flex-2">
              <label htmlFor="upload-video-title">Video Title *</label>
              <input
                type="text"
                id="upload-video-title"
                placeholder="e.g., Practical Kubernetes for Developers"
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="upload-video-desc">Description *</label>
              <textarea
                id="upload-video-desc"
                rows={3}
                placeholder="What will viewers learn? Describe the key topics, prerequisites, and takeaways..."
                required
              />
            </div>
          </div>
          <div
            id="upload-step-page-2"
            style={{
              ...css('display: none; flex-direction: column; gap: 14px;'),
              display: step === 2 ? 'flex' : 'none',
            }}
          >
            <div className="form-group" style={{ marginBottom: '14px' }}>
              <label
                htmlFor="upload-thumbnail-input"
                style={{ display: 'block', marginBottom: '6px', fontWeight: '600' }}
              >
                {' '}
                🖼️ Custom Thumbnail Image (Optional • 16:9 Recommended){' '}
              </label>
              <input
                type="file"
                id="upload-thumbnail-input"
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
                id="upload-thumb-preview-box"
                style={{
                  ...css(
                    'display: none; margin-top: 10px; position: relative; width: 220px; aspect-ratio: 16/9; border-radius: 8px; overflow: hidden; border: 1px solid var(--border-glass);'
                  ),
                  display: thumbnail ? 'block' : 'none',
                }}
              >
                <img
                  id="upload-thumb-preview-img"
                  alt="Thumbnail Preview"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  src={thumbnail || undefined}
                />
                <button
                  type="button"
                  id="btn-clear-upload-thumb"
                  style={{
                    position: 'absolute',
                    top: '4px',
                    right: '4px',
                    background: 'rgba(0,0,0,0.75)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '4px',
                    padding: '2px 6px',
                    fontSize: '0.72rem',
                    cursor: 'pointer',
                  }}
                  onClick={() => {
                    selectThumbnail();
                    document.querySelector<HTMLInputElement>('#upload-thumbnail-input')!.value = '';
                  }}
                >
                  ✕
                </button>
              </div>
            </div>
            <div className="form-group flex-1">
              <label htmlFor="upload-video-category">Topic Category *</label>
              <input type="text" id="upload-video-category" required />
            </div>
            <div className="form-group">
              <label htmlFor="upload-video-tags">Search Tags (Comma separated) *</label>
              <input
                type="text"
                id="upload-video-tags"
                placeholder="e.g. react, javascript, web dev, frontend, hooks"
                required
              />
              <small style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                Users searching any of these tags will find your video at the top.
              </small>
            </div>
          </div>
          <div
            id="upload-step-page-3"
            style={{
              ...css('display: none; flex-direction: column; gap: 14px;'),
              display: step === 3 ? 'flex' : 'none',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                padding: '14px',
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                borderRadius: '12px',
              }}
            >
              <div>
                <label
                  htmlFor="upload-lesson-notes-text"
                  style={{
                    display: 'block',
                    fontSize: '0.85rem',
                    fontWeight: '700',
                    color: '#f8fafc',
                    marginBottom: '4px',
                  }}
                >
                  {' '}
                  📝 Lesson Notes & Code (Optional){' '}
                </label>
                <p style={{ fontSize: '0.76rem', color: '#94a3b8', margin: '0 0 8px' }}>
                  {' '}
                  Write lesson notes, paste code snippets, or attach a downloadable file (PDF, TXT, MD, JS,
                  PY, ZIP, DOCX, Image).{' '}
                </p>
                <textarea
                  id="upload-lesson-notes-text"
                  rows={5}
                  placeholder="Type your lesson summary, key formulas, or paste source code here..."
                  style={{
                    width: '100%',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                    fontSize: '0.84rem',
                    resize: 'vertical',
                  }}
                />
              </div>
              <div>
                <label
                  htmlFor="upload-lesson-notes-file"
                  style={{
                    display: 'block',
                    fontSize: '0.82rem',
                    fontWeight: '600',
                    color: '#cbd5e1',
                    marginBottom: '6px',
                  }}
                >
                  {' '}
                  📎 Attach Notes / Code File (Optional){' '}
                </label>
                <input
                  type="file"
                  id="upload-lesson-notes-file"
                  accept={
                    '.pdf,.txt,.md,.doc,.docx,.js,.ts,.py,.java,.cpp,.c,.html,.css,.json,.csv,.zip,image/*'
                  }
                  style={{ width: '100%', fontSize: '0.82rem', color: '#cbd5e1' }}
                  onChange={(e) => setNotes(e.currentTarget.files?.[0] ?? null)}
                />
                <div
                  id="upload-notes-file-badge"
                  style={{
                    ...css(
                      'display: none; margin-top: 8px; padding: 7px 11px; background: rgba(56, 189, 248, 0.12); border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 8px; font-size: 0.78rem; color: #38bdf8; align-items: center; justify-content: space-between; gap: 8px;'
                    ),
                    display: notes ? 'flex' : 'none',
                  }}
                >
                  <span id="upload-notes-file-name">{notes ? '📄 ' + notes.name : ''}</span>
                  <button
                    type="button"
                    id="btn-clear-notes-file"
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#fca5a5',
                      fontWeight: '700',
                      cursor: 'pointer',
                    }}
                    onClick={() => {
                      setNotes(null);
                      document.querySelector<HTMLInputElement>('#upload-lesson-notes-file')!.value = '';
                    }}
                  >
                    ✕ Remove
                  </button>
                </div>
              </div>
            </div>
            <div className="form-group flex-1">
              <label htmlFor="upload-video-visibility">Visibility</label>
              <select id="upload-video-visibility">
                <option value="public">🌐 Public — Anyone can watch</option>
                <option value="credits">₢ Credits Required — Teachers only</option>
                <option value="paid">$ Paid — Learner fee required</option>
              </select>
            </div>
          </div>
          <div className="form-row" />
          <div className="form-row">
            <div className="form-group flex-1" style={{ display: 'none' }}>
              <label htmlFor="upload-video-duration">Estimated Duration</label>
              <input
                type="text"
                id="upload-video-duration"
                placeholder="e.g. 45 mins / 2 hrs"
                defaultValue="45 mins"
              />
            </div>
          </div>
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              id="cancel-upload-video-btn"
              onClick={closeDialog}
            >
              Cancel
            </button>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              marginTop: '16px',
              paddingTop: '14px',
              borderTop: '1px solid rgba(255, 255, 255, 0.1)',
            }}
          >
            <button
              type="button"
              id="btn-wiz-prev"
              className="btn btn-secondary"
              onClick={() => setStep(step - 1)}
              style={{
                ...css('display: none; padding: 9px 18px;'),
                display: step > 1 ? 'inline-flex' : 'none',
              }}
            >
              {' '}
              ← Previous{' '}
            </button>
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button
                type="button"
                id="btn-wiz-next"
                className="btn btn-primary"
                onClick={() => advance(step + 1)}
                style={{
                  ...css('padding: 9px 22px; font-weight: 600; display: inline-flex;'),
                  display: step < 3 ? 'inline-flex' : 'none',
                }}
              >
                {' '}
                Next Step →{' '}
              </button>
              <div id="wiz-final-submit-slot" style={{ display: step === 3 ? 'inline-flex' : 'none' }}>
                <button type="submit" className="btn btn-primary btn-glow" disabled={busy}>
                  {busy ? '⏳ Uploading Files...' : '📤 Upload & Publish'}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
