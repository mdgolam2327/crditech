import { chromium } from 'playwright-core';
import { randomUUID } from 'node:crypto';
import { strict as assert } from 'node:assert';
import { testServer } from './server.mjs';

const target = process.argv[2] || 'react';
const server = await testServer(target);
const { url } = server;
let browser,
  stage = 'launch';
const errors = [],
  bad = [],
  api = new Set(),
  assets = new Set();
const step = (name) => {
  stage = name;
  console.log('Checking', name);
};
const pass = () => console.log('Passed', stage);
async function newPage() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(7500);
  await page.route('**/*', (route) =>
    route
      .request()
      .url()
      .startsWith(url + '/')
      ? route.continue()
      : route.abort()
  );
  page.on('pageerror', (e) => errors.push(e.name));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('net::ERR_FAILED')) errors.push(m.type());
    if (m.type() === 'warning' && /react|key prop|controlled input|hydrate/i.test(m.text()))
      errors.push('React warning');
  });
  page.on('response', (r) => {
    const path = new URL(r.url()).pathname;
    if (!r.url().startsWith(url + '/')) return;
    if (r.status() >= 400) bad.push([r.status(), path]);
    if (path.startsWith('/api/')) api.add(r.request().method() + ' ' + path);
    else assets.add(path);
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#upload-wizard-stepper', { state: 'attached' });
  await page.waitForSelector('#courses-grid h3');
  return page;
}
async function register(p, num, pw) {
  await p.click('#btn-header-register');
  await p.fill('#reg-name', 'Test Learner ' + num);
  await p.fill('#reg-email', 'learner' + num + '@example.test');
  await p.fill('#reg-phone', '900000000' + num);
  await p.fill('#reg-password', pw);
  await p.click('#btn-submit-register');
  await p.waitForSelector('#btn-open-profile');
  assert((await (await p.request.get(url + '/api/auth/me')).json()).user);
}
async function login(p, num, pw) {
  await p.click('#btn-header-login');
  await p.fill('#login-identifier', 'learner' + num + '@example.test');
  await p.fill('#login-password', pw);
  await p.click('#btn-submit-login');
  await p.waitForSelector('#btn-open-profile');
}
async function profile(p) {
  await p.click('#btn-open-profile');
  await p.click('#dropdown-view-profile');
  await p.waitForSelector('[data-profile-tab="overview"]');
}
async function post(p, suffix, selector, method = 'POST') {
  const wait = p.waitForResponse(
    (r) => new URL(r.url()).pathname.endsWith(suffix) && r.request().method() === method
  );
  const [response] = await Promise.all([wait, p.click(selector)]);
  assert(response.ok(), 'Local request failed: ' + response.status());
  return response;
}
try {
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: [
      '--disable-background-networking',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  });
  step(target + ' bootstrap and navigation');
  const p = await newPage();
  await p.click('#nav-sponsors');
  await p.fill('#sponsor-company', 'Example');
  await p.fill('#sponsor-email', 'check@example.test');
  await p.click('#sponsor-inquiry-form button[type=submit]');
  await p.getByText('Inquiry Received!', { exact: true }).waitFor();
  assert.equal(await p.inputValue('#sponsor-company'), '');
  await p.click('#brand-logo');
  await p.click('#wallet-widget');
  await p.keyboard.press('Escape');
  await p.waitForSelector('#wallet-modal.open', { state: 'hidden' });
  await p.click('#btn-header-login');
  await p.getByRole('link', { name: 'Register' }).click();
  await p.fill('#reg-name', 'A');
  await p.fill('#reg-email', 'invalid@example.test');
  await p.fill('#reg-phone', '9000000001');
  await p.fill('#reg-password', randomUUID());
  await p.click('#btn-submit-register');
  await p.waitForSelector('#auth-error-alert');
  await p.click('#close-auth-modal');
  pass();
  step('registration, signed-in reload and sign out');
  const pw = randomUUID();
  await register(p, 1, pw);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#btn-open-profile');
  await p.click('#btn-open-profile');
  await p.click('#dropdown-sign-out');
  await p.waitForSelector('#btn-header-login');
  await p.waitForLoadState('domcontentloaded');
  pass();
  step('sign in with email and cookie restoration');
  await login(p, 1, pw);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#btn-open-profile');
  pass();
  step('upload validation, video, thumbnail and lesson attachment');
  await p.click('#btn-upload-action');
  await p.click('#btn-upload-video');
  await p.click('#btn-wiz-next');
  await p.waitForSelector('#upload-video-title:focus');
  const media = await p.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 240;
    c.height = 140;
    const ctx = c.getContext('2d');
    const stream = c.captureStream(12),
      recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    const end = new Promise((resolve) => (recorder.onstop = resolve));
    recorder.start();
    for (let i = 0; i < 15; i++) {
      ctx.fillStyle = i % 2 ? '#558899' : '#44aaff';
      ctx.fillRect(0, 0, c.width, c.height);
      await new Promise((r) => setTimeout(r, 90));
    }
    recorder.stop();
    await end;
    stream.getTracks().forEach((t) => t.stop());
    return {
      video: Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer())),
      thumb: c.toDataURL().split(',')[1],
    };
  });
  await p.setInputFiles('#video-file-input', {
    name: 'lesson.webm',
    mimeType: 'video/webm',
    buffer: Buffer.from(media.video),
  });
  await p.fill('#upload-video-title', 'Working with strict types');
  await p.fill('#upload-video-desc', 'Learning together');
  await p.click('#btn-wiz-next');
  await p.fill('#upload-video-category', 'Development');
  await p.fill('#upload-video-tags', 'typescript, strict');
  await p.setInputFiles('#upload-thumbnail-input', {
    name: 'preview.png',
    mimeType: 'image/png',
    buffer: Buffer.from(media.thumb, 'base64'),
  });
  await p.waitForSelector('#upload-thumb-preview-img');
  await p.click('#btn-wiz-next');
  await p.fill('#upload-lesson-notes-text', 'Reading material');
  await p.setInputFiles('#upload-lesson-notes-file', {
    name: 'reading.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Lesson 1'),
  });
  const published = await post(p, '/api/courses', '#wiz-final-submit-slot button');
  const { courseId } = await published.json();
  assert(courseId);
  await p.waitForSelector('#courses-grid .yt-video-card');
  const getCourse = async () => (await (await p.request.get(url + '/api/courses/' + courseId)).json()).course;
  const lesson = await getCourse();
  assert(
    lesson.videoUrl.startsWith('/uploads/') &&
      lesson.thumbnail.startsWith('/uploads/') &&
      lesson.notes.includes('reading.txt')
  );
  assert(
    (await p.request.get(url + lesson.videoUrl)).ok() && (await p.request.get(url + lesson.thumbnail)).ok()
  );
  pass();
  step('search, price filters, notes update and share link');
  await p.fill('#marketplace-search', 'unmatched');
  await p.locator('#courses-grid .yt-video-card').waitFor({ state: 'hidden' });
  await p.click('#clear-search');
  await p.waitForSelector('#courses-grid .yt-video-card');
  await p.click('[data-price-filter=paid]');
  await p.waitForSelector('#courses-grid .yt-video-card', { state: 'hidden' });
  await p.click('[data-price-filter=free]');
  await p.click('#courses-grid .yt-video-card');
  await p.click('[data-tab=notes]');
  await p.fill('#classroom-live-notes-text', 'Reading material 2');
  await post(p, '/notes', '#btn-save-classroom-notes', 'PATCH');
  assert((await getCourse()).notes.includes('Reading material 2'));
  await p.goto(url + '/?video=' + courseId, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#view-classroom.active-view video');
  pass();
  step('owner menu, editor and playlist creation');
  await p.click('#brand-logo');
  await p.click('#courses-grid .js-video-dots-btn');
  await p.click('#courses-grid .js-edit-video-opt');
  await p.waitForSelector('#owner-edit-video-form');
  await p.click('#cancel-edit-video-btn');
  await p.click('#courses-grid .js-video-dots-btn');
  await p.click('#courses-grid .js-menu-add-playlist');
  await p.fill('#new-playlist-title-input', 'Review after class');
  await post(p, '/items', '#form-create-new-playlist button[type=submit]');
  await p.click('#close-playlist-picker');
  await profile(p);
  await p.click('[data-profile-tab=playlists]');
  await p.click('.js-open-playlist-card');
  await p.waitForSelector('.js-play-playlist-item');
  pass();
  step('profile, address, notification preferences and themes');
  await p.click('[data-profile-tab=settings]');
  await p.fill('#settings-address-input', 'Local test address');
  await post(p, '/api/user/address', '#form-settings-account button[type=submit]');
  await p.click('[data-section=profile]');
  await p.fill('#settings-bio-input', 'Peer educator');
  await post(p, '/api/user/profile', '#btn-save-settings-profile');
  await p.click('[data-section=privacy]');
  await p.waitForSelector('#pref-privacy-activity');
  await p.click('[data-section=notifications]');
  await p.waitForSelector('#pref-notif-email');
  const settings = await (await p.request.get(url + '/api/user/preferences')).json();
  assert.equal(await p.isChecked('#pref-notif-email'), settings.preferences.emailNotifications);
  await p.click('#pref-notif-email');
  await post(p, '/api/user/preferences', '#btn-save-notif-prefs', 'PUT');
  await p.click('[data-section=appearance]');
  await post(p, '/api/user/preferences', '[data-theme="midnight"].theme-choice-btn', 'PUT');
  assert.equal(await p.locator('html').getAttribute('data-theme'), 'midnight');
  pass();
  step('second user, following, bookmarks, likes, comments and download history');
  const other = await newPage();
  await register(other, 2, randomUUID());
  await other.click('#courses-grid .yt-video-card');
  await post(other, '/follow', '#btn-watch-follow');
  await post(other, '/api/user/saved-items/' + courseId, '#btn-watch-save');
  await post(other, '/engage', '#btn-watch-like');
  await other.click('#btn-watch-dislike');
  await other.fill('#watch-comment-input', 'Interesting example');
  await other.click('#watch-comment-form button[type=submit]');
  await other.getByText('Interesting example', { exact: true }).waitFor();
  assert(await other.evaluate(() => !!localStorage.getItem('crditeach_video_comments_v1')));
  const downloaded = other.waitForEvent('download');
  await post(other, '/api/user/downloads', '#btn-watch-download');
  assert((await downloaded).suggestedFilename().length > 0);
  await other.click('#btn-watch-report');
  await other.waitForSelector('#active-report-form');
  await other.click('#cancel-report-btn');
  await profile(other);
  await other.click('[data-profile-tab=saved]');
  await other.waitForSelector('.js-open-saved-video');
  await other.click('[data-profile-tab=downloads]');
  await other.waitForSelector('#profile-tab-content-mount a[download]');
  await other.close();
  pass();
  step('media device preview, live broadcast, pause, resume and recording');
  await p.click('#brand-logo');
  await p.click('#btn-upload-action');
  await p.click('#btn-go-live');
  await p.waitForFunction(() => document.querySelector('#live-studio-setup-video')?.srcObject?.active);
  await p.fill('#live-title', 'Test broadcast');
  await p.fill('#live-category', 'Development');
  await p.fill('#live-desc', 'Session details');
  await p.fill('#live-stream-tags', 'developer');
  await post(p, '/api/courses', '#go-live-form button[type=submit]');
  await p.waitForSelector('#host-live-status-badge');
  await post(p, '/live-status', '#btn-live-toggle-pause');
  await p.waitForSelector('#host-paused-overlay');
  await post(p, '/live-status', '#btn-live-overlay-resume');
  await p.waitForTimeout(1200);
  p.once('dialog', (dialog) => dialog.accept());
  await post(p, '/end-live', '#btn-classroom-end-live');
  await p.waitForSelector('#host-live-status-badge', { state: 'hidden' });
  pass();
  step('console and local network health');
  assert.equal(errors.length, 0);
  assert.equal(bad.length, 0);
  pass();
  console.log('Distinct local API requests', api.size, 'assets and documents', assets.size);
} catch (e) {
  console.error(
    'Failed at',
    stage,
    e.name,
    e.stack
      ?.split('\n')
      .filter((s) => s.includes('browser.mjs:'))
      .at(-1)
  );
  process.exitCode = 1;
} finally {
  console.log(
    'Page/console errors',
    errors.length,
    'unsuccessful local responses',
    bad.map(([code, path]) => [code, path.split('/').slice(0, 3).join('/')]).slice(0, 8)
  );
  await browser?.close();
  await server.close();
}
