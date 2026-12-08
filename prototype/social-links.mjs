const networks = [
  ['SITE_TELEGRAM_URL', 'Telegram'],
  ['SITE_WHATSAPP_URL', 'WhatsApp'],
  ['SITE_YOUTUBE_URL', 'YouTube'],
  ['SITE_MAX_URL', 'MAX'],
];

export function readSocialLinks(env) {
  return networks.map(([key, label]) => {
    const value = env[key]?.trim();
    if (!value) return { label };
    const url = URL.parse(value);
    if (!url || url.protocol !== 'https:' || !url.hostname || url.username || url.password) {
      throw new Error(key + ' должен содержать публичную HTTPS-ссылку.');
    }
    return { label, url: url.href };
  });
}

export function socialNavigation(links) {
  if (!links.length) return '';
  const items = links.map(({ label, url }) => {
    if (!url) {
      return `<span class="social-placeholder" role="link" aria-disabled="true" title="Ссылка появится позже">${label}</span>`;
    }
    const href = url.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
    return `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });
  return `<nav class="social-links" aria-label="Соцсети и мессенджеры">${items.join('')}</nav>`;
}
