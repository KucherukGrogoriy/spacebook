import { startRouter, navigate, replace } from './router.js';
import {
  home, catalog, detail, booking, confirmation, history, notFound, card,
  step1, step2, step3, step4
} from './views/templates.js';
import { calculatePrice } from './domain/pricing.js';
import { validateStep, firstIncompleteStep } from './domain/validation.js';
import {
  loadDraft, saveDraft, resetDraft, updateDraft, applyRoomChange, emptyDraft
} from './state/draft.js';


import { api, onRetry } from './services/api.js';
onRetry(({ attempt, maxAttempts, path }) => {
  const el =
    document.querySelector('#catalog-status') ||
    document.querySelector('#form-error') ||
    document.querySelector('#step-content');
  if (el) el.textContent = `Попытка ${attempt} из ${maxAttempts}… (${path})`;
});
const app = document.querySelector('#app');



let spacesCache = null;
let servicesCache = null;
let tariffsCache = null;
let metaCache = null;
let isSubmitting = false;

async function loadSpaces() {
  if (!spacesCache) spacesCache = await api.spaces();
  return spacesCache;
}
async function loadServices() {
  if (!servicesCache) servicesCache = await api.services();
  return servicesCache;
}
async function loadTariffs() {
  if (!tariffsCache) tariffsCache = await api.tariffs();
  return tariffsCache;
}
async function loadMeta() {
  if (!metaCache) metaCache = await api.meta();
  return metaCache;
}

function setTitle(title) {
  document.title = title ? `${title} — SpaceBook` : 'SpaceBook';
}

function showError(message, status) {
  app.innerHTML = '';
  const box = document.createElement('section');
  box.className = 'panel';
  const h = document.createElement('h1');
  h.textContent = status ? `Ошибка ${status}` : 'Ошибка';
  const p = document.createElement('p');
  p.textContent = message;
  const a = document.createElement('a');
  a.className = 'button';
  a.setAttribute('data-route', '');
  a.setAttribute('href', '/');
  a.textContent = 'На главную';
  box.append(h, p, a);
  app.append(box);
}





async function renderHome() {
  setTitle('Главная');
  app.innerHTML = home;
}

async function renderCatalog() {
  setTitle('Каталог');
  app.innerHTML = catalog;
  const status = document.querySelector('#catalog-status');
  const list = document.querySelector('#space-list');
  const count = document.querySelector('#catalog-count');
  status.textContent = 'Загрузка помещений…';
  try {
    const spaces = await loadSpaces();
    count.textContent = `Найдено помещений: ${spaces.length}`;
    status.textContent = '';
    const frag = document.createDocumentFragment();
    for (const space of spaces) {
      const el = card();
      el.querySelector('h2').textContent = space.name;
      el.querySelector('.muted').textContent = space.description;
      el.querySelector('.price').textContent = `${space.hourlyRate} ₽/ч · до ${space.capacity} чел.`;
      const link = el.querySelector('a');
      link.setAttribute('href', `/spaces/${space.id}`);
      link.textContent = 'Подробнее';
      frag.append(el);
    }
    list.append(frag);


  } catch (e) {
        status.textContent = '';
        const p = document.createElement('p');
        p.textContent = `Не удалось загрузить каталог: ${e.message}`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'button secondary';
        btn.textContent = 'Повторить';
        btn.addEventListener('click', () => renderCatalog());
        status.append(p, btn);
  }
}

async function renderDetail(id) {
  setTitle('Помещение');
  app.innerHTML = detail;
  const name = document.querySelector('#space-name');
  const desc = document.querySelector('#space-description');
  const cap = document.querySelector('#space-capacity');
  const rate = document.querySelector('#space-rate');
  const start = document.querySelector('#start-booking');
  try {
    const space = await api.space(id);
    name.textContent = space.name;
    desc.textContent = space.description;
    cap.textContent = `Вместимость: до ${space.capacity} человек`;
    rate.textContent = `${space.hourlyRate} ₽/ч`;
    start.setAttribute('href', `/booking/${space.id}/1`);
    setTitle(space.name);


    } catch (e) {
      if (e.status === 404) {
        setTitle('404');
        app.innerHTML = notFound;
      } else {
        setTitle('Ошибка загрузки');
        app.innerHTML = '';
        const box = document.createElement('section');
        box.className = 'panel';
        const h = document.createElement('h1');
        h.textContent = 'Не удалось загрузить помещение';
        const p = document.createElement('p');
        p.textContent = e.message;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'button secondary';
        btn.textContent = 'Повторить';
        btn.addEventListener('click', () => renderDetail(id));
        const back = document.createElement('a');
        back.className = 'button';
        back.setAttribute('data-route', '');
        back.setAttribute('href', '/spaces');
        back.textContent = 'В каталог';
        box.append(h, p, btn, back);
        app.append(box);
      }
    }
}

async function renderHistory() {
  setTitle('Мои брони');
  app.innerHTML = history;
  const list = document.querySelector('#bookings-list');
  try {
    const bookings = await api.bookings();
    const own = bookings.filter(b => b.seed === false);
    if (!own.length) {
      const p = document.createElement('p');
      p.textContent = 'Пока нет бронирований.';
      list.append(p);
      return;
    }
    for (const b of own) {
      const el = document.createElement('article');
      el.className = 'space-card stack';
      const h = document.createElement('h2');
      h.textContent = `Бронь №${b.id}`;
      const p = document.createElement('p');
      p.textContent = `${b.date}, ${b.startHour}:00, ${b.hours} ч, участников: ${b.people}`;
      const price = document.createElement('p');
      price.className = 'price';
      price.textContent = `${b.total} ₽`;
      el.append(h, p, price);
      list.append(el);
    }

   } catch (e) {
     const p = document.createElement('p');
     p.textContent = `Не удалось загрузить брони: ${e.message}`;
     const btn = document.createElement('button');
     btn.type = 'button';
     btn.className = 'button secondary';
     btn.textContent = 'Повторить';
     btn.addEventListener('click', () => renderHistory());
     list.append(p, btn);
   }
}

function renderNotFound() {
  setTitle('404');
  app.innerHTML = notFound;
}




function renderSummary(room, draft, services, tariffs) {
  const sum = document.querySelector('#summary');
  const totalEl = document.querySelector('#total');
  if (!sum || !totalEl) return;

  sum.innerHTML = '';
  const rows = [];
  if (room) rows.push(['Помещение', room.name]);
  if (draft.date) rows.push(['Дата', draft.date]);
  if (Number.isInteger(draft.startHour)) rows.push(['Начало', `${draft.startHour}:00`]);
  if (Number.isInteger(draft.hours)) rows.push(['Часов', String(draft.hours)]);
  if (Number.isInteger(draft.people)) rows.push(['Участников', String(draft.people)]);
  const chosen = (services || []).filter(s => (draft.serviceIds || []).includes(s.id));
  if (chosen.length) rows.push(['Услуги', chosen.map(s => s.name).join(', ')]);

  for (const [k, v] of rows) {
    const p = document.createElement('p');
    p.textContent = `${k}: ${v}`;
    sum.append(p);
  }

  const price = calculatePrice(room, draft, services, tariffs);
  if (price.complete) totalEl.textContent = `${price.total} ₽`;
  else totalEl.textContent = '— ₽';
}

function renderStepMarkers(step) {
  document.querySelectorAll('.steps li').forEach(li => {
    const n = Number(li.dataset.step);
    li.classList.toggle('active', n === step);
    li.setAttribute('aria-current', n === step ? 'step' : 'false');
  });
}

function showFormError(message) {
  const el = document.querySelector('#form-error');
  if (el) el.textContent = message || '';
}

function renderFieldErrors(errors) {
  document.querySelectorAll('[data-error-for]').forEach(el => el.remove());
  document.querySelectorAll('.field-invalid').forEach(el => el.classList.remove('field-invalid'));
  for (const [field, message] of Object.entries(errors || {})) {
    const input = document.querySelector(`[name="${field}"]`) || document.querySelector(`#${field}`);
    if (!input) continue;
    input.classList.add('field-invalid');
    const p = document.createElement('p');
    p.className = 'error';
    p.dataset.errorFor = field;
    p.textContent = message;
    (input.closest('label') || input.parentElement).append(p);
  }
}

async function loadBusyIntervals(spaceId, date) {
  try {
    const all = await api.bookings({ spaceId: String(spaceId), date });
    return all
      .filter(b => b.spaceId === Number(spaceId) && b.date === date)
      .map(b => ({ start: b.startHour, end: b.startHour + b.hours, seed: !!b.seed }));
  } catch {
    return [];
  }
}

function showBusyHint(busy) {
  const content = document.querySelector('#step-content');
  if (!content) return;
  content.querySelectorAll('[data-busy-hint]').forEach(el => el.remove());

  const box = document.createElement('div');
  box.className = 'notice';
  box.dataset.busyHint = '1';

  const title = document.createElement('p');
  title.textContent = 'Занятые интервалы на выбранную дату:';
  box.append(title);

  if (!busy.length) {
    const p = document.createElement('p');
    p.textContent = 'Занятых интервалов нет.';
    box.append(p);
  } else {
    for (const b of busy) {
      const p = document.createElement('p');
      p.textContent = `${b.start}:00 — ${b.end}:00${b.seed ? ' (тестовая бронь)' : ''}`;
      box.append(p);
    }
  }

  const suggest = document.createElement('p');
  suggest.textContent = 'Попробуйте свободное время, например 09:00–11:00 (если не занято).';
  box.append(suggest);

  content.prepend(box);
}

async function renderBooking(id, step) {
  setTitle('Бронирование');
  app.innerHTML = booking;

  const stepNum = Number(step);
  const [spaces, services, tariffs, meta] = await Promise.all([
    loadSpaces(), loadServices(), loadTariffs(), loadMeta()
  ]);

  const roomFromUrl = spaces.find(s => s.id === Number(id));
  if (!roomFromUrl) { setTitle('404'); app.innerHTML = notFound; return; }

  let draft = loadDraft();

  if (draft.spaceId && draft.spaceId !== roomFromUrl.id) {
    draft = { ...emptyDraft(), spaceId: roomFromUrl.id };
    saveDraft(draft);
  } else if (!draft.spaceId) {
    draft = { ...draft, spaceId: roomFromUrl.id };
    saveDraft(draft);
  }

  const firstIncomplete = firstIncompleteStep(draft, roomFromUrl, meta, tariffs);
  if (stepNum > firstIncomplete) {
    replace(`/booking/${roomFromUrl.id}/${firstIncomplete}`);
    return;
  }

  renderStepMarkers(stepNum);
  renderSummary(roomFromUrl, draft, services, tariffs);
  renderFieldErrors({});
  showFormError('');

  const content = document.querySelector('#step-content');
  const form = document.querySelector('#booking-form');
  const prevBtn = document.querySelector('#prev-step');
  const nextBtn = document.querySelector('#next-step');
  const cancelBtn = document.querySelector('#cancel-draft');

  if (stepNum === 1) {
    content.innerHTML = step1;
    const select = document.querySelector('#space-select');
    for (const s of spaces) {
      const opt = document.createElement('option');
      opt.value = String(s.id);
      opt.textContent = `${s.name} — ${s.hourlyRate} ₽/ч, до ${s.capacity} чел.`;
      if (s.id === draft.spaceId) opt.selected = true;
      select.append(opt);
    }
    select.addEventListener('change', () => {
      const newRoom = spaces.find(s => s.id === Number(select.value));
      draft = applyRoomChange(draft, newRoom);
      saveDraft(draft);
      replace(`/booking/${newRoom.id}/1`);
      renderBooking(newRoom.id, 1);
    });
  }

  if (stepNum === 2) {
    content.innerHTML = step2;
    const date = form.querySelector('[name="date"]');
    const start = form.querySelector('[name="startHour"]');
    const hours = form.querySelector('[name="hours"]');
    const people = form.querySelector('[name="people"]');

    date.value = draft.date || meta.today;
    start.value = String(draft.startHour);
    hours.value = String(draft.hours);
    people.value = String(draft.people);

    const onChange = () => {
      draft = updateDraft({
        date: date.value,
        startHour: Number(start.value),
        hours: Number(hours.value),
        people: Number(people.value)
      });
      renderSummary(roomFromUrl, draft, services, tariffs);
    };
    [date, start, hours, people].forEach(el => el.addEventListener('input', onChange));
  }

  if (stepNum === 3) {
    content.innerHTML = step3;
    const box = document.querySelector('#service-options');
    const allowed = services.filter(s => roomFromUrl.services.includes(s.id));
    if (!allowed.length) {
      const p = document.createElement('p');
      p.textContent = 'Для этого помещения дополнительные услуги не предусмотрены.';
      box.append(p);
    }
    for (const s of allowed) {
      const label = document.createElement('label');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.name = 'serviceIds';
      cb.value = s.id;
      cb.checked = (draft.serviceIds || []).includes(s.id);
      cb.addEventListener('change', () => {
        const checked = [...box.querySelectorAll('input[name="serviceIds"]:checked')].map(x => x.value);
        draft = updateDraft({ serviceIds: checked });
        renderSummary(roomFromUrl, draft, services, tariffs);
      });
      label.append(cb, document.createTextNode(` ${s.name} — ${s.price} ₽`));
      box.append(label);
    }
  }

  if (stepNum === 4) {
    content.innerHTML = step4;
    const review = document.querySelector('#review');
    const chosen = services.filter(s => (draft.serviceIds || []).includes(s.id));
    const rows = [
      ['Помещение', roomFromUrl.name],
      ['Дата', draft.date],
      ['Время', `${draft.startHour}:00 — ${draft.startHour + draft.hours}:00 (${draft.hours} ч)`],
      ['Участников', String(draft.people)],
      ['Услуги', chosen.length ? chosen.map(s => s.name).join(', ') : 'нет']
    ];
    for (const [k, v] of rows) {
      const p = document.createElement('p');
      p.textContent = `${k}: ${v}`;
      review.append(p);
    }
    const price = calculatePrice(roomFromUrl, draft, services, tariffs);
    const totalP = document.createElement('p');
    totalP.className = 'price';
    totalP.textContent = `Итого: ${price.total} ₽`;
    review.append(totalP);
  }



  prevBtn.addEventListener('click', () => {
    if (stepNum === 1) navigate('/spaces');
    else navigate(`/booking/${roomFromUrl.id}/${stepNum - 1}`);
  });

  nextBtn.textContent = stepNum === 4 ? 'Подтвердить' : 'Продолжить';
  nextBtn.disabled = false;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const v = validateStep(stepNum, draft, roomFromUrl, meta, tariffs);
    renderFieldErrors(v.errors);
    showFormError('');
    if (!v.valid) return;

    if (stepNum < 4) {
      navigate(`/booking/${roomFromUrl.id}/${stepNum + 1}`);
      return;
    }

    isSubmitting = true;
    nextBtn.disabled = true;
    const oldText = nextBtn.textContent;
    nextBtn.textContent = 'Отправка…';

    try {
      const payload = {
        spaceId: draft.spaceId,
        date: draft.date,
        startHour: draft.startHour,
        hours: draft.hours,
        people: draft.people,
        serviceIds: draft.serviceIds
      };
      const created = await api.createBooking(payload);
      resetDraft();
      navigate(`/confirmation/${created.id}`);
    } catch (err) {
      if (err.status === 409) {
        const busy = await loadBusyIntervals(draft.spaceId, draft.date);
        navigate(`/booking/${roomFromUrl.id}/2`);
        setTimeout(() => {
          showFormError('Помещение уже занято на выбранное время. Выберите другое время.');
          showBusyHint(busy);
        }, 0);
      } else if (err.status === 422) {
        showFormError(err.message || 'Проверьте данные бронирования.');
      } else {
        showFormError((err.message || 'Ошибка сети') + '. Черновик сохранён — проверьте «Мои бронирования» или повторите позже.');
      }
    } finally {
      isSubmitting = false;
      nextBtn.disabled = false;
      nextBtn.textContent = oldText;
    }
  });

  cancelBtn.addEventListener('click', () => {
    if (confirm('Отменить оформление и удалить черновик?')) {
      resetDraft();
      navigate('/spaces');
    }
  });
}




async function renderConfirmation(id) {
  setTitle('Подтверждение');
  app.innerHTML = confirmation;
  const result = document.querySelector('#booking-result');
  result.textContent = 'Загрузка…';
  try {
    const b = await api.booking(id);
    result.innerHTML = '';
    const rows = [
      ['Номер брони', String(b.id)],
      ['Дата', b.date],
      ['Время', `${b.startHour}:00 — ${b.startHour + b.hours}:00 (${b.hours} ч)`],
      ['Участников', String(b.people)],
      ['Итого', `${b.total} ₽`]
    ];
    for (const [k, v] of rows) {
      const p = document.createElement('p');
      p.textContent = `${k}: ${v}`;
      result.append(p);
    }
  } catch (e) {
    result.textContent = `Не удалось загрузить бронь: ${e.message}`;
  }
}

async function handleRoute(matched) {
  switch (matched.name) {
    case 'home': return renderHome();
    case 'catalog': return renderCatalog();
    case 'detail': return renderDetail(matched.params.id);
    case 'booking': return renderBooking(matched.params.id, matched.params.step);
    case 'confirmation': return renderConfirmation(matched.params.id);
    case 'history': return renderHistory();
    default: return renderNotFound();
  }
}

startRouter(handleRoute);