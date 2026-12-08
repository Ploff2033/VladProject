import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAdmin } from './admin.mjs';
import { openStorage, PLACEMENTS } from './storage.mjs';
import { createTelegramDelivery } from './telegram.mjs';
import { assetTypes, configScript, htmlFor, httpsOrigin, robots, sitemap } from './public-pages.mjs';
import { questions } from './quiz-questions.mjs';
import { readSocialLinks } from './social-links.mjs';

const port = Number(process.env.PORT ?? 4173);
const host = process.env.HOST ?? '127.0.0.1';
const publicOrigin = httpsOrigin(process.env.SITE_PUBLIC_URL, 'SITE_PUBLIC_URL');
const publicUrl = publicOrigin ? new URL(publicOrigin) : null;
const formOrigin = httpsOrigin(process.env.SITE_FORM_ORIGIN, 'SITE_FORM_ORIGIN');
const indexOrigin = formOrigin ? '' : publicOrigin;
const socialLinks = readSocialLinks(process.env);
const adminToken = process.env.SITE_ADMIN_TOKEN ?? '';
const contactPhone = process.env.SITE_CONTACT_PHONE ?? '';
const privacyUrl = process.env.SITE_PRIVACY_URL ?? '';
const consentUrl = process.env.SITE_CONSENT_URL ?? '';
const consentVersion = process.env.SITE_CONSENT_VERSION ?? 'local-demo-v1';
const dbPath = resolve(process.env.SITE_DB_PATH || fileURLToPath(new URL('../.data/landing.sqlite', import.meta.url)));
const local = host === '127.0.0.1' || host === '::1';

if ((!local || publicUrl || formOrigin) && (!publicUrl || publicUrl.protocol !== 'https:' ||
  adminToken.length < 24 || !contactPhone || !privacyUrl || !consentUrl ||
  consentVersion === 'local-demo-v1')) {
  throw new Error('Для сетевого размещения задайте HTTPS URL сайта, ключ администратора от 24 знаков, телефон и утверждённые документы с версией согласия.');
}

for (const url of [privacyUrl, consentUrl]) {
  if (url && (!url.startsWith('https://') || !new URL(url).hostname)) {
    throw new Error('Ссылки на политику и согласие должны начинаться с https://.');
  }
}

process.umask(0o077);
mkdirSync(dirname(dbPath), { recursive: true, mode: 0o700 });
const storage = openStorage(dbPath);
const telegram = createTelegramDelivery(storage, publicUrl);
const admin = createAdmin({ storage, telegram, adminToken, dbPath, json, requestJson });
const root = new URL('./', import.meta.url);
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const staticFiles = new Map([
  ['/data', ['data.html', 'text/html; charset=utf-8']],
  ['/admin', ['metrics.html', 'text/html; charset=utf-8']],
  ['/admin/metrics.css', ['metrics.css', 'text/css; charset=utf-8']],
  ['/admin/metrics.js', ['metrics.js', 'text/javascript; charset=utf-8']],
  ['/admin/settings.js', ['settings.js', 'text/javascript; charset=utf-8']],
  ...[...assetTypes].map(([path, type]) => [path, [path.slice(1), type]]),
]);
const formPaths = new Set(['/api/site-settings', '/api/visit', '/api/cta', '/api/lead']);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(data));
}

async function requestJson(request, origin, crossOrigin) {
  if ((request.headers.origin && request.headers.origin !== origin) ||
      (request.headers['sec-fetch-site'] === 'cross-site' && !crossOrigin)) {
    throw new HttpError(403, 'Запрос с другого сайта.');
  }
  if (request.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    throw new HttpError(415, 'Ожидается JSON.');
  }
  let contents = '';
  request.setEncoding('utf8');
  for await (const chunk of request) {
    contents += chunk;
    if (Buffer.byteLength(contents) > 8192) {
      request.resume();
      throw new HttpError(413, 'Превышен размер запроса.');
    }
  }
  try {
    const body = JSON.parse(contents);
    if (body && typeof body === 'object' && !Array.isArray(body)) return body;
  } catch {
    // The same response covers malformed JSON and JSON with the wrong shape.
  }
  throw new HttpError(400, 'Не удалось прочитать данные.');
}

function getVisit(request, response, body, crossOrigin) {
  const funnel = body.funnel === 'general' ? 'general' : 'mortgage';
  const sessionCookie = funnel + '_visit';
  const cookie = (request.headers.cookie ?? '').split(';')
    .map(value => value.trim()).find(value => value.startsWith(sessionCookie + '='));
  const previous = crossOrigin ? body.visitId : cookie?.slice(sessionCookie.length + 1);
  const visit = storage.visit(typeof previous === 'string' && uuid.test(previous) ? previous : null, body.utm, funnel);
  if (!crossOrigin) {
    const secure = publicUrl ? '; Secure' : '';
    response.setHeader('Set-Cookie', sessionCookie + '=' + visit + '; Path=/; Max-Age=1800; HttpOnly; SameSite=Lax' + secure);
  }
  return visit;
}

function normalizePhone(value) {
  if (typeof value !== 'string' || value.length > 24 || !/^[+\d\s()-]+$/.test(value)) return null;
  const digits = value.replace(/\D/g, '');
  if (digits.length === 10) return '+7' + digits;
  if (digits.length === 11 && /^[78]/.test(digits)) return '+7' + digits.slice(1);
  return null;
}

function sendStatic(response, method, content, type) {
  response.setHeader('Content-Type', type);
  response.setHeader('Content-Length', Buffer.byteLength(content));
  if (type === 'image/webp') response.setHeader('Cache-Control', 'public, max-age=3600');
  response.end(method === 'HEAD' ? undefined : content);
}

async function route(request, response, url) {
  const path = url.pathname.replace(/\/$/, '') || '/';
  const method = request.method;
  const isFormPath = formPaths.has(path);
  const crossOrigin = Boolean(formOrigin && request.headers.origin === formOrigin && isFormPath);
  if (isFormPath) response.setHeader('Vary', 'Origin');
  if (crossOrigin) response.setHeader('Access-Control-Allow-Origin', formOrigin);
  if (method === 'OPTIONS' && isFormPath) {
    if (!crossOrigin) return json(response, 403, { message: 'Запрос с другого сайта.' });
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    response.setHeader('Access-Control-Max-Age', '600');
    response.writeHead(204).end();
    return;
  }
  const adminApi = path.startsWith('/api/admin/');
  if (path === '/admin' || path.startsWith('/admin/') || adminApi) {
    if (!admin.allows(request)) {
      response.setHeader('WWW-Authenticate', 'Basic realm="Mortgage admin", charset="UTF-8"');
      return json(response, 401, { message: 'Войдите как администратор.' });
    }
    if (adminApi) return admin.routeApi(request, response, path, url);
  }
  if (method === 'GET' || method === 'HEAD') {
    if (path === '/api/site-settings') {
      return json(response, 200, { contactPhone, privacyUrl, consentUrl });
    }
    const page = htmlFor(path === '/index.html' ? '/' : path, indexOrigin, socialLinks);
    if (page) return sendStatic(response, method, page, 'text/html; charset=utf-8');
    if (path === '/site-config.js') return sendStatic(response, method, configScript(''), 'text/javascript; charset=utf-8');
    if (path === '/robots.txt') return sendStatic(response, method, robots(indexOrigin), 'text/plain; charset=utf-8');
    if (path === '/sitemap.xml') return sendStatic(response, method, sitemap(indexOrigin), 'application/xml; charset=utf-8');
    const file = staticFiles.get(path);
    if (file) {
      const [filename, type] = file;
      return sendStatic(response, method, readFileSync(new URL(filename, root)), type);
    }
  }

  if (method === 'POST' && ['/api/visit', '/api/cta', '/api/lead'].includes(path)) {
    const body = await requestJson(request, crossOrigin ? formOrigin : url.origin, crossOrigin);
    if (path === '/api/visit') {
      const visitId = getVisit(request, response, body, crossOrigin);
      return json(response, 200, { ok: true, visitId });
    }
    if (path === '/api/cta') {
      if (!PLACEMENTS.includes(body.placement)) return json(response, 400, { message: 'Неизвестная кнопка.' });
      const visitId = getVisit(request, response, body, crossOrigin);
      storage.click(visitId, body.placement);
      return json(response, 200, { ok: true, visitId });
    }
    if (body.website) return json(response, 422, { message: 'Не удалось принять заявку.' });
    const phone = normalizePhone(body.phone);
    if (!phone) return json(response, 422, { field: 'phone', message: 'Укажите телефон в формате +7 (999) 123-45-67.' });
    if (body.consent !== true) return json(response, 422, { field: 'consent', message: 'Подтвердите согласие на обработку данных.' });
    if (typeof body.id !== 'string' || !uuid.test(body.id)) {
      return json(response, 400, { message: 'Обновите страницу и повторите отправку.' });
    }
    if (storage.hasLead(body.id)) return json(response, 200, { ok: true });
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
    let quiz = {};
    if (body.quiz !== undefined) {
      if (!body.quiz || typeof body.quiz !== 'object' || questions.some(({ key, options }) =>
        typeof body.quiz[key] !== 'string' || !Object.hasOwn(options, body.quiz[key]))) {
        return json(response, 422, { message: 'Проверьте ответы на вопросы.' });
      }
      quiz = Object.fromEntries(questions.map(({ key }) => [key, body.quiz[key]]));
    }
    const visitId = getVisit(request, response, body, crossOrigin);
    const created = storage.lead({ id: body.id, visitId, phone, name, consentVersion, quiz });
    json(response, created ? 201 : 200, { ok: true });
    if (created) telegram.run();
    return;
  }

  return json(response, 404, { message: 'Страница не найдена.' });
}

const server = createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'same-origin');
  response.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  const allowedHosts = publicUrl ? [publicUrl.host] : ['127.0.0.1', 'localhost', '[::1]']
    .map(value => server.address()?.port === 80 ? value : value + ':' + server.address()?.port);
  if (!allowedHosts.includes(request.headers.host)) {
    return json(response, 400, { message: 'Неизвестный адрес сайта.' });
  }
  try {
    const origin = publicUrl?.origin ?? 'http://' + request.headers.host;
    if (!request.url?.startsWith('/') || request.url.startsWith('//')) throw new HttpError(400, 'Некорректный адрес.');
    await route(request, response, new URL(origin + request.url));
  } catch (error) {
    if (error instanceof HttpError) return json(response, error.status, { message: error.message });
    console.error(error.message);
    return json(response, 500, { message: 'Не удалось обработать запрос. Попробуйте ещё раз.' });
  }
});

server.listen(port, host, () => {
  const localHost = host.includes(':') ? '[' + host + ']' : host;
  console.log('Лендинг: http://' + localHost + ':' + server.address().port + '/');
  console.log('Админка: http://' + localHost + ':' + server.address().port + '/admin');
  if (admin.passwordFile) console.log('Логин admin. Пароль в файле ' + admin.passwordFile);
  telegram.run();
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(async () => {
    await telegram.stop();
    storage.close();
  }));
}
