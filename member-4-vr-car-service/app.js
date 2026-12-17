/*
  member-4-vr-car-service/app.js — сценарий и интерактив модуля «VR Автосервис (WebXR / A-Frame)»
  Владелец: Участник 4 · контракт: docs/00-CONTRACT.md · сценарий: docs/PROMPT-04-vr-car-service.md

  Архитектура
    STR / OBJ   тексты AZ/RU
    A-Frame     car-clickable, car-panel, car-hood, car-multimeter-display
    Walk        ходьба по боксу и столкновения с препятствиями
    W (world)   3D-сцена: создаётся один раз, шаги меняют только состояние и точку обзора
    UI          HTML поверх сцены: панель выбора, список объектов, режимы 360°/VR/AR
    Hud         те же тексты и кнопки внутри шлема (HTML в VR не виден)
    *Logic      логика 4 шагов; обращается к 3D только через W, поэтому работает и без WebGL

  Почему canvas «переезжает»: core очищает #ps-stage между шагами, а <a-scene> нельзя отсоединять
  от DOM (A-Frame уничтожит рендерер). Поэтому <a-scene> живёт в скрытом .car-scene-holder,
  а в stage переносится только её <canvas>.
*/
(function () {
  'use strict';

  /* ======================================================================== */
  /* 1. Тексты                                                                */
  /* ======================================================================== */

  const STR = {
    az: {
      'car.title': 'VR Avtoservis',
      'car.ui.noscript': 'Simulyasiya üçün JavaScript lazımdır.',
      'car.ui.noCore': 'Platformanın ümumi mühərriki (shared/core.js) hələ qoşulmayıb. O hazır olanda modul işə düşəcək.',
      'car.ui.loading': '3D səhnə yüklənir…',
      'car.ui.disclaimer': 'Tədris simulyasiyası. Real təmir üçün təlimat deyil.',
      'car.ui.list': 'Obyektlərin siyahısı',
      'car.ui.close': 'Bağla',
      'car.ui.empty': 'İndi seçiləcək obyekt yoxdur.',
      'car.ui.hint': 'Baxmaq üçün sürüşdürün, gəzmək üçün WASD və ya oxlar, seçmək üçün obyektə klikləyin',
      'car.ui.hintTouch': 'Baxmaq üçün sürüşdürün, gəzmək üçün ox düymələri, seçmək üçün obyektə toxunun',
      'car.ui.forward': 'İrəli get',
      'car.ui.back': 'Geri get',
      'car.ui.modes': 'Baxış rejimi',
      'car.ui.mode360': '360°',
      'car.ui.modeVR': 'VR-a daxil ol',
      'car.ui.modeAR': 'AR',
      'car.ui.held': 'Əldə: {x}',
      'car.ui.reading': 'Multimetr: {x} V',
      'car.ui.done': 'Hazırdır',
      'car.ui.next': 'Davam et',
      'car.ui.start': 'Addımı başla',
      'car.ui.exitVR': 'Rejimdən çıx',
      'car.ui.finished': 'Simulyasiya tamamlandı',
      'car.ui.finishedText': 'Nəticə: {x} / 100. Hesabatı görmək üçün bu rejimdən çıxın.',
      'car.toast.noVR': 'VR bu cihazda əlçatan deyil — 360° rejimi aktivdir',
      'car.toast.noGL': '3D qrafika əlçatan deyil — obyektlər siyahı ilə göstərilir',
      'car.toast.xrFail': 'Rejimi açmaq alınmadı — 360° rejimi davam edir',
      'car.s1.panel': 'İş yerinin hazırlanması',
      'car.s1.text': 'Boksa baxın, işdən əvvəl lazım olan hər şeyi edin və «Hazırdır» düyməsini basın.',
      'car.s1.log': 'Edildi:',
      'car.s2.measured': '11,9 V. Dolu akkumulyatorda təxminən 12,6 V olur.',
      'car.s2.question': 'Diaqnozunuz nədir?',
      'car.s3.takeTool': 'Əvvəlcə dəzgahdan alət götürün.',
      'car.s3.wrongTool': 'Bu alət klemma üçün uyğun deyil.',
      'car.s3.spark': 'Qığılcım! «+» klemması «−» hələ qoşulu ikən çıxarıldı.',
      'car.s3.negOff': '«−» klemması çıxarıldı.',
      'car.s3.posOff': '«+» klemması çıxarıldı.',
      'car.s3.offFirst': 'Əvvəlcə hər iki klemmanı çıxarın.',
      'car.s3.cleaned': 'Klemmalar təmizləndi.',
      'car.s3.installed': 'Dolu akkumulyator yerinə qoyuldu.',
      'car.s3.posOn': '«+» klemması qoşuldu.',
      'car.s3.negOn': '«−» klemması qoşuldu.',
      'car.s3.negFirst': '«−» birinci qoşuldu: indi «+» üzərində açar təhlükəlidir.',
      'car.s4.startFirst': 'Mühərriki işə salmaq üçün salonu seçin.',
      'car.s4.starting': 'Mühərrik işə düşür…',
      'car.s4.question': 'İşləyən mühərrikdə 14,1 V. Bu nə deməkdir?',
      'car.s4.final': 'Mühərrik söndürüldü. Son yoxlamalar',
      'car.s4.finalText': 'Lazım olan hər şeyi edin və «Hazırdır» düyməsini basın.',
      'car.s4.openHood': 'Kapot bağlıdır. Əvvəlcə onu açın.'
    },
    ru: {
      'car.title': 'VR Автосервис',
      'car.ui.noscript': 'Для симуляции нужен JavaScript.',
      'car.ui.noCore': 'Общий движок платформы (shared/core.js) ещё не подключён. Модуль заработает, как только он будет готов.',
      'car.ui.loading': 'Загружается 3D-сцена…',
      'car.ui.disclaimer': 'Учебная симуляция. Не является инструкцией для реального ремонта.',
      'car.ui.list': 'Список объектов',
      'car.ui.close': 'Закрыть',
      'car.ui.empty': 'Сейчас нет объектов для выбора.',
      'car.ui.hint': 'Осмотреться — тяните мышью, ходить — WASD или стрелки, выбрать — клик по объекту',
      'car.ui.hintTouch': 'Осмотреться — ведите пальцем, ходить — кнопки со стрелками, выбрать — тап по объекту',
      'car.ui.forward': 'Идти вперёд',
      'car.ui.back': 'Идти назад',
      'car.ui.modes': 'Режим просмотра',
      'car.ui.mode360': '360°',
      'car.ui.modeVR': 'Войти в VR',
      'car.ui.modeAR': 'AR',
      'car.ui.held': 'В руке: {x}',
      'car.ui.reading': 'Мультиметр: {x} В',
      'car.ui.done': 'Готово',
      'car.ui.next': 'Дальше',
      'car.ui.start': 'Начать шаг',
      'car.ui.exitVR': 'Выйти из режима',
      'car.ui.finished': 'Симуляция завершена',
      'car.ui.finishedText': 'Результат: {x} / 100. Выйдите из режима, чтобы увидеть отчёт.',
      'car.toast.noVR': 'VR недоступен на этом устройстве — включён режим 360°',
      'car.toast.noGL': '3D-графика недоступна — объекты показаны списком',
      'car.toast.xrFail': 'Не удалось открыть режим — продолжаем в 360°',
      'car.s1.panel': 'Подготовка рабочего места',
      'car.s1.text': 'Осмотрите бокс, сделайте всё нужное до начала работ и нажмите «Готово».',
      'car.s1.log': 'Сделано:',
      'car.s2.measured': '11,9 В. У заряженного аккумулятора около 12,6 В.',
      'car.s2.question': 'Какой ваш диагноз?',
      'car.s3.takeTool': 'Сначала возьмите инструмент с верстака.',
      'car.s3.wrongTool': 'Этот инструмент для клеммы не подходит.',
      'car.s3.spark': 'Искра! «+» снят, пока «−» ещё подключён.',
      'car.s3.negOff': 'Клемма «−» снята.',
      'car.s3.posOff': 'Клемма «+» снята.',
      'car.s3.offFirst': 'Сначала снимите обе клеммы.',
      'car.s3.cleaned': 'Клеммы очищены.',
      'car.s3.installed': 'Заряженный аккумулятор установлен.',
      'car.s3.posOn': 'Клемма «+» подключена.',
      'car.s3.negOn': 'Клемма «−» подключена.',
      'car.s3.negFirst': '«−» подключён первым: теперь ключ на «+» опасен.',
      'car.s4.startFirst': 'Выберите салон, чтобы запустить двигатель.',
      'car.s4.starting': 'Двигатель запускается…',
      'car.s4.question': 'На работающем двигателе 14,1 В. Что это значит?',
      'car.s4.final': 'Двигатель заглушен. Финальные проверки',
      'car.s4.finalText': 'Сделайте всё, что нужно, и нажмите «Готово».',
      'car.s4.openHood': 'Капот закрыт. Сначала откройте его.'
    }
  };

  const OBJ = {
    chocks:     { az: 'Təkər dayaqları', ru: 'Противооткатные упоры' },
    cabin:      { az: 'Salon: əl əyləci və açar', ru: 'Салон: ручник и ключ зажигания' },
    gloves:     { az: 'Əlcəklər', ru: 'Перчатки' },
    glasses:    { az: 'Qoruyucu eynək', ru: 'Защитные очки' },
    coolant:    { az: 'Genişlənmə çəninin qapağı', ru: 'Крышка расширительного бачка' },
    canister:   { az: 'Benzin kanistri', ru: 'Канистра с бензином' },
    hood:       { az: 'Kapot', ru: 'Капот' },
    battery:    { az: 'Akkumulyator', ru: 'Аккумулятор' },
    belt:       { az: 'Generator qayışı', ru: 'Ремень генератора' },
    wheel:      { az: 'Təkər', ru: 'Колесо' },
    starter:    { az: 'Starter', ru: 'Стартер' },
    washer:     { az: 'Şüşəyuyan çəni', ru: 'Бачок омывателя' },
    multimeter: { az: 'Multimetr', ru: 'Мультиметр' },
    wrench:     { az: '10 mm açar', ru: 'Ключ 10 мм' },
    brush:      { az: 'Məftil fırça', ru: 'Проволочная щётка' },
    torque:     { az: 'Dinamometrik açar', ru: 'Динамометрический ключ' },
    jack:       { az: 'Domkrat', ru: 'Домкрат' },
    newBattery: { az: 'Dolu akkumulyator', ru: 'Заряженный аккумулятор' },
    neg:        { az: '«−» klemması', ru: 'Клемма «−»' },
    pos:        { az: '«+» klemması', ru: 'Клемма «+»' },
    bayTools:   { az: 'Mühərrik bölməsindəki alətlər', ru: 'Инструменты в моторном отсеке' }
  };

  /* Запуск без движка: понятное сообщение вместо ошибки в консоли. */
  const PSim = window.PSim;
  if (!PSim || typeof PSim.init !== 'function') {
    const stageEl = document.getElementById('ps-stage');
    ['az', 'ru'].forEach((l) => {
      const p = document.createElement('p');
      p.className = 'car-noscript';
      p.lang = l;
      p.textContent = STR[l]['car.ui.noCore'];
      stageEl.appendChild(p);
    });
    return;
  }

  const lang = () => (PSim.i18n && PSim.i18n.lang === 'ru' ? 'ru' : 'az');
  const L = (o) => (typeof o === 'string' ? o : (o && (o[lang()] || o.az)) || '');
  /** Двуязычный текст по ключу словаря: core принимает {az, ru}. x — подстановка, строка или {az, ru}. */
  function both(key, x) {
    const fill = (l) => STR[l][key].replace('{x}', x && typeof x === 'object' ? x[l] : x);
    return { az: fill('az'), ru: fill('ru') };
  }
  const T = (key, x) => both(key, x)[lang()];
  const joinText = (list, sep) => ({ az: list.map((t) => t.az).join(sep), ru: list.map((t) => t.ru).join(sep) });
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TOUCH = window.matchMedia('(pointer: coarse)').matches;
  const isMobile = !!(PSim.device && PSim.device.isMobile);

  const ICON = {
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    down: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
    close: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    warn: '<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3ZM12 9v4M12 17h.01"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    vr: '<path d="M4 7h16a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-4.500l-2-3h-3l-2 3H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1ZM8 11h.01M16 11h.01"/>',
    ar: '<path d="m12 3 8 4.500v9L12 21l-8-4.500v-9L12 3ZM12 12l8-4.500M12 12v9M12 12 4 7.500"/>'
  };
  const icon = (name) =>
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true">' + ICON[name] + '</svg>';

  function h(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }
  function button(cls, label, iconName, onClick) {
    const b = h('button', 'ps-btn ' + cls);
    b.type = 'button';
    if (iconName) b.innerHTML = icon(iconName);
    b.appendChild(h('span', '', label));
    b.addEventListener('click', onClick);
    return b;
  }

  /* ======================================================================== */
  /* 2. Цвета сцены: только из токенов дизайн-системы                          */
  /* ======================================================================== */

  const AF = window.AFRAME;
  const THREE = AF && AF.THREE;
  const cssVar = (name) => (PSim.theme.get(name) || '').trim();
  const probe = document.createElement('canvas').getContext('2d');

  /** Токен или смесь двух токенов в виде #rrggbb. */
  function col(a, b, t) {
    const parse = (name) => {
      probe.fillStyle = 'gray';
      probe.fillStyle = cssVar(name);
      const s = String(probe.fillStyle);
      return /^#[0-9a-f]{6}$/i.test(s) ? [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) : [128, 128, 128];
    };
    const c1 = parse(a);
    const c2 = b ? parse(b) : c1;
    return '#' + c1.map((v, i) => Math.round(v + (c2[i] - v) * (b ? t : 0)).toString(16).padStart(2, '0')).join('');
  }

  /* ======================================================================== */
  /* 3. Твины: перемещения предметов и камеры                                  */
  /* ======================================================================== */

  const Tweens = {
    list: [],
    /** apply(k), k от 0 до 1. При reduced motion и остановленном рендере сразу apply(1). */
    run(key, dur, apply) {
      this.stop(key);
      if (!W.rendering || reducedMotion()) { apply(1); return; }
      this.list.push({ key, dur, t: 0, apply });
    },
    has(key) { return this.list.some((tw) => tw.key === key); },
    stop(key) { this.list = this.list.filter((tw) => tw.key !== key); },
    finish() { const all = this.list; this.list = []; all.forEach((tw) => tw.apply(1)); },
    tick(dt) {
      if (!this.list.length) return;
      this.list = this.list.filter((tw) => {
        tw.t = Math.min(tw.dur, tw.t + Math.min(dt, 50));
        const k = tw.t / tw.dur;
        tw.apply(1 - Math.pow(1 - k, 3));
        return k < 1;
      });
    }
  };

  /* ======================================================================== */
  /* 4. A-Frame-компоненты                                                     */
  /* ======================================================================== */

  function canvasTexture(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return { canvas, ctx: canvas.getContext('2d'), texture };
  }

  function wrapText(ctx, text, maxWidth) {
    const lines = [];
    String(text).split('\n').forEach((para) => {
      let line = '';
      para.split(' ').forEach((word) => {
        const next = line ? line + ' ' + word : word;
        if (line && ctx.measureText(next).width > maxWidth) { lines.push(line); line = word; } else line = next;
      });
      lines.push(line);
    });
    return lines;
  }

  function registerComponents() {
    /* Кликабельный объект: подсветка при наведении, клик уходит в логику текущего шага. */
    AF.registerComponent('car-clickable', {
      schema: { id: { type: 'string' }, enabled: { default: false } },
      init() {
        this.hover = false;
        this.saved = new Map();
        /* события A-Frame всплывают от дочерних примитивов: берём только ближайшего предка */
        const own = (e) => e.target.closest('.car-clickable') === this.el;
        this.onEnter = (e) => { if (own(e)) this.highlight(true); };
        this.onLeave = (e) => { if (own(e)) this.highlight(false); };
        this.onClick = (e) => {
          if (!own(e) || !this.data.enabled || W.dragged) return;
          if (this.el.carAction) this.el.carAction();
          else act(this.data.id);
        };
        this.el.addEventListener('mouseenter', this.onEnter);
        this.el.addEventListener('mouseleave', this.onLeave);
        this.el.addEventListener('click', this.onClick);
      },
      update() {
        this.el.classList.toggle('car-clickable', this.data.enabled);
        if (!this.data.enabled) this.highlight(false);
        this.paint();
      },
      highlight(on) {
        if (this.hover === on) return;
        this.hover = on;
        this.el.object3D.scale.setScalar(on ? 1.04 : 1);
        this.paint();
        if (!this.el.carAction) UI.hover(on ? this.data.id : null);
      },
      /** Тихое свечение у доступных объектов (на телефоне нет hover), яркое под курсором. */
      paint() {
        const power = this.hover ? 0.55 : this.data.enabled ? 0.1 : 0;
        this.el.object3D.traverse((node) => {
          const m = node.material;
          if (!m || !m.emissive) return;
          if (!this.saved.has(m)) this.saved.set(m, { c: m.emissive.clone(), i: m.emissiveIntensity });
          const s = this.saved.get(m);
          if (power) { m.emissive.set(W.accent); m.emissiveIntensity = power; } else { m.emissive.copy(s.c); m.emissiveIntensity = s.i; }
        });
      },
      remove() {
        this.el.removeEventListener('mouseenter', this.onEnter);
        this.el.removeEventListener('mouseleave', this.onLeave);
        this.el.removeEventListener('click', this.onClick);
        this.el.classList.remove('car-clickable');
        this.saved.clear();
      }
    });

    /* Текстовая панель: встроенный text A-Frame не умеет кириллицу и «ə», поэтому рисуем на canvas. */
    AF.registerComponent('car-panel', {
      schema: { width: { default: 1.2 }, height: { default: 0.7 }, button: { default: false } },
      init() {
        const { width, height } = this.data;
        Object.assign(this, canvasTexture(Math.round(width * 640), Math.round(height * 640)));
        this.geometry = new THREE.PlaneGeometry(width, height);
        this.material = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, toneMapped: false });
        this.el.setObject3D('mesh', new THREE.Mesh(this.geometry, this.material));
        this.content = { title: '', body: '' };
        this.redraw = () => this.draw();
        document.addEventListener('psim:lang', this.redraw);
        Promise.all(['600 32px Inter', '400 32px Inter'].map((f) => document.fonts.load(f, 'Əə Жж'))).then(this.redraw, () => {});
      },
      /** content: { title, body?, kind?, pressed? }, тексты — строки или {az, ru}. */
      setContent(content) { this.content = content; this.draw(); },
      draw() {
        const { ctx, canvas, content } = this;
        const isButton = this.data.button;
        const w = canvas.width;
        const ht = canvas.height;
        const pad = isButton ? 18 : 36;
        const font = cssVar('--ps-font-body') || 'sans-serif';
        const tone = cssVar({ success: '--ps-success', warning: '--ps-warning', danger: '--ps-danger' }[content.kind] || '--ps-accent');
        const title = L(content.title);
        const body = L(content.body);
        const fit = (px, weight, text) => { ctx.font = weight + ' ' + px + 'px ' + font; return wrapText(ctx, text, w - pad * 2); };

        ctx.clearRect(0, 0, w, ht);
        ctx.beginPath();
        ctx.roundRect(3, 3, w - 6, ht - 6, isButton ? 20 : 30);
        ctx.fillStyle = cssVar(!isButton ? '--ps-surface' : content.pressed ? '--ps-accent' : '--ps-surface-3');
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = tone;
        ctx.stroke();
        ctx.textBaseline = 'middle';

        /* уменьшаем кегль, пока текст не поместится */
        if (isButton) {
          let size = 32;
          let lines = fit(size, 600, title);
          while (size > 18 && lines.length * size * 1.2 > ht - pad) { size -= 2; lines = fit(size, 600, title); }
          ctx.textAlign = 'center';
          ctx.fillStyle = cssVar(content.pressed ? '--ps-on-accent' : '--ps-text');
          lines.forEach((ln, i) => ctx.fillText(ln, w / 2, ht / 2 + (i - (lines.length - 1) / 2) * size * 1.2));
        } else {
          let size = 34;
          let head;
          let text;
          do {
            size -= 2;
            head = fit(Math.round(size * 1.25), 600, title);
            text = fit(size, 400, body);
          } while (size > 18 && (head.length * 1.6 + text.length * 1.4) * size > ht - pad * 2);
          ctx.textAlign = 'left';
          let y = pad + size * 0.7;
          ctx.font = '600 ' + Math.round(size * 1.25) + 'px ' + font;
          ctx.fillStyle = tone;
          head.forEach((ln) => { ctx.fillText(ln, pad, y); y += size * 1.6; });
          ctx.font = '400 ' + size + 'px ' + font;
          ctx.fillStyle = cssVar('--ps-text');
          text.forEach((ln) => { ctx.fillText(ln, pad, y); y += size * 1.4; });
        }
        this.texture.needsUpdate = true;
      },
      remove() {
        document.removeEventListener('psim:lang', this.redraw);
        this.el.removeObject3D('mesh');
        this.geometry.dispose();
        this.material.dispose();
        this.texture.dispose();
      }
    });

    /* Капот: поворот вокруг петель у лобового стекла. */
    AF.registerComponent('car-hood', {
      schema: { open: { default: false } },
      init() { this.ready = false; },
      update() {
        const rot = this.el.object3D.rotation;
        const from = rot.x;
        const to = this.data.open ? THREE.MathUtils.degToRad(-64) : 0;
        if (!this.ready) { this.ready = true; rot.x = to; return; }
        Tweens.run('hood', 800, (k) => { rot.x = from + (to - from) * k; });
      },
      remove() { Tweens.stop('hood'); }
    });

    /* Дисплей мультиметра: моноширинные цифры на canvas-текстуре. */
    AF.registerComponent('car-multimeter-display', {
      schema: { value: { type: 'string', default: '' }, width: { default: 0.12 }, height: { default: 0.06 } },
      init() {
        Object.assign(this, canvasTexture(256, 128));
        this.geometry = new THREE.PlaneGeometry(this.data.width, this.data.height);
        this.material = new THREE.MeshBasicMaterial({ map: this.texture, toneMapped: false });
        this.el.setObject3D('mesh', new THREE.Mesh(this.geometry, this.material));
        this.redraw = () => this.draw();
        document.addEventListener('psim:lang', this.redraw);
      },
      update() { this.draw(); },
      draw() {
        const { ctx } = this;
        const font = cssVar('--ps-font-mono') || 'monospace';
        ctx.fillStyle = cssVar('--ps-bg');
        ctx.fillRect(0, 0, 256, 128);
        ctx.fillStyle = cssVar('--ps-accent');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '600 72px ' + font;
        ctx.fillText(this.data.value || '--.-', 108, 68);
        ctx.font = '600 32px ' + font;
        ctx.fillText(lang() === 'ru' ? 'В' : 'V', 226, 86);
        this.texture.needsUpdate = true;
      },
      remove() {
        document.removeEventListener('psim:lang', this.redraw);
        this.el.removeObject3D('mesh');
        this.geometry.dispose();
        this.material.dispose();
        this.texture.dispose();
      }
    });

    /* Покадровый цикл модуля. */
    AF.registerComponent('car-loop', { tick(time, dt) { Tweens.tick(dt); W.tick(time, dt); } });

    /* car-boxes — несколько коробок одной геометрией.
       car-profile — профиль кузова: points — контур вида сбоку [z, y] от нижней точки к нижней,
       arch — колёсная арка [z, y, r] на нижней кромке. */
    const raw = (def) => ({ default: def, parse: (v) => v, stringify: (v) => JSON.stringify(v) });
    AF.registerGeometry('car-boxes', {
      schema: { parts: raw([]) },
      init({ parts }) {
        this.geometry = THREE.BufferGeometryUtils.mergeGeometries(parts.map(([size, p]) => new THREE.BoxGeometry(...size).translate(...p)));
      }
    });
    AF.registerGeometry('car-profile', {
      schema: { points: raw([]), arch: raw(null), depth: { default: 1 }, bevel: { default: 0.03 } },
      init({ points, arch, depth, bevel }) {
        const shape = new THREE.Shape();
        points.forEach(([z, y], i) => (i ? shape.lineTo(z, y) : shape.moveTo(z, y)));
        if (arch) {
          const a = Math.asin((points[0][1] - arch[1]) / arch[2]);
          shape.absarc(arch[0], arch[1], arch[2], Math.PI - a, a, true);
        }
        shape.closePath();
        const g = new THREE.ExtrudeGeometry(shape, {
          depth: depth - bevel * 2, bevelEnabled: true, curveSegments: 14, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2
        });
        g.translate(0, 0, -(depth - bevel * 2) / 2);
        g.rotateY(-Math.PI / 2);
        this.geometry = g;
      }
    });
  }

  /* ======================================================================== */
  /* 5. Мир: сцена, предметы, точки обзора                                     */
  /* ======================================================================== */

  /* Верстак повёрнут к камере. bench() переводит его локальные координаты в мировые. */
  const BENCH = { x: -2.15, z: 0.85, yaw: 42 };
  function bench(x, y, z) {
    const a = BENCH.yaw * Math.PI / 180;
    return { p: [BENCH.x + x * Math.cos(a) + z * Math.sin(a), y, BENCH.z - x * Math.sin(a) + z * Math.cos(a)], r: BENCH.yaw };
  }

  /* Исходные позы предметов: p — позиция, r — поворот вокруг вертикали. */
  const HOME = {
    chocks: { p: [-1.55, 0, 2.2], r: 60 },
    gloves: bench(0.36, 0.95, 0.12),
    glasses: bench(0.66, 0.97, 0.12),
    multimeter: bench(-0.7, 1.05, 0.06),
    wrench: bench(-0.46, 0.95, 0.12),
    brush: bench(-0.22, 0.95, 0.12),
    torque: bench(0.02, 0.95, 0.12),
    jack: bench(0.3, 0, 0.6),
    newBattery: bench(0.5, 0.94, 0.08),
    canister: { p: [-1.12, 0, 1.75], r: 20 },
    battery: { p: [-0.38, 0.5, 1.15], r: 0 },
    neg: { p: [-0.48, 0.77, 1.15], r: 0 },
    pos: { p: [-0.28, 0.77, 1.15], r: 0 }
  };
  /* Позы после действия пользователя. */
  const AWAY = {
    chocks: { p: [-0.74, 0, 1.2], r: 0 },
    canister: { p: [2.6, 0, -0.75], r: -60 },
    multimeter: { p: [-0.08, 0.88, 1.2], r: -6 },
    battery: { p: [-1.25, 0, 1.9], r: 25 },
    neg: { p: [-0.6, 0.9, 1.02], r: 35 },
    pos: { p: [-0.16, 0.92, 0.98], r: -35 }
  };

  /* Точки обзора: позиция rig, поворот и наклон камеры в градусах. */
  const VIEWS = {
    safety: { p: [-0.75, 0, 4.15], yaw: 3, pitch: -13 },
    hood: { p: [0.02, 0, 2.95], yaw: 2, pitch: -29 },
    replace: { p: [-0.7, 0, 2.95], yaw: 14, pitch: -25 },
    verify: { p: [0.1, 0, 3.05], yaw: 0, pitch: -23 }
  };

  /* raycaster A-Frame берёт только собственный меш сущности, а предметы собраны из дочерних примитивов */
  const HIT = '.car-clickable, .car-clickable a-entity';

  const W = {
    on: false, rendering: false, els: {}, accent: '', immersive: null, engine: 0, dragged: false, view: null,

    supported() {
      if (!THREE) return false;
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        const lose = gl && gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
        return !!gl;
      } catch (e) { return false; }
    },

    /** Создать сцену. Вызывается один раз. */
    create() {
      this.on = this.supported();
      if (!this.on) return;
      registerComponents();
      this.accent = col('--ps-accent');
      this.holder = h('div', 'car-scene-holder');
      this.holder.setAttribute('aria-hidden', 'true');

      const scene = this.scene = document.createElement('a-scene');
      const attrs = {
        embedded: '',
        renderer: 'antialias: true; colorManagement: true; maxCanvasWidth: 1920; maxCanvasHeight: 1920',
        'xr-mode-ui': 'enabled: false',                       /* с A-Frame 1.5 так называется vr-mode-ui */
        'device-orientation-permission-ui': 'enabled: false', /* доступ к гироскопу просит кнопка 360° */
        'keyboard-shortcuts': 'enterVR: false',
        'loading-screen': 'dotsColor: ' + this.accent + '; backgroundColor: ' + col('--ps-bg'),
        background: 'color: ' + col('--ps-bg'),
        light: 'defaultLightsEnabled: false',
        'car-loop': ''
      };
      if (!isMobile) attrs.shadow = 'type: pcfsoft';
      Object.keys(attrs).forEach((k) => scene.setAttribute(k, attrs[k]));
      this.build(scene);

      scene.addEventListener('renderstart', () => {
        this.canvas = scene.canvas;
        this.rendering = true;
        this.bindDrag();
        if (UI.viewport && UI.viewport.isConnected) this.attach(UI.viewport);
        else this.park();
        this.setView(this.view, true);
        UI.loaded();
      }, { once: true });
      scene.addEventListener('enter-vr', () => this.onImmersive(scene.is('ar-mode') ? 'ar' : 'vr'));
      scene.addEventListener('exit-vr', () => this.onImmersive(null));

      this.holder.appendChild(scene);
      document.body.appendChild(this.holder);
    },

    /* ---- строительство сцены ---- */

    build(scene) {
      const E = (parent, attrs, name) => {
        const el = document.createElement('a-entity');
        Object.keys(attrs).forEach((k) => el.setAttribute(k, attrs[k]));
        if (name) this.els[name] = el;
        parent.appendChild(el);
        return el;
      };
      const mat = (color, roughness, metalness) => ({ color, roughness: roughness == null ? 0.75 : roughness, metalness: metalness || 0.05 });
      const shade = isMobile ? {} : { shadow: 'cast: true; receive: true' };
      const at = (p, r) => ({ position: p.join(' '), rotation: (r || [0, 0, 0]).join(' ') });
      const box = (parent, size, p, material, r) => E(parent, Object.assign({
        geometry: { primitive: 'box', width: size[0], height: size[1], depth: size[2] }, material
      }, at(p, r), shade));
      /* неподвижные детали одного материала: одна сущность и один draw call; деталь — [размер, позиция] */
      const boxes = (parent, parts, material) => E(parent, Object.assign({ geometry: { primitive: 'car-boxes', parts }, material }, shade));
      const cyl = (parent, radius, height, p, material, r, segments) => E(parent, Object.assign({
        geometry: { primitive: 'cylinder', radius, height, segmentsRadial: segments || 20 }, material
      }, at(p, r), shade));
      const profile = (parent, points, depth, p, material, arch, bevel) => E(parent, Object.assign({
        geometry: { primitive: 'car-profile', points, depth, arch: arch || null, bevel: bevel || 0.03 }, material
      }, at(p), shade));
      const group = (parent, name, p, yaw) => E(parent, at(p || [0, 0, 0], [0, yaw || 0, 0]), name);
      const item = (parent, name, pose) => {
        const g = pose ? group(parent, name, pose.p, pose.r) : group(parent, name);
        g.setAttribute('car-clickable', { id: name });
        return g;
      };

      const steel = mat(col('--ps-text-2', '--ps-bg', 0.25), 0.45, 0.35);
      const chrome = mat(col('--ps-text'), 0.3, 0.4);
      const dark = mat(col('--ps-surface-3', '--ps-text-muted', 0.08));
      const black = mat(col('--ps-bg', '--ps-text-muted', 0.16), 0.9);
      const wall = mat(col('--ps-surface-3', '--ps-text-muted', 0.25), 0.95);
      const paint = mat(col('--ps-info', '--ps-surface-3', 0.3), 0.35, 0.2);
      const glass = mat(col('--ps-bg', '--ps-info', 0.16), 0.12, 0.3);
      const red = mat(col('--ps-danger'));
      const yellow = mat(col('--ps-warning'));
      const accent = mat(this.accent, 0.5);
      const plastic = mat(col('--ps-text', '--ps-info', 0.25), 0.4);
      const wood = mat(col('--ps-warning', '--ps-surface-2', 0.55));
      const lamp = { color: col('--ps-text'), shader: 'flat' };

      const world = group(scene, 'world');
      const room = group(world, 'room');
      const car = group(world, 'car');

      /* Свет */
      E(scene, { light: { type: 'hemisphere', color: col('--ps-text'), groundColor: col('--ps-surface-3'), intensity: 1.5 } });
      E(scene, {
        position: '2.2 5 3.6',
        light: Object.assign({ type: 'directional', color: col('--ps-text'), intensity: 1.7 }, isMobile ? {} : {
          castShadow: true, shadowMapWidth: 1024, shadowMapHeight: 1024, shadowBias: -0.0008,
          shadowCameraLeft: -4, shadowCameraRight: 4, shadowCameraTop: 4, shadowCameraBottom: -4, shadowCameraFar: 12
        })
      });
      E(room, { light: { type: 'point', color: col('--ps-text'), intensity: 5, distance: 8, decay: 2 }, position: '-1.4 2.9 2.2' });

      /* Бокс: пол с разметкой, три стены, ворота, лампы */
      const floor = E(room, { geometry: { primitive: 'plane', width: 10, height: 12 }, material: { color: 'white', roughness: 0.9 }, position: '0 0 1', rotation: '-90 0 0', shadow: 'receive: true' });
      floor.addEventListener('loaded', () => this.paintFloor(floor), { once: true });
      boxes(room, [[[10, 3.6, 0.1], [0, 1.8, -4.2]], [[0.1, 3.6, 12], [-4.6, 1.8, 1]], [[0.1, 3.6, 12], [4.6, 1.8, 1]]], wall);
      box(room, [9.1, 0.12, 0.02], [0, 1.15, -4.13], accent);
      box(room, [2.6, 2.3, 0.06], [2.6, 1.15, -4.12], dark);
      boxes(room, [-1.7, 1.7].map((x) => [[0.18, 0.05, 4.6], [x, 3.4, 0.6]]), lamp);

      /* Двухстоечный подъёмник */
      const post = [-1.55, 1.55];
      boxes(room, post.map((x) => [[0.26, 2.9, 0.34], [x, 1.45, -0.35]]).concat([[[3.36, 0.16, 0.2], [0, 2.95, -0.35]]]), yellow);
      boxes(room, post.map((x) => [[0.6, 0.06, 0.7], [x, 0.03, -0.35]]).concat(post.map((x) => [[0.62, 0.09, 0.12], [x * 0.7, 0.2, -0.35]])), steel);

      /* Верстак и стенд инструментов */
      const wb = group(room, null, [BENCH.x, 0, BENCH.z], BENCH.yaw);
      box(wb, [1.75, 0.07, 0.62], [0, 0.9, 0], wood);
      boxes(wb, [[[0.5, 0.86, 0.55], [-0.58, 0.43, 0]], [[1.75, 0.85, 0.04], [0, 1.36, -0.29]]], dark);
      boxes(wb, [[[0.08, 0.86, 0.5], [0.8, 0.43, 0]]].concat([-0.6, -0.35, -0.1, 0.15].map((x, i) => [[0.035, 0.26 + i * 0.05, 0.02], [x, 1.46, -0.26]])), steel);
      box(wb, [0.42, 0.28, 0.1], [0.55, 1.45, -0.23], red);

      /* Шкаф для горючего: сюда уезжает канистра */
      box(room, [0.9, 1.7, 0.5], [3.2, 0.85, -1.4], yellow, [0, -60, 0]);

      /* Кузов */
      profile(car, [[0.72, 0.26], [0.72, 0.84], [-1.8, 0.88], [-1.92, 0.62], [-1.88, 0.26]], 1.66, [0, 0, 0], paint, [-1.2, 0.33, 0.39]);
      [-0.73, 0.73].forEach((x) => profile(car,
        [[1.82, 0.26], [1.88, 0.6], [1.76, 0.78], [0.72, 0.84], [0.72, 0.26]], 0.2, [x, 0, 0], paint, [1.2, 0.33, 0.39]));
      box(car, [1.3, 0.46, 0.12], [0, 0.48, 1.84], paint);
      box(car, [0.34, 0.08, 0.02], [0, 0.34, 1.91], chrome);
      boxes(car, [[[0.8, 0.13, 0.03], [0, 0.5, 1.91]], [[1.28, 0.04, 1.1], [0, 0.36, 1.27]], [[1.1, 0.3, 0.05], [0, 0.52, 1.72]]], black);
      [-0.66, 0.66].forEach((x, i) => E(car, {
        geometry: { primitive: 'box', width: 0.28, height: 0.12, depth: 0.05 },
        material: { color: col('--ps-text'), emissive: col('--ps-text'), emissiveIntensity: 0.15 }, position: x + ' 0.63 1.89'
      }, 'light' + i));

      const cabin = item(car, 'cabin');
      profile(cabin, [[0.66, 0.85], [0.08, 1.33], [-1.36, 1.37], [-1.84, 0.88]], 1.44, [0, 0, 0], glass);
      profile(cabin, [[0.1, 1.33], [0, 1.41], [-1.36, 1.43], [-1.4, 1.37]], 1.48, [0, 0, 0], paint, null, 0.02);
      boxes(cabin, [-0.71, 0.71].map((x) => [[0.07, 0.5, 0.1], [x, 1.12, -0.6]]), paint);

      const tyre = (g) => {
        cyl(g, 0.33, 0.22, [0, 0, 0], black, [0, 0, 90], 28);
        cyl(g, 0.2, 0.235, [0, 0, 0], steel, [0, 0, 90], 10);
      };
      tyre(item(car, 'wheel', { p: [-0.74, 0.33, 1.2], r: 0 }));
      [[0.74, 1.2], [-0.74, -1.2], [0.74, -1.2]].forEach(([x, z]) => tyre(group(car, null, [x, 0.33, z])));

      const hood = item(car, 'hood', { p: [0, 0.85, 0.74], r: 0 });
      hood.setAttribute('car-hood', { open: true });
      box(hood, [1.24, 0.035, 1.1], [0, -0.01, 0.54], paint, [4, 0, 0]);
      box(hood, [0.5, 0.02, 0.9], [0, 0.015, 0.5], paint, [4, 0, 0]);

      /* Моторный отсек */
      box(car, [0.5, 0.28, 0.5], [0.12, 0.54, 1.18], steel);
      box(car, [0.4, 0.06, 0.38], [0.12, 0.7, 1.15], dark);
      box(car, [0.26, 0.012, 0.05], [0.12, 0.736, 1.15], accent);

      const belt = item(car, 'belt', { p: [0.12, 0.6, 1.48], r: 0 });
      E(belt, Object.assign({
        geometry: { primitive: 'torus', radius: 0.12, radiusTubular: 0.014, segmentsTubular: 28 }, material: black, scale: '1.35 1 1'
      }, shade));
      cyl(belt, 0.055, 0.05, [-0.09, 0, 0], chrome, [90, 0, 0]);
      cyl(belt, 0.075, 0.05, [0.07, 0, 0], chrome, [90, 0, 0]);

      const starter = item(car, 'starter', { p: [-0.24, 0.52, 1.5], r: 0 });
      cyl(starter, 0.065, 0.24, [0, 0, 0], steel, [0, 0, 90]);
      cyl(starter, 0.035, 0.16, [0, 0.08, 0], yellow, [0, 0, 90]);

      const washer = item(car, 'washer', { p: [0.5, 0.6, 1.5], r: 0 });
      box(washer, [0.18, 0.26, 0.2], [0, 0, 0], mat(col('--ps-info', '--ps-text', 0.35)));
      cyl(washer, 0.05, 0.04, [0, 0.15, 0], mat(col('--ps-info')));

      const coolant = item(car, 'coolant', { p: [0.5, 0.62, 0.98], r: 0 });
      box(coolant, [0.2, 0.22, 0.2], [0, 0, 0], plastic);
      cyl(coolant, 0.06, 0.06, [0, 0.14, 0], yellow);

      [['battery', black], ['newBattery', accent]].forEach(([name, body]) => {
        const g = item(world, name, HOME[name]);
        box(g, [0.32, 0.2, 0.2], [0, 0.1, 0], body);
        box(g, [0.325, 0.03, 0.205], [0, 0.2, 0], dark);
        [-0.1, 0.1].forEach((x) => cyl(g, 0.018, 0.05, [x, 0.235, 0], chrome));
      });
      [['neg', black], ['pos', red]].forEach(([name, m]) => {
        const g = item(world, name, HOME[name]);
        box(g, [0.085, 0.05, 0.11], [0, 0, 0], m);
        boxes(g, [[[0.045, 0.012, 0.012], [0, 0.031, 0]]].concat(name === 'pos' ? [[[0.012, 0.012, 0.045], [0, 0.031, 0]]] : []), lamp);
        cyl(g, 0.016, 0.2, [0, -0.01, -0.13], m, [78, 0, 0], 10);
      });

      const bayTools = item(world, 'bayTools', { p: [0.14, 0.755, 1.2], r: 35 });
      boxes(bayTools, [[[0.3, 0.02, 0.035], [0, 0, 0]], [[0.07, 0.022, 0.07], [0.16, 0, 0]]], chrome);
      box(bayTools, [0.14, 0.02, 0.12], [-0.06, 0, 0.12], red, [0, 20, 0]);

      /* Предметы бокса */
      const chocks = item(world, 'chocks', HOME.chocks);
      [-0.43, 0.43].forEach((z) => cyl(chocks, 0.13, 0.24, [0, 0.065, z], yellow, [0, 0, 90], 3));

      const canister = item(world, 'canister', HOME.canister);
      boxes(canister, [[[0.3, 0.36, 0.17], [0, 0.18, 0]], [[0.16, 0.04, 0.05], [-0.02, 0.41, 0]]], red);
      cyl(canister, 0.03, 0.08, [0.11, 0.39, 0], black);

      const gloves = item(world, 'gloves', HOME.gloves);
      const pair = [-0.055, 0.055];
      boxes(gloves, pair.map((x) => [[0.085, 0.035, 0.12], [x, 0.01, 0]]).concat(pair.map((x) => [[0.03, 0.03, 0.05], [x * 2.1, 0.01, 0.02]])), accent);
      boxes(gloves, pair.map((x) => [[0.07, 0.03, 0.08], [x, 0.01, -0.09]]), black);

      const glasses = item(world, 'glasses', HOME.glasses);
      boxes(glasses, [-0.05, 0.05].map((x) => [[0.085, 0.06, 0.014], [x, 0.02, 0]]), plastic);
      box(glasses, [0.2, 0.014, 0.018], [0, 0.052, 0], yellow);

      const meter = item(world, 'multimeter', HOME.multimeter);
      box(meter, [0.16, 0.22, 0.05], [0, 0, 0], yellow);
      E(meter, { 'car-multimeter-display': {}, position: '0 0.055 0.027' }, 'display');
      cyl(meter, 0.035, 0.02, [0, -0.045, 0.028], black, [90, 0, 0]);
      const probes = group(world, 'probes');
      cyl(probes, 0.007, 0.2, [-0.44, 0.88, 1.19], black, [20, 0, -28], 8);
      cyl(probes, 0.007, 0.2, [-0.24, 0.88, 1.19], red, [20, 0, -28], 8);

      const wrench = item(world, 'wrench', HOME.wrench);
      box(wrench, [0.03, 0.018, 0.24], [0, 0, 0], chrome);
      cyl(wrench, 0.034, 0.02, [0, 0, 0.13], chrome, null, 6);
      box(wrench, [0.06, 0.02, 0.05], [0, 0, -0.13], chrome);

      const brush = item(world, 'brush', HOME.brush);
      box(brush, [0.035, 0.025, 0.28], [0, 0.015, 0], yellow);
      box(brush, [0.045, 0.04, 0.12], [0, -0.005, -0.09], steel);

      const torque = item(world, 'torque', HOME.torque);
      cyl(torque, 0.015, 0.34, [0, 0, 0], steel, [90, 0, 0], 12);
      cyl(torque, 0.022, 0.12, [0, 0, 0.14], red, [90, 0, 0], 12);
      cyl(torque, 0.032, 0.05, [0, 0, -0.17], chrome);

      const jack = item(world, 'jack', HOME.jack);
      box(jack, [0.3, 0.1, 0.5], [0, 0.08, 0], red);
      cyl(jack, 0.05, 0.16, [0, 0.18, -0.14], steel);

      E(world, {
        geometry: { primitive: 'icosahedron', radius: 0.07 }, position: '-0.28 0.84 1.15',
        material: { color: col('--ps-warning', '--ps-text', 0.5), shader: 'flat' }
      }, 'spark').object3D.visible = false;

      /* Камера, курсор мыши, панели шлема */
      const rig = group(scene, 'rig');
      rig.id = 'car-rig';
      const cam = this.cam = document.createElement('a-camera');
      cam.setAttribute('look-controls', 'magicWindowTrackingEnabled: true; touchEnabled: true');
      cam.setAttribute('wasd-controls', 'enabled: false');
      cam.setAttribute('position', '0 1.6 0');
      cam.setAttribute('camera', 'fov: 62; near: 0.05; far: 40');
      rig.appendChild(cam);
      this.mouse = E(scene, { cursor: 'rayOrigin: mouse; fuse: false', raycaster: 'objects: ' + HIT + '; far: 20; interval: 60' });
      Hud.build(E, rig);
    },

    paintFloor(floor) {
      const M = 102.4; /* пикселей на метр: пол 10 × 12 м */
      const { ctx, texture } = canvasTexture(1024, 1228);
      ctx.fillStyle = col('--ps-surface-3', '--ps-text-muted', 0.35);
      ctx.fillRect(0, 0, 1024, 1228);
      ctx.strokeStyle = col('--ps-surface-3', '--ps-text-muted', 0.1);
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 1228; i += M / 2) { ctx.moveTo(i, 0); ctx.lineTo(i, 1228); ctx.moveTo(0, i); ctx.lineTo(1024, i); }
      ctx.stroke();
      /* пунктир рабочей зоны вокруг автомобиля; центр пола — z = 1 */
      ctx.strokeStyle = col('--ps-warning', '--ps-surface-3', 0.2);
      ctx.lineWidth = 9;
      ctx.setLineDash([46, 26]);
      ctx.strokeRect(512 - 1.25 * M, 614 - M - 2.3 * M, 2.5 * M, 4.6 * M);
      const m = floor.getObject3D('mesh').material;
      m.map = texture;
      m.needsUpdate = true;
    },

    /* ---- canvas в stage и обратно ---- */

    attach(viewport) {
      if (!this.canvas) return;
      viewport.insertBefore(this.canvas, viewport.firstChild);
      this.setLoop(true);
      this.resize();
    },
    park() {
      if (!this.canvas || this.canvas.parentNode === this.holder) return;
      this.holder.appendChild(this.canvas);
      Tweens.finish();
      if (!this.immersive) this.setLoop(false);
    },
    setLoop(on) {
      if (this.rendering === on) return;
      this.rendering = on;
      this.scene.renderer.setAnimationLoop(on ? this.scene.render : null);
    },
    resize() {
      if (!this.canvas || this.immersive) return;
      const parent = this.canvas.parentElement;
      if (!parent || !parent.offsetWidth || !parent.offsetHeight) return;
      /* на вертикальном экране расширяем обзор, чтобы машина и верстак помещались */
      const aspect = parent.offsetWidth / parent.offsetHeight;
      this.cam.getObject3D('camera').fov = aspect < 0.9 ? 82 : aspect < 1.3 ? 70 : 62;
      this.scene.resize();
      this.offset(UI.coveredWidth());
      this.mouse.components.cursor.updateCanvasBounds();
    },

    /** Сдвинуть кадр, чтобы панель выбора не закрывала машину. */
    offset(panelWidth) {
      if (!this.canvas) return;
      const cam = this.cam.getObject3D('camera');
      const from = this.shift || 0;
      const apply = (k) => {
        this.shift = from + (panelWidth / 2 - from) * k;
        const { offsetWidth: w, offsetHeight: ht } = this.canvas;
        if (w && ht) cam.setViewOffset(w, ht, this.shift, 0, w, ht);
      };
      if (from === panelWidth / 2) apply(1); else Tweens.run('shift', 500, apply);
    },

    /** Перетаскивание обзора не должно считаться кликом по объекту. */
    bindDrag() {
      let start = null;
      /* флаг снимаем после mouseup и touchend, иначе он заблокирует клики лазером в VR */
      const end = () => { start = null; setTimeout(() => { this.dragged = false; }, 60); };
      this.canvas.addEventListener('pointerdown', (e) => { start = [e.clientX, e.clientY]; this.dragged = false; });
      window.addEventListener('pointermove', (e) => {
        if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 8) { this.dragged = true; UI.hideHint(); }
      });
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
    },

    /* ---- состояние предметов ---- */

    pose(name, pose, dur) {
      if (!this.on) return;
      const o = this.els[name].object3D;
      const turn = THREE.MathUtils.degToRad(pose.r);
      if (!dur) { Tweens.stop(name); o.position.set(...pose.p); o.rotation.y = turn; return; }
      const from = o.position.clone();
      const to = new THREE.Vector3(...pose.p);
      const r0 = o.rotation.y;
      const lift = Math.min(0.35, from.distanceTo(to) * 0.25);
      Tweens.run(name, dur, (k) => {
        o.position.lerpVectors(from, to, k);
        o.position.y += k < 1 ? Math.sin(Math.PI * k) * lift : 0;
        o.rotation.y = r0 + (turn - r0) * k;
      });
    },
    show(name, on) { if (this.on) this.els[name].object3D.visible = on; },
    hood(open) { if (this.on) this.els.hood.setAttribute('car-hood', { open }); },
    meter(value) { if (this.on) this.els.display.setAttribute('car-multimeter-display', { value }); },
    lights(power) { if (this.on) ['light0', 'light1'].forEach((n) => this.els[n].setAttribute('material', 'emissiveIntensity', power)); },
    spark() {
      if (!this.on || reducedMotion()) return;
      const o = this.els.spark.object3D;
      Tweens.run('spark', 420, (k) => { o.scale.setScalar(0.5 + k * 1.6); o.visible = k < 1; });
    },
    /** Поднести мультиметр к аккумулятору. */
    measure(value) {
      if (!this.on) return;
      this.pose('multimeter', AWAY.multimeter, 700);
      this.show('probes', true);
      this.meter(value);
    },
    /** Привести мир к исходному состоянию шага. */
    reset(o) {
      if (!this.on) return;
      Tweens.finish();
      Object.keys(HOME).forEach((n) => this.pose(n, HOME[n]));
      if (o.safe) ['chocks', 'canister'].forEach((n) => this.pose(n, AWAY[n]));
      if (o.installed) this.pose('newBattery', HOME.battery);
      this.show('gloves', !o.safe);
      this.show('glasses', !o.safe);
      this.show('probes', false);
      this.show('bayTools', !!o.bayTools);
      this.show('battery', !o.installed);
      this.show('newBattery', !!(o.newBattery || o.installed));
      this.meter('');
      this.lights(0.15);
      this.engine = 0;
      this.hood(o.hood);
      Tweens.finish();
      this.setView(o.view);
    },
    setActive(ids) {
      if (!this.on) return;
      Object.keys(OBJ).forEach((id) => this.els[id].setAttribute('car-clickable', { id, enabled: ids.indexOf(id) >= 0 }));
    },

    setView(name, instant) {
      const first = !this.view; /* первый показ без пролёта от начала координат */
      this.view = name;
      const look = this.on && this.cam.components && this.cam.components['look-controls'];
      if (!name || !look || !look.pitchObject || this.immersive === 'ar') return;
      const v = VIEWS[name];
      const rig = this.els.rig.object3D;
      const from = rig.position.clone();
      const to = new THREE.Vector3(...v.p);
      const turn = look.yawObject.rotation.y;
      const start = [rig.rotation.y, look.pitchObject.rotation.x, Math.atan2(Math.sin(turn), Math.cos(turn))];
      const end = [THREE.MathUtils.degToRad(v.yaw), THREE.MathUtils.degToRad(v.pitch), 0];
      const apply = (k) => {
        const mix = (i) => start[i] + (end[i] - start[i]) * k;
        rig.position.lerpVectors(from, to, k);
        rig.rotation.y = mix(0);
        look.pitchObject.rotation.x = mix(1);
        look.yawObject.rotation.y = mix(2);
      };
      /* в шлеме плавный полёт укачивает, а издалека он прошёл бы сквозь машину: переносим сразу */
      if (instant || first || this.immersive || from.distanceTo(to) > 2) { Tweens.stop('view'); apply(1); } else Tweens.run('view', 1100, apply);
    },

    tick(time, dt) {
      Walk.tick(dt);
      this.els.car.object3D.position.y = this.engine && !reducedMotion() ? Math.sin(time * 0.09) * 0.0022 * this.engine : 0;
    },

    /* ---- VR / AR ---- */

    enter(mode) {
      const fail = () => toast(both('car.toast.xrFail'), 'warning');
      try {
        Promise.resolve(mode === 'ar' ? this.scene.enterAR() : this.scene.enterVR()).catch(fail);
      } catch (e) { fail(); }
    },
    onImmersive(mode) {
      const ar = mode === 'ar';
      const world = this.els.world.object3D;
      const rig = this.els.rig;
      this.immersive = mode;
      Walk.stop();
      Tweens.finish();
      /* AR: бокс скрываем, машина 1:10 стоит на полу перед пользователем */
      this.els.room.object3D.visible = !ar;
      world.scale.setScalar(ar ? 0.1 : 1);
      world.position.set(0, 0, ar ? -1.1 : 0);
      this.mouse.setAttribute('cursor', 'rayOrigin', ar ? 'xrselect' : 'mouse');
      if (ar) { rig.object3D.position.set(0, 0, 0); rig.object3D.rotation.y = 0; }
      if (mode === 'vr') {
        this.hands = ['left', 'right'].map((hand) => {
          const el = document.createElement('a-entity');
          el.setAttribute('laser-controls', 'hand: ' + hand);
          el.setAttribute('raycaster', 'objects: ' + HIT + '; far: 12; lineColor: ' + this.accent + '; lineOpacity: 0.8');
          el.addEventListener('thumbstickmoved', (e) => Walk.stick(hand, e.detail.x, e.detail.y));
          rig.appendChild(el);
          return el;
        });
      } else if (this.hands) {
        this.hands.forEach((el) => el.remove());
        this.hands = null;
      }
      this.setView(this.view, true);
      if (mode) this.setLoop(true);
      else if (this.canvas.parentNode === this.holder) this.setLoop(false);
      else this.resize();
      UI.renderModes();
      Hud.refresh();
    },

    /** iOS отдаёт гироскоп только по нажатию пользователя. */
    askGyro() {
      const D = window.DeviceOrientationEvent;
      if (!this.on || !D || typeof D.requestPermission !== 'function') return;
      D.requestPermission().then((answer) => {
        if (answer === 'granted') this.scene.emit('deviceorientationpermissiongranted');
      }, () => { /* отказ: остаётся управление свайпом */ });
    }
  };

  /* ======================================================================== */
  /* 6. Ходьба: WASD и стрелки, кнопки на телефоне, стик контроллера в VR      */
  /* ======================================================================== */

  const Walk = {
    SPEED: 1.7,    /* м/с; в шлеме медленнее, чтобы не укачивало */
    SPEED_VR: 1.1,
    RADIUS: 0.3,   /* ближе к препятствию подойти нельзя */
    ROOM: { x: 4.2, zMin: -3.8, zMax: 5.6 },
    /* препятствия на полу: центр x, z; половины размеров; поворот в градусах */
    BLOCKS: [
      [0, 0, 0.85, 1.95, 0],
      [-1.55, -0.35, 0.17, 0.2, 0],
      [1.55, -0.35, 0.17, 0.2, 0],
      [BENCH.x, BENCH.z, 0.9, 0.34, BENCH.yaw],
      [3.2, -1.4, 0.45, 0.25, -60]
    ],
    KEYS: {
      KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
      KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0]
    },
    held: new Map(), /* источник → [вправо, вперёд] */

    press(source, dir) { this.held.set(source, dir); UI.hideHint(); },
    release(source) { this.held.delete(source); },
    stop() { this.held.clear(); },
    stick(hand, x, y) {
      if (Math.hypot(x, y) < 0.2) this.release(hand);
      else this.press(hand, [x, -y]);
    },

    blocked(x, z) {
      const { ROOM, RADIUS } = this;
      if (Math.abs(x) > ROOM.x || z < ROOM.zMin || z > ROOM.zMax) return true;
      return this.BLOCKS.some(([cx, cz, hx, hz, yaw]) => {
        const a = yaw * Math.PI / 180;
        const dx = x - cx;
        const dz = z - cz;
        return Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < hx + RADIUS &&
          Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) < hz + RADIUS;
      });
    },

    tick(dt) {
      if (!this.held.size || !run || run.done || W.immersive === 'ar' || Tweens.has('view')) return;
      let right = 0;
      let ahead = 0;
      this.held.forEach(([r, f]) => { right += r; ahead += f; });
      const len = Math.hypot(right, ahead);
      if (len < 0.01) return;
      const step = (W.immersive ? this.SPEED_VR : this.SPEED) * Math.min(dt, 50) / 1000 * Math.min(1, len) / len;

      /* идём туда, куда смотрит камера, но только по полу */
      const cam = W.cam.object3D;
      const look = cam.getWorldDirection(new THREE.Vector3()).negate();
      const flat = Math.hypot(look.x, look.z) || 1;
      const fx = look.x / flat;
      const fz = look.z / flat;
      const dx = (fx * ahead - fz * right) * step;
      const dz = (fz * ahead + fx * right) * step;

      /* упёрлись — скользим вдоль препятствия; если уже внутри, выйти можно всегда */
      const at = cam.getWorldPosition(new THREE.Vector3());
      const inside = this.blocked(at.x, at.z);
      const free = (x, z) => inside || !this.blocked(at.x + x, at.z + z);
      const move = [[dx, dz], [dx, 0], [0, dz]].find(([x, z]) => free(x, z));
      if (!move) return;
      const rig = W.els.rig.object3D.position;
      rig.x += move[0];
      rig.z += move[1];
    }
  };
  window.addEventListener('blur', () => Walk.stop());

  /* ======================================================================== */
  /* 7. Звук двигателя (WebAudio, без файлов)                                  */
  /* ======================================================================== */

  const Sound = {
    ctx: null,
    start() {
      this.stop();
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = this.ctx = new AC();
      const t = ctx.currentTime;
      const out = ctx.createGain();
      const low = ctx.createBiquadFilter();
      const osc = ctx.createOscillator();
      low.type = 'lowpass';
      low.frequency.value = 320;
      osc.type = 'sawtooth';
      osc.connect(low);
      low.connect(out);
      out.connect(ctx.destination);
      out.gain.setValueAtTime(0.0001, t);
      out.gain.exponentialRampToValueAtTime(0.12, t + 0.1);
      out.gain.setValueAtTime(0.12, t + 1.1);
      out.gain.exponentialRampToValueAtTime(0.05, t + 2);
      /* стартер крутит, затем ровные холостые */
      for (let i = 0; i < 6; i++) osc.frequency.setValueAtTime(i % 2 ? 58 : 82, t + i * 0.17);
      osc.frequency.setValueAtTime(95, t + 1.05);
      osc.frequency.exponentialRampToValueAtTime(44, t + 2);
      osc.start();
    },
    stop() {
      if (this.ctx) this.ctx.close();
      this.ctx = null;
    }
  };

  /* ======================================================================== */
  /* 8. HTML-интерфейс шага                                                    */
  /* ======================================================================== */

  let run = null; /* текущий шаг: { api, step, logic, panel, done, timers } */

  function toast(text, type) { if (run) run.api.toast(text, type); }
  const labelOf = (id) => (run && run.logic && run.logic.labels && run.logic.labels[id]) || OBJ[id];

  /** Единая точка входа для клика в 3D, в списке объектов и в шлеме. */
  function act(id) {
    if (!run || run.done || run.logic.active().indexOf(id) < 0) return;
    UI.hideHint();
    run.logic.act(id);
    refresh();
  }
  function refresh() {
    if (!run || run.done) return;
    W.setActive(run.logic.active());
    UI.render();
    Hud.refresh();
  }

  const UI = {
    viewport: null,

    mount(stage) {
      const root = this.root = h('div', 'car-root' + (W.on ? '' : ' car-root--flat'));
      this.viewport = h('div', 'car-viewport');
      this.loading = h('p', 'car-loading');
      this.loading.setAttribute('role', 'status');
      this.loading.hidden = !W.on || !!W.canvas;
      this.hint = h('p', 'car-hint');
      this.hint.hidden = !W.on;
      this.hintDefault = true;
      const top = h('div', 'car-overlay-top');
      this.status = h('div', 'car-status');
      this.status.setAttribute('aria-live', 'polite');
      this.modes = h('div', 'car-modes');
      this.modes.setAttribute('role', 'group');
      top.append(this.status, this.modes);
      this.walk = h('div', 'car-walk');
      this.walk.hidden = !W.on;
      this.viewport.append(this.loading, top, this.hint, this.walk);
      this.side = h('section', 'car-side ps-card');
      this.side.hidden = true;

      const bar = h('div', 'car-bar');
      this.disclaimer = h('p', 'car-disclaimer');
      this.actions = h('div', 'car-bar__actions');
      this.list = h('div', 'car-list ps-card');
      this.list.id = 'car-list';
      this.list.hidden = W.on;
      bar.append(this.disclaimer, this.actions);
      (W.on ? bar : this.viewport).append(this.list);
      root.append(this.viewport, this.side, bar);
      stage.appendChild(root);

      this.onKey = (e) => this.key(e);
      this.onKeyUp = (e) => Walk.release(e.code);
      document.addEventListener('keydown', this.onKey);
      document.addEventListener('keyup', this.onKeyUp);
      this.ro = new ResizeObserver(() => W.resize());
      this.ro.observe(this.viewport);
      W.attach(this.viewport);
      this.hintTimer = setTimeout(() => this.hideHint(), 9000);
      this.renderModes();
      this.renderWalk();
    },

    /** Шаг завершён: сцена остаётся фоном под разбором, управление убирается. */
    unmount() {
      clearTimeout(this.hintTimer);
      document.removeEventListener('keydown', this.onKey);
      document.removeEventListener('keyup', this.onKeyUp);
      Walk.stop();
      if (this.ro) this.ro.disconnect();
      this.ro = null;
      if (this.root) this.root.classList.add('is-done');
    },

    /** Ширина сцены, закрытая панелью выбора (на телефоне панель стоит под сценой). */
    coveredWidth() {
      const side = this.side;
      return side && side.isConnected && !side.hidden && getComputedStyle(side).position === 'absolute' ? side.offsetWidth : 0;
    },
    loaded() { if (this.loading) this.loading.hidden = true; },
    hideHint() { if (this.hint) this.hint.classList.add('is-hidden'); },
    hover(id) {
      if (!run || run.done) return;
      if (!id) { this.hideHint(); return; }
      clearTimeout(this.hintTimer);
      this.hintDefault = false;
      this.hint.textContent = L(labelOf(id));
      this.hint.classList.remove('is-hidden');
    },

    key(e) {
      if (e.key === 'Escape' && W.on && !this.list.hidden) { this.toggleList(false); this.listBtn.focus(); return; }
      if (!run || run.done || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest && e.target.closest('input, textarea, select, .ps-modal')) return;
      const dir = W.on && Walk.KEYS[e.code];
      if (dir) { e.preventDefault(); Walk.press(e.code, dir); return; }
      const p = run.panel;
      if (!p || p.single || !p.options || e.repeat) return;
      const opt = p.options[Number(e.key) - 1];
      if (opt) { e.preventDefault(); p.onPick(opt.id); refresh(); }
    },

    /** Кнопки ходьбы для сенсорных экранов: идём, пока палец на кнопке. */
    renderWalk() {
      this.walk.textContent = '';
      [['forward', 'up', [0, 1]], ['back', 'down', [0, -1]]].forEach(([name, pic, dir]) => {
        const b = h('button', 'ps-btn car-walk__btn');
        const end = () => Walk.release(name);
        b.type = 'button';
        b.innerHTML = icon(pic);
        b.setAttribute('aria-label', T('car.ui.' + name));
        b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); Walk.press(name, dir); });
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) => b.addEventListener(type, end));
        b.addEventListener('contextmenu', (e) => e.preventDefault());
        /* Enter, пробел и экранный диктор: один короткий шаг */
        b.addEventListener('click', (e) => { if (e.detail === 0) { Walk.press(name, dir); setTimeout(end, 350); } });
        this.walk.append(b);
      });
    },

    toggleList(open) {
      this.list.hidden = !open;
      this.listBtn.setAttribute('aria-expanded', String(open));
      const first = open && this.list.querySelector('li button');
      if (first) first.focus();
    },

    renderModes() {
      if (!run) return;
      const box = this.modes;
      box.hidden = !W.on;
      box.setAttribute('aria-label', T('car.ui.modes'));
      box.textContent = '';
      const b360 = button('ps-btn--sm ' + (W.immersive ? 'ps-btn--ghost' : 'ps-btn--primary'), T('car.ui.mode360'), 'globe', () => {
        if (W.immersive) W.scene.exitVR();
        W.askGyro();
        W.setView(W.view);
      });
      b360.setAttribute('aria-pressed', String(!W.immersive));
      box.append(b360);
      if (XR.vr) box.append(button('ps-btn--sm ps-btn--ghost', T('car.ui.modeVR'), 'vr', () => W.enter('vr')));
      if (XR.ar) box.append(button('ps-btn--sm ps-btn--ghost', T('car.ui.modeAR'), 'ar', () => W.enter('ar')));
    },

    /** Перерисовать всё, что зависит от состояния шага и языка. */
    render() {
      const focused = document.activeElement && document.activeElement.getAttribute('data-car-key');
      this.loading.textContent = T('car.ui.loading');
      if (this.hintDefault) this.hint.textContent = T(TOUCH ? 'car.ui.hintTouch' : 'car.ui.hint');
      this.disclaimer.innerHTML = icon('warn');
      this.disclaimer.append(h('span', '', T('car.ui.disclaimer')));

      const st = run.logic.status ? run.logic.status() : {};
      this.status.textContent = '';
      if (st.held) this.status.append(h('span', 'ps-chip ps-chip--accent car-held', T('car.ui.held', OBJ[st.held])));
      if (st.volts) this.status.append(h('span', 'ps-chip ps-chip--accent car-held', T('car.ui.reading', st.volts)));

      this.actions.textContent = '';
      if (W.on) {
        this.listBtn = button('ps-btn--ghost', T('car.ui.list'), 'list', () => this.toggleList(this.list.hidden));
        this.listBtn.setAttribute('aria-expanded', String(!this.list.hidden));
        this.listBtn.setAttribute('aria-controls', 'car-list');
        this.listBtn.setAttribute('data-car-key', 'list');
        this.actions.append(this.listBtn);
      }
      this.renderList();
      this.renderSide();
      W.offset(this.coveredWidth());

      /* перерисовка не должна терять фокус клавиатуры */
      if (focused) {
        const target = this.root.querySelector('[data-car-key="' + focused + '"]') ||
          (focused.indexOf('obj-') === 0 && this.list.querySelector('li button')) || this.side.querySelector('button');
        if (target) target.focus({ preventScroll: true });
      }
    },

    renderList() {
      const head = h('div', 'car-list__head');
      head.append(h('h3', 'car-list__title', T('car.ui.list')));
      if (W.on) head.append(button('ps-btn--ghost ps-btn--sm', T('car.ui.close'), 'close', () => { this.toggleList(false); this.listBtn.focus(); }));
      this.list.textContent = '';
      this.list.append(head);
      const ids = run.logic.active();
      if (!ids.length) { this.list.append(h('p', 'car-list__empty', T('car.ui.empty'))); return; }
      const ul = h('ul', 'car-list__items');
      ids.forEach((id) => {
        const b = button('ps-btn--ghost ps-btn--block', L(labelOf(id)), null, () => act(id));
        b.setAttribute('data-car-key', 'obj-' + id);
        const li = h('li');
        li.append(b);
        ul.append(li);
      });
      this.list.append(ul);
    },

    renderSide() {
      const p = run.panel = run.logic.panel ? run.logic.panel() : null;
      const side = this.side;
      /* вопрос с одним ответом пересоздаём только при смене языка: у core свои обработчики клавиш */
      const key = p && p.single ? p.key + lang() : null;
      if (key && key === side.carKey) return;
      side.carKey = key;
      side.textContent = '';
      side.hidden = !p;
      if (!p) return;
      side.append(h('h3', 'car-side__title', L(p.title)));
      if (p.text) side.append(h('p', 'car-side__sub', L(p.text)));
      if (p.log && p.log.length) {
        const chips = h('div', 'car-side__log');
        p.log.forEach((id) => chips.append(h('span', 'ps-chip ps-chip--accent', L(labelOf(id)))));
        side.append(h('p', 'car-side__sub', T('car.s1.log')), chips);
      }
      if (p.single) {
        const box = h('div');
        side.append(box);
        run.api.ui.choices(box, p.options, (id) => { p.onPick(id); refresh(); });
      } else if (p.options) {
        const box = h('div', 'car-checklist ps-choice-list');
        p.options.forEach((o, i) => {
          const b = h('button', 'ps-choice car-check');
          b.type = 'button';
          b.setAttribute('aria-pressed', String(!!o.pressed));
          b.setAttribute('data-car-key', 'opt-' + o.id);
          const mark = h('span', 'car-check__box');
          mark.innerHTML = icon('check');
          b.append(h('span', 'ps-choice__key', String(i + 1)), mark, h('span', '', L(o.label)));
          b.addEventListener('click', () => { p.onPick(o.id); refresh(); });
          box.append(b);
        });
        side.append(box);
      }
      if (p.onDone) {
        const b = button('ps-btn--primary ps-btn--block', T('car.ui.done'), 'check', p.onDone);
        b.setAttribute('data-car-key', 'done');
        side.append(b);
      }
    }
  };

  /* ======================================================================== */
  /* 9. Панели внутри шлема                                                    */
  /* ======================================================================== */

  const Hud = {
    root: null, buttons: [], model: null, last: null, nextIndex: 0, finished: null,

    build(E, rig) {
      this.root = E(rig, { position: '1.15 1.62 -1.25', rotation: '0 -42 0' });
      this.root.object3D.visible = false;
      this.main = E(this.root, { 'car-panel': { width: 1.2, height: 0.56 }, position: '0 0.2 0' });
      for (let i = 0; i < 8; i++) {
        const el = E(this.root, {
          'car-panel': { width: 0.58, height: 0.13, button: true }, 'car-clickable': { id: 'hud-' + i },
          position: (i % 2 ? 0.31 : -0.31) + ' ' + (-0.17 - Math.floor(i / 2) * 0.15) + ' 0'
        });
        el.carAction = () => { const b = this.model && this.model.buttons[i]; if (b) b.fn(); };
        this.buttons.push(el);
      }
    },

    /** Видимая кнопка core «Дальше» или «Начать шаг». Своей навигации у модуля нет: панель нажимает её. */
    coreButton() {
      const seen = (b) => b.getClientRects().length && !b.disabled && !b.closest('.car-root');
      const find = (sel) => Array.from(document.querySelectorAll(sel)).find(seen);
      return find('#ps-feedback .ps-btn--primary') || find('#ps-stage .ps-btn--primary') || null;
    },

    describe() {
      const pressCore = () => { const b = this.coreButton(); if (b) b.click(); };
      if (this.finished) {
        return {
          title: both('car.ui.finished'), body: both('car.ui.finishedText', this.finished.score),
          kind: this.finished.passed ? 'success' : 'warning',
          buttons: [{ label: both('car.ui.exitVR'), pressed: true, fn: () => W.scene.exitVR() }]
        };
      }
      if (run && !run.done) {
        const p = run.panel;
        const st = run.logic.status ? run.logic.status() : {};
        const body = [p ? p.text || p.title : run.step.goal];
        if (st.held) body.push(both('car.ui.held', OBJ[st.held]));
        if (st.volts) body.push(both('car.ui.reading', st.volts));
        const buttons = p && p.options
          ? p.options.map((o) => ({ label: o.label, pressed: o.pressed, fn: () => { p.onPick(o.id); refresh(); } }))
          : run.logic.active().map((id) => ({ label: labelOf(id), fn: () => act(id) }));
        if (p && p.onDone) buttons.push({ label: both('car.ui.done'), pressed: true, fn: p.onDone });
        return { title: p ? p.title : run.step.title, body: joinText(body, '\n'), buttons };
      }
      const core = this.coreButton();
      if (this.last && core && core.closest('#ps-feedback')) {
        const r = this.last;
        return {
          title: r.verdict, body: r.explain, kind: r.correct === true ? 'success' : r.correct === 'partial' ? 'warning' : 'danger',
          buttons: [{ label: both('car.ui.next'), pressed: true, fn: pressCore }]
        };
      }
      const step = STEPS[this.nextIndex];
      return step ? {
        title: step.title, body: joinText([step.context, step.goal], '\n'),
        buttons: core ? [{ label: both('car.ui.start'), pressed: true, fn: pressCore }] : []
      } : null;
    },

    refresh() {
      if (!this.root) return;
      const m = this.model = W.immersive ? this.describe() : null;
      this.root.object3D.visible = !!m;
      if (m) this.main.components['car-panel'].setContent(m);
      this.buttons.forEach((el, i) => {
        const b = m && m.buttons[i];
        el.object3D.visible = !!b;
        el.setAttribute('car-clickable', { id: 'hud-' + i, enabled: !!b });
        if (b) el.components['car-panel'].setContent({ title: b.label, pressed: b.pressed });
      });
    },

    /** Следим за экранами core (контекст, разбор) и за тем, не убрал ли core наш canvas из stage. */
    watch() {
      const stage = document.getElementById('ps-stage');
      const feedback = document.getElementById('ps-feedback');
      let queued = false;
      const mo = new MutationObserver(() => {
        if (queued) return;
        queued = true;
        setTimeout(() => {
          queued = false;
          if (W.canvas && !stage.contains(W.canvas)) W.park();
          if (W.immersive && !(run && !run.done)) this.refresh();
        }, 0);
      });
      const opts = { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] };
      mo.observe(stage, opts);
      mo.observe(feedback, opts);
      document.addEventListener('psim:submit', (e) => {
        this.last = e.detail.result;
        this.nextIndex = e.detail.index + 1;
      });
      document.addEventListener('psim:complete', (e) => {
        this.finished = e.detail.attempt;
        this.nextIndex = 0;
        W.park();
        this.refresh();
      });
    }
  };

  /* Поддержка шлема и AR. До ответа браузера доступен только режим 360°. */
  const XR = {
    vr: false, ar: false, ready: null, announced: false,
    detect() {
      const ask = (p) => Promise.resolve(p).then(Boolean, () => false);
      const d = PSim.device || {};
      this.ready = Promise.all([ask(d.xrVR), ask(d.xrAR)]).then(([vr, ar]) => {
        this.vr = vr;
        this.ar = ar;
        UI.renderModes();
      });
    },
    announce() {
      if (this.announced) return;
      this.announced = true;
      if (!W.on) { toast(both('car.toast.noGL'), 'warning'); return; }
      this.ready.then(() => { if (!this.vr) toast(both('car.toast.noVR'), 'info'); });
    }
  };

  /* ======================================================================== */
  /* 10. Логика шагов                                                          */
  /*    { labels?, active(), act(id), status?(), panel?(), timeout() }         */
  /* ======================================================================== */

  /** Учёт ошибок шага: сумма дельт и тексты. Каждая ошибка считается один раз. */
  function ledger() {
    return {
      deltas: { accuracy: 0, safety: 0, speed: 0 }, mistakes: [], why: [], seen: new Set(),
      add(key, deltas, mistake, why) {
        if (this.seen.has(key)) return;
        this.seen.add(key);
        Object.keys(deltas).forEach((k) => { this.deltas[k] += deltas[k]; });
        this.mistakes.push(mistake);
        if (why && this.why.indexOf(why) < 0) this.why.push(why);
      }
    };
  }

  /** result: { correct, verdict, why: [{az,ru}], answer } */
  function submit(result, log) {
    if (!run || run.done) return;
    run.done = true;
    run.timers.forEach(clearTimeout);
    W.setActive([]);
    const out = {
      correct: result.correct, deltas: log.deltas, verdict: result.verdict,
      explain: joinText(result.why.slice(0, 3), ' '), answer: result.answer
    };
    if (log.mistakes.length) out.mistake = joinText(log.mistakes, '; ');
    run.api.submit(out);
  }
  function later(ms, fn) {
    const own = run;
    own.timers.push(setTimeout(() => { if (run === own && !own.done) fn(); }, ms));
  }
  /* -20 к скорости за таймаут снимает сам core (§8.1), модуль добавляет только риск */
  const timeUp = (log) => log.add('timeout', { safety: -10 }, { az: 'addım vaxtında tamamlanmadı', ru: 'шаг не завершён вовремя' });

  /* ---- Шаг 1. Техника безопасности ---- */
  function safetyLogic() {
    const log = ledger();
    const done = [];
    const NEED = ['chocks', 'cabin', 'gloves', 'glasses'];
    const has = (id) => done.indexOf(id) >= 0;
    W.reset({ view: 'safety', hood: true });

    const finish = (late) => {
      const missed = NEED.filter((id) => !has(id));
      if (!has('chocks')) {
        log.add('chocks', { safety: -15 }, { az: 'təkər dayaqları qoyulmayıb', ru: 'не поставлены упоры под колёса' },
          { az: 'Dayaqsız maşın siz kapotun yanında işləyərkən tərpənə bilər.', ru: 'Без упоров машина может покатиться, пока вы работаете у капота.' });
      }
      if (!has('cabin')) {
        log.add('cabin', { safety: -15 }, { az: 'əl əyləci çəkilməyib, açar çıxarılmayıb', ru: 'не затянут ручник и не вынут ключ' },
          { az: 'Açar yerində qalsa, kimsə mühərriki təsadüfən işə sala bilər.', ru: 'Пока ключ в замке, кто-то может случайно запустить двигатель.' });
      }
      if (!has('gloves') || !has('glasses')) {
        log.add('ppe', { safety: -10 }, { az: 'fərdi qoruyucu vasitələr tam deyil', ru: 'надеты не все средства защиты' },
          { az: 'Akkumulyatorda turşu var: əlcək və eynək əli və gözü qoruyur.', ru: 'В аккумуляторе кислота: перчатки и очки берегут руки и глаза.' });
      }
      if (late) timeUp(log);
      const burnt = log.seen.has('coolant');
      const ok = !missed.length && !burnt && !late;
      const why = log.why.slice();
      if (ok) {
        why.push({ az: 'Maşın tərpənməz, mühərrik təsadüfən işə düşməz, əl və göz qorunur. Yaxşı usta işə məhz belə başlayır.', ru: 'Машина не покатится, двигатель случайно не запустят, руки и глаза защищены. Хороший мастер начинает работу именно так.' });
        if (has('canister')) log.deltas.safety += 5;
      }
      if (!has('canister')) {
        why.push({ az: 'Benzin kanistrini də akkumulyatordan uzaqlaşdırmaq lazım idi: buxar bir qığılcımdan alışır.', ru: 'Канистру с бензином тоже стоило убрать от аккумулятора: пары вспыхивают от одной искры.' });
      }
      submit({
        correct: ok ? true : burnt || late || missed.length > 2 ? false : 'partial',
        verdict: ok ? { az: 'İş yeri təhlükəsizdir.', ru: 'Рабочее место безопасно.' }
          : burnt ? { az: 'Qaynar çən açıldı: yanıq təhlükəsi.', ru: 'Открыт горячий бачок: риск ожога.' }
            : late ? { az: 'Vaxt bitdi: hazırlıq tamamlanmadı.', ru: 'Время вышло: подготовка не закончена.' }
              : { az: 'Hazırlıqda boşluqlar var.', ru: 'В подготовке есть пробелы.' },
        why, answer: done.join(', ')
      }, log);
    };

    return {
      active: () => NEED.concat('coolant', 'canister').filter((id) => !has(id) && !log.seen.has(id)),
      act(id) {
        if (id === 'coolant') {
          log.add('coolant', { safety: -25 }, { az: 'isti genişlənmə çəni açıldı', ru: 'открыт горячий расширительный бачок' },
            { az: 'İsti mühərrikdə maye təzyiq altındadır: qapaq açılanda qaynar antifriz fışqırır.', ru: 'На горячем двигателе жидкость под давлением: при открытии крышки кипящий антифриз бьёт наружу.' });
          toast({ az: 'Qaynar buxar! İsti mühərrikdə bu qapağı açmaq olmaz.', ru: 'Горячий пар! Эту крышку нельзя открывать на горячем двигателе.' }, 'danger');
          return;
        }
        done.push(id);
        if (id === 'gloves' || id === 'glasses') W.show(id, false);
        else if (AWAY[id]) W.pose(id, AWAY[id], 900);
        if (id === 'canister') toast({ az: 'Kanistr yanacaq şkafının yanına aparıldı.', ru: 'Канистра убрана к шкафу для горючего.' }, 'success');
      },
      panel: () => ({ title: both('car.s1.panel'), text: both('car.s1.text'), log: done, onDone: () => finish(false) }),
      timeout: () => finish(true)
    };
  }

  /* ---- Шаг 2. Диагностика ---- */
  function diagnoseLogic() {
    const log = ledger();
    const seen = [];
    let open = false;
    const NOTE = {
      belt: { az: 'Qayış bütövdür və tarımdır.', ru: 'Ремень целый и натянут.' },
      starter: { az: 'Starter çıqqıldayır, amma fırlanmır: ona cərəyan çatmır.', ru: 'Стартер щёлкает, но не крутит: ему не хватает тока.' },
      washer: { az: 'Yuyucu maye doludur. Mühərrikin işə düşməsinə aidiyyəti yoxdur.', ru: 'Омыватель полный. К запуску двигателя он отношения не имеет.' },
      wheel: { az: 'Təkər normaldır. Bu şikayətlə əlaqəsi yoxdur.', ru: 'Колесо в порядке. С жалобой это не связано.' }
    };
    const EXTRA = {
      belt: { az: 'artıq yoxlama: generator qayışı', ru: 'лишняя проверка: ремень генератора' },
      starter: { az: 'artıq yoxlama: starter', ru: 'лишняя проверка: стартер' },
      washer: { az: 'artıq yoxlama: şüşəyuyan çəni', ru: 'лишняя проверка: бачок омывателя' },
      wheel: { az: 'artıq yoxlama: təkər', ru: 'лишняя проверка: колесо' }
    };
    const WHY = {
      az: '11,9 V o deməkdir ki, akkumulyator demək olar ki, boşalıb: sağlam akkumulyatorda təxminən 12,6 V olur. Zəif faralar və starterin çıqqıltısı da bunu göstərir.',
      ru: '11,9 В означает, что аккумулятор почти разряжен: у исправного около 12,6 В. Тусклые фары и щелчки стартера говорят о том же.'
    };
    const WHY_STARTER = {
      az: 'Starter çıqqıldayırsa, əmri alır. Ona sadəcə enerji çatmır.',
      ru: 'Раз стартер щёлкает, команду он получает. Ему просто не хватает энергии.'
    };
    W.reset({ view: 'hood', safe: true, hood: false });

    const pick = (id) => {
      const ok = id === 'battery';
      if (id === 'starter') log.add('call', { accuracy: -20 }, { az: 'səhv diaqnoz: starter', ru: 'неверный диагноз: стартер' }, WHY_STARTER);
      if (id === 'wheel') log.add('call', { accuracy: -25 }, { az: 'səhv diaqnoz: təkər', ru: 'неверный диагноз: колесо' });
      submit({
        correct: ok,
        verdict: ok ? { az: 'Doğrudur: akkumulyator boşalıb və ya köhnəlib.', ru: 'Верно: аккумулятор разряжен или изношен.' }
          : { az: 'Diaqnoz səhvdir: səbəb akkumulyatordur.', ru: 'Диагноз неверный: причина в аккумуляторе.' },
        why: [WHY].concat(log.why), answer: id
      }, log);
    };

    const measured = () => seen.indexOf('battery') >= 0;
    return {
      active: () => (open ? ['battery', 'belt', 'starter', 'washer', 'wheel'] : ['hood', 'wheel']).filter((id) => seen.indexOf(id) < 0),
      act(id) {
        if (id === 'hood') { open = true; W.hood(true); return; }
        seen.push(id);
        if (id === 'battery') { W.measure('11.9'); return; }
        log.add(id, { speed: -5 }, EXTRA[id]);
        toast(NOTE[id], 'info');
      },
      status: () => ({ volts: measured() ? '11,9' : null }),
      panel: () => (measured() ? {
        key: 'diagnosis', single: true, title: both('car.s2.question'), text: both('car.s2.measured'), onPick: pick,
        options: [
          { id: 'starter', label: { az: 'Starter nasazdır', ru: 'Неисправен стартер' } },
          { id: 'battery', label: { az: 'Akkumulyator boşalıb və ya köhnəlib', ru: 'Разряжен или изношен аккумулятор' } },
          { id: 'wheel', label: { az: 'Təkərdə problem var', ru: 'Проблема с колесом' } }
        ]
      } : null),
      timeout() {
        timeUp(log);
        submit({ correct: false, verdict: { az: 'Vaxt bitdi: diaqnoz qoyulmadı.', ru: 'Время вышло: диагноз не поставлен.' }, why: [WHY], answer: 'timeout' }, log);
      }
    };
  }

  /* ---- Шаг 3. Замена аккумулятора ---- */
  function replaceLogic() {
    const log = ledger();
    const TOOLS = ['wrench', 'brush', 'torque', 'multimeter', 'jack'];
    const trail = [];
    /* neg, pos: клемма подключена; fresh: новый аккумулятор на месте */
    const s = { held: null, neg: true, pos: true, cleaned: false, fresh: false };
    const WHY_ORDER = {
      az: 'Kuzov kütlədir, yəni «−» ilə birdir. «−» qoşulu ikən «+» üzərindəki açar kuzova dəysə, qısa qapanma və qığılcım olur; «−» birinci çıxarılanda dövrə açılır və təhlükə aradan qalxır.',
      ru: 'Кузов — это масса, то есть «−». Если «−» подключён, а ключ на «+» коснётся кузова, будет короткое замыкание и искра; когда «−» снят первым, цепь разорвана и опасности нет.'
    };
    const WHY_WRENCH = { az: 'Klemma boltu 10 mm açarla açılır və bərkidilir.', ru: 'Болт клеммы откручивают и затягивают ключом на 10 мм.' };
    const WRONG_TOOL = {
      brush: { az: 'səhv alət: məftil fırça', ru: 'неверный инструмент: проволочная щётка' },
      torque: { az: 'səhv alət: dinamometrik açar', ru: 'неверный инструмент: динамометрический ключ' },
      multimeter: { az: 'səhv alət: multimetr', ru: 'неверный инструмент: мультиметр' },
      jack: { az: 'səhv alət: domkrat', ru: 'неверный инструмент: домкрат' }
    };
    W.reset({ view: 'replace', safe: true, hood: true, newBattery: true });

    const finish = (late) => {
      if (!s.cleaned) {
        log.add('dirty', { accuracy: -10 }, { az: 'klemmalar təmizlənmədi', ru: 'клеммы не очищены' },
          { az: 'Oksid təbəqəsi müqavimət yaradır: hətta yeni akkumulyator da zəif cərəyan verəcək.', ru: 'Окисел создаёт сопротивление: даже новый аккумулятор будет плохо отдавать ток.' });
      }
      if (late) timeUp(log);
      const fatal = log.seen.has('plusFirst');
      const perfect = !log.mistakes.length;
      submit({
        correct: perfect ? true : fatal || late ? false : 'partial',
        verdict: fatal ? { az: 'Kritik səhv: «+» klemması birinci çıxarıldı.', ru: 'Критическая ошибка: первой снята клемма «+».' }
          : late ? { az: 'Vaxt bitdi: akkumulyator dəyişdirilmədi.', ru: 'Время вышло: замена не завершена.' }
            : perfect ? { az: 'Akkumulyator düzgün ardıcıllıqla dəyişdirildi.', ru: 'Аккумулятор заменён в правильном порядке.' }
              : { az: 'Akkumulyator dəyişdirildi, amma səhvlər var.', ru: 'Аккумулятор заменён, но с ошибками.' },
        why: (perfect || fatal || late ? [WHY_ORDER] : []).concat(log.why), answer: trail.join(' → ')
      }, log);
    };

    const terminal = (id) => {
      const free = !s.neg && !s.pos;
      if (!s.held) { toast(both('car.s3.takeTool'), 'info'); return; }
      if (s.held === 'brush' && free) {
        if (!s.cleaned) trail.push('brush');
        s.cleaned = true;
        toast(both('car.s3.cleaned'), 'success');
        return;
      }
      if (s.held !== 'wrench') {
        log.add('tool-' + s.held, { accuracy: -10 }, WRONG_TOOL[s.held], WHY_WRENCH);
        toast(both('car.s3.wrongTool'), 'warning');
        return;
      }
      if (!s.fresh) { /* снимаем: сначала «−» */
        if (id === 'pos' && s.neg) {
          log.add('plusFirst', { safety: -30 }, { az: '«+» klemması «−»-dan əvvəl çıxarıldı', ru: 'клемма «+» снята раньше «−»' });
          W.spark();
          toast(both('car.s3.spark'), 'danger');
        } else toast(both(id === 'neg' ? 'car.s3.negOff' : 'car.s3.posOff'), 'success');
        s[id] = false;
        trail.push(id === 'neg' ? '−' : '+');
        W.pose(id, AWAY[id], 500);
        return;
      }
      /* подключаем: сначала «+» */
      if (id === 'neg' && !s.pos) {
        log.add('minusFirst', { safety: -15 }, { az: '«−» klemması «+»-dan əvvəl qoşuldu', ru: 'клемма «−» подключена раньше «+»' },
          { az: 'Qoşanda ardıcıllıq tərsinədir: əvvəl «+», sonra «−». Yoxsa «+» bərkidilərkən açar kuzova dəyib qısa qapanma yarada bilər.', ru: 'При подключении порядок обратный: сначала «+», потом «−». Иначе при затяжке «+» ключ может замкнуть на кузов.' });
        toast(both('car.s3.negFirst'), 'warning');
      } else toast(both(id === 'neg' ? 'car.s3.negOn' : 'car.s3.posOn'), 'success');
      s[id] = true;
      trail.push(id === 'neg' ? '−' : '+');
      W.pose(id, HOME[id], 500);
      if (s.neg && s.pos) later(650, () => finish(false));
    };

    /* снимать можно подключённые клеммы, подключать — снятые; щёткой чистят обе снятые */
    const terminals = () => ['neg', 'pos'].filter((id) => (s.fresh ? !s[id] : s[id] || (s.held === 'brush' && !s.neg && !s.pos)));
    return {
      active() {
        if (s.fresh && s.neg && s.pos) return [];
        return TOOLS.filter((id) => id !== s.held).concat(s.fresh ? [] : 'newBattery', terminals());
      },
      act(id) {
        if (TOOLS.indexOf(id) >= 0) {
          const home = HOME[id];
          if (s.held) W.pose(s.held, HOME[s.held], 250);
          s.held = id;
          W.pose(id, { p: [home.p[0], home.p[1] + 0.16, home.p[2]], r: home.r }, 250);
        } else if (id === 'newBattery') {
          if (s.neg || s.pos) { toast(both('car.s3.offFirst'), 'info'); return; }
          s.fresh = true;
          trail.push('АКБ');
          W.pose('battery', AWAY.battery, 900);
          W.pose('newBattery', HOME.battery, 1100);
          toast(both('car.s3.installed'), 'success');
        } else terminal(id);
      },
      status: () => ({ held: s.held }),
      timeout: () => finish(true)
    };
  }

  /* ---- Шаг 4. Проверка после ремонта ---- */
  function verifyLogic() {
    const log = ledger();
    const s = { phase: 'start', conclusion: null, hoodOpen: true, checks: new Set() };
    const FINAL = [
      { id: 'newBattery', label: { az: 'Klemmaların bərkidilməsini yoxla', ru: 'Проверить затяжку клемм' } },
      { id: 'bayTools', label: { az: 'Alətləri mühərrik bölməsindən götür', ru: 'Убрать инструменты из моторного отсека' } },
      { id: 'hood', label: { az: 'Kapotu bağla', ru: 'Закрыть капот' } }
    ];
    const WHY = {
      az: 'İşləyən mühərrikdə 13,8–14,6 V normadır: generator akkumulyatoru doldurur. 14,1 V bu aralığın ortasındadır.',
      ru: 'На работающем двигателе норма 13,8–14,6 В: генератор заряжает аккумулятор. 14,1 В — середина этого диапазона.'
    };
    W.reset({ view: 'verify', safe: true, hood: true, bayTools: true, installed: true });

    const toggle = (id) => {
      if (id === 'hood') {
        s.hoodOpen = !s.hoodOpen;
        W.hood(s.hoodOpen);
      } else if (!s.hoodOpen) {
        toast(both('car.s4.openHood'), 'info');
        return;
      }
      const on = id === 'hood' ? !s.hoodOpen : !s.checks.has(id);
      if (on) s.checks.add(id); else s.checks.delete(id);
      if (id === 'bayTools') W.show('bayTools', !on);
    };
    const finish = (late) => {
      if (!s.conclusion) log.add('call', { accuracy: -15 }, { az: 'gərginlik üzrə nəticə çıxarılmadı', ru: 'не сделан вывод по напряжению' });
      if (!s.checks.has('bayTools')) {
        log.add('tools', { safety: -20 }, { az: 'alət mühərrik bölməsində unudulub', ru: 'инструмент забыт в моторном отсеке' },
          { az: 'Unudulmuş açar qayışın altına düşə və ya klemmaları qapaya bilər.', ru: 'Забытый ключ может попасть под ремень или замкнуть клеммы.' });
      }
      if (!s.checks.has('newBattery')) {
        log.add('tight', { accuracy: -5 }, { az: 'klemmaların bərkidilməsi yoxlanmadı', ru: 'не проверена затяжка клемм' },
          { az: 'Boş klemma yolda qopa bilər və maşın yenə işə düşməz.', ru: 'Слабая клемма может отойти в дороге, и машина снова не заведётся.' });
      }
      if (!s.checks.has('hood')) {
        log.add('hood', { accuracy: -5 }, { az: 'kapot bağlanmadı', ru: 'не закрыт капот' },
          { az: 'Müştəriyə maşın kapotu bağlı təhvil verilir.', ru: 'Клиенту отдают машину с закрытым капотом.' });
      }
      if (late) timeUp(log);
      const badCall = s.conclusion !== 'normal';
      const ok = !log.mistakes.length;
      submit({
        correct: ok ? true : badCall || late ? false : 'partial',
        verdict: ok ? { az: 'Maşın hazırdır: dolma normadadır, mühərrik bölməsi təmizdir.', ru: 'Машина готова: зарядка в норме, моторный отсек чистый.' }
          : late ? { az: 'Vaxt bitdi: yoxlama tamamlanmadı.', ru: 'Время вышло: проверка не завершена.' }
            : badCall ? { az: 'Gərginlik səhv qiymətləndirildi: 14,1 V normadır.', ru: 'Напряжение оценено неверно: 14,1 В — это норма.' }
              : { az: 'Maşın işləyir, amma son yoxlama tam deyil.', ru: 'Машина работает, но финальная проверка неполная.' },
        why: [WHY].concat(log.why), answer: [s.conclusion || 'timeout'].concat(Array.from(s.checks)).join(', ')
      }, log);
    };
    const conclude = (id) => {
      if (s.phase !== 'question') return;
      s.phase = 'final';
      s.conclusion = id;
      if (id === 'over') log.add('call', { accuracy: -15 }, { az: 'səhv nəticə: həddindən artıq dolma', ru: 'неверный вывод: перезаряд' });
      if (id === 'under') log.add('call', { accuracy: -15 }, { az: 'səhv nəticə: dolma yoxdur', ru: 'неверный вывод: нет зарядки' });
      /* затяжку клемм и уборку делают на заглушенном двигателе */
      Sound.stop();
      W.engine = 0;
      W.lights(0.15);
      W.show('probes', false);
      W.pose('multimeter', HOME.multimeter, 800);
    };

    return {
      labels: {
        cabin: { az: 'Salon: mühərriki işə sal', ru: 'Салон: запустить двигатель' },
        newBattery: FINAL[0].label, bayTools: FINAL[1].label,
        hood: { az: 'Kapot: bağla və ya aç', ru: 'Капот: закрыть или открыть' }
      },
      active() {
        if (s.phase === 'start') return ['cabin'];
        if (s.phase !== 'final') return [];
        return s.hoodOpen ? FINAL.map((o) => o.id).filter((id) => id !== 'bayTools' || !s.checks.has(id)) : ['hood'];
      },
      act(id) {
        if (s.phase === 'final') { toggle(id); return; }
        s.phase = 'starting';
        Sound.start();
        W.engine = 3;
        toast(both('car.s4.starting'), 'info');
        later(1300, () => {
          s.phase = 'question';
          W.engine = 1;
          W.lights(1.4);
          W.measure('14.1');
          refresh();
        });
      },
      status: () => ({ volts: s.phase === 'question' ? '14,1' : null }),
      panel() {
        if (s.phase === 'start') return { title: STEPS[3].title, text: both('car.s4.startFirst') };
        if (s.phase === 'question') {
          return {
            key: 'charge', single: true, title: both('car.s4.question'), onPick: conclude,
            options: [
              { id: 'over', label: { az: 'Həddindən artıq dolma: generatoru dəyişmək lazımdır', ru: 'Перезаряд: нужно менять генератор' } },
              { id: 'normal', label: { az: 'Dolma normadadır (13,8–14,6 V)', ru: 'Зарядка в норме (13,8–14,6 В)' } },
              { id: 'under', label: { az: 'Dolma yoxdur: generator işləmir', ru: 'Зарядки нет: генератор не работает' } }
            ]
          };
        }
        if (s.phase === 'final') {
          return {
            title: both('car.s4.final'), text: both('car.s4.finalText'), onPick: toggle, onDone: () => finish(false),
            options: FINAL.map((o) => ({ id: o.id, label: o.label, pressed: s.checks.has(o.id) }))
          };
        }
        return null;
      },
      timeout: () => finish(true)
    };
  }

  /* ======================================================================== */
  /* 11. Шаги для core и запуск                                                */
  /* ======================================================================== */

  function makeStep(def, logic) {
    const step = Object.assign({}, def, {
      mount(stage, api) {
        boot();
        Hud.finished = null;
        run = { api, step, logic: null, panel: null, done: false, timers: [] };
        UI.mount(stage);
        run.logic = logic();
        api.onTimeout(() => { if (run && !run.done) run.logic.timeout(); });
        refresh();
        XR.announce();
      },
      unmount() {
        Sound.stop();
        W.engine = 0;
        W.setActive([]);
        if (run) { run.done = true; run.timers.forEach(clearTimeout); }
        run = null;
        UI.unmount();
      }
    });
    return step;
  }

  const STEPS = [
    makeStep({
      id: 'safety', timeLimitSec: 60, critical: false,
      title: { az: 'Təhlükəsizlik texnikası', ru: 'Техника безопасности' },
      context: {
        az: 'Siz avtoservisdə təcrübəçi mexaniksiniz. Müştəri deyir: «Maşın işə düşmür, starter çıqqıldayır, faralar zəif yanır». Mühərrik hələ istidir, kapot açıqdır.',
        ru: 'Вы механик-стажёр в автосервисе. Клиент жалуется: «Машина не заводится, стартер щёлкает, фары тусклые». Двигатель ещё горячий, капот открыт.'
      },
      goal: { az: 'İşə başlamazdan əvvəl iş yerini təhlükəsiz edin və özünüzü qoruyun.', ru: 'До начала работ обезопасьте рабочее место и защитите себя.' }
    }, safetyLogic),
    makeStep({
      id: 'diagnose', timeLimitSec: 90, critical: false,
      title: { az: 'Diaqnostika', ru: 'Диагностика' },
      context: {
        az: 'İş yeri hazırdır, kapot bağlıdır. İndi nasazlığın səbəbini tapmaq lazımdır. Usta xatırladır: artıq yoxlamalar vaxt aparır.',
        ru: 'Рабочее место готово, капот закрыт. Теперь нужно найти причину. Мастер напоминает: лишние проверки съедают время.'
      },
      goal: { az: 'Kapotu açın, şübhəli qovşağı yoxlayın və diaqnoz qoyun.', ru: 'Откройте капот, проверьте подозрительный узел и поставьте диагноз.' }
    }, diagnoseLogic),
    makeStep({
      id: 'replace', timeLimitSec: 120, critical: true,
      title: { az: 'Akkumulyatorun dəyişdirilməsi', ru: 'Замена аккумулятора' },
      context: {
        az: 'Akkumulyator boşalıb, onu dəyişmək lazımdır. Dolu akkumulyator və alətlər dəzgahın üstündədir. Burada ardıcıllıq vacibdir: səhv qısa qapanmaya səbəb ola bilər.',
        ru: 'Аккумулятор разряжен, его нужно заменить. Заряженный аккумулятор и инструменты лежат на верстаке. Здесь важен порядок: ошибка может вызвать короткое замыкание.'
      },
      goal: {
        az: 'Alət seçin, klemmaları düzgün ardıcıllıqla çıxarın, təmizləyin, yeni akkumulyatoru qoyun və qoşun.',
        ru: 'Выберите инструмент, снимите клеммы в правильном порядке, очистите их, установите и подключите новый аккумулятор.'
      }
    }, replaceLogic),
    makeStep({
      id: 'verify', timeLimitSec: 60, critical: false,
      title: { az: 'Təmirdən sonra yoxlama', ru: 'Проверка после ремонта' },
      context: {
        az: 'Yeni akkumulyator yerindədir. Maşını müştəriyə verməzdən əvvəl elektrik sistemini yoxlamaq və iş yerini yığışdırmaq lazımdır.',
        ru: 'Новый аккумулятор на месте. Прежде чем отдать машину клиенту, нужно проверить электросистему и навести порядок в моторном отсеке.'
      },
      goal: { az: 'Mühərriki işə salın, gərginliyi qiymətləndirin və son yoxlamaları edin.', ru: 'Запустите двигатель, оцените напряжение и выполните финальные проверки.' }
    }, verifyLogic)
  ];

  let booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    W.create();
    XR.detect();
    Hud.watch();
  }

  const setTitle = () => { document.title = T('car.title') + ' · PeşəSim'; };
  document.addEventListener('psim:lang', () => {
    setTitle();
    if (run) { UI.renderModes(); UI.renderWalk(); }
    refresh();
  });

  PSim.init({
    track: 'car',
    title: both('car.title'),
    mode: ['VR', '360°', 'AR'],
    i18n: STR,
    steps: STEPS,
    onReady() { setTitle(); boot(); }
  });
})();
