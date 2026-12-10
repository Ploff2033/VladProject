import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as delay } from 'node:timers/promises';
import { telegramConsentVersion } from '../prototype/consent.mjs';

const project = new URL('../', import.meta.url);

test('Vercel build creates separate pages and keeps previews in demo mode', () => {
  const dist = mkdtempSync(join(tmpdir(), 'landing-dist-'));
  const env = {
    ...process.env, LANDING_BUILD_DIR: dist, VERCEL_ENV: 'preview',
    SITE_PUBLIC_URL: 'https://practice.example', LANDING_API_ORIGIN: 'https://intake.example',
    SITE_TELEGRAM_URL: '', SITE_WHATSAPP_URL: '', SITE_YOUTUBE_URL: '', SITE_MAX_URL: '',
  };
  execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: project, env });
  const read = path => readFileSync(join(dist, path), 'utf8');
  assert.match(read('index.html'), /220 000 ₽/);
  assert.match(read('index.html'), /href="\/bankrotstvo-fizicheskih-lic"/);
  assert.match(read('index.html'), /id="quiz-panel"/);
  assert.match(read('index.html'), /id="mortgage"/);
  for (const id of ['specialists', 'pricing', 'faq', 'contacts']) {
    assert.match(read('index.html'), new RegExp('href="#' + id + '"'));
    assert.match(read('index.html'), new RegExp('id="' + id + '"'));
  }
  const homepage = read('index.html');
  assert.match(homepage, /<summary>Что подготовить для разбора ипотеки\?<\/summary>/);
  assert.match(homepage, /<summary>Что рассказать о прошлых сделках с имуществом\?<\/summary>/);
  assert.match(homepage, /src="\/assets\/team-faq\.webp"/);
  assert.doesNotMatch(homepage, /Материалы для первого разбора/);
  assert.ok(statSync(join(dist, 'assets/team-faq.webp')).size > 0);
  assert.ok(!readdirSync(dist).includes('privacy.html'));
  const mortgage = read('bankrotstvo-fizicheskih-lic.html');
  assert.match(homepage, /src="\/assets\/team-hero\.webp"/);
  assert.match(mortgage, /src="\/assets\/mortgage-hero\.webp"/);
  assert.match(mortgage, /\/assets\/mortgage-hero-small\.webp 600w/);
  assert.ok(statSync(join(dist, 'assets/mortgage-hero.webp')).size > 0);
  assert.ok(statSync(join(dist, 'assets/mortgage-hero-small.webp')).size > 0);
  assert.match(mortgage, /с отсрочкой оплаты/);
  assert.match(mortgage, /id="lead-form"[^>]*novalidate>/);
  assert.doesNotMatch(mortgage, /id="quiz-panel"/);
  for (const html of [homepage, mortgage, read('about.html')]) {
    assert.match(html, /<dialog[^>]+id="request-dialog"/);
    assert.match(html, /header-action[^>]+data-cta="header"/);
    assert.match(html, /class="menu-toggle"[^>]+aria-controls="site-navigation"[^>]+aria-expanded="false"/);
    assert.match(html, /<dialog class="mobile-menu" id="site-navigation"/);
    assert.match(html, /id="phone"[^>]+inputmode="numeric"[^>]+required/);
    assert.match(html, /<input type="checkbox" name="consent" id="consent" required/);
    assert.match(html, /href="\/data#consent" data-consent-link/);
    assert.equal(html.match(/<a data-privacy-link hidden\b/g)?.length, 2);
    assert.doesNotMatch(html, /href="\/privacy"/);
    assert.equal(html.match(/id="lead-form"/g)?.length, 1);
  }
  const consent = read('data.html');
  assert.match(consent, /id="consent"/);
  assert.match(consent, /<h1>Согласие на обработку персональных данных<\/h1>/);
  assert.match(consent, /Срок действия и отзыв/);
  for (const html of [homepage, mortgage, consent]) {
    assert.match(html, /ИП Годяев Владислав Сергеевич.*ИНН 632142473837.*ОГРНИП 321508100004932/);
  }
  assert.doesNotMatch(consent, /Проект для согласования/);
  assert.match(consent, /передать через Telegram Bot API указанные в заявке имя и телефон/);
  assert.doesNotMatch(read('data.html'), /href="\/privacy"/);
  for (const page of ['about', 'price', 'articles', 'cases', 'faq', 'contacts', 'articles/ipoteka']) {
    assert.match(read(page + '.html'), /<h1>/);
  }
  assert.match(read('site-config.js'), / = null;/);
  assert.match(read('robots.txt'), /Disallow: \//);
  assert.equal(readdirSync(dist).includes('metrics.html'), false);
  assert.equal(homepage.match(/class="social-placeholder" role="link" aria-disabled="true"/g)?.length, 12);

  execFileSync(process.execPath, ['scripts/build.mjs'], {
    cwd: project,
    env: {
      ...env, VERCEL_ENV: 'production',
      SITE_TELEGRAM_URL: 'https://t.me/practice_example?from=site&view=1',
      SITE_WHATSAPP_URL: 'https://example.test/whatsapp',
      SITE_YOUTUBE_URL: 'https://example.test/youtube',
      SITE_MAX_URL: 'https://example.test/max',
      SITE_VK_URL: 'https://example.test/vk',
    },
  });
  assert.match(read('site-config.js'), /https:\/\/intake.example/);
  assert.match(read('sitemap.xml'), /https:\/\/practice.example\/bankrotstvo-fizicheskih-lic/);
  assert.doesNotMatch(read('sitemap.xml'), /\/privacy/);
  assert.doesNotMatch(read('index.html'), /name="robots"/);
  for (const page of ['index.html', 'bankrotstvo-fizicheskih-lic.html', 'articles/ipoteka.html']) {
    const html = read(page);
    const matches = html.match(/href="https:\/\/t\.me\/practice_example\?from=site&amp;view=1"/g);
    assert.equal(matches?.length, 3, page);
    assert.doesNotMatch(html, /class="social-placeholder"/);
    for (const section of ['header', 'footer']) {
      const markup = html.match(new RegExp('<' + section + '\\b[\\s\\S]*?<\\/' + section + '>'))?.[0] ?? '';
      const socials = markup.match(/class="social-links"[^>]*>(.*?)<\/nav>/s)?.[1] ?? '';
      assert.deepEqual([...socials.matchAll(/<a [^>]+aria-label="([^"]+)"/g)].map(([, label]) => label), ['Telegram', 'WhatsApp', 'YouTube', 'MAX']);
      assert.equal(socials.match(/class="social-mark"/g)?.length, 4);
      assert.equal(socials.match(/<svg /g)?.length, 3);
    }
  }
});

function start(t, directory, configuration = {}, nodeArguments = []) {
  const server = spawn(process.execPath, [...nodeArguments, 'prototype/server.mjs'], {
    cwd: project,
    env: { ...process.env, PORT: '0', HOST: '127.0.0.1',
      SITE_PUBLIC_URL: '', SITE_FORM_ORIGIN: '', SITE_ADMIN_TOKEN: '', SITE_PRIVACY_URL: '',
      SITE_CONSENT_URL: '', SITE_DB_PATH: join(directory, 'leads.sqlite'), ...configuration },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  t.after(async () => {
    if (server.exitCode !== null || server.signalCode !== null) return;
    const close = once(server, 'exit');
    server.kill();
    await close;
  });
  return new Promise((resolve, reject) => {
    let output = '';
    let errors = '';
    server.stderr.on('data', chunk => errors += chunk);
    server.stdout.on('data', chunk => {
      output += chunk;
      const match = /127\.0\.0\.1:(\d+)\//.exec(output);
      if (match) resolve(Number(match[1]));
    });
    server.once('error', reject);
    server.once('exit', status => reject(new Error('Server exited: ' + status + ' ' + errors)));
  });
}

function call(port, path, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const req = request({ hostname: '127.0.0.1', port, path, method, headers: {
      ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
      ...headers
    } }, response => {
      let text = '';
      response.setEncoding('utf8');
      response.on('data', chunk => text += chunk);
      response.on('end', () => resolve({
        status: response.statusCode, headers: response.headers,
        data: response.headers['content-type']?.startsWith('application/json') ? JSON.parse(text) : text,
      }));
    });
    req.on('error', reject);
    req.end(payload);
  });
}

function adminHeaders(token) {
  return { authorization: 'Basic ' + Buffer.from('admin:' + token).toString('base64') };
}

const quiz = { debt: 'from700', overdue: 'short', property: 'mortgage', income: 'yes', region: 'mo' };
const testPhone = '0000000000';
const campaign = { utm_source: 'direct', utm_campaign: 'ipoteka' };
test('existing SQLite records survive and the local lead flow uses the new page', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'landing-local-'));
  const db = new DatabaseSync(join(directory, 'leads.sqlite'));
  const visit = randomUUID();
  const oldLead = randomUUID();
  db.exec(`CREATE TABLE visits (id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, last_seen_at INTEGER NOT NULL, utm TEXT NOT NULL);
    CREATE TABLE leads (id TEXT PRIMARY KEY, visit_id TEXT NOT NULL REFERENCES visits(id), created_at INTEGER NOT NULL,
      phone TEXT NOT NULL, name TEXT NOT NULL, consent_version TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new');`);
  db.prepare('INSERT INTO visits VALUES (?, ?, ?, ?)').run(visit, Date.now(), Date.now(), '{}');
  db.prepare('INSERT INTO leads VALUES (?, ?, ?, ?, ?, ?, ?)').run(oldLead, visit, Date.now(), '+70000000000', 'Тест', 'test', 'eligible');
  db.close();

  const port = await start(t, directory);
  assert.equal((await call(port, '/privacy')).status, 404);
  assert.match((await call(port, '/')).data, /id="quiz-panel"/);
  assert.doesNotMatch((await call(port, '/bankrotstvo-fizicheskih-lic/')).data, /id="quiz-panel"/);
  assert.match((await call(port, '/site-config.js')).data, / = "";/);
  assert.equal((await call(port, '/quiz-questions.mjs')).status, 200);
  const started = await call(port, '/api/visit', { method: 'POST', body: { utm: campaign, funnel: 'general' } });
  assert.ok(started.headers['set-cookie']?.[0]);
  const headers = { cookie: started.headers['set-cookie'][0].split(';')[0] };
  assert.match(headers.cookie, /^general_visit=/);
  const id = randomUUID();
  const body = { id, phone: testPhone, consent: true, quiz, funnel: 'general' };
  assert.equal((await call(port, '/api/lead', { method: 'POST', headers, body })).status, 201);
  assert.equal((await call(port, '/api/lead', { method: 'POST', headers, body })).status, 200);
  assert.equal((await call(port, '/metrics')).status, 404);
  assert.equal((await call(port, '/api/metrics')).status, 404);
  for (const path of ['/admin', '/admin/metrics.js', '/api/admin/metrics', '/api/admin/settings/telegram']) {
    assert.equal((await call(port, path)).status, 401);
  }
  const passwordFile = join(directory, 'leads.sqlite.admin-password');
  assert.equal(statSync(passwordFile).mode & 0o777, 0o600);
  const admin = adminHeaders(readFileSync(passwordFile, 'utf8').trim());
  assert.match((await call(port, '/admin', { headers: admin })).data, /Настройки Telegram/);
  assert.equal((await call(port, '/admin/settings.js', { headers: admin })).status, 200);
  const report = (await call(port, '/api/admin/metrics', { headers: admin })).data;
  const direct = { id: randomUUID(), phone: testPhone, consent: true, funnel: 'mortgage' };
  assert.equal((await call(port, '/api/lead', { method: 'POST', headers, body: direct })).status, 201);
  assert.equal(report.leads.total, 2);
  assert.deepEqual(report.recentLeads.find(item => item.id === oldLead).quiz, {});
  assert.deepEqual(report.recentLeads.find(item => item.id === id).quiz, quiz);
  assert.deepEqual(report.recentLeads.find(item => item.id === id).utm, campaign);
  const generalReport = (await call(port, '/api/admin/metrics?funnel=general', { headers: admin })).data;
  assert.equal(generalReport.leads.total, 1);
  assert.equal(generalReport.visits, 1);
  const mortgageReport = (await call(port, '/api/admin/metrics?funnel=mortgage', { headers: admin })).data;
  assert.equal(mortgageReport.leads.total, 2);
  assert.equal(mortgageReport.visits, 2);
  assert.deepEqual(mortgageReport.recentLeads.find(item => item.id === direct.id).quiz, {});
});

test('Vercel can send directly to the configured API origin', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'landing-cors-'));
  const frontend = 'https://practice.example';
  const token = 'development-test-token-for-http';
  const port = await start(t, directory, {
    SITE_PUBLIC_URL: 'https://intake.example', SITE_FORM_ORIGIN: frontend,
    SITE_ADMIN_TOKEN: token, SITE_CONTACT_PHONE: '+70000000000',
    SITE_PRIVACY_URL: 'https://practice.example/privacy',
    SITE_CONSENT_URL: 'https://practice.example/consent', SITE_CONSENT_VERSION: 'test-v1'
  });
  const headers = { host: 'intake.example', origin: frontend, 'sec-fetch-site': 'cross-site' };
  const settings = await call(port, '/api/site-settings', { headers });
  assert.equal(settings.data.privacyUrl, 'https://practice.example/privacy');
  assert.equal(settings.data.consentUrl, 'https://practice.example/consent');
  const options = await call(port, '/api/lead', { method: 'OPTIONS', headers });
  assert.equal(options.status, 204);
  assert.equal(options.headers['access-control-allow-origin'], frontend);
  const visit = await call(port, '/api/visit', { method: 'POST', headers, body: { utm: campaign } });
  assert.equal(visit.status, 200);
  assert.equal(visit.headers['set-cookie'], undefined);
  const id = randomUUID();
  const body = { id, phone: testPhone, consent: true, quiz, visitId: visit.data.visitId };
  const send = (payload, h = headers) => call(port, '/api/lead', { method: 'POST', headers: h, body: payload });
  assert.equal((await send({ ...body, phone: '+7 (999) 123-45-6' })).data.field, 'phone');
  assert.equal((await send({ ...body, phone: '+7 (999) 123-45-6x' })).data.field, 'phone');
  assert.equal((await send(body, {...headers, origin:'https://stranger.example'})).status, 403);
  assert.equal((await send({ ...body, quiz: { ...quiz, region: 'invalid' } })).status, 422);
  assert.equal((await send({ ...body, consent: false })).status, 422);
  assert.equal((await call(port, '/api/cta', { method: 'POST', headers, body: { placement: 'quiz-start', visitId: body.visitId } })).status, 200);
  assert.equal((await call(port, '/api/cta', { method: 'POST', headers, body: { placement: 'quiz-complete', visitId: body.visitId } })).status, 200);
  assert.equal((await send(body)).status, 201);
  assert.equal((await send(body)).status, 200);
  assert.equal((await call(port, '/api/admin/metrics', { headers })).status, 401);
  const admin = { host: 'intake.example', ...adminHeaders(token) };
  const report = await call(port, '/api/admin/metrics', { headers: admin });
  assert.equal(report.headers['access-control-allow-origin'], undefined);
  assert.equal(report.data.visits, 1);
  assert.equal(report.data.clicked, 0);
  assert.equal(report.data.converted, 1);
  assert.equal(report.data.leads.total, 1);
  assert.deepEqual(report.data.recentLeads[0].quiz, quiz);
  assert.deepEqual(report.data.recentLeads[0].utm, campaign);
  const status = await call(port, '/api/admin/lead-status', { method: 'POST', headers: admin, body: { id, status: 'eligible' } });
  assert.equal(status.status, 200);
  assert.equal((await call(port, '/api/admin/metrics', { headers: admin })).data.leads.eligible, 1);
});

test('Telegram sends contacts only to a private chat with the current consent', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'landing-telegram-'));
  const log = join(directory, 'messages.jsonl');
  const mock = join(directory, 'mock.mjs');
  const botToken = '123456789:mock_bot_token_aaaaaaaaaaaaaaaaa';
  writeFileSync(log, '');
  writeFileSync(mock, `
    import { appendFileSync } from 'node:fs';
    globalThis.fetch = async (url, options) => {
      const base = 'https://api.telegram.org/bot' + process.env.TEST_BOT_TOKEN;
      if (url === base + '/getUpdates') return Response.json({ ok: true, result: [] });
      if (url !== base + '/sendMessage') throw new Error('Unexpected request');
      const body = JSON.parse(options.body);
      appendFileSync(process.env.TEST_TELEGRAM_LOG, JSON.stringify(body) + '\\n');
      return Response.json({ ok: true });
    };
  `);
  const port = await start(t, directory, {
    TEST_TELEGRAM_LOG: log, TEST_BOT_TOKEN: botToken, SITE_CONSENT_VERSION: telegramConsentVersion,
  }, ['--import', mock]);
  const headers = adminHeaders(readFileSync(join(directory, 'leads.sqlite.admin-password'), 'utf8').trim());
  const path = '/api/admin/settings/telegram';
  const chatId = '-1001234567890';
  const body = { botToken, chatId, enabled: true };
  assert.equal((await call(port, path, { method: 'POST', body })).status, 401);
  assert.equal((await call(port, path, { method: 'POST', headers: { ...headers, origin: 'https://other.example' }, body })).status, 403);
  assert.equal((await call(port, path, { method: 'POST', headers, body: { ...body, botToken: '' } })).status, 422);
  const saved = await call(port, path, { method: 'POST', headers, body });
  assert.deepEqual(saved.data, { tokenSaved: true, chatId, statsChatId: '', enabled: true, pending: 0, failed: 0 });
  assert.doesNotMatch(JSON.stringify((await call(port, path, { headers })).data), /mock_bot_token/);
  assert.doesNotMatch(JSON.stringify((await call(port, '/api/site-settings')).data), /mock_bot_token/);
  assert.equal((await call(port, path + '/test', { method: 'POST', headers, body: {} })).status, 200);
  const lead = { id: randomUUID(), phone: testPhone, name: 'Тестовое имя', consent: true, consentVersion: telegramConsentVersion, quiz };
  const submit = payload => call(port, '/api/lead', { method: 'POST', body: payload });
  assert.equal((await submit({ ...lead, consentVersion: undefined })).status, 422);
  assert.equal((await submit(lead)).status, 201);
  assert.equal((await submit(lead)).status, 200);
  const messages = () => readFileSync(log, 'utf8').trim().split('\n').map(line => JSON.parse(line));
  for (let attempt = 0; attempt < 30 && messages().length < 2; attempt++) await delay(50);
  assert.equal((await call(port, path, { method: 'POST', headers, body: { botToken: '', chatId, enabled: false } })).data.tokenSaved, true);
  assert.equal((await submit({ ...lead, id: randomUUID() })).status, 201);
  assert.equal(messages().length, 2);
  assert.equal(messages()[1].chat_id, chatId);
  assert.match(messages()[1].text, /Новая заявка/);
  assert.ok(!messages()[1].text.includes(lead.id.slice(0, 8)));
  assert.doesNotMatch(messages()[1].text, /Тестовое имя|0000000000|from700/);
  const privateChatId = '123456789';
  assert.equal((await call(port, path, { method: 'POST', headers, body: { ...body, chatId: privateChatId } })).status, 200);
  const db = new DatabaseSync(join(directory, 'leads.sqlite'));
  db.prepare(`INSERT INTO leads (id, visit_id, created_at, phone, name, consent_version)
    SELECT ?, visit_id, ?, phone, 'Имя из старой заявки', 'local-demo-v1' FROM leads WHERE id = ?`)
    .run(randomUUID(), Date.now(), lead.id);
  assert.equal((await submit({ ...lead, id: randomUUID() })).status, 201);
  for (let attempt = 0; attempt < 30 && messages().length < 4; attempt++) await delay(50);
  const privateMessages = messages().filter(message => message.chat_id === privateChatId);
  assert.equal(privateMessages.length, 2);
  const contacts = privateMessages.find(message => message.protect_content);
  assert.equal(contacts?.text, 'Новая заявка на сайте «Годяевы».\nИмя: Тестовое имя\nТелефон: +7' + testPhone);
  assert.doesNotMatch(privateMessages.find(message => !message.protect_content).text, /Имя из старой заявки|0000000000|from700/);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM telegram_outbox WHERE sent_at IS NOT NULL').get().count, 3);
  db.close();
});

test('Telegram stats only answer the configured private chat and advance the update cursor', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'landing-telegram-stats-'));
  const log = join(directory, 'messages.jsonl');
  const mock = join(directory, 'mock.mjs');
  const botToken = '123456789:mock_bot_token_aaaaaaaaaaaaaaaaa';
  writeFileSync(log, '');
  writeFileSync(mock, `
    import { appendFileSync } from 'node:fs';
    const privateChat = { type: 'private', id: 1234567 };
    const updates = [
      { update_id: 100, message: { chat: { type: 'supergroup', id: -200 }, text: '/stats' } },
      { update_id: 101, message: { chat: { type: 'private', id: 7654321 }, text: '/stats' } },
      { update_id: 102, message: { chat: privateChat, text: '/stats 30' } },
      { update_id: 103, message: { chat: privateChat, text: '/stats all' } },
      { update_id: 104, message: { chat: privateChat, text: 'Привет' } },
    ];
    globalThis.fetch = async (url, options) => {
      const base = 'https://api.telegram.org/bot' + process.env.TEST_BOT_TOKEN;
      const body = JSON.parse(options.body);
      if (url === base + '/getUpdates') {
        return Response.json({ ok: true, result: updates.filter(update => update.update_id >= body.offset) });
      }
      if (url !== base + '/sendMessage') throw new Error('Unexpected request');
      appendFileSync(process.env.TEST_TELEGRAM_LOG, JSON.stringify(body) + '\\n');
      return Response.json({ ok: true });
    };
  `);
  const port = await start(t, directory, { TEST_TELEGRAM_LOG: log, TEST_BOT_TOKEN: botToken }, ['--import', mock]);
  const database = join(directory, 'leads.sqlite');
  const headers = adminHeaders(readFileSync(database + '.admin-password', 'utf8').trim());
  for (const funnel of ['general', 'mortgage']) {
    const body = { id: randomUUID(), phone: testPhone, name: 'Тестовое имя', consent: true, funnel };
    assert.equal((await call(port, '/api/lead', { method: 'POST', body })).status, 201);
  }
  const path = '/api/admin/settings/telegram';
  const body = { botToken, chatId: '-200', statsChatId: '1234567', enabled: true };
  assert.equal((await call(port, path, {
    method: 'POST', headers, body: { ...body, statsChatId: '-200' },
  })).status, 422);
  const response = await call(port, path, { method: 'POST', headers, body });
  assert.equal(response.status, 200);
  assert.equal(response.data.statsChatId, '1234567');

  const db = new DatabaseSync(database, { readOnly: true });
  try {
    const position = db.prepare('SELECT next_offset FROM telegram_poll WHERE bot_id = ?');
    for (let attempt = 0; attempt < 30 && position.get('123456789')?.next_offset !== 105; attempt++) await delay(50);
    assert.equal(position.get('123456789')?.next_offset, 105);
    const messages = readFileSync(log, 'utf8').trim().split('\n').map(line => JSON.parse(line));
    assert.equal(messages.length, 2);
    assert.deepEqual(messages.map(message => message.chat_id), ['1234567', '1234567']);
    assert.match(messages[0].text, /за последние 30 дней/);
    assert.match(messages[1].text, /за всё время/);
    for (const { text } of messages) {
      assert.match(text, /Визиты: 2\nЗаявки: 2/);
      assert.match(text, /Общая воронка — визиты 1, заявки 1/);
      assert.match(text, /Ипотека — визиты 1, заявки 1/);
      assert.doesNotMatch(text, /Тестовое имя|0000000000/);
    }
  } finally {
    db.close();
  }
});
