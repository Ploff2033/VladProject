import { telegramConsentVersion } from './consent.mjs';

const quiz = `<section class="lead-form" id="quiz-panel" aria-label="Предварительный разбор">
            <div class="quiz-progress">
              <p id="quiz-status" role="status">Вопрос 1 из 5</p>
              <progress id="quiz-progress" value="1" max="5" aria-label="Прогресс квиза"></progress>
            </div>
            <fieldset class="quiz-question" id="quiz-question">
              <legend id="quiz-title" tabindex="-1">Какова общая сумма долгов?</legend>
              <div id="quiz-options" class="quiz-options"></div>
            </fieldset>
            <div class="quiz-actions">
              <button type="button" class="quiz-back" id="quiz-back" hidden>Назад</button>
              <button type="button" class="button button-primary" id="quiz-next" disabled>Далее</button>
            </div>
            <noscript><p>Для прохождения квиза включите JavaScript в браузере.</p></noscript>
          </section>`;

export function requestForm({ withQuiz = false } = {}) {
  return `<div id="request-entry">
          <p class="demo-note" id="demo-note" hidden>Тестовая версия. Для проверки используйте вымышленное имя и телефон.</p>
          ${withQuiz ? quiz : ''}
        <form class="lead-form" id="lead-form" aria-label="Заявка на оценку" method="post" action="/api/lead" novalidate${withQuiz ? ' hidden' : ''}>
          <h3>Оставьте контакт</h3>
          <div hidden aria-hidden="true">
            <label for="website">Веб-сайт</label>
            <input id="website" name="website" type="text" tabindex="-1" autocomplete="off">
          </div>
          <div class="form-field">
            <label for="phone">Телефон</label>
            <input id="phone" name="phone" type="tel" autocomplete="tel" inputmode="numeric" placeholder="+7 (___) ___-__-__" required aria-describedby="phone-error">
            <span class="field-error" id="phone-error"></span>
          </div>
          <div class="form-field">
            <label for="name">Имя <span>по желанию</span></label>
            <input id="name" name="name" autocomplete="given-name" placeholder="Как к вам обращаться" maxlength="80">
          </div>
          <div class="consent-block" id="consent-block">
            <label class="consent">
              <input type="checkbox" name="consent" id="consent" required data-consent-version="${telegramConsentVersion}" aria-describedby="consent-error">
              <span>Даю согласие на обработку данных для ответа на заявку.</span>
            </label>
            <div class="policy-links"><a id="consent-link" href="/data#consent" data-consent-link target="_blank" rel="noopener">Текст согласия</a><a data-privacy-link hidden target="_blank" rel="noopener">Политика обработки данных</a></div>
            <span class="field-error" id="consent-error"></span>
          </div>
          <button class="button button-primary form-submit" type="submit">Отправить заявку</button>
          <p class="form-error" id="form-error" role="alert" hidden></p>
          ${withQuiz ? '<button type="button" class="quiz-back" id="quiz-edit">Назад к вопросам</button>' : '<noscript><p>Для отправки заявки включите JavaScript в браузере.</p></noscript>'}
        </form>
        <div class="lead-form form-success" id="form-success" tabindex="-1" hidden>
          <span class="success-icon" aria-hidden="true">✓</span>
          <h3 id="success-title">Заявка принята</h3>
          <p id="success-message">Свяжемся с вами по указанному телефону, чтобы уточнить детали для предварительной оценки.</p>
        </div>
        </div>`;
}

export function requestDialog({ withQuiz = false, inline = true } = {}) {
  const title = withQuiz ? 'Разберём вашу ситуацию' : 'Оценим вашу ситуацию';
  return `<dialog class="request-dialog" id="request-dialog" aria-labelledby="request-dialog-title">
    <div class="request-dialog-header">
      <h2 id="request-dialog-title" tabindex="-1" autofocus>${title}</h2>
      <button type="button" class="request-dialog-close" aria-label="Закрыть окно">×</button>
    </div>
    <div class="request-dialog-content">${inline ? '' : requestForm({ withQuiz })}</div>
  </dialog>`;
}
