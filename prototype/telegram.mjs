import { randomUUID } from 'node:crypto';
import { telegramConsentVersion } from './consent.mjs';

const RETRY_DELAYS = [10_000, 30_000, 120_000, 300_000];
const OFFSET_LIFETIME = 6 * 86_400_000;
const statsPeriods = new Map([
  ['1', [1, 'за последние 24 часа']],
  ['7', [7, 'за последние 7 дней']],
  ['30', [30, 'за последние 30 дней']],
  ['all', [0, 'за всё время']],
]);
const help = 'Отчёт по сайту: /stats (7 дней), /stats 1, /stats 30 или /stats all.';
const numberFormat = new Intl.NumberFormat('ru-RU');
const percentFormat = new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 1 });

async function telegramRequest(botToken, method, params, timeoutMs = 6000, abortSignal) {
  try {
    const timeout = AbortSignal.timeout(timeoutMs);
    const response = await fetch('https://api.telegram.org/bot' + botToken + '/' + method, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      redirect: 'error',
      signal: abortSignal ? AbortSignal.any([abortSignal, timeout]) : timeout,
    });
    const result = await response.json().catch(() => null);
    if (response.ok && result?.ok === true) return { ok: true, data: result.result };
    const status = result?.error_code ?? response.status;
    const retrySeconds = Number(result?.parameters?.retry_after);
    return {
      ok: false,
      status,
      temporary: status === 429 || status >= 500 || (response.ok && !result),
      retryDelay: status === 429 && Number.isFinite(retrySeconds) ? retrySeconds * 1000 : 0,
    };
  } catch {
    return { ok: false, temporary: true, retryDelay: 0 };
  }
}

export function sendTelegramMessage({ botToken, chatId }, text, protectContent = false) {
  return telegramRequest(botToken, 'sendMessage', {
    chat_id: chatId, text, protect_content: protectContent, link_preview_options: { is_disabled: true },
  });
}

function statsRecipient({ statsChatId, chatId }) {
  return statsChatId || (/^[1-9]\d*$/.test(chatId) ? chatId : '');
}

function conversion({ visits, converted }) {
  return visits ? percentFormat.format(converted / visits) : '—';
}

function statsMessage(text, storage) {
  if (typeof text !== 'string') return null;
  const [command, period = '7', extra] = text.trim().split(/\s+/);
  if (/^\/(?:start|help)(?:@\w+)?$/i.test(command)) return help;
  if (!/^\/stats(?:@\w+)?$/i.test(command)) return null;
  const selection = statsPeriods.get(period.toLowerCase());
  if (!selection || extra) return help;
  const [days, label] = selection;
  const { total, general, mortgage } = storage.metricsSummary(days);
  const brief = (name, row) => name + ' — визиты ' + numberFormat.format(row.visits) +
    ', заявки ' + numberFormat.format(row.leads.total) + ', конверсия ' + conversion(row);
  return [
    'Статистика сайта ' + label,
    '',
    'Визиты: ' + numberFormat.format(total.visits),
    'Заявки: ' + numberFormat.format(total.leads.total),
    'Конверсия в заявку: ' + conversion(total),
    'Подходящие дела: ' + numberFormat.format(total.leads.eligible) + ' из ' +
      numberFormat.format(total.leads.evaluated) + ' оценённых',
    '',
    brief('Общая воронка', general),
    brief('Ипотека', mortgage),
  ].join('\n');
}

export function createTelegramDelivery(storage, publicUrl) {
  let running;
  let polling;
  let pollAbort;
  let pollBackoff;
  let stopped = false;
  const pollOwner = randomUUID();
  const adminLink = publicUrl ? '\n' + new URL('/admin', publicUrl) : '';

  async function deliverPending() {
    while (!stopped) {
      const settings = storage.telegramSettings();
      if (!settings.enabled) return;
      const delivery = storage.claimTelegramDelivery(settings.chatId);
      if (!delivery) return;
      const contact = /^[1-9]\d*$/.test(settings.chatId)
        ? storage.telegramLeadContact(delivery.leadId, telegramConsentVersion)
        : undefined;
      const title = 'Новая заявка на сайте «Годяевы».\n';
      const details = contact
        ? 'Имя: ' + (contact.name.replace(/\s+/g, ' ').trim() || 'не указано') + '\nТелефон: ' + contact.phone
        : 'Подробности доступны в админке.';
      const result = await sendTelegramMessage(settings, title + details + adminLink, Boolean(contact));
      const delay = RETRY_DELAYS[delivery.attempts - 1];
      const nextAttempt = result.temporary && delay ? Date.now() + Math.max(delay, result.retryDelay) : null;
      storage.settleTelegramDelivery(delivery, result.ok ? Date.now() : null, nextAttempt);
    }
  }

  async function pollCommands(settings, recipient) {
    const { botToken } = settings;
    const botId = botToken.split(':', 1)[0];
    const now = Date.now();
    const cursor = storage.claimTelegramPoll(botId, pollOwner, now + 65_000, now);
    if (!cursor) return;

    pollAbort = new AbortController();
    const isCurrent = () => {
      const current = storage.telegramSettings();
      return !stopped && current.enabled && current.botToken === botToken && statsRecipient(current) === recipient;
    };
    try {
      const offset = now - cursor.updatedAt < OFFSET_LIFETIME ? cursor.offset : 0;
      const updates = await telegramRequest(botToken, 'getUpdates', {
        offset, timeout: 15, limit: 5, allowed_updates: ['message'],
      }, 20_000, pollAbort.signal);
      if (!isCurrent()) return;
      if (!updates.ok) {
        const delay = updates.temporary ? 5_000 : 60_000;
        pollBackoff = { botToken, until: Date.now() + Math.max(delay, updates.retryDelay ?? 0) };
        return;
      }

      for (const update of updates.data ?? []) {
        if (!isCurrent()) return;
        if (!Number.isSafeInteger(update.update_id) || update.update_id < offset) continue;
        const message = update.message;
        if (message?.chat?.type === 'private' && String(message.chat.id) === recipient && !message.from?.is_bot) {
          const text = statsMessage(message.text, storage);
          if (text) {
            const result = await sendTelegramMessage({ botToken, chatId: recipient }, text);
            if (result.temporary) {
              pollBackoff = { botToken, until: Date.now() + Math.max(5_000, result.retryDelay ?? 0) };
              return;
            }
          }
        }
        storage.advanceTelegramPoll(botId, pollOwner, update.update_id + 1);
      }
    } finally {
      pollAbort = undefined;
      storage.releaseTelegramPoll(botId, pollOwner);
    }
  }

  function run() {
    if (stopped) return;
    if (!running) {
      running = deliverPending()
        .catch(() => console.error('Не удалось обработать очередь уведомлений Telegram.'))
        .finally(() => { running = undefined; });
    }
    if (polling) return;
    const settings = storage.telegramSettings();
    const recipient = statsRecipient(settings);
    if (!settings.enabled || !settings.botToken || !recipient) return;
    if (pollBackoff?.botToken === settings.botToken && Date.now() < pollBackoff.until) return;
    polling = pollCommands(settings, recipient)
      .catch(() => console.error('Не удалось обработать команды Telegram.'))
      .finally(() => { polling = undefined; });
  }

  const timer = setInterval(run, 3000);
  timer.unref();
  return {
    run,
    async stop() {
      stopped = true;
      clearInterval(timer);
      pollAbort?.abort();
      await Promise.all([running, polling]);
    },
  };
}
