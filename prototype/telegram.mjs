const RETRY_DELAYS = [10_000, 30_000, 120_000, 300_000];

export async function sendTelegramMessage({ botToken, chatId }, text) {
  try {
    const response = await fetch('https://api.telegram.org/bot' + botToken + '/sendMessage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true } }),
      redirect: 'error',
      signal: AbortSignal.timeout(6000),
    });
    const result = await response.json().catch(() => null);
    if (response.ok && result?.ok === true) return { ok: true };
    const status = result?.error_code ?? response.status;
    const retrySeconds = Number(result?.parameters?.retry_after);
    return {
      ok: false,
      temporary: status === 429 || status >= 500 || (response.ok && !result),
      retryDelay: status === 429 && Number.isFinite(retrySeconds) ? retrySeconds * 1000 : 0,
    };
  } catch {
    return { ok: false, temporary: true, retryDelay: 0 };
  }
}

export function createTelegramDelivery(storage, publicUrl) {
  let running;
  let stopped = false;
  const adminLink = publicUrl ? '\n' + new URL('/admin', publicUrl) : '';

  async function deliverPending() {
    while (!stopped) {
      const settings = storage.telegramSettings();
      if (!settings.enabled) return;
      const delivery = storage.claimTelegramDelivery(settings.chatId);
      if (!delivery) return;
      const text = 'Новая заявка на сайте «Ипотека и право».\nНомер заявки: ' + delivery.leadId.slice(0, 8) +
        '\nКонтакты доступны в админке.' + adminLink;
      const result = await sendTelegramMessage(settings, text);
      const delay = RETRY_DELAYS[delivery.attempts - 1];
      const nextAttempt = result.temporary && delay ? Date.now() + Math.max(delay, result.retryDelay) : null;
      storage.settleTelegramDelivery(delivery, result.ok ? Date.now() : null, nextAttempt);
    }
  }

  function run() {
    if (stopped || running) return;
    running = deliverPending()
      .catch(() => console.error('Не удалось обработать очередь уведомлений Telegram.'))
      .finally(() => { running = undefined; });
  }

  const timer = setInterval(run, 3000);
  timer.unref();
  return {
    run,
    async stop() {
      stopped = true;
      clearInterval(timer);
      await running;
    },
  };
}
