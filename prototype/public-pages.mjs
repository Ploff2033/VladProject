import { readFileSync } from 'node:fs';
import { practiceHtml, practicePages } from './practice-pages.mjs';
import { requestDialog, requestForm } from './request-form.mjs';
import { operatorDetails, siteFooter, siteHeader } from './site-chrome.mjs';

const root = new URL('./', import.meta.url);
export const productPath = '/bankrotstvo-fizicheskih-lic';
const indexablePaths = [...practicePages.keys(), productPath];
export const paths = [...indexablePaths, '/data'];
export const assetTypes = new Map([
  ...['styles.css'].map(name => ['/' + name, 'text/css; charset=utf-8']),
  ...['app.js', 'common.js', 'phone.mjs', 'quiz.js', 'quiz-questions.mjs'].map(name => ['/' + name, 'text/javascript; charset=utf-8']),
  ...['team-hero', 'team-hero-small', 'mortgage-hero', 'mortgage-hero-small', 'team-portrait-one', 'team-portrait-two', 'team-faq']
    .map(name => ['/assets/' + name + '.webp', 'image/webp']),
  ['/assets/godyaev-logo.svg', 'image/svg+xml'],
]);

export function httpsOrigin(value, name) {
  if (!value) return '';
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' ||
      url.search || url.hash) throw new Error(name + ' должен быть HTTPS-адресом без пути, параметров и логина.');
  return url.origin;
}
export function htmlFor(path, publicUrl = '', socialLinks = [], contactPhone = '') {
  if (path === '/data') {
    return readFileSync(new URL('data.html', root), 'utf8')
      .replace('<!-- operator-details -->', () => operatorDetails)
      .replace('<!-- site-footer -->', () => siteFooter({ socialLinks }));
  }
  const page = practicePages.get(path);
  if (page) return practiceHtml(page, path, { publicUrl, socialLinks, contactPhone });
  if (path === productPath) {
    const meta = publicUrl
      ? `<link rel="canonical" href="${publicUrl + path}"><meta property="og:url" content="${publicUrl + path}"><meta property="og:image" content="${publicUrl}/assets/mortgage-hero.webp">`
      : '<meta name="robots" content="noindex, nofollow">';
    return readFileSync(new URL('index.html', root), 'utf8')
      .replace('<!-- search-metadata -->', meta)
      .replace('<!-- request-form -->', requestForm())
      .replace('<!-- request-dialog -->', requestDialog())
      .replace('<!-- site-header -->', () => siteHeader({ socialLinks, mortgage: true }))
      .replace('<!-- site-footer -->', () => siteFooter({ socialLinks, mortgage: true }));
  }
  return null;
}
export function configScript(apiOrigin) {
  return `globalThis.LANDING_API_ORIGIN = ${JSON.stringify(apiOrigin)};\n`;
}
export function sitemap(publicUrl) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    (publicUrl ? indexablePaths.map(path => `<url><loc>${publicUrl + path}</loc></url>`).join('') : '') + '</urlset>\n';
}
export function robots(publicUrl) {
  return publicUrl
    ? 'User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\nSitemap: ' + publicUrl + '/sitemap.xml\n'
    : 'User-agent: *\nDisallow: /\n';
}
