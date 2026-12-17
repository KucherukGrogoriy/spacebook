const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function localDateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function todayKey(meta) {
  return meta && meta.today ? meta.today : localDateKey(new Date());
}

export function validateStep(step, draft, room, meta, tariffs) {
  const errors = {};
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: { form: 'Черновик повреждён' } };
  }
  const s = Number(step);

  if (s === 1 || s === 4) {
    if (!draft.spaceId) errors.spaceId = 'Выберите помещение';
    else if (room && draft.spaceId !== room.id) errors.spaceId = 'Помещение не совпадает с адресом';
  }

  if (s === 2 || s === 4) {
    const date = draft.date;
    if (!date || !DATE_RE.test(date)) {
      errors.date = 'Укажите дату в формате ГГГГ-ММ-ДД';
    } else {
      const d = new Date(date + 'T12:00:00');
      if (Number.isNaN(+d) || localDateKey(d) !== date) errors.date = 'Некорректная календарная дата';
      else if (date < todayKey(meta)) errors.date = 'Дата не может быть в прошлом';
    }

    const start = Number(draft.startHour);
    const hours = Number(draft.hours);
    const open = tariffs ? tariffs.openHour : 9;
    const close = tariffs ? tariffs.closeHour : 20;
    const minH = tariffs ? tariffs.minHours : 1;
    const maxH = tariffs ? tariffs.maxHours : 8;

    if (!Number.isInteger(start) || start < open || start > close - 1) {
      errors.startHour = `Начало — целое число от ${open} до ${close - 1}`;
    }
    if (!Number.isInteger(hours) || hours < minH || hours > maxH) {
      errors.hours = `Продолжительность — целое число от ${minH} до ${maxH}`;
    }
    if (Number.isInteger(start) && Number.isInteger(hours) && start + hours > close) {
      errors.hours = `Бронирование должно закончиться не позже ${close}:00`;
    }

    const people = Number(draft.people);
    const cap = room ? room.capacity : Infinity;
    if (!Number.isInteger(people) || people < 1 || people > cap) {
      errors.people = `Участников — целое число от 1 до ${room ? cap : 'вместимости'}`;
    }
  }

  if (s === 3 || s === 4) {
    const ids = Array.isArray(draft.serviceIds) ? draft.serviceIds : [];
    if (new Set(ids).size !== ids.length) errors.serviceIds = 'Услуги не должны повторяться';
    if (room && ids.some(id => !room.services.includes(id))) {
      errors.serviceIds = 'Выбраны услуги, недоступные для помещения';
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateDraft(draft, room, meta, tariffs) {
  return validateStep(4, draft, room, meta, tariffs);
}

export function firstIncompleteStep(draft, room, meta, tariffs) {
  for (let step = 1; step <= 4; step++) {
    if (!validateStep(step, draft, room, meta, tariffs).valid) return step;
  }
  return 4;
}