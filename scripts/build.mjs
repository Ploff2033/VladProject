import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assetTypes, configScript, htmlFor, httpsOrigin, paths, robots, sitemap } from '../prototype/public-pages.mjs';
import { readSocialLinks } from '../prototype/social-links.mjs';

const source = fileURLToPath(new URL('../prototype/', import.meta.url));
const output = resolve(process.env.LANDING_BUILD_DIR || 'dist');
const production = !process.env.VERCEL_ENV || process.env.VERCEL_ENV === 'production';
const publicUrl = production ? httpsOrigin(process.env.SITE_PUBLIC_URL, 'SITE_PUBLIC_URL') : '';
const apiOrigin = production ? httpsOrigin(process.env.LANDING_API_ORIGIN, 'LANDING_API_ORIGIN') || null : null;
const socialLinks = readSocialLinks(process.env);
const contactPhone = production ? process.env.SITE_CONTACT_PHONE ?? '' : '';

async function write(path, content) {
  const target = join(output, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, content);
}
for (const path of paths) {
  await write(path === '/' ? 'index.html' : path.slice(1) + '.html', htmlFor(path, publicUrl, socialLinks, contactPhone));
}
for (const path of assetTypes.keys()) {
  const relative = path.slice(1);
  const target = join(output, relative);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(join(source, relative), target);
}
await write('site-config.js', configScript(apiOrigin));
await write('robots.txt', robots(publicUrl));
await write('sitemap.xml', sitemap(publicUrl));
console.log('Готово: ' + paths.length + ' страниц. Режим формы: ' + (apiOrigin ? 'с API' : 'тестовый') + '.');
