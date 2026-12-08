import { apiOrigin, getSiteSettings, utm } from './common.js';
import { setupQuiz } from './quiz.js';

const form = document.querySelector('#lead-form');
const submit = form.querySelector('button[type="submit"]');
const phone = document.querySelector('#phone');
const nameInput = document.querySelector('#name');
const consent = document.querySelector('#consent');
const formError = document.querySelector('#form-error');
const success = document.querySelector('#form-success');
const dialog = document.querySelector('#request-dialog');
const entry = document.querySelector('#request-entry');
const entryHome = entry.parentElement;
const dialogContent = dialog.querySelector('.request-dialog-content');
const demo = apiOrigin === null;
const withQuiz = Boolean(document.querySelector('#quiz-panel'));
const funnel = withQuiz ? 'general' : 'mortgage';
const visitStorageKey = 'landing_api_visit_' + funnel;
let visitId = null;
if (apiOrigin) {
  try {
    visitId = sessionStorage.getItem(visitStorageKey);
    if (!visitId && funnel === 'mortgage') visitId = sessionStorage.getItem('landing_api_visit');
  } catch {}
}

async function post(path, data, keepalive = false) {
  return fetch(apiOrigin + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, utm, funnel, ...(apiOrigin && visitId ? { visitId } : {}) }),
    signal: AbortSignal.timeout(8000),
    keepalive,
  });
}

let trackedVisit;
function ensureVisit() {
  trackedVisit ??= demo ? Promise.resolve() : post('/api/visit', {})
    .then(async response => {
      if (response.ok) {
        visitId = (await response.json()).visitId || null;
        if (apiOrigin && visitId) {
          try { sessionStorage.setItem(visitStorageKey, visitId); } catch {}
        }
      }
    })
    .catch(() => undefined);
  return trackedVisit;
}

if (entryHome !== dialogContent) ensureVisit();

function track(placement) {
  if (demo) return;
  ensureVisit().then(() => post('/api/cta', { placement }, true)).catch(() => undefined);
}

const canOpenDialog = typeof dialog.showModal === 'function';
let opener;
for (const link of document.querySelectorAll('[data-cta]')) {
  if (canOpenDialog) link.setAttribute('aria-haspopup', 'dialog');
  link.addEventListener('click', event => {
    track(link.dataset.cta);
    if (!canOpenDialog || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (dialog.open) return;
    opener = link;
    if (entry.parentElement !== dialogContent) dialogContent.append(entry);
    dialog.showModal();
    dialog.scrollTop = 0;
  });
}

dialog.querySelector('.request-dialog-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  if (entry.parentElement !== entryHome) entryHome.append(entry);
  opener?.focus({ preventScroll: true });
  opener = undefined;
});

function isBackdrop(event) {
  if (event.target !== dialog) return false;
  const { top, bottom, left, right } = dialog.getBoundingClientRect();
  return event.clientY < top || event.clientY > bottom || event.clientX < left || event.clientX > right;
}

let pointerStartedOutside = false;
dialog.addEventListener('pointerdown', event => {
  pointerStartedOutside = isBackdrop(event);
});
dialog.addEventListener('click', event => {
  if (pointerStartedOutside && isBackdrop(event)) dialog.close();
  pointerStartedOutside = false;
});

const answers = withQuiz ? setupQuiz({ form, track }) : undefined;
const consentBlock = document.querySelector('#consent-block');
if (apiOrigin) {
  consentBlock.hidden = true;
  submit.disabled = true;
}
if (demo) {
  document.querySelector('#demo-note').hidden = false;
  consentBlock.hidden = true;
  submit.textContent = 'Проверить отправку';
}
const ready = getSiteSettings().then(settings => {
  if (demo) return false;
  if (settings?.consentUrl) document.querySelector('#consent-link').href = settings.consentUrl;
  const available = Boolean(settings && (!apiOrigin || (settings.privacyUrl && settings.consentUrl)));
  if (apiOrigin) {
    consentBlock.hidden = !available;
    submit.disabled = !available;
    if (!available) {
      formError.textContent = 'Форма временно недоступна. Попробуйте позже.';
      formError.hidden = false;
    }
  }
  return available;
});

function showFieldError(input, message) {
  document.querySelector('#' + input.id + '-error').textContent = message;
  if (message) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}
phone.addEventListener('input', () => showFieldError(phone, ''));
consent.addEventListener('change', () => showFieldError(consent, ''));

function finish(title, message, focus = true) {
  if (title) document.querySelector('#success-title').textContent = title;
  if (message) document.querySelector('#success-message').textContent = message;
  form.reset();
  form.hidden = true;
  success.hidden = false;
  if (focus) success.focus();
}
let attemptId;
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  showFieldError(phone, '');
  showFieldError(consent, '');
  formError.hidden = true;

  const rawPhone = phone.value.trim();
  const digits = rawPhone.replace(/\D/g, '');
  const validPhone = /^[+\d\s()-]+$/.test(rawPhone) &&
    (digits.length === 10 || (digits.length === 11 && /^[78]/.test(digits)));
  if (!validPhone) showFieldError(phone, 'Укажите телефон в формате +7 (999) 123-45-67.');
  if (!demo && !consent.checked) showFieldError(consent, 'Подтвердите согласие на обработку данных.');
  if (!validPhone || (!demo && !consent.checked)) {
    (validPhone ? consent : phone).focus();
    return;
  }
  if (demo) {
    finish(withQuiz ? 'Квиз пройден' : 'Форма проверена', 'Тест завершён. Контакт остался в этой вкладке.');
    return;
  }

  submit.disabled = true;
  submit.textContent = 'Отправляем…';
  const submittedInDialog = dialog.open;
  const stillInView = () => !submittedInDialog || dialog.open;
  try {
    if (!await ready) {
      formError.textContent = 'Форма временно недоступна. Попробуйте позже.';
      formError.hidden = false;
      return;
    }
    await ensureVisit();
    attemptId ??= crypto.randomUUID();
    const response = await post('/api/lead', {
      id: attemptId, phone: rawPhone, name: nameInput.value, consent: true, quiz: answers,
      website: form.elements.website.value,
    });
    const result = await response.json();
    if (!response.ok) {
      if (result.field === 'phone' || result.field === 'consent') {
        const input = result.field === 'phone' ? phone : consent;
        showFieldError(input, result.message);
        if (stillInView()) input.focus();
        return;
      }
      throw new Error(result.message);
    }
    finish(undefined, undefined, stillInView());
  } catch {
    formError.textContent = 'Не удалось отправить заявку. Проверьте соединение и попробуйте ещё раз.';
    formError.hidden = false;
  } finally {
    submit.disabled = false;
    submit.textContent = 'Отправить заявку';
  }
});
