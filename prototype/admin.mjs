import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { LEAD_STATUSES } from './storage.mjs';
import { sendTelegramMessage } from './telegram.mjs';

function localPassword(file) {
  try {
    writeFileSync(file, randomBytes(24).toString('base64url') + '\n', { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  const password = readFileSync(file, 'utf8').trim();
  if (password.length < 24) throw new Error('В файле пароля админки нужен пароль от 24 знаков.');
  return password;
}

function digest(value) {
  return createHash('sha256').update(value).digest();
}

export function createAdmin({ storage, telegram, adminToken, dbPath, json, requestJson }) {
  const passwordFile = adminToken ? null : dbPath + '.admin-password';
  const password = adminToken || localPassword(passwordFile);
  const expected = digest('Basic ' + Buffer.from('admin:' + password).toString('base64'));

  function settingsView() {
    const { botToken, chatId, statsChatId, enabled } = storage.telegramSettings();
    return { tokenSaved: Boolean(botToken), chatId, statsChatId, enabled: Boolean(enabled), ...storage.telegramDeliveryCounts(chatId) };
  }

  function saveSettings(body, response) {
    if (typeof body.botToken !== 'string' || typeof body.chatId !== 'string' || typeof body.enabled !== 'boolean') {
      return json(response, 400, { message: 'Проверьте настройки Telegram.' });
    }
    const suppliedToken = body.botToken.trim();
    const chatId = body.chatId.trim();
    if (suppliedToken && !/^\d{1,20}:[A-Za-z0-9_-]{20,128}$/.test(suppliedToken)) {
      return json(response, 422, { message: 'Проверьте формат токена, выданного BotFather.' });
    }
    if (chatId && !/^(?:-?[1-9]\d{0,19}|@[A-Za-z][A-Za-z0-9_]{4,31})$/.test(chatId)) {
      return json(response, 422, { message: 'Укажите числовой Chat ID или @имя канала.' });
    }
    const previous = storage.telegramSettings();
    if (body.statsChatId !== undefined && typeof body.statsChatId !== 'string') {
      return json(response, 422, { message: 'Укажите Chat ID личного чата для статистики.' });
    }
    const statsChatId = body.statsChatId === undefined ? previous.statsChatId : body.statsChatId.trim();
    if (statsChatId && !/^[1-9]\d{0,19}$/.test(statsChatId)) {
      return json(response, 422, { message: 'Для статистики укажите положительный Chat ID личного чата.' });
    }
    const botToken = suppliedToken || previous.botToken;
    if (body.enabled && (!botToken || !chatId)) {
      return json(response, 422, { message: 'Для уведомлений нужны токен и Chat ID.' });
    }
    storage.saveTelegramSettings({ botToken, chatId, statsChatId, enabled: body.enabled });
    telegram.run();
    return json(response, 200, settingsView());
  }

  async function sendTest(response) {
    const settings = storage.telegramSettings();
    if (!settings.botToken || !settings.chatId) return json(response, 422, { message: 'Сначала сохраните токен и Chat ID.' });
    const result = await sendTelegramMessage(settings, 'Проверка уведомлений сайта «Годяевы».');
    if (!result.ok) {
      const message = result.temporary
        ? 'Telegram временно недоступен. Повторите проверку позже.'
        : 'Telegram отклонил сообщение. Проверьте токен, Chat ID и доступ бота к чату.';
      return json(response, 502, { message });
    }
    return json(response, 200, { ok: true });
  }

  async function routeApi(request, response, path, url) {
    if (request.method === 'GET') {
      if (path === '/api/admin/metrics') {
        const days = Number(url.searchParams.get('days'));
        const funnel = url.searchParams.get('funnel');
        return json(response, 200, storage.metrics(
          [7, 30].includes(days) ? days : 0, ['general', 'mortgage'].includes(funnel) ? funnel : null,
        ));
      }
      if (path === '/api/admin/settings/telegram') return json(response, 200, settingsView());
    }
    if (request.method === 'POST') {
      const body = await requestJson(request, url.origin, false);
      if (path === '/api/admin/lead-status') {
        if (typeof body.id !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.id) || !LEAD_STATUSES.includes(body.status)) {
          return json(response, 400, { message: 'Проверьте заявку и статус.' });
        }
        if (!storage.setStatus(body.id, body.status)) return json(response, 404, { message: 'Заявка не найдена.' });
        return json(response, 200, { ok: true });
      }
      if (path === '/api/admin/settings/telegram') return saveSettings(body, response);
      if (path === '/api/admin/settings/telegram/test') return sendTest(response);
    }
    return json(response, 404, { message: 'Страница не найдена.' });
  }

  return {
    passwordFile,
    allows(request) {
      return timingSafeEqual(digest(request.headers.authorization ?? ''), expected);
    },
    routeApi,
  };
}
