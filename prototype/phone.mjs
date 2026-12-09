const phoneDigits = value => value.replace(/\D/g, '');

export function normalizePhone(value) {
  if (typeof value !== 'string' || value.length > 32) return null;
  const text = value.trim();
  if (!/^\+?[\d\s()-]+$/.test(text)) return null;
  const digits = phoneDigits(text);
  if (digits.length === 10 && !text.startsWith('+')) return '+7' + digits;
  if (digits.length === 11 && (digits.startsWith('7') || (!text.startsWith('+') && digits.startsWith('8')))) {
    return '+7' + digits.slice(1);
  }
  return null;
}

function formatPhone(digits) {
  if (!digits) return '';
  let value = '+7 (' + digits.slice(0, 3);
  if (digits.length > 3) value += ') ' + digits.slice(3, 6);
  if (digits.length > 6) value += '-' + digits.slice(6, 8);
  if (digits.length > 8) value += '-' + digits.slice(8, 10);
  return value;
}

export function bindPhoneMask(input) {
  input.addEventListener('input', () => {
    const raw = input.value;
    if (/^\s*\+(?!7)\d/.test(raw)) {
      input.value = '';
      return;
    }
    const caret = input.selectionStart ?? raw.length;
    let prefix = raw.trimStart().startsWith('+7') ? 1 : 0;
    const digits = phoneDigits(raw);
    if (digits.length - prefix > 10 && /^[78]/.test(digits.slice(prefix))) prefix++;
    const value = formatPhone(digits.slice(prefix, prefix + 10));
    if (raw === value) return;

    input.value = value;
    if (!value || caret === raw.length) return;
    const before = Math.max(0, phoneDigits(raw.slice(0, caret)).length - prefix);
    const positions = Array.from(value.matchAll(/\d/g), match => match.index);
    const target = before ? (positions[before] ?? value.length - 1) + 1 : 4;
    input.setSelectionRange(target, target);
  });

  input.addEventListener('beforeinput', event => {
    const { inputType } = event;
    const caret = input.selectionStart;
    if (!event.cancelable || caret === null || caret !== input.selectionEnd || !input.value) return;
    if (inputType === 'insertText') {
      if (normalizePhone(input.value) && caret < input.value.length) event.preventDefault();
      return;
    }
    if (inputType !== 'deleteContentBackward' && inputType !== 'deleteContentForward') return;
    const backward = inputType === 'deleteContentBackward';
    const position = backward ? caret - 1 : caret;
    if (position < 4) {
      event.preventDefault();
      input.setSelectionRange(4, 4);
      return;
    }
    if (position >= input.value.length || /\d/.test(input.value[position])) return;

    const digits = phoneDigits(input.value.slice(4));
    const before = phoneDigits(input.value.slice(4, caret)).length;
    const index = backward ? before - 1 : before;
    if (index < 0 || index >= digits.length) return;
    event.preventDefault();
    input.value = formatPhone(digits.slice(0, index) + digits.slice(index + 1));
    const positions = Array.from(input.value.matchAll(/\d/g), match => match.index);
    const target = index ? (positions[index] ?? input.value.length - 1) + 1 : 4;
    input.setSelectionRange(target, target);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
