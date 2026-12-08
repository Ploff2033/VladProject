import test from 'node:test';
import assert from 'node:assert/strict';
import { setupQuiz } from '../prototype/quiz.js';

class Element {
  constructor() {
    this.handlers = new Map();
    this.children = [];
  }
  addEventListener(event, handler) { this.handlers.set(event, handler); }
  emit(event, args) { this.handlers.get(event)?.(args); }
  replaceChildren(...children) { this.children = children; }
  append(...children) { this.children.push(...children); }
  focus() { this.focused = true; }
  click() { if (!this.disabled) this.emit('click'); }
}

test('quiz restores selected answers on back and opens contact only after five questions', t => {
  const keys = ['panel', 'question', 'title', 'options', 'next', 'back', 'progress', 'status', 'edit'];
  const elements = Object.fromEntries(keys.map(key => ['#quiz-' + key, new Element()]));
  const form = new Element();
  const phone = new Element();
  form.querySelector = () => phone;
  const previous = globalThis.document;
  globalThis.document = { querySelector: id => elements[id], createElement: () => new Element() };
  t.after(() => { globalThis.document = previous; });

  const tracked = [];
  const answers = setupQuiz({ form, track: event => tracked.push(event) });
  const click = key => elements['#quiz-' + key].click();
  const choice = index => elements['#quiz-options'].children[index].children[0];
  const choose = index => elements['#quiz-question'].emit('change', { target: choice(index) });
  assert.equal(form.hidden, true);
  assert.equal(elements['#quiz-next'].disabled, true);
  choose(2);
  click('next');
  click('back');
  assert.equal(choice(2).checked, true);
  click('next');
  for (const index of [1, 3, 0, 1]) {
    choose(index);
    click('next');
  }
  assert.equal(form.hidden, false);
  assert.equal(phone.focused, true);
  assert.deepEqual(answers, { debt: 'from700', overdue: 'short', property: 'mortgage', income: 'yes', region: 'mo' });
  assert.deepEqual(tracked, ['quiz-start', 'quiz-complete']);
  click('edit');
  assert.equal(choice(1).checked, true);
  click('next');
  assert.deepEqual(tracked, ['quiz-start', 'quiz-complete']);
});
