const params = new URLSearchParams(location.search);
const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id'];
const newCampaign = Object.fromEntries(keys.flatMap(key => {
  const value = params.get(key)?.trim().slice(0, 100);
  if (!value || !/^[\p{L}\p{M}\p{N} _./:+-]+$/u.test(value) || /\d(?:[ ().+-]*\d){9}/.test(value)) return [];
  return [[key, value]];
}));
let previousCampaign = {};
try {
  previousCampaign = JSON.parse(sessionStorage.getItem('landing_campaign') || '{}');
  if (Object.keys(newCampaign).length) sessionStorage.setItem('landing_campaign', JSON.stringify(newCampaign));
} catch {
  // Attribution still works on this page when browser storage is unavailable.
}
export const utm = Object.keys(newCampaign).length ? newCampaign : previousCampaign;
export const apiOrigin = globalThis.LANDING_API_ORIGIN ?? null;

for (const link of document.querySelectorAll('[data-product-link]')) {
  const url = new URL(link.href);
  for (const key of keys) {
    if (utm?.[key]) url.searchParams.set(key, utm[key]);
  }
  link.href = url.href;
}

let settingsPromise;
export function getSiteSettings() {
  if (apiOrigin === null) return Promise.resolve(null);
  settingsPromise ??= fetch(apiOrigin + '/api/site-settings', { signal: AbortSignal.timeout(8000) })
    .then(response => response.ok ? response.json() : null)
    .catch(() => null);
  return settingsPromise;
}
const contactLinks = [...document.querySelectorAll('[data-contact-phone]')];
const privacyLinks = [...document.querySelectorAll('[data-privacy-link]')];
if (contactLinks.length || privacyLinks.length) {
  getSiteSettings().then(settings => {
    if (settings?.privacyUrl) {
      for (const link of privacyLinks) link.href = settings.privacyUrl;
    }
    if (!settings?.contactPhone) return;
    for (const contact of contactLinks) {
      contact.href = 'tel:' + settings.contactPhone.replace(/[^+\d]/g, '');
      contact.textContent = settings.contactPhone;
      contact.hidden = false;
    }
  });
}
