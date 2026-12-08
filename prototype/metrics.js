import { questions } from '/quiz-questions.mjs';

const period = document.querySelector('#period');
const funnel = document.querySelector('#funnel');
const refresh = document.querySelector('#refresh');
const message = document.querySelector('#status-message');
const content = document.querySelector('#metrics-content');
const campaigns = document.querySelector('#campaigns');
const requests = document.querySelector('#requests');
const formatNumber = new Intl.NumberFormat('ru-RU');
const formatRate = new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 1 });
const displayDate = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Moscow' });
const statuses = {
  new: 'Новая',
  unreachable: 'Не дозвонились',
  pending: 'Связались, нужна оценка',
  eligible: 'Предварительно подходит',
  ineligible: 'Не подходит',
};
const placementNames = { header: 'В шапке', hero: 'Первый экран', footer: 'В подвале', 'quiz-start': 'Начали квиз', 'quiz-complete': 'Закончили квиз' };

function percentage(value, total) {
  return total ? formatRate.format(value / total) : '—';
}

function put(id, value) {
  document.querySelector('#' + id).textContent = value;
}

function displayUtm(utm) {
  return Object.entries(utm).map(([key, value]) => key + '=' + value).join(' · ') || 'Без UTM';
}

function emptyTable(table, text) {
  const row = table.insertRow();
  const cell = row.insertCell();
  cell.colSpan = 4;
  cell.textContent = text;
}

function renderCampaigns(data) {
  campaigns.replaceChildren();
  if (!data.length) return emptyTable(campaigns, 'За этот период визитов пока нет.');
  for (const campaign of data) {
    const row = campaigns.insertRow();
    row.insertCell().textContent = displayUtm(campaign.utm);
    row.insertCell().textContent = formatNumber.format(campaign.visits);
    row.insertCell().textContent = formatNumber.format(campaign.converted);
    row.insertCell().textContent = percentage(campaign.converted, campaign.visits);
  }
}

function renderLeads(data) {
  requests.replaceChildren();
  if (!data.length) return emptyTable(requests, 'За этот период заявок пока нет.');
  for (const lead of data) {
    const row = requests.insertRow();
    const date = row.insertCell();
    date.textContent = displayDate.format(lead.createdAt);
    const reference = document.createElement('small');
    reference.textContent = '№ ' + lead.id.slice(0, 8);
    date.append(reference);
    const flow = document.createElement('small');
    flow.textContent = lead.funnel === 'general' ? 'Общая' : 'Ипотека';
    date.append(flow);
    const contact = row.insertCell();
    const link = document.createElement('a');
    link.href = 'tel:' + lead.phone;
    link.textContent = lead.phone;
    contact.append(link);
    if (lead.name) {
      const name = document.createElement('small');
      name.textContent = lead.name;
      contact.append(name);
    }
    const source = row.insertCell();
    source.textContent = displayUtm(lead.utm);
    const responses = questions.flatMap(({key, title, options}) => {
      const value = lead.quiz?.[key];
      return value && Object.hasOwn(options, value) ? [title + ' ' + options[value]] : [];
    });
    if (responses.length) {
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = 'Ответы квиза';
      const list = document.createElement('ul');
      for (const response of responses) {
        const item = document.createElement('li');
        item.textContent = response;
        list.append(item);
      }
      details.append(summary, list);
      source.append(details);
    }
    const select = document.createElement('select');
    select.setAttribute('aria-label', 'Статус заявки ' + lead.phone);
    for (const [value, label] of Object.entries(statuses)) select.add(new Option(label, value));
    select.value = lead.status;
    select.addEventListener('change', () => saveStatus(lead, select));
    row.insertCell().append(select);
  }
}

async function saveStatus(lead, select) {
  select.disabled = true;
  select.removeAttribute('aria-invalid');
  try {
    const response = await fetch('/api/admin/lead-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: lead.id, status: select.value }),
    });
    if (!response.ok) throw new Error();
  } catch {
    select.value = lead.status;
    select.disabled = false;
    select.setAttribute('aria-invalid', 'true');
    message.textContent = 'Не удалось сохранить статус. Попробуйте ещё раз.';
    return;
  }
  lead.status = select.value;
  select.disabled = false;
  await load('Статус сохранён.');
}

async function load(successMessage = '') {
  refresh.disabled = true;
  period.disabled = true;
  funnel.disabled = true;
  try {
    const query = new URLSearchParams({ days: period.value, funnel: funnel.value });
    const response = await fetch('/api/admin/metrics?' + query);
    if (!response.ok) throw new Error();
    const data = await response.json();
    put('visits', formatNumber.format(data.visits));
    put('clicked', formatNumber.format(data.clicked));
    put('leads', formatNumber.format(data.leads.total));
    put('converted-visits', 'Визитов с заявкой: ' + formatNumber.format(data.converted));
    put('conversion', percentage(data.converted, data.visits));
    put('qualified', percentage(data.leads.eligible, data.leads.evaluated));
    put('reached', 'Подходят: ' + data.leads.eligible + ' из ' + data.leads.evaluated + ' оценённых. Связались: ' + data.leads.reached + '.');
    put('placements', data.placements.map(item => placementNames[item.placement] + ': ' + formatNumber.format(item.visits)).join(' · '));
    renderCampaigns(data.campaigns);
    renderLeads(data.recentLeads);
    content.hidden = false;
    message.textContent = successMessage;
  } catch {
    message.textContent = 'Не удалось обновить данные. Попробуйте ещё раз.';
  } finally {
    refresh.disabled = false;
    period.disabled = false;
    funnel.disabled = false;
  }
}

period.addEventListener('change', () => load());
funnel.addEventListener('change', () => load());
refresh.addEventListener('click', () => load());
load();
