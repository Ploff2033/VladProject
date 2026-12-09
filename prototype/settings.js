const endpoint = '/api/admin/settings/telegram';
const form = document.querySelector('#telegram-form');
const token = document.querySelector('#telegram-token');
const chat = document.querySelector('#telegram-chat');
const statsChat = document.querySelector('#telegram-stats-chat');
const enabled = document.querySelector('#telegram-enabled');
const save = document.querySelector('#telegram-save');
const test = document.querySelector('#telegram-test');
const note = document.querySelector('#telegram-token-note');
const message = document.querySelector('#telegram-message');
const delivery = document.querySelector('#telegram-delivery');
let saved;
let busy = false;

function showMessage(text, error = false) {
  message.textContent = text;
  message.dataset.error = String(error);
}

function updateButtons() {
  save.disabled = busy || !saved;
  test.disabled = save.disabled || !saved.tokenSaved || !saved.chatId ||
    Boolean(token.value) || chat.value !== saved.chatId || statsChat.value !== saved.statsChatId ||
    enabled.checked !== saved.enabled;
}

function render(settings) {
  saved = settings;
  token.value = '';
  chat.value = settings.chatId;
  statsChat.value = settings.statsChatId;
  enabled.checked = settings.enabled;
  note.textContent = settings.tokenSaved
    ? 'Токен сохранён. Заполните поле, только если хотите заменить его.'
    : 'Токен выдаёт BotFather.';
  delivery.textContent = 'Ожидают отправки: ' + settings.pending + '. Не доставлено: ' + settings.failed + '.';
  delivery.hidden = !settings.chatId;
}

async function send(path, data) {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || 'Не удалось сохранить настройки.');
  return result;
}

async function run(action, successMessage) {
  if (busy) return;
  busy = true;
  updateButtons();
  showMessage('Подождите…');
  try {
    await action();
    showMessage(successMessage);
  } catch (error) {
    showMessage(error.message || 'Попробуйте ещё раз.', true);
  } finally {
    busy = false;
    updateButtons();
  }
}

form.addEventListener('input', updateButtons);
form.addEventListener('submit', event => {
  event.preventDefault();
  if (save.disabled) return;
  run(async () => {
    render(await send(endpoint, {
      botToken: token.value, chatId: chat.value, statsChatId: statsChat.value, enabled: enabled.checked,
    }));
  }, 'Настройки сохранены.');
});

test.addEventListener('click', () => {
  run(() => send(endpoint + '/test', {}), 'Тестовое сообщение отправлено.');
});

run(async () => {
  const response = await fetch(endpoint);
  if (!response.ok) throw new Error('Не удалось загрузить настройки Telegram.');
  render(await response.json());
}, '');
