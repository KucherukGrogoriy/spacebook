import { startRouter, navigate, replace, matchRoute } from './router.js';
import {
  home, catalog, detail, booking, confirmation, history, notFound, card
} from './views/templates.js';
import { api } from './services/api.js';

const app = document.querySelector('#app');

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
    const spaces = await api.spaces();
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
    status.textContent = `Не удалось загрузить каталог: ${e.message}`;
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
    if (!space) {
      app.innerHTML = notFound;
      setTitle('404');
      return;
    }
    name.textContent = space.name;
    desc.textContent = space.description;
    cap.textContent = `Вместимость: до ${space.capacity} человек`;
    rate.textContent = `${space.hourlyRate} ₽/ч`;
    start.setAttribute('href', `/booking/${space.id}/1`);
    setTitle(space.name);
  } catch (e) {
    if (e.status === 404) {
      app.innerHTML = notFound;
      setTitle('404');
    } else {
      showError(e.message, e.status);
    }
  }
}

function renderBooking(id, step) {
  setTitle('Бронирование');
  app.innerHTML = booking;
  // Заготовка этапа 3: пока просто показываем номер шага.
  const content = document.querySelector('#step-content');
  content.textContent = `Мастер бронирования: помещение ${id}, шаг ${step}. Реализация — этап 3.`;
}

function renderConfirmation(id) {
  setTitle('Подтверждение');
  app.innerHTML = confirmation;
  const result = document.querySelector('#booking-result');
  result.textContent = `Бронь №${id} оформлена. Детали появятся на этапе 6.`;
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
    list.textContent = `Не удалось загрузить брони: ${e.message}`;
  }
}

function renderNotFound() {
  setTitle('404');
  app.innerHTML = notFound;
}

async function handleRoute(matched) {
  switch (matched.name) {
    case 'home':
      return renderHome();
    case 'catalog':
      return renderCatalog();
    case 'detail':
      return renderDetail(matched.params.id);
    case 'booking':
      return renderBooking(matched.params.id, matched.params.step);
    case 'confirmation':
      return renderConfirmation(matched.params.id);
    case 'history':
      return renderHistory();
    default:
      return renderNotFound();
  }
}

startRouter(handleRoute);