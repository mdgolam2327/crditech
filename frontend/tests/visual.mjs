import { chromium } from 'playwright-core';

import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { testServer, project } from './server.mjs';
const root = path.resolve(project, 'test-results');
const target = process.argv[2] || 'react';
const server = await testServer(target);
const url = server.url;
const out = path.join(root, 'shots', target);
const widths = [375, 390, 768, 1024, 1366, 1440, 1920];
let chrome;
const errors = new Set(),
  issues = new Set();
const log = (name, ...args) => console.log(name, ...args);
fs.mkdirSync(out, { recursive: true });
const pw = randomUUID();
try {
  chrome = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: [
      '--disable-background-networking',
      '--no-default-browser-check',
      '--force-color-profile=srgb',
      '--disable-gpu',
    ],
  });
  let shots = 0;
  async function page() {
    const p = await chrome.newPage({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
      permissions: [],
    });
    await p.route('**/*', (r) =>
      r
        .request()
        .url()
        .startsWith(url + '/')
        ? r.continue()
        : r.abort()
    );
    p.on('pageerror', (e) => errors.add(e.name));
    p.on('console', (m) => {
      if (['error', 'warning'].includes(m.type()) && !m.text().includes('net::ERR_FAILED'))
        issues.add(m.type());
    });
    p.setDefaultTimeout(3500);
    return p;
  }
  async function load(p, route = '') {
    await p.goto(url + '/' + route, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('#upload-wizard-stepper', { state: 'attached' });
    await p.addStyleTag({
      content:
        '#toast-container{visibility:hidden!important} * {caret-color:transparent!important;scroll-behavior:auto!important}',
    });
    await p.evaluate(() => document.fonts.ready);
    await wait(170);
  }
  async function shot(p, name) {
    await p.mouse.move(1, 895);
    await wait(320);
    for (const width of widths) {
      await p.setViewportSize({ width, height: 900 });
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.screenshot({
        path: path.join(out, name + '-' + width + '.png'),
        animations: 'disabled',
        timeout: 8000,
      });
      shots++;
    }
    await p.setViewportSize({ width: 1440, height: 900 });
    log(name, shots);
  }
  const click = async (p, selector) => {
    await p.locator(selector).first().click();
    await wait(95);
  };
  const press = async (p) => {
    await p.keyboard.press('Escape');
    await wait(90);
  };
  const guest = await page();
  await load(guest);
  await shot(guest, 'home');
  await click(guest, '#btn-header-login');
  await shot(guest, 'login');
  await click(guest, '#link-to-register');
  await shot(guest, 'register');
  await guest.locator('#reg-name').fill('A');
  await guest
    .locator('#auth-register-form')
    .evaluate((f) => f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  await shot(guest, 'validation');
  await press(guest);
  await click(guest, '#wallet-widget');
  await shot(guest, 'wallet');
  await press(guest);
  await click(guest, '#nav-sponsors');
  await shot(guest, 'sponsors');
  await click(guest, '#brand-logo');
  await click(guest, '#banner-close');
  await wait(360);
  await shot(guest, 'collapsed');
  await click(guest, '#btn-upload-action');
  await shot(guest, 'create');
  await click(guest, '#btn-upload-video');
  await shot(guest, 'upload1');
  await guest.fill('#upload-video-title', 'Introduction to TypeScript');
  await click(guest, '#btn-wiz-next');
  await shot(guest, 'upload2');
  await guest.fill('#upload-video-category', 'Development');
  await click(guest, '#btn-wiz-next');
  await shot(guest, 'upload3');
  await click(guest, '#close-upload-video-modal');
  await click(guest, '#btn-upload-action');
  await click(guest, '#btn-go-live');
  await wait(260);
  await shot(guest, 'live-setup');
  await click(guest, '#close-go-live-modal');
  const user = await page();
  async function signUp(p, num) {
    const res = await p.request.post(url + '/api/auth/register', {
      data: {
        fullName: 'Test Learner ' + num,
        email: 'learner' + num + '@example.test',
        phone: '900000000' + num,
        password: pw,
      },
    });
    assert(res.ok(), 'register ' + res.status());
  }
  await signUp(user, 1);
  const lesson = {
    id: 'lesson-one',
    title: 'Introduction to TypeScript',
    category: 'Development',
    categoryName: 'Development',
    desc: 'Learning together',
    notes: 'Course notes',
    pricingModel: 'free',
    duration: '03:14',
  };
  const res = await user.request.post(url + '/api/courses', { data: lesson });
  assert(res.ok(), 'course ' + res.status());
  await load(guest);
  await shot(guest, 'feed');
  await guest.fill('#marketplace-search', 'unmatched');
  await wait(380);
  await shot(guest, 'search');
  await click(guest, '#clear-search');
  await wait(240);
  await click(guest, '.js-video-dots-btn');
  await shot(guest, 'video-menu');
  await click(guest, '#brand-logo');
  await click(guest, '.yt-channel-name');
  await shot(guest, 'public-channel');
  await click(guest, '#brand-logo');
  await click(guest, '.yt-video-card');
  await shot(guest, 'classroom');
  for (const tab of ['notes', 'overview']) {
    await click(guest, '[data-tab="' + tab + '"]');
    await shot(guest, tab);
  }
  await click(guest, '#btn-watch-report');
  await shot(guest, 'report');
  await press(guest);
  await load(user);
  await click(user, '#btn-open-profile');
  await shot(user, 'user-menu');
  await click(user, '#dropdown-view-profile');
  await shot(user, 'profile');
  for (const tab of ['saved', 'downloads', 'playlists', 'settings']) {
    await click(user, '[data-profile-tab="' + tab + '"]');
    await shot(user, tab);
  }
  for (const section of [
    'profile',
    'privacy',
    'notifications',
    'saved',
    'downloads',
    'playlists',
    'appearance',
    'help',
    'signout',
  ]) {
    await click(user, '[data-section="' + section + '"]');
    await shot(user, 'settings-' + section);
  }
  await load(user, '?video=lesson-one');
  await wait(320);
  await shot(user, 'shared-video');
  await click(user, '#brand-logo');
  await click(user, '.yt-video-card');
  await click(user, '[data-tab="notes"]');
  await shot(user, 'owner-notes');
  await click(user, '#brand-logo');
  await click(user, '.js-video-dots-btn');
  await shot(user, 'owner-actions');
  await click(user, '.js-menu-add-playlist');
  await shot(user, 'add-playlist');
  log('captured', shots);
  assert.equal(errors.size, 0);
  assert.equal(issues.size, 0);
} catch (e) {
  console.log(
    'STOP',
    e.name,
    e.stack
      .split('\n')
      .filter((s) => s.includes('visual.mjs:'))
      .at(-1)
  );
  process.exitCode = 1;
} finally {
  console.log('page errors', Array.from(errors), 'console', Array.from(issues).slice(0, 12));
  if (chrome) await chrome.close();
  await server.close();
}
