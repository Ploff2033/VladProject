import { questions } from './quiz-questions.mjs';

export function setupQuiz({ form, track }) {
  const panel = document.querySelector('#quiz-panel');
  const fieldset = document.querySelector('#quiz-question');
  const legend = document.querySelector('#quiz-title');
  const choices = document.querySelector('#quiz-options');
  const next = document.querySelector('#quiz-next');
  const back = document.querySelector('#quiz-back');
  const progress = document.querySelector('#quiz-progress');
  const status = document.querySelector('#quiz-status');
  const edit = document.querySelector('#quiz-edit');
  const answers = {};
  let step = 0;
  let started = false;
  let completed = false;
  let advanceTimer;

  function render(focus) {
    clearTimeout(advanceTimer);
    const question = questions[step];
    panel.hidden = !question;
    form.hidden = Boolean(question);
    if (!question) {
      if (focus) form.querySelector('#phone').focus();
      return;
    }
    legend.textContent = question.title;
    status.textContent = `Вопрос ${step + 1} из ${questions.length}`;
    progress.value = step + 1;
    back.hidden = step === 0;
    next.disabled = !answers[question.key];
    choices.replaceChildren(...Object.entries(question.options).map(([code, title]) => {
      const label = document.createElement('label');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.value = code;
      radio.name = question.key;
      radio.checked = answers[question.key] === code;
      label.append(radio, title);
      return label;
    }));
    if (focus) legend.focus();
  }

  fieldset.addEventListener('change', event => {
    if (event.target.type !== 'radio') return;
    const question = questions[step];
    answers[question.key] = event.target.value;
    next.disabled = false;
    if (!started) {
      started = true;
      track('quiz-start');
    }
  });
  choices.addEventListener('pointerup', event => {
    clearTimeout(advanceTimer);
    const radio = event.target.closest('label')?.querySelector('input');
    if (!radio || event.button !== 0) return;
    const activeStep = step;
    advanceTimer = setTimeout(() => {
      if (step === activeStep && radio.checked && !next.disabled) next.click();
    }, 240);
  });
  next.addEventListener('click', () => {
    if (next.disabled) return;
    step++;
    if (step === questions.length && !completed) {
      completed = true;
      track('quiz-complete');
    }
    render(true);
  });
  back.addEventListener('click', () => {
    if (step > 0) step--;
    render(true);
  });
  edit.addEventListener('click', () => {
    step = questions.length - 1;
    render(true);
  });

  render(false);
  return answers;
}
