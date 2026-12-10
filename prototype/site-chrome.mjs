import { socialNavigation } from './social-links.mjs';

export const operatorDetails = '<span>ИП Годяев Владислав Сергеевич</span><br>ИНН 632142473837<br>ОГРНИП 321508100004932';

const brand = `<a class="brand" href="/">
  <img class="brand-mark" src="/assets/godyaev-logo.svg" width="138" height="151" alt="">
  <span>Годяевы</span>
</a>`;

const mobileMenuButton = `<button class="menu-toggle" type="button" aria-controls="site-navigation" aria-expanded="false" aria-haspopup="dialog" aria-label="Открыть меню" hidden>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true" focusable="false">
    <path d="M4 6h16M4 12h16M4 18h16"/>
  </svg>
</button>`;

const phoneLink = `<a class="header-phone" data-contact-phone data-contact-icon aria-label="Позвонить" hidden>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path d="m7.5 3.5 3 4.5-2 2c1 2.4 3.1 4.5 5.5 5.5l2-2 4.5 3v2c0 1.1-.9 2-2 2A15.5 15.5 0 0 1 3.5 5.5c0-1.1.9-2 2-2z"/>
  </svg>
</a>`;

const mortgageNavigation = `<a href="#eligibility">Кому подходит</a>
  <a href="#process">Как проходит</a>
  <a href="#faq">Вопросы</a>
  <a href="/#contacts">Общая консультация</a>`;

export function siteHeader({ navigation = mortgageNavigation, requestHref = '#request', label = 'Оставить заявку', socialLinks, mortgage = false }) {
  const action = classes => `<a class="button ${classes}" href="${requestHref}" data-cta="header">${label}</a>`;
  const socials = socialNavigation(socialLinks);

  return `<header class="site-header">
    <div class="page-width header-inner${mortgage ? '' : ' practice-header'}">
      ${brand}
      ${phoneLink}
      ${mobileMenuButton}
      <nav class="site-nav" aria-label="Разделы сайта">${navigation}</nav>
      ${action('button-outline header-action')}
      ${socials}
    </div>
    <dialog class="mobile-menu" id="site-navigation" aria-label="Меню сайта">
      <div class="mobile-menu-top page-width">
        ${brand}
        ${phoneLink}
        <button class="mobile-menu-close" type="button" aria-label="Закрыть меню" autofocus>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true" focusable="false">
            <path d="m6 6 12 12M18 6 6 18"/>
          </svg>
        </button>
      </div>
      <nav class="mobile-menu-nav page-width" aria-label="Разделы сайта">${navigation}</nav>
      <div class="mobile-menu-actions page-width">
        ${socials}
        ${action('button-primary mobile-menu-request')}
      </div>
    </dialog>
  </header>`;
}

export function siteFooter({ socialLinks, onHome = false, mortgage = false }) {
  const home = onHome ? '' : '/';
  const request = mortgage ? '#request' : home + '#contacts';
  return `<footer class="site-footer">
    <div class="page-width footer-inner">
      <div class="footer-contact">
        ${brand}
        <a class="footer-phone" data-contact-phone hidden></a>
        <a class="footer-request" href="${request}" data-cta="footer">${mortgage ? 'Оценить мою ситуацию' : 'Разобрать мою ситуацию'}</a>
      </div>
      <nav class="footer-group" aria-labelledby="footer-navigation">
        <h2 id="footer-navigation">Навигация</h2>
        <a href="${home}#specialists">Специалисты</a>
        <a href="${home}#pricing">Стоимость</a>
        <a href="${home}#cases">Разборы</a>
        <a href="${home}#faq">Частые вопросы</a>
        <a href="${home}#contacts">Контакты</a>
        <a href="/bankrotstvo-fizicheskih-lic" data-product-link>Ипотека</a>
      </nav>
      <div class="footer-group footer-socials">
        <h2>Социальные сети</h2>
        ${socialNavigation(socialLinks, { showLabels: true })}
      </div>
      <nav class="footer-group" aria-labelledby="footer-legal">
        <h2 id="footer-legal">Правовая информация</h2>
        <a data-privacy-link hidden>Политика конфиденциальности</a>
        <a href="/data#consent" data-consent-link>Согласие на обработку данных</a>
        <p class="footer-operator">${operatorDetails}</p>
      </nav>
    </div>
  </footer>`;
}
