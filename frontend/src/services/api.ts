import { auth } from './auth';
import { request } from './http';
import type { Course, Creator, Download, Playlist, Preferences, User } from '../types/domain';

type Result = { success: boolean; message: string; error?: string };
type ApiResponse<T> = Omit<Response, 'json'> & { json(): Promise<Result & T> };
type Following = { isFollowing: boolean; followerCount: number; followingCount: number };
type Balance = { credits?: number; cash?: number };
type Report = {
  targetType: string;
  targetId: string;
  targetTitle: string;
  category: string;
  details: string;
  reporterEmail?: string;
};
type Edit = Pick<Course, 'title' | 'desc' | 'category' | 'categoryName' | 'notes'>;
type ProfileEdit = Pick<User, 'fullName' | 'bio' | 'skills'> & { avatar?: string | null };
const encode = encodeURIComponent;

function send<T = unknown>(path: string, init?: RequestInit): Promise<ApiResponse<T>> {
  return request(path, { credentials: 'include', ...init });
}
function json<T = unknown>(
  method: 'POST' | 'PUT' | 'PATCH',
  path: string,
  data: object,
  headers: Record<string, string> = {}
) {
  return send<T>(path, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(data),
  });
}
function upload<T>(path: string, body: FormData, headers?: HeadersInit) {
  return send<T>(path, { method: 'POST', headers, body });
}
// The video editor uses the active session token. Media and wallet operations
// also support credentials restored from persistent browser storage.
function editorHeaders(): Record<string, string> {
  return auth.token ? { Authorization: `Bearer ${auth.token}` } : {};
}
const playlists = '/api/user/playlists';
const preferences = '/api/user/preferences';
export const api = {
  course: (id: string) =>
    send<{ course: Course }>(`/api/courses/${encode(id)}`, { headers: auth.getAuthHeaders() }),
  editCourse: (id: string, changes: Edit) => json('PUT', `/api/courses/${id}`, changes, editorHeaders()),
  deleteCourse: (id: string) => send(`/api/courses/${id}`, { method: 'DELETE', headers: editorHeaders() }),
  notes: (id: string, notes: string) =>
    json('PATCH', `/api/courses/${id}/notes`, { notes }, auth.getAuthHeaders()),
  endLive: (id: string, body: { duration: string; recordedVideoUrl?: string }) =>
    json('POST', `/api/courses/${id}/end-live`, body, auth.getAuthHeaders()),
  video: (body: FormData) => upload<{ videoUrl: string }>('/api/upload-video', body, auth.getAuthHeaders()),
  attachment: (body: FormData) =>
    upload<{ fileName: string; fileUrl: string }>('/api/upload-notes-file', body, auth.getAuthHeaders()),
  avatar: (body: FormData) => upload<{ thumbnailUrl: string }>('/api/upload-thumbnail', body),

  enroll: (id: string, type: 'cash' | 'credits') =>
    json<Balance>('POST', `/api/courses/${id}/enroll`, { type }, auth.getAuthHeaders()),
  teach: (studentName: string, skillSubject: string) =>
    json('POST', '/api/user/teach', { studentName, skillSubject }, auth.getAuthHeaders()),
  claim: (sponsorId: string, bonusCredits: number, brand: string) =>
    json<Balance>(
      'POST',
      '/api/user/sponsor-claim',
      { sponsorId, bonusCredits, brand },
      auth.getAuthHeaders()
    ),

  creator: (id: string) =>
    request(`/api/creators/${encode(id)}`) as Promise<ApiResponse<{ creator: Creator }>>,
  followStatus: (id: string, headers?: HeadersInit) =>
    send<Following>(`/api/users/${encode(id)}/follow-status`, { headers }),
  follow: (id: string) => send<Following>(`/api/users/${encode(id)}/follow`, { method: 'POST' }),
  preferences: () => send<{ preferences: Preferences }>(preferences),
  savePreferences: (data: Partial<Preferences>) => json('PUT', preferences, data),
  saveAddress: (address: string) => json('POST', '/api/user/address', { address }),
  saveProfile: (data: ProfileEdit) =>
    json<{ user: User & { avatar: string } }>('POST', '/api/user/profile', data),
  changePassword: (currentPassword: string, newPassword: string) =>
    json('PUT', '/api/user/security/password', { currentPassword, newPassword }),
  report: (data: Report) => json<{ destinationEmail: string }>('POST', '/api/reports', data),

  savedIds: () => send<{ savedIds: string[] }>('/api/user/saved-items/ids'),
  savedItems: () => send<{ savedItems: Course[] }>('/api/user/saved-items'),
  toggleSaved: (id: string) =>
    send<{ isSaved: boolean }>(`/api/user/saved-items/${encode(id)}`, { method: 'POST' }),
  downloads: () => send<{ downloads: Download[] }>('/api/user/downloads'),
  recordDownload: (course: Course) =>
    json('POST', '/api/user/downloads', {
      itemId: course.id,
      itemTitle: course.title,
      fileUrl: course.videoUrl,
      fileType: 'video',
    }),
  playlists: () => send<{ playlists: Playlist[] }>(playlists),
  playlist: (id: string) => send<{ playlist: Playlist & { items: Course[] } }>(`${playlists}/${encode(id)}`),
  createPlaylist: (title: string, description?: string) =>
    json<{ playlist: Playlist }>('POST', playlists, { title, description }),
  renamePlaylist: (id: string, title: string) => json('PUT', `${playlists}/${encode(id)}`, { title }),
  deletePlaylist: (id: string) => send(`${playlists}/${encode(id)}`, { method: 'DELETE' }),
  addItem: (encodedId: string, courseId: string) =>
    json('POST', `${playlists}/${encodedId}/items`, { courseId }),
  removeItem: (id: string, item: string) =>
    send(`${playlists}/${encode(id)}/items/${encode(item)}`, { method: 'DELETE' }),
};
