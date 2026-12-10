import { requestDialog, requestForm } from './request-form.mjs';
import { siteFooter, siteHeader } from './site-chrome.mjs';

const product = '/bankrotstvo-fizicheskih-lic';
const links = [
  ['#specialists', 'Специалисты'], ['#pricing', 'Стоимость'], ['#faq', 'Вопросы'], ['#contacts', 'Контакты'],
];

function consultationLink({ label = 'Разобрать мою ситуацию', classes = 'button button-primary', onHome = false, placement = 'hero' } = {}) {
  return `<a class="${classes}" href="${onHome ? '' : '/'}#contacts" data-cta="${placement}">${label}</a>`;
}

function mortgageLink(label, classes = '') {
  return `<a class="${classes}" href="${product}" data-product-link>${label}</a>`;
}

function photo() {
  return `<figure class="hero-photo">
    <img src="/assets/team-hero.webp" srcset="/assets/team-hero-small.webp 600w, /assets/team-hero.webp 1200w" sizes="(max-width: 720px) 100vw, 46vw" width="1200" height="1440" alt="Сергей и Владислав Годяевы" fetchpriority="high">
  </figure>`;
}

const team = `<div class="team-portraits">
  <figure><img src="/assets/team-portrait-one.webp" width="620" height="730" alt="" loading="lazy">
    <figcaption><strong>Сергей Годяев</strong><span>Арбитражный управляющий</span></figcaption></figure>
  <figure><img src="/assets/team-portrait-two.webp" width="620" height="730" alt="" loading="lazy">
    <figcaption><strong>Владислав Годяев</strong><span>Юрист, магистр юриспруденции</span></figcaption></figure>
</div>`;
const teamDescription = '<p>Сергей работает с процедурами банкротства с 2011 года. Владислав анализирует долговую ситуацию, обсуждает с клиентом стратегию и ведёт юридическую работу.</p>';
const warning = '<aside class="notice" aria-label="Последствия банкротства"><div class="page-width notice-inner"><p>Банкротство влечет негативные последствия, в том числе ограничения на получение кредита и повторное банкротство в течение пяти лет. Предварительно обратитесь к своему кредитору и в МФЦ.</p></div></aside>';
const guides = [
  {
    slug: 'ipoteka', title: 'Что проверяют по ипотечной квартире',
    question: 'Что подготовить для разбора ипотеки?',
    intro: 'Для оценки пригодятся остаток ипотеки, примерная стоимость квартиры и сведения о просрочке.',
    body: 'Соберите выписку или справку банка об остатке долга, условия кредита и ориентир по стоимости жилья. Уточните, есть ли созаёмщики, другие собственники или уже назначенные торги. С этими сведениями юрист сможет предметно обсудить возможные сценарии и риски.',
    detail: `<h2>Что подготовить к разговору</h2>
      <ul><li>Ипотечный договор, график платежей и свежую справку банка с остатком долга. Если есть просрочка, запишите её сумму и дату первого пропущенного платежа.</li>
      <li>Сведения о собственниках и созаёмщиках. В качестве ориентира по стоимости подойдут недавняя оценка или несколько объявлений о похожих квартирах.</li>
      <li>Письма банка, документы из суда или уведомления о торгах, если они уже поступали. Запишите даты ближайших событий.</li></ul>
      <h2>Что обсудить на консультации</h2>
      <p>Попросите разобрать возможные сценарии для квартиры, расходы на каждом этапе и условия оплаты услуг юриста. Если важна оплата после начала работы, посмотрите <a href="${product}">как мы оцениваем возможность отсрочки гонорара при ипотеке</a>.</p>`,
  },
  {
    slug: 'summa-dolga', title: 'Как оценить, имеет ли смысл банкротство',
    question: 'С чего начать оценку долгов?',
    intro: 'Первый шаг — сопоставить сумму долга, расходы на процедуру и возможные последствия.',
    body: 'Разделите задолженность по кредиторам. Отдельно укажите просрочки, требования в суде и исполнительные производства. Добавьте примерные доходы и сведения об имуществе. Если долг относительно небольшой, попросите сравнить возможную пользу процедуры с её расходами и другими способами урегулирования.',
    detail: `<h2>Сведите долги в один список</h2>
      <p>Для каждого обязательства запишите кредитора, остаток, ежемесячный платёж и наличие просрочки. Отдельно отметьте залог, судебные документы и удержания из дохода. Если суммы в документах отличаются, укажите, откуда взята каждая цифра и на какую дату.</p>
      <h2>Посчитайте, сколько денег остаётся в месяц</h2>
      <p>Запишите регулярный доход и обязательные расходы на жильё, семью и повседневные нужды. Остаток поможет сравнить текущую нагрузку с другими вариантами, которые вы обсудите с юристом.</p>
      <h2>Что спросить о расходах</h2>
      <p>Попросите назвать ориентир по гонорару и отдельным расходам, объяснить сроки оплаты и показать, как стоимость зависит от имущества и стадии взыскания. На сайте есть <a href="/price">ориентир по стоимости сопровождения</a>.</p>`,
  },
  {
    slug: 'sdelki', title: 'Какие сведения собрать о прошлых сделках',
    question: 'Что рассказать о прошлых сделках с имуществом?',
    intro: 'При разборе важны продажа, дарение и другие переходы прав на имущество.',
    body: 'Составьте перечень сделок с датами, суммами и названиями документов. Отдельно отметьте, если имущество переходило родственникам или деньги получены частями. Риск проверяется по обстоятельствам каждой сделки.',
    detail: `<h2>Восстановите хронологию</h2>
      <p>Для каждой сделки укажите, какое имущество передали, кому и когда. Запишите цену по договору, дату фактического расчёта и способ оплаты. Если покупатель платил частями, перечислите платежи отдельно.</p>
      <h2>Найдите документы об оплате и передаче</h2>
      <p>Пригодятся договор, акты передачи, банковские выписки и расписки. Отметьте, если стоимость определяла независимая оценка, покупателем был родственник или имущество осталось в вашем пользовании.</p>
      <h2>Отметьте, каких сведений не хватает</h2>
      <p>Если платёж или дату подтвердить пока нечем, укажите это в списке. На консультации будет проще понять, какие документы стоит запросить в первую очередь.</p>`,
  },
];

const homeQuestions = [
  ...guides.map(({ question, body, slug, title }) => [question, body, { href: `/articles/${slug}`, title }]),
  ['Что будет с единственным жильём?', 'Единственное пригодное для проживания жильё обычно защищено от взыскания. Если квартира в ипотеке, риск её продажи оценивают отдельно, даже когда другого жилья нет.'],
  ['Может ли процедура затронуть имущество супруга?', 'Процедура может затронуть общее имущество супругов. Для оценки важно, когда и на какие средства его приобрели, как оформлена собственность и есть ли общие долги.'],
  ['Когда можно обратиться в МФЦ?', 'Внесудебное банкротство через МФЦ доступно при соблюдении условий закона. Значение имеют сумма задолженности и такие обстоятельства, как состояние исполнительного производства. Требования можно уточнить в МФЦ.'],
  ['Сколько длится банкротство?', 'Срок зависит от этапов процедуры, количества кредиторов, состава имущества и споров по делу. Ориентир можно обсудить после первичного разбора.'],
  ['Сколько стоит сопровождение?', 'От 220 000 ₽. На цену влияют кредиторы, имущество, ипотека, предыдущие сделки и стадия взыскания.'],
];

const qna = [
  ...homeQuestions,
  ['Что будет с автомобилем?', 'Уточним, кому принадлежит автомобиль, есть ли залог и другие обстоятельства, важные для оценки его судьбы.'],
  ['Что будет с зарплатой?', 'Размер дохода и расходы семьи учитываются при разборе дела. Обсудим, как выбранный сценарий может повлиять на ваши выплаты.'],
  ['Нужно ли ходить в суд?', 'Это зависит от этапа и обстоятельств дела. Возможность представительства обсудим заранее.'],
  ['Какие долги могут сохраниться?', 'Отдельные обязательства могут сохраниться. Перед договором важно разобраться, из чего состоит задолженность.'],
  ['Что будет после банкротства?', 'У процедуры есть последствия и ограничения. Их стоит обсудить до выбора стратегии.'],
  ['Можно ли обратиться при официальной работе?', 'Да. Доход поможет оценить доступные сценарии, платежи и расходы семьи.'],
  ['Что делать, если долг меньше 700 000 ₽?', 'Можно начать с оценки. При таком объёме важно сопоставить расходы на сопровождение и возможную пользу процедуры.'],
];

function guideCards() {
  return `<div class="eligibility-grid">${guides.map(guide => `<article class="criterion">
    <h3><a href="/articles/${guide.slug}">${guide.title}</a></h3><p>${guide.intro}</p>
  </article>`).join('')}</div>`;
}

function faq(items) {
  return `<div class="faq-list">${items.map(([question, answer, guide]) => `<details><summary>${question}</summary><p>${answer}${guide ? ` <a href="${guide.href}">${guide.title}</a>` : ''}</p></details>`).join('')}</div>`;
}

export const practicePages = new Map([
  ['/', {
    title: 'Банкротство физических лиц — сопровождение Годяевых',
    description: 'Владислав и Сергей Годяевы. Предварительный разбор долгов, имущества, ипотеки и рисков банкротства физических лиц.',
    body: `
      <section class="page-width hero">
        <div class="hero-copy">
          <p class="eyebrow"><span aria-hidden="true"></span> Владислав и Сергей Годяевы</p>
          <h1>Банкротство физических лиц</h1>
          <p class="hero-description">Разбираем долги, имущество, ипотеку и исполнительные производства. Если процедура вам невыгодна, обсудим это до договора.</p>
          <dl class="practice-price"><div><dt>Сопровождение</dt><dd>от 220 000 ₽</dd></div><div><dt>Основной размер долга</dt><dd>от 700 000 ₽</dd></div></dl>
          ${consultationLink({ onHome: true, placement: 'hero' })}
        </div>
        ${photo()}
      </section>
      ${warning}
      <section class="page-width mortgage-callout" id="mortgage" aria-labelledby="mortgage-title">
        <div>
          <h2 id="mortgage-title">Есть ипотека, а платить стало трудно?</h2>
          <p>Если квартира стоит заметно больше суммы долгов, оценим, можно ли отложить оплату юридического сопровождения.</p>
        </div>
        ${mortgageLink('Узнать об отсрочке', 'button button-outline')}
      </section>
      <section class="page-width section team" id="specialists"><div class="team-copy"><h2>Два взгляда на одно дело</h2>${teamDescription}<p><a href="/about">О Владиславе и Сергее Годяевых</a></p></div>${team}</section>
      <section class="page-width section" id="cases"><div class="section-intro"><h2>Когда к нам обращаются</h2><p>До договора оцениваем пользу, расходы и риски процедуры. <a href="/cases">Посмотреть типовые ситуации</a></p></div>
        <div class="eligibility-grid">
          <article class="criterion"><h3>Долги стало трудно обслуживать</h3><p>Несколько кредитов, карт или займов. Появились просрочки.</p></article>
          <article class="criterion"><h3>Кредиторы пошли в суд</h3><p>Приставы начали взыскание, появились аресты или удержания.</p></article>
          <article class="criterion"><h3>Есть квартира или ипотека</h3><p>Отдельно оценим залог, имущество и стадию взыскания.</p></article>
        </div>
      </section>
      <section class="process section"><div class="page-width process-grid">
        <div><h2>Что проверяем до договора</h2><p class="process-summary">Банкротство имеет смысл, когда ожидаемая польза оправдывает расходы и риски.</p></div>
        <ol class="process-list">
          <li><div><h3>Долги и взыскание</h3><p>Кредиторы, просрочки, суды и исполнительные производства.</p></div></li>
          <li><div><h3>Доходы, имущество и сделки</h3><p>Недвижимость, автомобили, ипотека и ранее совершённые сделки.</p></div></li>
          <li><div><h3>Стратегия и договор</h3><p>Обсуждаем последствия, возможные действия и стоимость сопровождения.</p></div></li>
        </ol>
      </div></section>
      <section class="page-width section practice-cost" id="pricing">
        <h2>Стоимость сопровождения</h2>
        <div><p class="cost-amount">от 220 000 ₽</p><p>Стоимость зависит от числа кредиторов, состава имущества, предыдущих сделок и стадии взыскания. Гонорар и расходы обсудим после оценки, до договора. <a href="/price">Подробнее о стоимости</a></p></div>
      </section>
      <section class="page-width section faq practice-faq" id="faq" aria-labelledby="faq-title">
        <div class="practice-faq-heading" id="materials"><h2 id="faq-title">Частые вопросы</h2><p><a href="/faq">Все вопросы</a> · <a href="/articles">Материалы о банкротстве</a></p></div>
        ${faq(homeQuestions)}
        <figure class="practice-faq-photo">
          <img src="/assets/team-faq.webp" width="960" height="740" alt="Сергей и Владислав Годяевы в студии" loading="lazy" decoding="async">
        </figure>
      </section>
      <section class="request section" id="contacts" aria-labelledby="request-title">
        <div class="page-width request-grid">
          <div class="request-copy">
            <h2 id="request-title">Разберём вашу ситуацию</h2>
            <p>Ответьте на пять вопросов и оставьте телефон. Юрист уточнит детали и обсудит, подходит ли вам процедура. <a href="/contacts">Другие способы связи</a></p>
            <a class="direct-link" data-contact-phone hidden></a>
          </div>
          ${requestForm({ withQuiz: true })}
        </div>
      </section>`,
  }],
  ['/about', {
    title: 'Владислав и Сергей Годяевы — специалисты',
    description: 'Роли юриста Владислава Годяева и арбитражного управляющего Сергея Годяева.',
    heading: 'Владислав и Сергей Годяевы',
    body: `<div class="practice-article">${teamDescription}<p>Владислав — магистр юриспруденции. В магистерской работе он сравнивал российское и зарубежное регулирование банкротства. Сергей занимается вопросами имущества, кредиторов и торгов в процедурах банкротства.</p></div>${team}`,
  }],
  ['/price', {
    title: 'Стоимость сопровождения — Годяевы',
    description: 'Стоимость юридического сопровождения от 220 000 ₽ и факторы, которые влияют на цену.',
    heading: 'Сопровождение от 220 000 ₽',
    body: `<div class="practice-article"><p>Стоимость зависит от количества кредиторов, состава имущества, ипотеки, предыдущих сделок и стадии исполнительного производства.</p><p>Юрист обсуждает цену и возможные расходы после предварительной оценки. Для дел с ипотекой можно отдельно обсудить отсрочку гонорара.</p></div>${consultationLink()}`,
  }],
  ['/articles', {
    title: 'Статьи о долгах и банкротстве — Годяевы',
    description: 'Короткие материалы про ипотеку, оценку задолженности и прошлые сделки.',
    heading: 'Материалы о банкротстве',
    body: guideCards(),
  }],
  ['/cases', {
    title: 'Типовые ситуации — Годяевы',
    description: 'Примеры вопросов, с которых начинается анализ долговой ситуации.',
    heading: 'Типовые ситуации',
    body: `<div class="practice-article"><p>Условные примеры для первичного разбора.</p>
      <h2>Долг 1,8 млн ₽, работа и автомобиль</h2><p>Проверим состав долгов, стоимость автомобиля, наличие залога, доходы и расходы семьи.</p>
      <h2>Просрочки и квартира в ипотеке</h2><p>Начнём с остатка ипотеки, приблизительной стоимости квартиры, иных долгов и стадии взыскания. Это поможет обсудить возможные расходы и риски.</p></div>`,
  }],
  ['/faq', {
    title: 'Вопросы о банкротстве физлиц — Годяевы',
    description: 'Ответы на вопросы об ипотеке, автомобиле, доходах, расходах и предварительной оценке.',
    heading: 'Вопросы о банкротстве',
    body: faq(qna),
  }],
  ['/contacts', {
    title: 'Контакты — Годяевы',
    description: 'Связаться с Владиславом и Сергеем Годяевыми для предварительного разбора.',
    heading: 'Связаться с нами',
    body: contactPhone => `<div class="practice-article"><p>Оставьте контакт для предварительного разговора. Уточним обстоятельства и обсудим дальнейшие действия.</p>${contactPhoneLink(contactPhone)}</div>${consultationLink()}`,
  }],
  ...guides.map(guide => [`/articles/${guide.slug}`, {
    title: `${guide.title} — Годяевы`,
    description: guide.intro,
    heading: guide.title,
    body: `<div class="practice-article"><p>${guide.intro}</p>${guide.detail}<p><a href="/articles">Все материалы о банкротстве</a></p></div>${consultationLink()}`,
  }]),
]);

const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function contactPhoneLink(phone) {
  const number = phone.replace(/[^+\d]/g, '');
  const attributes = /^\+?\d+$/.test(number) ? `href="tel:${number}">${escape(phone)}` : 'hidden>';
  return `<a class="direct-link" data-contact-phone ${attributes}</a>`;
}

function structuredData(path, publicUrl) {
  if (!publicUrl) return '';
  const people = [
    { '@type': 'Person', name: 'Владислав Годяев', jobTitle: 'Юрист' },
    { '@type': 'Person', name: 'Сергей Годяев', jobTitle: 'Арбитражный управляющий' },
  ];
  const schema = {
    '/': { '@type': 'LegalService', name: 'Юридическая практика Годяевых', url: publicUrl },
    '/about': { '@graph': people },
    '/faq': { '@type': 'FAQPage', mainEntity: qna.map(([name, text]) => ({
      '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text },
    })) },
  }[path];
  if (!schema) return '';
  const encoded = JSON.stringify({ '@context': 'https://schema.org', ...schema }).replaceAll('<', '\\u003c');
  return `<script type="application/ld+json">${encoded}</script>`;
}

export function practiceHtml(page, path, { publicUrl = '', socialLinks = [], contactPhone = '' } = {}) {
  const title = escape(page.title);
  const description = escape(page.description);
  const url = publicUrl + path;
  const onHome = path === '/';
  const body = typeof page.body === 'function' ? page.body(contactPhone) : page.body;
  const anchorLinks = items => items.map(([id, label]) => `<a href="${onHome ? '' : '/'}${id}">${label}</a>`).join('');
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${description}">
  <meta name="theme-color" content="#f5f2eb">
  ${publicUrl ? `<link rel="canonical" href="${escape(url)}">` : '<meta name="robots" content="noindex, nofollow">'}
  <meta property="og:type" content="website">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  ${publicUrl ? `<meta property="og:url" content="${escape(url)}"><meta property="og:image" content="${escape(publicUrl)}/assets/team-hero.webp">` : ''}
  ${structuredData(path, publicUrl)}
  <title>${title}</title>
  <link rel="icon" href="/assets/godyaev-logo.svg" type="image/svg+xml" sizes="any">
  <link rel="stylesheet" href="/styles.css">
  <script src="/site-config.js" defer></script>
  <script type="module" src="/app.js"></script>
</head>
<body>
  <a class="skip-link" href="#main">К содержанию</a>
  ${siteHeader({
    navigation: anchorLinks(links) + mortgageLink('Ипотека', 'mortgage-nav-link'),
    requestHref: (onHome ? '' : '/') + '#contacts',
    label: 'Разобрать ситуацию',
    socialLinks,
  })}
  <main id="main">${page.heading ? `<section class="page-width section practice-page"><h1>${page.heading}</h1>${body}</section>${warning}` : body}</main>
  ${siteFooter({ socialLinks, onHome })}
  ${requestDialog({ withQuiz: true, inline: onHome })}
</body>
</html>`;
}
