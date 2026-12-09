const networks = [
  ['SITE_TELEGRAM_URL', 'Telegram', '<path fill="currentColor" d="M21 3.2 2.8 10.1c-1.2.5-1.2 1.2-.2 1.5l4.7 1.5 1.8 5.4c.2.6.1.8.8.8.5 0 .7-.2 1-.5l2.4-2.3 4.9 3.6c.9.5 1.5.2 1.7-.8l3.1-14.6c.3-1.3-.5-2-2-1.5ZM8.1 12.8l10.7-6.7c.5-.3 1-.1.6.2l-8.8 8-.4 3.8-2.1-5.3Z"/>'],
  ['SITE_WHATSAPP_URL', 'WhatsApp', '<path d="M20.9 11.6a8.9 8.9 0 0 1-13.2 7.8L3 20.7l1.2-4.5a8.9 8.9 0 1 1 16.7-4.6Z" fill="none" stroke="currentColor" stroke-width="1.7"/><path fill="currentColor" d="M9 7.1c-.4 0-.8.2-1 .5-.4.5-.8 1.1-.7 2 .1 1.4 1.2 3 2.3 4 1.2 1.1 3.3 2.1 4.7 2 .9-.1 1.6-.6 1.8-1.2.2-.5.2-.9-.1-1l-2-.9c-.3-.1-.5 0-.7.2l-.7.7c-.2.2-.4.1-.7 0-.8-.4-1.8-1.3-2.2-2.1-.2-.3-.2-.5 0-.7l.5-.6c.2-.2.2-.4.1-.7l-.8-1.8c-.1-.3-.2-.4-.5-.4Z"/>'],
  ['SITE_YOUTUBE_URL', 'YouTube', '<path fill="currentColor" fill-rule="evenodd" d="M21.5 6.2C21 4.9 19.8 4.5 12 4.5S3 4.9 2.5 6.2a17.5 17.5 0 0 0 0 11.6C3 19.1 4.2 19.5 12 19.5s9-.4 9.5-1.7a17.5 17.5 0 0 0 0-11.6ZM10 8.7l5.5 3.3-5.5 3.3V8.7Z"/>'],
  ['SITE_MAX_URL', 'MAX', ''],
];

export function readSocialLinks(env) {
  return networks.map(([key, label, icon]) => {
    const value = env[key]?.trim();
    if (!value) return { label, icon };
    const url = URL.parse(value);
    if (!url || url.protocol !== 'https:' || !url.hostname || url.username || url.password) {
      throw new Error(key + ' должен содержать публичную HTTPS-ссылку.');
    }
    return { label, icon, url: url.href };
  });
}

export function socialNavigation(links, { showLabels = false } = {}) {
  if (!links.length) return '';
  const items = links.map(({ label, url, icon }) => {
    const mark = icon
      ? `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${icon}</svg>`
      : '<span class="social-wordmark" aria-hidden="true">MAX</span>';
    const content = `<span class="social-mark">${mark}</span>${showLabels ? `<span>${label}</span>` : ''}`;
    if (!url) {
      return `<span class="social-placeholder" role="link" aria-disabled="true" aria-label="${label}" title="Ссылка появится позже">${content}</span>`;
    }
    const href = url.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
    return `<a href="${href}" target="_blank" rel="noopener noreferrer" aria-label="${label}" title="${label}">${content}</a>`;
  });
  return `<nav class="social-links" aria-label="Соцсети и мессенджеры">${items.join('')}</nav>`;
}
