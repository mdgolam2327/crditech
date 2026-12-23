import {request} from '../services/http'
import {auth} from './auth'
  // Shared helper for uploading notes/code attachment file
  export async function uploadNotesAttachmentFile(fileObj:File|null) {
    if (!fileObj) return null;
    const notesFormData = new FormData();
    notesFormData.append('notesFile', fileObj);

    const headers = { ...auth.getAuthHeaders() };

    const notesRes = await request('/api/upload-notes-file', {
      method: 'POST',
      credentials: 'include',
      headers,
      body: notesFormData
    });
    const notesData = await notesRes.json();
    if (!notesRes.ok || !notesData.success) {
      throw new Error(notesData.error || 'Notes attachment upload failed.');
    }
    return notesData;
  }

  export async function uploadThumbnailBlobOrFile(fileOrBlob:Blob, filename = 'thumbnail.jpg') {
    if (!fileOrBlob) return null;
    const formData = new FormData();
    formData.append('thumbnailFile', fileOrBlob, filename);

    const headers = { ...auth.getAuthHeaders() };

    const res = await request('/api/upload-thumbnail', {
      method: 'POST',
      credentials: 'include',
      headers,
      body: formData
    });
    const data = await res.json();
    if (res.ok && data.success && data.thumbnailUrl) {
      return data.thumbnailUrl;
    }
    throw new Error(data.error || 'Thumbnail upload failed');
  }

export function uploadCustomThumbnailIfSelected(id:string){
 const file=document.querySelector<HTMLInputElement>('#'+id)?.files?.[0]
 return file?uploadThumbnailBlobOrFile(file,file.name):null
}
  export function captureVideoFrameBlob(videoFile:File):Promise<Blob|null> {
    return new Promise((resolve) => {
      if (!videoFile) return resolve(null);
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.muted = true;
      video.playsInline = true;
      const objUrl = URL.createObjectURL(videoFile);
      video.src = objUrl;

      video.onloadeddata = () => {
        video.currentTime = Math.min(1, (video.duration || 1) / 2);
      };

      video.onseeked = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = video.videoWidth || 640;
          canvas.height = video.videoHeight || 360;
          const ctx = canvas.getContext('2d')!;
          ctx!.drawImage(video, 0, 0, canvas.width, canvas.height);
          canvas.toBlob((blob) => {
            URL.revokeObjectURL(objUrl);
            resolve(blob || null);
          }, 'image/jpeg', 0.85);
        } catch {
          URL.revokeObjectURL(objUrl);
          resolve(null);
        }
      };

      video.onerror = () => {
        URL.revokeObjectURL(objUrl);
        resolve(null);
      };
    });
  }


  export function formatSecondsToDuration(sec:number) {
    if (!sec || !isFinite(sec) || sec <= 0) return '';
    const totalSec = Math.round(sec);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const pad = (n:number) => String(n).padStart(2, '0');
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  }

  export function extractVideoDuration(file:File):Promise<string> {
    return new Promise((resolve) => {
      if (!file) return resolve('');
      const tempVideo = document.createElement('video');
      tempVideo.preload = 'metadata';
      const url = URL.createObjectURL(file);
      tempVideo.src = url;

      tempVideo.onloadedmetadata = () => {
        const formatted = formatSecondsToDuration(tempVideo.duration);
        URL.revokeObjectURL(url);
        resolve(formatted);
      };

      tempVideo.onerror = () => {
        URL.revokeObjectURL(url);
        resolve('');
      };
    });
  }

