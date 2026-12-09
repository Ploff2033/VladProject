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

const menuToggle = document.querySelector('.menu-toggle');
const mobileMenu = document.querySelector('.mobile-menu');
if (menuToggle && typeof mobileMenu?.showModal === 'function') {
  const header = menuToggle.closest('.site-header');
  const mobile = matchMedia('(max-width: 720px)');
  header.classList.add('has-mobile-menu');
  menuToggle.hidden = false;
  menuToggle.addEventListener('click', () => {
    if (!mobile.matches || mobileMenu.open) return;
    mobileMenu.returnValue = '';
    mobileMenu.showModal();
    mobileMenu.scrollTop = 0;
    menuToggle.setAttribute('aria-expanded', 'true');
  });
  mobileMenu.querySelector('.mobile-menu-close').addEventListener('click', () => mobileMenu.close());
  mobileMenu.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (event.target.closest('a[href]')) mobileMenu.close('link');
  }, true);
  mobileMenu.addEventListener('close', () => {
    if (mobileMenu.open) return;
    menuToggle.setAttribute('aria-expanded', 'false');
    if (mobile.matches && mobileMenu.returnValue !== 'link') menuToggle.focus({ preventScroll: true });
  });
  mobile.addEventListener('change', () => {
    if (!mobile.matches && mobileMenu.open) mobileMenu.close();
  });
}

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
const consentLinks = [...document.querySelectorAll('[data-consent-link]')];
if (contactLinks.length || privacyLinks.length || consentLinks.length) {
  getSiteSettings().then(settings => {
    if (settings?.privacyUrl) {
      for (const link of privacyLinks) {
        link.href = settings.privacyUrl;
        link.hidden = false;
      }
    }
    if (settings?.consentUrl) {
      for (const link of consentLinks) link.href = settings.consentUrl;
    }
    if (!settings?.contactPhone) return;
    for (const contact of contactLinks) {
      contact.href = 'tel:' + settings.contactPhone.replace(/[^+\d]/g, '');
      if (!contact.hasAttribute('data-contact-icon')) contact.textContent = settings.contactPhone;
      contact.hidden = false;
    }
  });
}
