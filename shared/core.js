/*
  shared/core.js — единый движок PeşəSim: шаги, метрики, таймер, отчёт, сертификат, AZ/RU
  Владелец: Shared-owner · спецификация: docs/00-CONTRACT.md (§5–§10)

  Классический скрипт, создаёт window.PSim. Пока модуль не вызвал PSim.init, страница не меняется:
  доступны только утилиты (i18n, theme, store, cert, fmt, camera, device).

  Оглавление
  1. Утилиты и иконки
  2. Словарь и i18n
  3. Хранилище
  4. Устройство, камера, тема
  5. Интерфейсные блоки: toast, modal, choices, hotspot
  6. Сертификат: DOM, PNG, печать
  7. Запуск симуляции: каркас, шаги, отчёт
*/
(function () {
  'use strict';

  /* ======================================================================== */
  /* 1. Утилиты и иконки                                                      */
  /* ======================================================================== */

  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const METRICS = ['accuracy', 'safety', 'speed'];
  const TRK = { clinic: 'CLN', robotics: 'ROB', it: 'ITL', car: 'CAR' };
  /* Названия для сертификатов из хранилища. Модули 2 и 3 добавляются сюда при подключении к ядру. */
  const TRACK_TITLES = {
    clinic: { az: 'Stomatologiya simulyatoru', ru: 'Стоматологический симулятор' },
    car: { az: 'VR Avtoservis', ru: 'VR Автосервис' }
  };

  const ICONS = {
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    alert: '<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3ZM12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10ZM9 21v-8h6v8"/>',
    next: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    retry: '<path d="M3 12a9 9 0 1 0 3-6.700L3 8M3 3v5h5"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    print: '<path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2M6 14h12v7H6z"/>',
    logo: '<path d="M12 2.500 20.500 7v10L12 21.500 3.500 17V7L12 2.500Z"/><path d="m8.500 12 2.500 2.500 4.500-5"/>'
  };
  const icon = (name) =>
    '<svg class="ps-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>';

  /** Создать элемент: el('p.ps-x', { атрибуты, on… }, дети). html — только для своих иконок. */
  function el(spec, props, ...kids) {
    const [tag, ...cls] = spec.split('.');
    const node = document.createElement(tag);
    if (cls.length) node.className = cls.join(' ');
    Object.entries(props || {}).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else if (k === 'html') node.innerHTML = v;
      else if (k === 'style') node.style.cssText = v;
      else node.setAttribute(k, v === true ? '' : v);
    });
    node.append(...kids.flat(Infinity).filter((x) => x != null && x !== false));
    return node;
  }
  const button = (cls, label, iconName, onClick, props) => {
    const b = el('button.ps-btn' + cls, Object.assign({ type: 'button', onclick: onClick }, props));
    if (iconName) b.innerHTML = icon(iconName);
    b.append(el('span', null, label));
    return b;
  };

  const fmt = {
    /** Секунды в виде "01:05". */
    time(sec) {
      const s = Math.max(0, Math.round(Number(sec) || 0));
      return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    }
  };
  const pad = (n) => String(n).padStart(2, '0');
  const fmtDate = (iso) => { const d = new Date(iso); return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear(); };
  const signed = (n) => (n > 0 ? '+' : '−') + Math.abs(n);
  const toneOf = (v) => (v >= 70 ? 'is-good' : v >= 40 ? 'is-mid' : 'is-bad');

  /* ======================================================================== */
  /* 2. Словарь и i18n                                                        */
  /* ======================================================================== */

  const DICT = {
    az: {
      'common.start': 'Addımı başla',
      'common.next': 'Növbəti',
      'common.finish': 'Hesabata keç',
      'common.retry': 'Yenidən keç',
      'common.hub': 'Baş səhifə',
      'common.timeLeft': 'Qalan vaxt',
      'common.correct': 'Düzgündür',
      'common.partial': 'Qismən düzgündür',
      'common.wrong': 'Səhvdir',
      'common.why': 'Niyə?',
      'common.goal': 'Tapşırıq',
      'common.limit': 'Vaxt limiti',
      'common.noLimit': 'Limitsiz',
      'common.step': 'Addım',
      'common.lang': 'Dil',
      'common.slow': 'Vaxtın 75%-dən çoxu sərf olundu: sürət −5.',
      'common.late': 'Vaxt bitdi: sürət −20.',
      'common.timeoutVerdict': 'Vaxt bitdi, addım tamamlanmadı.',
      'common.timeoutWhy': 'İş yerində qərarı vaxtında vermək lazımdır. Növbəti dəfə əvvəlcə ən vacib hərəkəti edin.',
      'common.timeoutMistake': 'Addım vaxtında tamamlanmadı.',
      'common.leaveTitle': 'Simulyasiyadan çıxmaq istəyirsiniz?',
      'common.leaveText': 'Cəhd hələ bitməyib. Çıxsanız, nəticə yadda saxlanmayacaq.',
      'common.leave': 'Çıx',
      'common.stay': 'Davam et',
      'metrics.title': 'Göstəricilər',
      'metrics.accuracy': 'Dəqiqlik',
      'metrics.accuracy.alt': 'Standartlar',
      'metrics.safety': 'Təhlükəsizlik',
      'metrics.safety.alt': 'Keyfiyyət',
      'metrics.speed': 'Sürət',
      'metrics.speed.alt': 'Stress',
      'report.title': 'Yekun hesabat',
      'report.passed': 'Cəhd uğurla tamamlandı',
      'report.failed': 'Bu dəfə keçid balı toplanmadı',
      'report.failedScore': 'Sertifikat üçün ən azı 70 bal lazımdır.',
      'report.failedCritical': 'Həlledici addımda səhv var. Bal kifayət etsə də, sertifikat verilmir.',
      'report.level': 'Səviyyə',
      'report.duration': 'Müddət',
      'report.steps': 'Addımlar',
      'report.step': 'Addım',
      'report.result': 'Nəticə',
      'report.time': 'Vaxt',
      'report.mistake': 'Səhv',
      'report.none': 'yoxdur',
      'report.mistakes': 'Səhvlərin təhlili',
      'report.clean': 'Səhv qeydə alınmadı.',
      'report.tipsTitle': 'Tövsiyələr',
      'report.attempt': 'Cəhdin ID-si',
      'report.disclaimer': 'Tədris simulyasiyası. Real iş üçün təlimat deyil.',
      'report.tips.accuracy': [
        'Qərar verməzdən əvvəl tapşırığın məqsədini bir daha oxuyun.',
        'Əvvəlcə yoxlayın və ölçün, sonra nəticə çıxarın.',
        'Səhvlərin təhlilini oxuyub simulyasiyanı təkrar keçin.'
      ],
      'report.tips.safety': [
        'İşə həmişə iş yerinin və özünüzün qorunmasından başlayın.',
        'Hər hərəkətdən əvvəl düşünün: nə səhv gedə bilər?',
        'Ardıcıllığı yadda saxlayın: təhlükəli mərhələlərdə sıra vacibdir.'
      ],
      'report.tips.speed': [
        'Addıma başlamazdan əvvəl vəziyyəti və məqsədi diqqətlə oxuyun: bu zaman vaxt getmir.',
        'Əvvəlcə ən vacib hərəkəti edin, qalanlarını sonra.',
        'Simulyasiyanı təkrar keçin: tanış ardıcıllıq daha az vaxt aparır.'
      ],
      'cert.title': 'Təlim sertifikatı',
      'cert.namePrompt': 'Sertifikat üçün ad və soyad',
      'cert.namePlaceholder': 'Ad Soyad',
      'cert.nameNeeded': 'Əvvəlcə adınızı yazın.',
      'cert.noName': 'Ad göstərilməyib',
      'cert.score': 'Bal',
      'cert.level': 'Səviyyə',
      'cert.date': 'Tarix',
      'cert.id': 'Cəhdin ID-si',
      'cert.disclaimer': 'Tədris simulyasiyası. Rəsmi dövlət sənədi deyil.',
      'cert.png': 'PNG yüklə',
      'cert.print': 'Çap et / PDF',
      'cert.error': 'PNG faylını yaratmaq alınmadı.',
      'camera.denied': 'Kameraya icazə verilmədi.',
      'camera.notFound': 'Kamera tapılmadı.',
      'camera.insecure': 'Kamera yalnız HTTPS və ya localhost üzərində işləyir.',
      'camera.failed': 'Kameranı açmaq alınmadı.',
      'xr.unavailable': 'VR bu cihazda əlçatan deyil.'
    },
    ru: {
      'common.start': 'Начать шаг',
      'common.next': 'Дальше',
      'common.finish': 'К отчёту',
      'common.retry': 'Пройти ещё раз',
      'common.hub': 'На хаб',
      'common.timeLeft': 'Осталось времени',
      'common.correct': 'Верно',
      'common.partial': 'Частично верно',
      'common.wrong': 'Неверно',
      'common.why': 'Почему?',
      'common.goal': 'Задача',
      'common.limit': 'Лимит времени',
      'common.noLimit': 'Без лимита',
      'common.step': 'Шаг',
      'common.lang': 'Язык',
      'common.slow': 'Ушло больше 75% времени: скорость −5.',
      'common.late': 'Время вышло: скорость −20.',
      'common.timeoutVerdict': 'Время вышло, шаг не завершён.',
      'common.timeoutWhy': 'На рабочем месте решение нужно принять вовремя. В следующий раз начните с самого важного действия.',
      'common.timeoutMistake': 'Шаг не завершён вовремя.',
      'common.leaveTitle': 'Выйти из симуляции?',
      'common.leaveText': 'Попытка ещё не закончена. Если выйти, результат не сохранится.',
      'common.leave': 'Выйти',
      'common.stay': 'Продолжить',
      'metrics.title': 'Показатели',
      'metrics.accuracy': 'Точность',
      'metrics.accuracy.alt': 'Стандарты',
      'metrics.safety': 'Безопасность',
      'metrics.safety.alt': 'Качество',
      'metrics.speed': 'Скорость',
      'metrics.speed.alt': 'Стресс',
      'report.title': 'Итоговый отчёт',
      'report.passed': 'Попытка пройдена',
      'report.failed': 'В этот раз проходной балл не набран',
      'report.failedScore': 'Для сертификата нужно не меньше 70 баллов.',
      'report.failedCritical': 'Есть ошибка на критическом шаге. Сертификат не выдаётся, даже если баллов достаточно.',
      'report.level': 'Уровень',
      'report.duration': 'Длительность',
      'report.steps': 'Шаги',
      'report.step': 'Шаг',
      'report.result': 'Результат',
      'report.time': 'Время',
      'report.mistake': 'Ошибка',
      'report.none': 'нет',
      'report.mistakes': 'Разбор ошибок',
      'report.clean': 'Ошибок не было.',
      'report.tipsTitle': 'Рекомендации',
      'report.attempt': 'ID попытки',
      'report.disclaimer': 'Учебная симуляция. Не является инструкцией для реальной работы.',
      'report.tips.accuracy': [
        'Прежде чем принять решение, ещё раз прочитайте цель задания.',
        'Сначала проверьте и измерьте, потом делайте вывод.',
        'Прочитайте разбор ошибок и пройдите симуляцию ещё раз.'
      ],
      'report.tips.safety': [
        'Всегда начинайте с защиты рабочего места и себя.',
        'Перед каждым действием спросите себя: что может пойти не так?',
        'Запомните порядок действий: на опасных этапах он решает всё.'
      ],
      'report.tips.speed': [
        'Внимательно читайте ситуацию и цель до начала шага: в это время таймер не идёт.',
        'Сначала делайте самое важное, остальное потом.',
        'Пройдите симуляцию ещё раз: знакомый порядок занимает меньше времени.'
      ],
      'cert.title': 'Сертификат об обучении',
      'cert.namePrompt': 'Имя и фамилия для сертификата',
      'cert.namePlaceholder': 'Имя Фамилия',
      'cert.nameNeeded': 'Сначала укажите имя.',
      'cert.noName': 'Имя не указано',
      'cert.score': 'Балл',
      'cert.level': 'Уровень',
      'cert.date': 'Дата',
      'cert.id': 'ID попытки',
      'cert.disclaimer': 'Учебная симуляция. Не является государственным документом.',
      'cert.png': 'Скачать PNG',
      'cert.print': 'Печать / PDF',
      'cert.error': 'Не удалось создать PNG.',
      'camera.denied': 'Доступ к камере не разрешён.',
      'camera.notFound': 'Камера не найдена.',
      'camera.insecure': 'Камера работает только по HTTPS или на localhost.',
      'camera.failed': 'Не удалось включить камеру.',
      'xr.unavailable': 'VR недоступен на этом устройстве.'
    }
  };
  let moduleDict = { az: {}, ru: {} };
  let rerender = () => {};

  const LS = 'psim.v1.';
  function read(key, fallback) {
    let raw = null;
    try { raw = localStorage.getItem(LS + key); } catch (e) { return fallback; }
    if (raw === null) return fallback;
    try { return JSON.parse(raw); } catch (e) { return raw; }
  }
  function write(key, value) {
    try { localStorage.setItem(LS + key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }

  let current = read('lang', 'az') === 'ru' ? 'ru' : 'az';

  const i18n = {
    /** Текущий язык: 'az' или 'ru'. */
    get lang() { return current; },
    /** Сменить язык, сохранить выбор и сообщить модулю событием psim:lang. */
    set(next) {
      const l = next === 'ru' ? 'ru' : 'az';
      if (l === current) return;
      current = l;
      write('lang', l);
      document.documentElement.lang = l;
      document.querySelectorAll('[data-ps-live]').forEach((n) => { if (live.has(n)) n.textContent = tr(live.get(n)); });
      i18n.apply(document);
      rerender();
      document.dispatchEvent(new CustomEvent('psim:lang', { detail: { lang: l } }));
    },
    /** Перевод по ключу: сначала строки модуля, потом общий словарь. Неизвестный ключ возвращается как есть. */
    t(key) {
      const own = moduleDict[current] || {};
      if (key in own) return own[key];
      return key in DICT[current] ? DICT[current][key] : key;
    },
    /** Перевести все [data-i18n="key"] внутри root. */
    apply(root) {
      (root || document).querySelectorAll('[data-i18n]').forEach((n) => { n.textContent = i18n.t(n.dataset.i18n); });
    }
  };
  const t = i18n.t;
  /** Текст {az, ru} или строка на текущем языке. */
  const tr = (o) => (o == null ? '' : typeof o === 'object' ? o[current] || o.az || '' : String(o));
  const bothOf = (key) => ({ az: DICT.az[key], ru: DICT.ru[key] });

  /* Тексты внутри интерактива модуля, которые core обновляет при смене языка без перерисовки шага. */
  const live = new WeakMap();
  function liveText(spec, text) {
    const n = el(spec, { 'data-ps-live': true }, tr(text));
    live.set(n, text);
    return n;
  }

  /* ======================================================================== */
  /* 3. Хранилище                                                             */
  /* ======================================================================== */

  const store = {
    /** Все попытки, новые в начале. */
    attempts() {
      const list = read('attempts', []);
      return Array.isArray(list) ? list.filter((a) => a && a.id && a.metrics) : [];
    },
    /** Лучшая попытка по треку или null. Пройденная всегда выше непройденной. */
    best(track) {
      return store.attempts().filter((a) => a.track === track)
        .sort((a, b) => (Number(b.passed) - Number(a.passed)) || (b.score - a.score))[0] || null;
    },
    /** Профиль участника: { name }. */
    profile() {
      const p = read('profile', null);
      return { name: p && typeof p.name === 'string' ? p.name : '' };
    },
    /** Сохранить профиль. */
    setProfile(p) { write('profile', { name: String((p && p.name) || '').slice(0, 60) }); }
  };

  function attemptId(track) {
    const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const out = [];
    /* 252 = 36 × 7: отбрасываем хвост, чтобы все символы были равновероятны */
    while (out.length < 6) crypto.getRandomValues(new Uint8Array(12)).forEach((b) => { if (b < 252 && out.length < 6) out.push(abc[b % 36]); });
    const d = new Date();
    return 'PSIM-' + (TRK[track] || 'GEN') + '-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + out.join('');
  }
  const scoreOf = (m) => Math.round(m.accuracy * 0.4 + m.safety * 0.4 + m.speed * 0.2);
  const levelOf = (s) => (s >= 90 ? 'Expert-ready' : s >= 80 ? 'Proficient' : s >= 70 ? 'Qualified' : 'Not yet');

  /* ======================================================================== */
  /* 4. Устройство, камера, тема                                              */
  /* ======================================================================== */

  const once = (fn) => { let p = null; return () => (p = p || Promise.resolve().then(fn).then(Boolean, () => false)); };
  const askCamera = once(async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return false;
    return (await navigator.mediaDevices.enumerateDevices()).some((d) => d.kind === 'videoinput');
  });
  const askVR = once(() => navigator.xr && navigator.xr.isSessionSupported('immersive-vr'));
  const askAR = once(() => navigator.xr && navigator.xr.isSessionSupported('immersive-ar'));
  /** Возможности устройства. Промисы никогда не отклоняются. */
  const device = {
    get isMobile() { return matchMedia('(pointer: coarse)').matches && window.innerWidth < 1024; },
    get hasCamera() { return askCamera(); },
    get xrVR() { return askVR(); },
    get xrAR() { return askAR(); }
  };

  let stream = null;
  let streamVideo = null;
  let cameraTicket = 0;
  const camera = {
    /** Включить камеру в videoEl. При отказе промис отклоняется; err.reason — готовый текст {az, ru}. */
    async start(videoEl, opts) {
      const facing = (opts && opts.facing) || 'environment';
      const fail = (key, cause) => Object.assign(new Error(DICT.ru[key]), { name: (cause && cause.name) || 'CameraError', reason: bothOf(key), cause });
      if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw fail('camera.insecure');
      camera.stop();
      const ticket = cameraTicket;
      let s;
      try {
        s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing } }, audio: false });
      } catch (e) {
        throw fail(e.name === 'NotAllowedError' ? 'camera.denied' : e.name === 'NotFoundError' ? 'camera.notFound' : 'camera.failed', e);
      }
      /* пока пользователь отвечал на запрос, шаг мог закончиться */
      if (ticket !== cameraTicket) { s.getTracks().forEach((tk) => tk.stop()); throw fail('camera.failed'); }
      stream = s;
      streamVideo = videoEl;
      videoEl.muted = true;
      videoEl.setAttribute('playsinline', '');
      videoEl.srcObject = s;
      await videoEl.play().catch(() => {});
      return s;
    },
    /** Остановить камеру и отвязать видео. */
    stop() {
      cameraTicket += 1;
      if (stream) stream.getTracks().forEach((tk) => tk.stop());
      if (streamVideo) streamVideo.srcObject = null;
      stream = null;
      streamVideo = null;
    }
  };

  const theme = {
    /** Значение CSS-переменной, например для 3D-сцен. */
    get(name) { return getComputedStyle(document.body).getPropertyValue(name).trim(); }
  };

  /* ======================================================================== */
  /* 5. Интерфейсные блоки                                                    */
  /* ======================================================================== */

  /** Короткое уведомление. type: info | success | warning | danger. */
  function toast(text, type) {
    const kind = ['success', 'warning', 'danger'].indexOf(type) >= 0 ? type : 'info';
    let box = document.querySelector('.ps-toasts');
    if (!box) {
      box = el('div.ps-toasts', { role: 'status', 'aria-live': 'polite' });
      document.body.append(box);
    }
    const item = el('div.ps-toast.ps-toast--' + kind, { html: icon(kind === 'success' ? 'check' : kind === 'info' ? 'info' : 'alert') });
    item.append(liveText('span', text));
    box.append(item);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => item.remove(), 5000);
  }

  /** Модальный вопрос. Promise<boolean>: true, если нажата кнопка подтверждения. */
  function confirmModal(o) {
    return new Promise((resolve) => {
      const d = el('dialog.ps-modal', { 'aria-labelledby': 'ps-modal-title' });
      const yes = button('.ps-btn--ghost', '', null, () => d.close('yes'));
      const no = button('.ps-btn--primary', '', null, () => d.close(''));
      yes.replaceChildren(liveText('span', o.yes));
      no.replaceChildren(liveText('span', o.no));
      const title = liveText('h2', o.title);
      title.id = 'ps-modal-title';
      d.append(title, liveText('p', o.text), el('div.ps-modal__actions', null, no, yes));
      d.addEventListener('close', () => { d.remove(); resolve(d.returnValue === 'yes'); });
      document.body.append(d);
      d.showModal();
      no.focus();
    });
  }

  /** Список вариантов: мышь, Tab + Enter, клавиши 1–9. После выбора блокируется. */
  function choices(container, options, onPick) {
    const list = el('div.ps-choice-list', { role: 'group' });
    let locked = false;
    const pick = (o, b) => {
      if (locked) return;
      locked = true;
      document.removeEventListener('keydown', onKey);
      items.forEach((x) => { x.disabled = true; });
      b.setAttribute('aria-pressed', 'true');
      onPick(o.id);
    };
    const items = options.map((o, i) => {
      const b = el('button.ps-choice', { type: 'button', 'aria-pressed': 'false', 'data-id': o.id },
        el('span.ps-choice__key', { 'aria-hidden': 'true' }, String(i + 1)),
        el('span.ps-choice__text', null, liveText('span', o.label), o.hint && liveText('small', o.hint)));
      b.addEventListener('click', () => pick(o, b));
      return b;
    });
    function onKey(e) {
      if (!list.isConnected) { document.removeEventListener('keydown', onKey); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !/^[1-9]$/.test(e.key)) return;
      if (document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      const b = items[Number(e.key) - 1];
      if (b) { e.preventDefault(); b.click(); }
    }
    document.addEventListener('keydown', onKey);
    list.append(...items);
    container.append(list);
    return list;
  }

  /** Точка поверх сцены; x и y в процентах от контейнера. */
  function hotspot(container, o) {
    const b = el('button.ps-hotspot', { type: 'button', 'data-id': o.id, style: 'left:' + Number(o.x) + '%;top:' + Number(o.y) + '%' });
    b.append(liveText('span.ps-hotspot__label', o.label));
    container.append(b);
    return b;
  }

  function meter(key, value) {
    return el('div.ps-meter.' + toneOf(value), { 'data-metric': key, style: '--value:' + value / 100 },
      el('span.ps-meter__label', null, t('metrics.' + key), el('span.ps-meter__alt', null, ' / ' + t('metrics.' + key + '.alt'))),
      el('span.ps-meter__value', null, String(value)),
      el('span.ps-meter__track', { role: 'meter', 'aria-label': t('metrics.' + key), 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(value) }, el('span.ps-meter__bar')));
  }

  /* ======================================================================== */
  /* 6. Сертификат                                                            */
  /* ======================================================================== */

  const titleOf = (track) => TRACK_TITLES[track] || { az: 'PraktIQ', ru: 'PraktIQ' };
  const accentName = (track) => '--ps-track-' + (track in TRK ? track : 'hub');

  const cert = {
    /** Нарисовать карточку сертификата в element. */
    render(attempt, element) {
      const fact = (k, v, cls) => el('div' + (cls || ''), null, el('dt', null, t(k)), el('dd', null, v));
      const card = el('article.ps-cert', { style: '--ps-accent:var(' + accentName(attempt.track) + ')', 'aria-label': t('cert.title') },
        el('header.ps-cert__head', null, el('span.ps-cert__brand', { html: icon('logo') + '<span>PraktIQ</span>' }), el('span.ps-cert__kind', null, t('cert.title'))),
        el('div.ps-cert__main', null,
          el('div', null,
            el('p.ps-cert__name', null, store.profile().name || t('cert.noName')),
            el('p.ps-cert__track', null, tr(titleOf(attempt.track)))),
          el('p.ps-cert__score', null, el('b', null, String(attempt.score)), el('span', null, '/ 100'))),
        el('dl.ps-cert__metrics', null, METRICS.map((k) => fact('metrics.' + k, String(attempt.metrics[k])))),
        el('dl.ps-cert__facts', null, fact('cert.level', attempt.level), fact('cert.date', fmtDate(attempt.finishedAt)), fact('cert.id', attempt.id, '.ps-cert__id')),
        el('p.ps-cert__note', null, t('cert.disclaimer')));
      element.replaceChildren(card);
      return card;
    },

    /** Скачать сертификат картинкой 1200×675. */
    async downloadPNG(attempt) {
      const W = 1200;
      const H = 675;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const g = c.getContext('2d');
      const css = (n) => theme.get(n);
      const accent = css(accentName(attempt.track));
      const font = (w, px, fam) => w + ' ' + px + 'px ' + css('--ps-font-' + fam);
      const name = store.profile().name || t('cert.noName');
      if (document.fonts) {
        const sample = name + ' əğışçöüƏĞİŞÇÖÜ Абв 0123';
        await Promise.all([font(700, 40, 'display'), font(600, 40, 'display'), font(400, 20, 'body'), font(600, 20, 'mono'), font(400, 20, 'mono')].map((f) => document.fonts.load(f, sample).catch(() => {})));
        await document.fonts.ready;
      }
      const text = (s, x, y, f, color, align) => { g.font = f; g.fillStyle = color; g.textAlign = align || 'left'; g.fillText(s, x, y); };
      const fit = (s, w, px, max, fam) => { let p = px; do { g.font = font(w, p, fam); p -= 2; } while (g.measureText(s).width > max && p > 18); return g.font; };

      g.fillStyle = css('--ps-bg');
      g.fillRect(0, 0, W, H);
      g.strokeStyle = css('--ps-bg-grid');
      g.lineWidth = 1;
      g.beginPath();
      for (let x = 0.5; x < W; x += 32) { g.moveTo(x, 0); g.lineTo(x, H); }
      for (let y = 0.5; y < H; y += 32) { g.moveTo(0, y); g.lineTo(W, y); }
      g.stroke();
      g.fillStyle = css('--ps-surface');
      g.fillRect(36, 36, W - 72, H - 72);
      g.strokeStyle = accent;
      g.lineWidth = 2;
      g.strokeRect(36, 36, W - 72, H - 72);

      text('PraktIQ', 84, 112, font(700, 34, 'display'), accent);
      text(t('cert.title'), W - 84, 110, font(400, 22, 'body'), css('--ps-text-2'), 'right');
      text(name, 84, 236, fit(name, 600, 56, 740, 'display'), css('--ps-text'));
      const title = tr(titleOf(attempt.track));
      text(title, 84, 288, fit(title, 400, 28, 740, 'body'), css('--ps-text-2'));
      text(String(attempt.score), W - 84, 250, font(600, 120, 'mono'), accent, 'right');
      text('/ 100', W - 84, 292, font(400, 24, 'mono'), css('--ps-text-2'), 'right');

      METRICS.forEach((k, i) => {
        const x = 84 + i * 352;
        const v = attempt.metrics[k];
        text(t('metrics.' + k), x, 376, font(400, 20, 'body'), css('--ps-text-2'));
        text(String(v), x + 328, 376, font(600, 22, 'mono'), css('--ps-text'), 'right');
        g.fillStyle = css('--ps-surface-3');
        g.fillRect(x, 392, 328, 8);
        g.fillStyle = css(v >= 70 ? '--ps-success' : v >= 40 ? '--ps-warning' : '--ps-danger');
        g.fillRect(x, 392, 328 * v / 100, 8);
      });
      [[84, 'cert.level', attempt.level], [84 + 352, 'cert.date', fmtDate(attempt.finishedAt)], [84 + 620, 'cert.id', attempt.id]].forEach(([x, k, v]) => {
        text(t(k), x, 472, font(400, 18, 'body'), css('--ps-text-muted'));
        text(v, x, 506, font(600, 24, 'mono'), css('--ps-text'));
      });
      text(t('cert.disclaimer'), 84, 590, font(400, 18, 'body'), css('--ps-text-muted'));

      const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
      if (!blob) throw new Error('toBlob');
      const url = URL.createObjectURL(blob);
      const a = el('a', { href: url, download: attempt.id + '.png' });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
  };

  /* Печать: на лист попадает только копия сертификата, даже если нажать Ctrl+P. */
  window.addEventListener('beforeprint', () => {
    const list = document.querySelectorAll('.ps-cert');
    const card = list[list.length - 1];
    if (!card || $('ps-print')) return;
    document.body.append(el('div', { id: 'ps-print' }, card.cloneNode(true)));
    document.body.classList.add('ps-printing');
  });
  window.addEventListener('afterprint', () => {
    document.body.classList.remove('ps-printing');
    const copy = $('ps-print');
    if (copy) copy.remove();
  });

  /* ======================================================================== */
  /* 7. Запуск симуляции                                                      */
  /* ======================================================================== */

  /** Запустить симуляцию. Описание cfg: §7.1 контракта. */
  function init(cfg) {
    if (init.started) { console.warn('PSim.init: симуляция уже запущена'); return; }
    init.started = true;
    moduleDict = Object.assign({ az: {}, ru: {} }, cfg.i18n);
    TRACK_TITLES[cfg.track] = cfg.title;

    const ui = { topbar: $('ps-topbar'), metrics: $('ps-metrics'), stage: $('ps-stage'), feedback: $('ps-feedback'), report: $('ps-report') };
    const steps = cfg.steps;
    const m = { accuracy: 100, safety: 100, speed: 100 };
    const log = [];
    let index = 0;
    let phase = 'context'; // context → action → feedback → … → report
    let startedAt = null;
    let failedCritical = false;
    let ticker = 0;
    let left = () => Infinity;
    let shown = null;   // данные открытого разбора
    let attempt = null;

    document.documentElement.lang = current;
    ui.topbar.classList.add('ps-topbar');
    ui.metrics.classList.add('ps-metrics');
    ui.metrics.setAttribute('aria-live', 'off');
    if (!ui.stage.hasAttribute('tabindex')) ui.stage.tabIndex = -1;

    /* ---- Верхняя панель и метрики ---- */
    async function leave(e) {
      if (e) e.preventDefault();
      const busy = startedAt && phase !== 'report';
      if (busy && !(await confirmModal({ title: bothOf('common.leaveTitle'), text: bothOf('common.leaveText'), yes: bothOf('common.leave'), no: bothOf('common.stay') }))) return;
      location.href = '../index.html';
    }

    function drawTopbar() {
      const focusedLang = document.activeElement && document.activeElement.closest('.ps-topbar__lang') ? current : null;
      const total = steps.length;
      const doneSteps = phase === 'report' ? total : index + (phase === 'feedback' ? 1 : 0);
      const label = phase === 'report' ? t('report.title') : t('common.step') + ' ' + (index + 1) + ' / ' + total;
      const langs = el('div.ps-topbar__lang', { role: 'group', 'aria-label': t('common.lang') }, ['az', 'ru'].map((l) =>
        el('button', { type: 'button', lang: l, 'data-lang': l, 'aria-pressed': String(l === current), onclick: () => i18n.set(l) }, l.toUpperCase())));
      const hub = button('.ps-btn--ghost.ps-btn--sm.ps-topbar__hub', t('common.hub'), 'home', leave, { 'aria-label': t('common.hub') });
      ui.topbar.replaceChildren(
        el('a.ps-topbar__brand', { href: '../index.html', onclick: leave, html: icon('logo') + '<span>PraktIQ</span>', 'aria-label': 'PraktIQ' }),
        el('div.ps-topbar__track', { title: tr(cfg.title) }, el('i.ps-topbar__dot'), el('span.ps-topbar__title', null, tr(cfg.title)),
          (cfg.mode || []).map((x) => el('span.ps-badge-mode', null, x))),
        el('div.ps-topbar__progress', null, el('span', null, label),
          el('div.ps-progress', { role: 'progressbar', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-valuenow': String(doneSteps), style: '--value:' + doneSteps / total }, el('span.ps-progress__bar'))),
        el('div.ps-topbar__timer', null, el('span.ps-timer', { role: 'timer', 'aria-label': t('common.timeLeft'), hidden: true })),
        langs, hub);
      if (focusedLang) langs.querySelector('[data-lang="' + focusedLang + '"]').focus();
      drawTimer();
    }

    function drawTimer() {
      const node = ui.topbar.querySelector('.ps-timer');
      const sec = left();
      if (!node) return;
      node.hidden = phase !== 'action' || sec === Infinity;
      if (node.hidden) return;
      const text = fmt.time(Math.ceil(sec));
      if (node.textContent !== text) node.textContent = text;
      node.classList.toggle('is-low', sec <= 10);
    }

    function drawMetrics(deltas) {
      ui.metrics.setAttribute('aria-label', t('metrics.title'));
      ui.metrics.replaceChildren(el('h2.ps-metrics__title', null, t('metrics.title')), ...METRICS.map((k) => meter(k, m[k])));
      if (!deltas) return;
      METRICS.filter((k) => deltas[k]).forEach((k) => {
        const row = ui.metrics.querySelector('[data-metric="' + k + '"]');
        const old = m[k] - deltas[k];
        row.style.setProperty('--value', old / 100);
        row.getBoundingClientRect();
        row.style.setProperty('--value', m[k] / 100);
        const bubble = el('span.ps-meter__delta', { 'aria-hidden': 'true' }, signed(deltas[k]));
        row.append(bubble);
        setTimeout(() => bubble.remove(), 1600);
      });
    }

    /* ---- Контекст ---- */
    function drawContext() {
      const s = steps[index];
      ui.stage.replaceChildren(el('section.ps-context.ps-card', null,
        el('p.ps-context__step', null, t('common.step') + ' ' + (index + 1) + ' / ' + steps.length),
        el('h1', null, tr(s.title)),
        el('p', null, tr(s.context)),
        el('p.ps-context__goal', null, el('strong', null, t('common.goal') + ': '), tr(s.goal)),
        el('p.ps-context__limit', null, t('common.limit') + ': ', el('b', null, s.timeLimitSec ? fmt.time(s.timeLimitSec) : t('common.noLimit'))),
        button('.ps-btn--primary', t('common.start'), 'next', begin)));
    }

    function showContext() {
      phase = 'context';
      left = () => Infinity;
      ui.feedback.replaceChildren();
      drawTopbar();
      drawMetrics();
      drawContext();
      window.scrollTo(0, 0);
      ui.stage.querySelector('.ps-btn--primary').focus({ preventScroll: true });
    }

    /* ---- Действие ---- */
    function begin() {
      const s = steps[index];
      const limit = s.timeLimitSec || 0;
      const t0 = performance.now();
      const spent = () => (performance.now() - t0) / 1000;
      const late = [];
      let sent = false;
      if (!startedAt) startedAt = new Date();
      phase = 'action';
      left = () => (limit ? Math.max(0, limit - spent()) : Infinity);
      ui.stage.replaceChildren();
      ui.feedback.replaceChildren();
      drawTopbar();

      const api = {
        get lang() { return current; },
        t: i18n.t,
        timeLeft: () => left(),
        onTimeout(fn) { late.push(fn); },
        toast,
        ui: { choices, hotspot },
        submit(r) {
          if (sent) { console.warn('PSim: повторный api.submit на шаге «' + s.id + '» проигнорирован'); return; }
          sent = true;
          document.querySelectorAll('.ps-toast').forEach((x) => x.remove()); // не закрывают кнопку «Дальше»
          clearInterval(ticker);
          const timeSec = limit ? Math.min(limit, spent()) : spent();
          const timedOut = limit > 0 && left() <= 0;
          const slow = !timedOut && limit > 0 && timeSec > limit * 0.75;
          left = () => Infinity;
          if (s.unmount) s.unmount(ui.stage);

          const d = Object.assign({ accuracy: 0, safety: 0, speed: 0 }, r.deltas);
          d.speed -= timedOut ? 20 : slow ? 5 : 0;
          const applied = {};
          METRICS.forEach((k) => {
            const before = m[k];
            m[k] = clamp(Math.round(before + (Number(d[k]) || 0)), 0, 100);
            applied[k] = m[k] - before;
          });
          if (s.critical && r.correct === false) failedCritical = true;
          log.push({
            entry: { id: s.id, correct: r.correct, timeSec: Math.round(timeSec), answer: r.answer == null ? '' : String(r.answer), mistake: r.mistake || null },
            title: s.title, explain: r.explain
          });
          phase = 'feedback';
          shown = { r, applied, note: timedOut ? 'common.late' : slow ? 'common.slow' : null };
          drawTopbar();
          drawMetrics(applied);
          document.dispatchEvent(new CustomEvent('psim:submit', { detail: { index, result: r, metrics: Object.assign({}, m) } }));
          drawFeedback();
          ui.feedback.querySelector('.ps-btn--primary').focus({ preventScroll: true });
        }
      };

      document.dispatchEvent(new CustomEvent('psim:step', { detail: { index, step: s } }));
      s.mount(ui.stage, api);
      if (sent) return;
      ui.stage.focus({ preventScroll: true });
      ticker = setInterval(() => {
        drawTimer();
        if (left() > 0 || sent) return;
        late.forEach((fn) => { if (!sent) fn(); });
        /* модуль не ответил сам: -20 к скорости добавит submit */
        if (!sent) {
          api.submit({
            correct: false, deltas: { safety: -10 }, verdict: bothOf('common.timeoutVerdict'),
            explain: bothOf('common.timeoutWhy'), mistake: bothOf('common.timeoutMistake')
          });
        }
      }, 200);
    }

    /* ---- Обратная связь ---- */
    const kindOf = (c) => (c === true ? 'success' : c === 'partial' ? 'warning' : 'danger');
    const wordOf = (c) => t(c === true ? 'common.correct' : c === 'partial' ? 'common.partial' : 'common.wrong');

    function drawFeedback() {
      const { r, applied, note } = shown;
      const kind = kindOf(r.correct);
      const last = index === steps.length - 1;
      ui.feedback.replaceChildren(el('section.ps-feedback.ps-feedback--' + kind, { role: 'status' },
        el('div.ps-feedback__icon', { html: icon(kind === 'success' ? 'check' : kind === 'warning' ? 'alert' : 'x') }),
        el('div.ps-feedback__body', null,
          el('h2', null, wordOf(r.correct)),
          el('p.ps-feedback__verdict', null, tr(r.verdict)),
          el('p', null, el('strong', null, t('common.why') + ' '), tr(r.explain)),
          note && el('p.ps-feedback__note', null, t(note)),
          el('div.ps-feedback__foot', null,
            el('div.ps-feedback__deltas', null, METRICS.filter((k) => applied[k]).map((k) =>
              el('span.ps-chip.ps-chip--' + (applied[k] > 0 ? 'success' : 'danger'), null, t('metrics.' + k) + ' ' + signed(applied[k])))),
            button('.ps-btn--primary', t(last ? 'common.finish' : 'common.next'), 'next', () => {
              index += 1;
              shown = null;
              if (last) finish(); else showContext();
            })))));
    }

    /* ---- Отчёт ---- */
    function finish() {
      index = steps.length - 1;
      phase = 'report';
      const finishedAt = new Date();
      const score = scoreOf(m);
      attempt = {
        id: attemptId(cfg.track), track: cfg.track,
        startedAt: startedAt.toISOString(), finishedAt: finishedAt.toISOString(),
        durationSec: Math.round((finishedAt - startedAt) / 1000), lang: current,
        metrics: Object.assign({}, m), score, level: levelOf(score), passed: score >= 70 && !failedCritical,
        steps: log.map((x) => x.entry)
      };
      write('attempts', [attempt].concat(store.attempts()).slice(0, 50));
      ui.feedback.replaceChildren();
      document.dispatchEvent(new CustomEvent('psim:complete', { detail: { attempt } }));
      ui.stage.replaceChildren();
      ui.stage.hidden = true;
      ui.metrics.hidden = true;
      ui.report.hidden = false;
      drawTopbar();
      drawReport();
      window.scrollTo(0, 0);
      ui.report.querySelector('h1').focus({ preventScroll: true });
      if (cfg.onComplete) cfg.onComplete(attempt);
    }

    function drawReport() {
      const a = attempt;
      const low = METRICS.slice().sort((x, y) => a.metrics[x] - a.metrics[y])[0];
      const wrong = log.filter((x) => x.entry.mistake);
      const reason = a.passed ? null : t(a.score >= 70 ? 'report.failedCritical' : 'report.failedScore');
      const actions = el('div.ps-report__actions', null,
        button(a.passed ? '' : '.ps-btn--primary', t('common.retry'), 'retry', () => location.reload()),
        button('.ps-btn--ghost', t('common.hub'), 'home', leave));

      ui.report.className = 'ps-report';
      ui.report.replaceChildren(...[
        el('section.ps-card.ps-report__summary', null,
          el('div', null, el('h1', { tabindex: '-1' }, t('report.title')), el('p', null, tr(cfg.title)),
            el('p.ps-report__status.' + (a.passed ? 'is-good' : 'is-bad'), null, t(a.passed ? 'report.passed' : 'report.failed')),
            reason && el('p', null, reason),
            el('p.ps-report__meta', null, t('report.level') + ': ', el('b', null, a.level), ' · ' + t('report.duration') + ': ', el('b', null, fmt.time(a.durationSec)))),
          el('p.ps-report__score', null, el('b', null, String(a.score)), el('span', null, '/ 100')),
          el('div.ps-report__meters', null, METRICS.map((k) => meter(k, a.metrics[k])))),
        a.passed && certSection(),
        el('section.ps-card', null, el('h2', null, t('report.steps')),
          el('div.ps-table-wrap', null, el('table.ps-table', null,
            el('thead', null, el('tr', null, ['step', 'result', 'time', 'mistake'].map((k) => el('th', { scope: 'col' }, t('report.' + k))))),
            el('tbody', null, log.map((x) => el('tr', null,
              el('th', { scope: 'row' }, tr(x.title)),
              el('td', null, el('span.ps-chip.ps-chip--' + kindOf(x.entry.correct), null, wordOf(x.entry.correct))),
              el('td.ps-mono', null, fmt.time(x.entry.timeSec)),
              el('td', null, x.entry.mistake ? tr(x.entry.mistake) : t('report.none')))))))),
        el('section.ps-card', null, el('h2', null, t('report.mistakes')),
          wrong.length
            ? el('dl.ps-report__mistakes', null, wrong.map((x) => [el('dt', null, tr(x.title) + ': ' + tr(x.entry.mistake)), el('dd', null, tr(x.explain))]))
            : el('p', null, t('report.clean'))),
        a.metrics[low] < 100 && el('section.ps-card', null, el('h2', null, t('report.tipsTitle')), el('ul', null, t('report.tips.' + low).map((x) => el('li', null, x)))),
        actions,
        el('p.ps-report__note', null, t('report.attempt') + ': ', el('span.ps-mono', null, a.id)),
        el('p.ps-report__note', null, t('report.disclaimer'))
      ].filter(Boolean));
    }

    function certSection() {
      const view = el('div');
      const input = el('input.ps-input', { id: 'ps-name', type: 'text', maxlength: '60', autocomplete: 'name', placeholder: t('cert.namePlaceholder') });
      input.value = store.profile().name;
      input.addEventListener('input', () => { store.setProfile({ name: input.value.trim() }); cert.render(attempt, view); });
      const named = (fn) => () => {
        if (store.profile().name) { fn(); return; }
        toast(bothOf('cert.nameNeeded'), 'warning');
        input.focus();
      };
      cert.render(attempt, view);
      return el('section.ps-card.ps-report__cert', null, el('h2', null, t('cert.title')),
        el('label.ps-field', { for: 'ps-name' }, el('span', null, t('cert.namePrompt')), input),
        view,
        el('div.ps-report__actions', null,
          button('.ps-btn--primary', t('cert.png'), 'download', named(() => cert.downloadPNG(attempt).catch(() => toast(bothOf('cert.error'), 'danger')))),
          button('', t('cert.print'), 'print', named(() => window.print()))));
    }

    /* ---- Смена языка: всё, что нарисовал core, без потери состояния ---- */
    rerender = () => {
      drawTopbar();
      drawMetrics();
      if (phase === 'context') { drawContext(); }
      if (phase === 'feedback') drawFeedback();
      if (phase === 'report') drawReport();
    };

    window.addEventListener('pagehide', () => camera.stop());
    drawTopbar();
    drawMetrics();
    if (cfg.onReady) cfg.onReady();
    showContext();
  }

  document.documentElement.lang = current;
  window.PSim = { init, i18n, theme, store, cert, fmt, camera, device };
})();
