/**
 * CRDITEACH - SERVER & API GATEWAY
 * Serves static assets, routes authentication endpoints,
 * manages persistent sessions and database connections.
 */

import multer from 'multer';
import fs from 'fs';
import path from 'path';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';

import { initDatabase } from './server/db.js';
import {
  handleGetCaptcha,
  handleSendEmailOtp,
  handleVerifyEmailOtp,
  handleSendPhoneOtp,
  handleVerifyPhoneOtp,
  handleRegister,
  handleLogin,
  handleSendLoginOtp,
  handleLogout,
  handleGetMe,
  handleUpdateAddress,
  requireAuth
} from './server/auth.js';
import {
  handleGetUserData,
  handleSaveUserData,
  handleGetAllCourses,
  handleGetCourseById,
  handlePublishCourse,
  handleCourseEngage,
  handleUpdateLiveStatus,
  handleEndLiveStream,
  handleGetCourseComments,
  handlePostCourseComment,
  handleUpdateUserProfile,
  handleGetPublicCreatorProfile,
  handleUpdateCourseNotes,
  handleUpdateCourse,
  handleDeleteCourse,
  handleCreateReport,
  handleToggleFollow,
  handleGetFollowStatus,
  handleGetSavedItems,
  handleToggleSaveItem,
  handleGetSavedItemIds,
  handleGetDownloads,
  handleRecordDownload,
  handleGetUserPlaylists,
  handleCreatePlaylist,
  handleUpdatePlaylist,
  handleDeletePlaylist,
  handleGetPlaylistDetails,
  handleAddPlaylistItem,
  handleRemovePlaylistItem,
  handleGetUserPreferences,
  handleUpdateUserPreferences,
  handleChangePassword,
  handleEnrollCourse,
  handleTeachSession,
  handleClaimSponsor
} from './server/userData.js';
import {
  handleLiveEvents,
  handleLiveSignal,
  handleGetPublicConfig
} from './server/live.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();
const PORT = process.env.PORT || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || 'crditeach_knowledge_secret_2026';

// 1. Initialize SQLite Database
initDatabase();

// 2. Middlewares
app.use(cors({
  origin: true,
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser(SESSION_SECRET));

// 3. Lightweight Rate Limiting (Protects Auth & Reports from Spam/Brute Force)
const rateLimitMap = new Map();
function createRateLimiter({ windowMs = 60 * 1000, max = 30, message = 'Too many requests, please try again later.' } = {}) {
  return (req, res, next) => {
    const ip = req.ip || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    let record = rateLimitMap.get(key);

    if (!record || now > record.resetTime) {
      record = { count: 1, resetTime: now + windowMs };
      rateLimitMap.set(key, record);
      return next();
    }

    record.count++;
    if (record.count > max) {
      return res.status(429).json({ error: message });
    }
    next();
  };
}

setInterval(() => {
  const now = Date.now();
  for (const [key, record] of rateLimitMap.entries()) {
    if (now > record.resetTime) {
      rateLimitMap.delete(key);
    }
  }
}, 5 * 60 * 1000);

const authRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 20, message: 'Too many authentication attempts. Please wait 15 minutes.' });
const otpRateLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 5, message: 'Too many verification code requests. Please wait 1 minute.' });
const reportRateLimiter = createRateLimiter({ windowMs: 5 * 60 * 1000, max: 10, message: 'Too many reports submitted. Please wait 5 minutes.' });

// 4. Security Headers & Sensitive File Shield
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');

  // Prevent direct public access to database files, secrets, or server code
  const p = req.path.toLowerCase();
  if (
    p.endsWith('.db') ||
    p.endsWith('.db-wal') ||
    p.endsWith('.db-shm') ||
    p.includes('.env') ||
    p.startsWith('/server') ||
    p === '/package.json' ||
    p === '/package-lock.json'
  ) {
    return res.status(403).json({ error: 'Access denied: protected resource.' });
  }

  next();
});

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Serve uploaded videos publicly so the video player can stream them
app.use('/uploads', express.static(uploadDir));

// Configure Multer storage for video files with strict MIME & extension verification
const ALLOWED_VIDEO_EXTS = new Set(['.mp4', '.webm', '.ogg', '.mov', '.mkv']);
const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4', 'video/webm', 'video/ogg', 'video/quicktime', 'video/x-matroska'
]);

const videoStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const rawExt = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_VIDEO_EXTS.has(rawExt) ? rawExt : '.mp4';
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `video-${uniqueSuffix}${safeExt}`);
  }
});

const uploadVideoMiddleware = multer({
  storage: videoStorage,
  limits: { fileSize: 500 * 1024 * 1024 }, // Max 500MB video size
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_VIDEO_MIMES.has(file.mimetype) || ALLOWED_VIDEO_EXTS.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid video format. Supported formats: MP4, WebM, OGG, MOV, MKV.'));
    }
  }
});

// API Endpoint to upload physical video file (Requires Authentication)
app.post('/api/upload-video', requireAuth, uploadVideoMiddleware.single('videoFile'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No video file uploaded.' });
  }
  // Prevent Path Traversal
  const resolvedPath = path.resolve(req.file.path);
  if (!resolvedPath.startsWith(uploadDir)) {
    return res.status(403).json({ error: 'Invalid file upload destination.' });
  }
  const publicVideoUrl = `/uploads/${req.file.filename}`;
  return res.json({ success: true, videoUrl: publicVideoUrl });
});

// -------------------------------------------------------------
// CUSTOM THUMBNAIL IMAGE UPLOAD (POST /api/upload-thumbnail)
// -------------------------------------------------------------
const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const imageUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
      const rawExt = path.extname(file.originalname).toLowerCase();
      const safeExt = ALLOWED_IMAGE_EXTS.has(rawExt) ? rawExt : '.jpg';
      cb(null, `thumb-${Date.now()}-${Math.round(Math.random() * 1e6)}${safeExt}`);
    }
  }),
  limits: { fileSize: 10 * 1024 * 1024 }, // Max 10MB image
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_IMAGE_MIMES.has(file.mimetype) || ALLOWED_IMAGE_EXTS.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files (JPG, PNG, WebP, GIF) are allowed!'));
    }
  }
});

app.post('/api/upload-thumbnail', requireAuth, imageUpload.single('thumbnailFile'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No thumbnail image uploaded.' });
    }
    // Prevent Path Traversal
    const resolvedPath = path.resolve(req.file.path);
    if (!resolvedPath.startsWith(uploadDir)) {
      return res.status(403).json({ error: 'Invalid file upload destination.' });
    }
    const thumbnailUrl = `/uploads/${req.file.filename}`;
    return res.json({ success: true, thumbnailUrl });
  } catch (err) {
    console.error('Thumbnail upload error:', err);
    return res.status(500).json({ error: err.message || 'Failed to upload thumbnail.' });
  }
});

// Notes & Code Attachment Upload Route (server.js - Requires Authentication)
const ALLOWED_NOTES_EXTS = new Set([
  '.pdf', '.zip', '.txt', '.md', '.doc', '.docx', '.json', '.js', '.ts', '.py', '.html', '.css', '.csv', '.png', '.jpg', '.jpeg'
]);

const notesDir = path.join(uploadDir, 'notes');

const notesStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(notesDir)) fs.mkdirSync(notesDir, { recursive: true });
    cb(null, notesDir);
  },
  filename: (req, file, cb) => {
    const safeName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  }
});

const uploadNotesFile = multer({
  storage: notesStorage,
  limits: { fileSize: 50 * 1024 * 1024 }, // Max 50MB attachment
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_NOTES_EXTS.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported attachment file type.'));
    }
  }
});

app.post('/api/upload-notes-file', requireAuth, uploadNotesFile.single('notesFile'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, error: 'No notes file uploaded.' });
  }
  const resolvedPath = path.resolve(req.file.path);
  if (!resolvedPath.startsWith(notesDir)) {
    return res.status(403).json({ success: false, error: 'Invalid file upload destination.' });
  }
  const fileUrl = `/uploads/notes/${req.file.filename}`;
  return res.json({
    success: true,
    fileUrl,
    fileName: req.file.originalname,
    fileSize: req.file.size
  });
});

// =============================================================
// 4. API Endpoints

// Health Check & Public Config
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'Crditeach Platform', timestamp: new Date().toISOString() });
});
app.get('/api/config/public', handleGetPublicConfig);

// Real-Time Live Stream Events & WebRTC Signaling
app.get('/api/live/events', handleLiveEvents);
app.post('/api/live/signal', handleLiveSignal);
app.get('/api/live/:streamId', handleGetCourseById);

// Authentication & Verification
app.get('/api/auth/captcha', handleGetCaptcha);
app.post('/api/auth/send-email-otp', otpRateLimiter, handleSendEmailOtp);
app.post('/api/auth/verify-email-otp', handleVerifyEmailOtp);
app.post('/api/auth/send-phone-otp', otpRateLimiter, handleSendPhoneOtp);
app.post('/api/auth/verify-phone-otp', handleVerifyPhoneOtp);
app.post('/api/auth/register', authRateLimiter, handleRegister);
app.post('/api/auth/login', authRateLimiter, handleLogin);
app.post('/api/auth/send-login-otp', otpRateLimiter, handleSendLoginOtp);
app.post('/api/auth/logout', handleLogout);
app.get('/api/auth/me', handleGetMe);
app.post('/api/user/address', requireAuth, handleUpdateAddress);

// User Data Persistence & Courses
app.get('/api/user/data', requireAuth, handleGetUserData);
app.post('/api/user/data', requireAuth, handleSaveUserData);
app.post('/api/courses', requireAuth, handlePublishCourse);
app.get('/api/courses', handleGetAllCourses);
app.get('/api/courses/:id', handleGetCourseById);
app.post('/api/courses/:id/enroll', requireAuth, handleEnrollCourse);
app.post('/api/user/teach', requireAuth, handleTeachSession);
app.post('/api/user/sponsor-claim', requireAuth, handleClaimSponsor);
app.post('/api/courses/:id/engage', handleCourseEngage);
app.post('/api/courses/:id/live-status', requireAuth, handleUpdateLiveStatus);
app.post('/api/courses/:id/end-live', requireAuth, handleEndLiveStream);
app.get('/api/courses/:id/comments', handleGetCourseComments);
app.post('/api/courses/:id/comments', requireAuth, handlePostCourseComment);
app.post('/api/user/profile', requireAuth, handleUpdateUserProfile);
app.get('/api/creators/:userId', handleGetPublicCreatorProfile);
app.put('/api/courses/:courseId', requireAuth, handleUpdateCourse);
app.delete('/api/courses/:courseId', requireAuth, handleDeleteCourse);
app.patch('/api/courses/:courseId/notes', requireAuth, handleUpdateCourseNotes);
app.post('/api/reports', reportRateLimiter, handleCreateReport);

// Following System (Follow / Unfollow / Status)
app.post('/api/users/:userId/follow', requireAuth, handleToggleFollow);
app.get('/api/users/:userId/follow-status', handleGetFollowStatus);

// Saved Items (Bookmarks)
app.get('/api/user/saved-items', requireAuth, handleGetSavedItems);
app.get('/api/user/saved-items/ids', handleGetSavedItemIds);
app.post('/api/user/saved-items/:itemId', requireAuth, handleToggleSaveItem);

// Downloads History
app.get('/api/user/downloads', requireAuth, handleGetDownloads);
app.post('/api/user/downloads', requireAuth, handleRecordDownload);

// Playlist Management
app.get('/api/user/playlists', requireAuth, handleGetUserPlaylists);
app.post('/api/user/playlists', requireAuth, handleCreatePlaylist);
app.put('/api/user/playlists/:id', requireAuth, handleUpdatePlaylist);
app.delete('/api/user/playlists/:id', requireAuth, handleDeletePlaylist);
app.get('/api/user/playlists/:id', requireAuth, handleGetPlaylistDetails);
app.post('/api/user/playlists/:id/items', requireAuth, handleAddPlaylistItem);
app.delete('/api/user/playlists/:id/items/:courseId', requireAuth, handleRemovePlaylistItem);

// Settings, Preferences & Security
app.get('/api/user/preferences', requireAuth, handleGetUserPreferences);
app.put('/api/user/preferences', requireAuth, handleUpdateUserPreferences);
app.put('/api/user/security/password', requireAuth, handleChangePassword);

// 5. Serve Static Frontend Files
const server = createServer(app);
const frontendDir = path.resolve(__dirname, '../frontend');
const dist = path.join(frontendDir, 'dist');
if (process.argv.includes('--dev')) {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    root: frontendDir,
    envDir: false,
    server: {
      middlewareMode: true,
      hmr: { server },
      fs: { allow: [frontendDir, path.resolve(__dirname, '../node_modules')] }
    }
  });
  app.use((req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    vite.middlewares(req, res, next);
  });
} else {
  app.use(express.static(dist));
}

// Fallback to index.html for root or client navigation
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: 'API route not found' });
  }
  res.sendFile(path.join(dist, 'index.html'));
});

// 6. Global Error Handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

// 7. Start Server
server.listen(PORT, () => {
  console.log(`\n==================================================`);
  console.log(`🚀 Crditeach Web Platform running at: http://localhost:${PORT}`);
  console.log(`⚡ Zero Video Ads • Peer Knowledge Exchange • Persistent DB`);
  console.log(`==================================================\n`);
});
