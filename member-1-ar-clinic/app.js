/*
  member-1-ar-clinic/app.js: стоматологический симулятор PeşəSim.

  Устройство файла:
    1. Тексты, язык, утилиты
    2. Анатомия: размеры 32 зубов и генерация геометрии (мм, один зуб = один меш)
    3. Просмотр: Three.js-сцена и запасная SVG-схема с тем же интерфейсом
    4. Пять упражнений в формате Step из docs/00-CONTRACT.md §7.2
    5. Запуск: обзорный экран, PSim.init, локальный исполнитель без core.js
*/

let THREE = null;
let OrbitControls = null;
let RoomEnvironment = null;

/* ===================== 1. Тексты, язык, утилиты ===================== */

const L = (az, ru) => ({ az, ru });
const core = () => (typeof window.PSim?.init === 'function' ? window.PSim : null);

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    try { return JSON.parse(raw); } catch { return raw; }
  } catch { return fallback; }
}
function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* приватный режим: работаем без сохранения */ }
}

let localLang = readJSON('psim.v1.lang', 'az') === 'ru' ? 'ru' : 'az';
const lang = () => ((core()?.i18n ? core().i18n.lang : localLang) === 'ru' ? 'ru' : 'az');
const tr = (o) => (o == null ? '' : typeof o === 'string' ? o : o[lang()] ?? o.az);
function setLang(next) {
  if (core()?.i18n?.set) { core().i18n.set(next); return; }
  localLang = next;
  writeJSON('psim.v1.lang', next);
  document.dispatchEvent(new CustomEvent('psim:lang', { detail: { lang: next } }));
}

/** h('button.ps-btn', {onclick}, 'текст', node…): короткое создание DOM-узлов. */
function h(spec, props, ...kids) {
  const [tag, ...cls] = spec.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const calmMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function toast(text) {
  const el = h('div.cln-toast', { role: 'status' }, tr(text));
  document.body.append(el);
  setTimeout(() => el.remove(), 4500);
}

const UI = {
  title: L('Stomatologiya simulyatoru', 'Стоматологический симулятор'),
  lead: L('32 daimi diş, alətlər və bərpa mərhələləri real ölçülərə yaxın 3D modeldə.', '32 постоянных зуба, инструменты и этапы реставрации на 3D-модели с реальными пропорциями.'),
  disclaimer: L('Tədris simulyasiyasıdır. Tibbi təlimat deyil, klinik səriştəni təsdiq etmir.', 'Учебная симуляция. Не является медицинским руководством и не подтверждает клиническую квалификацию.'),
  startFull: L('Tam məşqə başla', 'Начать полный курс'),
  fullNote: L('5 mərhələ, ümumi bal və yekun hesabat.', '5 этапов, общий балл и итоговый отчёт.'),
  practice: L('Ayrıca məşqlər', 'Отдельные упражнения'),
  best: L('ən yaxşı', 'лучший'),
  pickTooth: L('Modeldə dişə toxunun: adı, nömrəsi və quruluşu görünəcək.', 'Нажмите на зуб: появятся его название, номер и строение.'),
  full: L('Tam ağız', 'Весь рот'), upper: L('Yuxarı çənə', 'Верхняя челюсть'), lower: L('Aşağı çənə', 'Нижняя челюсть'),
  gum: L('Diş əti', 'Дёсны'), tongue: L('Dil', 'Язык'), palate: L('Damaq', 'Нёбо'), cavity: L('Yanaq və udlaq', 'Щёки и глотка'),
  roots: L('Köklər', 'Корни'), numbers: L('Nömrələr', 'Номера'),
  zoomIn: L('Yaxınlaşdır', 'Приблизить'), zoomOut: L('Uzaqlaşdır', 'Отдалить'), reset: L('Görünüşü sıfırla', 'Сбросить вид'),
  ar: L('AR kamera', 'AR-камера'), arOff: L('3D rejimi', '3D-режим'),
  arAsk: L('Kamera təsviri modelin arxasında fon kimi görünəcək. Görüntü yazılmır və heç yerə göndərilmir.', 'Изображение с камеры станет фоном за моделью. Видео не записывается и никуда не отправляется.'),
  arOn: L('Kameranı aç', 'Включить камеру'), arSkip: L('Kamerasız davam et', 'Продолжить без камеры'),
  arNone: L('Kamera burada əlçatan deyil, 3D rejimi davam edir.', 'Камера здесь недоступна, работает 3D-режим.'),
  arFail: L('Kamera açılmadı, 3D rejimi davam edir.', 'Камера не открылась, работает 3D-режим.'),
  hint: L('Fırlatmaq üçün sürüşdürün, seçmək üçün dişə toxunun.', 'Вращайте перетаскиванием, выбирайте зуб нажатием.'),
  hintFlat: L('Seçmək üçün dişə toxunun.', 'Нажмите на зуб, чтобы выбрать его.'),
  hintTool: L('Aləti hər tərəfdən görmək üçün fırladın.', 'Поверните инструмент, чтобы рассмотреть его со всех сторон.'),
  chart: L('Dişlərin siyahısı (klaviatura ilə seçim)', 'Список зубов (выбор с клавиатуры)'),
  loading: L('3D model hazırlanır…', 'Готовим 3D-модель…'),
  flat: L('3D açılmadı, sadə sxem göstərilir.', '3D не запустилось, показана плоская схема.'),
  canvas: L('Ağız boşluğunun interaktiv 3D modeli', 'Интерактивная 3D-модель полости рта'),
  next: L('Davam et', 'Дальше'), finish: L('Nəticəyə bax', 'Показать результат'), hub: L('Platformaya qayıt', 'На платформу'),
  overview: L('Əsas görünüş', 'К обзору'), again: L('Yenidən keç', 'Пройти ещё раз'), begin: L('Mərhələyə başla', 'Начать этап'),
  goal: L('Tapşırıq', 'Задача'), limit: L('Vaxt', 'Время'), noLimit: L('vaxt limiti yoxdur', 'без ограничения времени'),
  step: L('Mərhələ', 'Этап'), right: L('Düzgündür', 'Верно'), partly: L('Qismən düzgündür', 'Частично верно'), wrong: L('Düzgün deyil', 'Неверно'),
  accuracy: L('Dəqiqlik', 'Точность'), safety: L('Təhlükəsizlik', 'Безопасность'), speed: L('Sürət', 'Скорость'),
  report: L('Məşqin nəticəsi', 'Результат'), mistakes: L('Təkrar baxılmalı', 'Что повторить'), clean: L('Səhvsiz keçdiniz.', 'Пройдено без ошибок.'),
  passed: L('Keçid balı toplandı.', 'Проходной балл набран.'), failed: L('Keçid balı 70-dir. Aşağıdakı məqamları təkrarlayıb yenidən cəhd edin.', 'Проходной балл: 70. Повторите пункты ниже и попробуйте снова.'),
  leave: L('Cəhd tamamlanmayıb. Çıxsanız, nəticə saxlanılmayacaq.', 'Попытка не завершена. Если выйти, результат не сохранится.'),
  leaveYes: L('Çıx', 'Выйти'), leaveNo: L('Davam et', 'Остаться'),
  attempt: L('Cəhdin ID-si', 'ID попытки'), timeUp: L('Vaxt bitdi.', 'Время вышло.'),
};

/* ===================== 2. Анатомия ===================== */

/* md: ширина вдоль дуги, bl: толщина щека-язык, h: высота коронки, root: длина корня (мм), tilt: наклон наружу (°). */
const SPEC = {
  upper: [
    { md: 8.6, bl: 7.1, h: 10.5, root: 13, tilt: 13 }, { md: 6.7, bl: 6.2, h: 9.2, root: 13, tilt: 13 },
    { md: 7.7, bl: 8.1, h: 10.3, root: 15.5, tilt: 8 }, { md: 7.1, bl: 9.1, h: 8.6, root: 14, tilt: 2 },
    { md: 6.9, bl: 9.0, h: 8.1, root: 14, tilt: 2 }, { md: 10.4, bl: 11.2, h: 7.6, root: 12.5, tilt: 3 },
    { md: 9.6, bl: 11.0, h: 7.2, root: 11.5, tilt: 5 }, { md: 8.5, bl: 10.0, h: 6.6, root: 10.5, tilt: 7 },
  ],
  lower: [
    { md: 5.3, bl: 6.1, h: 9.0, root: 12.5, tilt: 9 }, { md: 5.9, bl: 6.4, h: 9.3, root: 14, tilt: 8 },
    { md: 6.9, bl: 7.8, h: 10.6, root: 15, tilt: 3 }, { md: 7.0, bl: 7.8, h: 8.7, root: 14, tilt: -3 },
    { md: 7.2, bl: 8.3, h: 8.2, root: 14.5, tilt: -6 }, { md: 11.2, bl: 10.4, h: 7.6, root: 14, tilt: -8 },
    { md: 10.6, bl: 10.1, h: 7.2, root: 13, tilt: -10 }, { md: 10.0, bl: 9.6, h: 6.8, root: 11, tilt: -11 },
  ],
};
/* Бугры: [к медиальному краю, к щеке, высота мм] в долях полуширины. */
const CUSPS = {
  upper: {
    4: [[0.04, 0.50, 0], [0.12, -0.50, -0.7]],
    5: [[0.02, 0.48, 0], [0.06, -0.48, -0.2]],
    6: [[0.45, 0.48, 0], [-0.42, 0.46, -0.2], [0.36, -0.46, 0.1], [-0.52, -0.50, -0.7]],
    7: [[0.45, 0.48, 0], [-0.40, 0.44, -0.4], [0.30, -0.46, 0], [-0.52, -0.46, -1.1]],
    8: [[0.42, 0.46, 0], [-0.40, 0.40, -0.6], [0.05, -0.46, -0.1]],
  },
  lower: {
    4: [[0.05, 0.20, 0.1], [0.14, -0.56, -2.2]],
    5: [[0.03, 0.40, 0], [0.40, -0.50, -0.6], [-0.42, -0.48, -1.0]],
    6: [[0.56, 0.44, 0], [-0.06, 0.48, -0.1], [-0.66, 0.30, -0.5], [0.46, -0.48, 0.1], [-0.40, -0.48, 0]],
    7: [[0.46, 0.46, 0], [-0.46, 0.44, -0.2], [0.46, -0.46, 0], [-0.46, -0.46, -0.2]],
    8: [[0.46, 0.44, 0], [-0.40, 0.42, -0.3], [0.44, -0.44, -0.1], [-0.48, -0.40, -0.5]],
  },
};
/* Коронка наклонена вокруг шейки. Сдвигаем зуб так, чтобы на дуге лежали контактные точки, иначе между резцами появляются щели. */
for (const t of [...SPEC.upper, ...SPEC.lower]) t.off = -t.h * 0.74 * Math.tan((t.tilt * Math.PI) / 180);
const ROOTS = { upper: [1, 1, 1, 2, 1, 3, 3, 3], lower: [1, 1, 1, 1, 1, 2, 2, 2] };
const ERUPTION = { upper: ['7–8', '8–9', '11–12', '10–11', '10–12', '6–7', '12–13', '17–21'], lower: ['6–7', '7–8', '9–10', '10–12', '11–12', '6–7', '11–13', '17–21'] };

const TOOTH_NAMES = [
  L('mərkəzi kəsici', 'центральный резец'), L('yan kəsici', 'боковой резец'), L('köpək dişi', 'клык'),
  L('birinci kiçik azı', 'первый премоляр'), L('ikinci kiçik azı', 'второй премоляр'),
  L('birinci böyük azı', 'первый моляр'), L('ikinci böyük azı', 'второй моляр'), L('üçüncü böyük azı', 'третий моляр'),
];
const QUADRANTS = { 1: L('yuxarı sağ', 'верхний правый'), 2: L('yuxarı sol', 'верхний левый'), 3: L('aşağı sol', 'нижний левый'), 4: L('aşağı sağ', 'нижний правый') };
const ROLES = [
  L('Qidanı kəsir.', 'Откусывает пищу.'), L('Qidanı kəsir.', 'Откусывает пищу.'), L('Qidanı qoparır, dişləmi istiqamətləndirir.', 'Разрывает пищу, направляет прикус.'),
  L('Qidanı əzir.', 'Раздавливает пищу.'), L('Qidanı əzir.', 'Раздавливает пищу.'),
  L('Qidanı üyüdür, əsas çeynəmə yükünü daşıyır.', 'Перетирает пищу, несёт основную нагрузку.'), L('Qidanı üyüdür.', 'Перетирает пищу.'), L('Ağıl dişi: çıxmaya da bilər.', 'Зуб мудрости: может не прорезаться.'),
];

/* Пациент смотрит на зрителя: его правая сторона слева на экране (x < 0). */
const TEETH = [];
for (const q of [1, 2, 3, 4]) {
  for (let index = 1; index <= 8; index++) {
    const jaw = q < 3 ? 'upper' : 'lower';
    TEETH.push({ id: q * 10 + index, q, index, jaw, side: q === 2 || q === 3 ? 1 : -1, spec: SPEC[jaw][index - 1] });
  }
}
const toothById = (id) => TEETH.find((t) => t.id === id);
const typeName = (id) => TOOTH_NAMES[toothById(id).index - 1];
const longName = (id) => L(`${QUADRANTS[toothById(id).q].az} ${typeName(id).az}`, `${QUADRANTS[toothById(id).q].ru} ${typeName(id).ru}`);

/* Дуга: четверть эллипса плюс прямой отрезок назад. s: длина вдоль дуги от средней линии, слева +. */
function makeJaw(key, a, b, front) {
  const N = 600;
  const pts = [{ s: 0, t: 0 }];
  for (let i = 1; i <= N; i++) {
    const t = (i / N) * Math.PI / 2;
    const p = ((i - 1) / N) * Math.PI / 2;
    pts.push({ t, s: pts[i - 1].s + Math.hypot(a * (Math.sin(t) - Math.sin(p)), b * (Math.cos(t) - Math.cos(p))) });
  }
  const quarter = pts[N].s;
  const at = (sIn) => {
    const sign = sIn < 0 ? -1 : 1;
    const s = Math.abs(sIn);
    if (s >= quarter) return { x: sign * a, z: front - b - (s - quarter), nx: sign, nz: 0 };
    let lo = 0; let hi = N;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m].s <= s) lo = m; else hi = m; }
    const t = mix(pts[lo].t, pts[hi].t, (s - pts[lo].s) / (pts[hi].s - pts[lo].s || 1));
    const nx = Math.sin(t) / a; const nz = Math.cos(t) / b; const n = Math.hypot(nx, nz);
    return { x: sign * a * Math.sin(t), z: front - b + b * Math.cos(t), nx: sign * nx / n, nz: nz / n };
  };
  const slots = [];
  for (const side of [-1, 1]) {
    let s = 0;
    for (const t of TEETH.filter((x) => x.jaw === key && x.side === side)) {
      const w = t.spec.md * 0.985;
      slots.push({ ...t, s: side * (s + w / 2), w });
      s += w;
    }
  }
  slots.sort((p, q) => p.s - q.s);
  const last = slots[slots.length - 1];
  return { key, up: key === 'upper' ? -1 : 1, at, slots, send: last.s + last.w / 2 };
}
const JAWS = { upper: makeJaw('upper', 29.5, 50, 25), lower: makeJaw('lower', 27, 48.5, 22) };

/** Гладкая кривая по узлам [[t, v], …] (кубический Эрмит без выбросов). */
function curve(k) {
  const n = k.length;
  const d = k.slice(1).map((p, i) => (p[1] - k[i][1]) / (p[0] - k[i][0]));
  const m = k.map((_, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    return d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  });
  return (t) => {
    const x = clamp(t, k[0][0], k[n - 1][0]);
    let i = 0;
    while (i < n - 2 && x > k[i + 1][0]) i++;
    const w = k[i + 1][0] - k[i][0]; const u = (x - k[i][0]) / w; const u2 = u * u; const u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * k[i][1] + (u3 - 2 * u2 + u) * w * m[i] + (3 * u2 - 2 * u3) * k[i + 1][1] + (u3 - u2) * w * m[i + 1];
  };
}
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, z) {
  const xi = Math.floor(x); const yi = Math.floor(y); const zi = Math.floor(z);
  const f = (v) => v * v * (3 - 2 * v);
  const u = f(x - xi); const v = f(y - yi); const w = f(z - zi);
  const c = (a, b, d) => hash(xi + a, yi + b, zi + d);
  return mix(
    mix(mix(c(0, 0, 0), c(1, 0, 0), u), mix(c(0, 1, 0), c(1, 1, 0), u), v),
    mix(mix(c(0, 0, 1), c(1, 0, 1), u), mix(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const spow = (v, p) => Math.sign(v) * Math.abs(v) ** p;

/* Профили коронок: доли ширины и толщины по высоте (0: шейка, 1: режущий край или жевательная поверхность). */
const PROFILE = {
  incisor: {
    w: curve([[0, 0.70], [0.35, 0.86], [0.78, 1], [1, 0.95]]),
    zb: curve([[0, 0.43], [0.22, 0.47], [0.6, 0.37], [1, 0.14]]),
    zl: curve([[0, -0.42], [0.18, -0.47], [0.5, -0.20], [0.8, -0.06], [1, -0.02]]),
    n: curve([[0, 2.1], [0.6, 2.5], [1, 2.7]]),
  },
  canine: {
    w: curve([[0, 0.74], [0.35, 0.90], [0.66, 1], [1, 0.74]]),
    zb: curve([[0, 0.43], [0.25, 0.48], [0.6, 0.40], [1, 0.17]]),
    zl: curve([[0, -0.43], [0.2, -0.47], [0.55, -0.27], [1, -0.07]]),
    n: curve([[0, 2.1], [1, 2.3]]),
  },
  premolar: {
    w: curve([[0, 0.74], [0.5, 1], [0.74, 0.97], [1, 0.76]]),
    zb: curve([[0, 0.43], [0.32, 0.5], [0.68, 0.45], [1, 0.30]]),
    zl: curve([[0, -0.42], [0.46, -0.5], [0.74, -0.46], [1, -0.31]]),
    n: curve([[0, 2.1], [0.6, 2.3], [1, 2.3]]),
  },
  molar: {
    w: curve([[0, 0.82], [0.5, 1], [0.76, 0.98], [1, 0.82]]),
    zb: curve([[0, 0.43], [0.3, 0.5], [0.68, 0.46], [1, 0.32]]),
    zl: curve([[0, -0.43], [0.46, -0.5], [0.74, -0.47], [1, -0.33]]),
    n: curve([[0, 2.4], [0.5, 2.9], [1, 2.8]]),
  },
};

const rgb = (r, g, b) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace).toArray();
let INK = null;
function ink() {
  INK ||= {
    enamel: rgb(243, 238, 226), neck: rgb(229, 210, 172), edge: rgb(222, 229, 234), groove: rgb(186, 160, 124), root: rgb(212, 184, 136),
    rot: rgb(38, 22, 14), brown: rgb(112, 70, 36), chalk: rgb(214, 200, 172), dentin: rgb(224, 186, 122), prep: rgb(234, 206, 152),
    resin: rgb(226, 224, 214), stone: rgb(178, 146, 78), stoneDark: rgb(122, 92, 46), broken: rgb(226, 196, 140),
    gum: rgb(226, 138, 134), gumEdge: rgb(236, 160, 152), gumDeep: rgb(178, 76, 80), sore: rgb(178, 22, 40), palate: rgb(226, 150, 142), floor: rgb(186, 84, 88),
    tongue: rgb(186, 82, 88), tongueTop: rgb(208, 116, 114), throat: rgb(70, 14, 20), cheek: rgb(170, 66, 68),
  };
  return INK;
}
const blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** Собирает сетку из колец и заглушек. Все части одного зуба живут в одной геометрии. */
class Loft {
  constructor(flip) { this.p = []; this.c = []; this.i = []; this.flip = flip; }

  vertex(x, y, z, col) { this.p.push(x, y, z); this.c.push(col[0], col[1], col[2]); return this.p.length / 3 - 1; }

  tri(a, b, c) { if (this.flip) this.i.push(a, b, c); else this.i.push(a, c, b); }

  ring(prev, next) {
    const n = next.length;
    for (let k = 0; k < n; k++) { const j = (k + 1) % n; this.tri(prev[k], prev[j], next[k]); this.tri(prev[j], next[j], next[k]); }
  }

  cap(ring, tip, below) {
    const n = ring.length;
    for (let k = 0; k < n; k++) { const j = (k + 1) % n; if (below) this.tri(ring[j], ring[k], tip); else this.tri(ring[k], ring[j], tip); }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    g.computeVertexNormals();
    return g;
  }
}

const LESION_R = { small: 1.15, medium: 2.2, large: 3.7 };

/**
 * Геометрия одного зуба. Локальные оси: +Y к жевательной поверхности, +Z наружу (щека, губа), y = 0 на шейке.
 * cond: { type: 'caries', size, stage } | { type: 'fracture' } | { type: 'calculus' } | null
 */
function toothGeometry(t, cond) {
  const C = ink();
  const { md, bl, h: H, root } = t.spec;
  const hw = md / 2;
  const kind = t.index <= 2 ? 'incisor' : t.index === 3 ? 'canine' : t.index <= 5 ? 'premolar' : 'molar';
  const P = PROFILE[kind];
  const front = t.index <= 3;
  const mesial = (t.jaw === 'lower') === (t.side < 0) ? 1 : -1; // куда по локальному X смотрит средняя линия
  const SEG = kind === 'molar' ? 76 : 60;
  const loft = new Loft(mesial < 0);
  const seed = t.id * 1.37;
  const shade = (hash(t.id, 3, 7) - 0.5) * 0.06;

  const cusps = front ? null : CUSPS[t.jaw][t.index].map(([x, z, up]) => ({ x: x * hw, z: z * bl / 2, up, sz: 1 }));
  if (cusps) {
    cusps.push({ x: hw * 0.84, z: 0, up: -1.0, sz: 0.42 }, { x: -hw * 0.84, z: 0, up: -1.1, sz: 0.42 });
    if (t.jaw === 'upper' && t.index >= 6) cusps.push({ x: -hw * 0.06, z: 0, up: -1.35, sz: 1 });
  }
  const rot = cond?.type === 'caries' ? cond : null;
  const rr = rot ? LESION_R[rot.size] * (md / 11) : 0;
  const pit = { small: 1.0, medium: 1.9, large: 2.7 }[rot?.size] || 0;

  /* Высота жевательной поверхности в точке; в col складываются признаки для окраски. */
  function top(x, z, col) {
    if (front) {
      const u = x / hw;
      let y = kind === 'canine'
        ? H - 2.5 * (Math.sqrt((u - 0.08) ** 2 + 0.03) - 0.17) * (u < 0.08 ? 1.12 : 1)
        : H - 0.15 * u * u - (t.jaw === 'lower' ? 0.15 : u < 0 ? 1.0 : 0.35) * u ** 4;
      if (cond?.type === 'fracture') {
        const cut = smooth(0.02, 0.62, u + 0.10 * Math.sin(z * 4 + seed));
        y -= cut * 4.1 + (cut > 0.05 ? (noise(x * 2.2, z * 2.2, seed) - 0.5) * 0.5 : 0);
        if (col) col.broken = smooth(0.04, 0.2, cut);
      }
      return y;
    }
    let m1 = -99; let m2 = -99;
    for (const c of cusps) {
      const d2 = (x - c.x) ** 2 + ((z - c.z) * c.sz) ** 2;
      const e = c.up - 0.66 * (Math.sqrt(d2 + 0.5) - 0.7);
      if (e > m1) { m2 = m1; m1 = e; } else if (e > m2) m2 = e;
    }
    const groove = Math.exp(-(((m1 - m2) / 0.26) ** 2)) * smooth(-0.25, -0.9, m1);
    let y = H + m1 - 0.34 * groove;
    if (col) col.groove = groove;
    if (rot) {
      const a = Math.atan2(z, x);
      const wild = rot.stage === 'decay' || rot.stage === 'clean' ? 1 + 0.13 * Math.sin(3 * a + 1) + 0.08 * Math.sin(5 * a + seed) : 1;
      const q = Math.hypot(x * 0.84, z) / (rr * wild);
      if (rot.stage === 'decay') {
        y -= pit * (1 - smooth(0.35, 1.0, q)) + (q < 1 ? (noise(x * 2, z * 2, seed) - 0.5) * 0.5 : 0);
      } else if (rot.stage === 'clean') {
        y -= pit * 1.1 * (1 - smooth(0.55, 1.04, q));
      } else if (rot.stage === 'prep') {
        y = mix(y, H - 1.1 - pit * 1.25, 1 - smooth(0.88, 1.06, q));
      } else if (rot.stage === 'fill') {
        y = mix(y, H - 1.0 + 0.5 * (1 - Math.min(1, q * q)), 1 - smooth(0.92, 1.06, q));
      }
      if (col) col.q = q;
    }
    return y;
  }

  function paint(col, v, y) {
    let c = blend(C.neck, C.enamel, smooth(0.02, 0.5, v));
    if (front) c = blend(c, C.edge, smooth(0.72, 1, v) * 0.6);
    if (col.groove) c = blend(c, C.groove, col.groove * 0.42);
    if (col.broken) c = blend(c, C.broken, col.broken * 0.85);
    if (rot && col.q !== undefined) {
      const q = col.q;
      if (rot.stage === 'decay') {
        c = blend(c, C.chalk, (1 - smooth(1.05, 1.45, q)) * 0.75);
        c = blend(c, C.brown, 1 - smooth(0.78, 1.08, q));
        c = blend(c, C.rot, (1 - smooth(0.45, 0.85, q)) * 0.92);
      } else if (rot.stage === 'clean') c = blend(c, C.dentin, 1 - smooth(0.88, 1.06, q));
      else if (rot.stage === 'prep') c = blend(c, C.prep, 1 - smooth(0.95, 1.05, q));
      else if (rot.stage === 'fill') c = blend(c, C.resin, 1 - smooth(0.96, 1.05, q));
    }
    const s = 1 + shade - 0.20 * (1 - smooth(-0.5, 1.8, y));
    return [c[0] * s, c[1] * s, c[2] * s];
  }

  const shear = t.jaw === 'upper' && kind === 'molar' ? 0.12 : 0;
  function outline(a, v) {
    const n = P.n(v); const c = spow(Math.cos(a), 2 / n); const s = spow(Math.sin(a), 2 / n);
    const zb = P.zb(v) * bl; const zl = P.zl(v) * bl;
    let z = (zb + zl) / 2 + ((zb - zl) / 2) * s;
    if (front && s < 0) z += 0.4 * (1 - c * c) * smooth(0.3, 0.55, v) * (1 - smooth(0.82, 1, v)) * (md / 8.6); // ямка с язычной стороны
    if (front && s > 0) z += 0.10 * Math.cos(c * 7.5) * smooth(0.35, 0.8, v) * s;
    return { x: P.w(v) * hw * c + shear * z * v, z, mid: (zb + zl) / 2 };
  }
  const neckY = (a) => (front ? 1.3 : 0.5) * Math.cos(a) ** 2 - 0.2;

  const angles = Array.from({ length: SEG }, (_, k) => (k / SEG) * Math.PI * 2);
  const ringAt = (fn) => angles.map((a) => { const r = fn(a); return loft.vertex(r.x * mesial, r.y, r.z, r.col); });

  /* Корни */
  const rootCol = (f) => blend(C.root, C.neck, f);
  const nRoots = ROOTS[t.jaw][t.index - 1];
  let prev = null;
  if (nRoots === 1) {
    const R = 11;
    const tip = loft.vertex(-0.05 * root * mesial, -root, 0, rootCol(0));
    for (let r = 0; r < R; r++) {
      const d = 1 - (r + 0.35) / R; // 1 у верхушки, 0 у шейки
      const k = (1 - d ** 1.7) ** 0.62;
      const ring = ringAt((a) => {
        const o = outline(a, 0);
        return { x: o.x * k - 0.05 * root * d * d, y: -root * d + neckY(a) * (1 - d), z: o.mid + (o.z - o.mid) * k, col: rootCol(1 - d) };
      });
      if (prev) loft.ring(prev, ring); else loft.cap(ring, tip, true);
      prev = ring;
    }
  } else {
    const floorY = -3.6;
    const tip = loft.vertex(0, floorY + 0.5, 0, rootCol(0.3));
    for (const [y, k] of [[floorY, 0.62], [-3.0, 0.84], [-1.6, 0.95]]) {
      const ring = ringAt((a) => { const o = outline(a, 0); return { x: o.x * k, y: y + neckY(a) * 0.4, z: o.z * k, col: rootCol(0.6) }; });
      if (prev) loft.ring(prev, ring); else loft.cap(ring, tip, true);
      prev = ring;
    }
    /* Ножки: [центр x, центр z, радиус x, радиус z, длина] в долях размеров зуба. */
    const legs = t.jaw === 'lower' ? [[0.46, 0, 0.36, 0.36, 1], [-0.44, 0, 0.33, 0.33, 0.94]]
      : nRoots === 2 ? [[0, 0.24, 0.5, 0.2, 1], [0, -0.24, 0.48, 0.19, 0.96]]
        : [[0.40, 0.20, 0.30, 0.20, 1], [-0.42, 0.20, 0.27, 0.18, 0.94], [-0.02, -0.23, 0.38, 0.19, 1.06]];
    for (const [cx, cz, rx, rz, len] of legs) {
      const RS = 22; const LEG = 10; let last = null;
      const path = (d) => ({
        x: hw * cx * (1 + 0.62 * Math.sin(d * 2.1)) - 0.12 * hw * d * d,
        z: bl * cz * (1 + (nRoots === 3 && cz < 0 ? 0.75 : 0.42) * Math.sin(d * 1.8)),
        y: -1.4 - (root * len - 1.4) * d,
      });
      const e = path(1);
      const legTip = loft.vertex(e.x * mesial, e.y, e.z, rootCol(0));
      for (let r = 0; r < LEG; r++) {
        const d = Math.max(0, 1 - (r + 0.3) / (LEG - 0.7)); const p = path(d); const k = (1 - d ** 1.8) ** 0.6; const ring = [];
        for (let j = 0; j < RS; j++) {
          const a = (j / RS) * Math.PI * 2;
          ring.push(loft.vertex((p.x + Math.cos(a) * rx * hw * k) * mesial, p.y, p.z + Math.sin(a) * rz * bl * k, rootCol(1 - d)));
        }
        if (last) loft.ring(last, ring); else loft.cap(ring, legTip, true);
        last = ring;
      }
      const p0 = path(0); // верх ножки закрыт и спрятан внутри шейки
      loft.cap(last, loft.vertex(p0.x * 0.6 * mesial, 0.2, p0.z * 0.6, rootCol(1)), false);
    }
  }

  /* Боковые стенки коронки */
  const ROWS = 20;
  for (let r = 0; r <= ROWS; r++) {
    const v = r / ROWS;
    const ring = ringAt((a) => {
      const o = outline(a, v); const e = outline(a, 1); const col = {};
      let y = mix(neckY(a), top(e.x, e.z, col), v);
      if (front) y -= 0.28 * v;
      const f = smooth(0.8, 1, v);
      if (col.groove) col.groove *= f;
      if (col.broken) col.broken *= smooth(0.5, 0.95, v);
      if (col.q !== undefined) col.q = mix(3, col.q, f);
      let { x, z } = o; let c = paint(col, v, y);
      if (cond?.type === 'calculus') {
        const crust = smooth(0.02, 0.08, v) * (1 - smooth(0.26, 0.46, v + (noise(x * 1.1, 5, z + seed) - 0.5) * 0.3)) * smooth(0.12, 0.45, Math.abs(Math.sin(a)));
        const lump = crust * (0.45 + 0.75 * noise(x * 1.6, y * 1.6, z * 1.6 + seed));
        x += Math.cos(a) * lump * 0.4; z += Math.sin(a) * lump;
        c = blend(c, blend(C.stoneDark, C.stone, noise(x * 2.3, y * 2.3, z * 2.3)), smooth(0.08, 0.4, crust));
      }
      return { x, y, z, col: c };
    });
    loft.ring(prev, ring);
    prev = ring;
  }

  /* Жевательная поверхность или режущий край */
  const TOP = kind === 'molar' ? 22 : front ? 5 : 17;
  const centre = outline(0, 1).mid;
  for (let r = 1; r < TOP; r++) {
    const k = 1 - r / TOP;
    const ring = ringAt((a) => {
      const e = outline(a, 1); const x = e.x * k; const z = centre + (e.z - centre) * k; const col = {};
      const y = top(x, z, col) - (front ? 0.28 * k ** 3 : 0);
      return { x, y, z, col: paint(col, 1, y) };
    });
    loft.ring(prev, ring);
    prev = ring;
  }
  const col = {};
  const yTop = top(0, centre, col);
  loft.cap(prev, loft.vertex(0, yTop, centre, paint(col, 1, yTop)), false);
  return loft.geometry();
}

/* Плавные значения вдоль дуги: высота коронки, толщина зуба, близость к межзубному промежутку. */
function along(J, s) {
  const A = J.slots; let i = 0;
  while (i < A.length - 1 && s > A[i].s + A[i].w / 2) i++;
  const me = A[i]; const u = clamp(Math.abs(s - me.s) / (me.w / 2), 0, 1);
  const other = A[clamp(i + (s > me.s ? 1 : -1), 0, A.length - 1)];
  const span = Math.abs(other.s - me.s) || 1; const k = smooth(0, 1, Math.abs(s - me.s) / span);
  return { u, H: mix(me.spec.h, other.spec.h, k), bl: mix(me.spec.bl, other.spec.bl, k), off: mix(me.spec.off, other.spec.off, k), front: mix(me.index, other.index, k) < 3.6 };
}

/** Десна: замкнутый валик вдоль дуги с фестончатым краем и межзубными сосочками. */
function gumGeometry(J, soreId) {
  const C = ink(); const TAIL = 7; const end = J.send + TAIL; const N = Math.ceil((2 * end) / 0.42); const M = 46;
  const loft = new Loft(false); const sore = J.slots.find((t) => t.id === soreId);
  let first = null; let prev = null;
  for (let i = 0; i <= N; i++) {
    const s = -end + (2 * end * i) / N; const f = J.at(s); const a = along(J, clamp(s, -J.send, J.send));
    const e = clamp((Math.abs(s) - J.send) / TAIL, 0, 1); const shut = Math.sqrt(Math.max(0, 1 - e * e));
    const pap = (a.front ? 3.5 : 2.5) * a.u ** 2.4;
    const hot = sore ? Math.exp(-(((s - sore.s) / (sore.w * 0.62)) ** 4)) : 0;
    const top = -a.H + mix(0.7 + pap, 1.6, smooth(0, 0.3, e)) - 4 * e * e + hot * 0.7;
    const bb = a.bl * 0.45 * (1 - 0.40 * a.u ** 3); const base = -a.H - 15;
    const bump = 0.4 * (1 - a.u * a.u) * (1 - e) + hot * 0.55;
    const ctrl = [
      [bb + 4.3, base], [bb + 4.1, base + 4], [bb + 3.0 + bump, top - 6], [bb + 1.7 + bump, top - 3], [bb + 0.95 + hot * 0.4, top - 0.9], [bb + 0.2, top],
      [bb * 0.5, top - 0.1], [-bb * 0.5, top - 0.1],
      [-bb - 0.2, top], [-bb - 0.95, top - 0.9], [-bb - 1.8, top - 3], [-bb - 2.7, top - 6.5], [-bb - 3.2, base + 3], [-bb - 3.2, base],
    ];
    const ring = [];
    for (let k = 0; k < M; k++) {
      const t = (k / (M - 1)) * (ctrl.length - 1); const j = Math.min(ctrl.length - 2, Math.floor(t)); const u = t - j;
      const p = [ctrl[Math.max(0, j - 1)], ctrl[j], ctrl[j + 1], ctrl[Math.min(ctrl.length - 1, j + 2)]];
      const cr = (d) => 0.5 * (2 * p[1][d] + (p[2][d] - p[0][d]) * u + (2 * p[0][d] - 5 * p[1][d] + 4 * p[2][d] - p[3][d]) * u * u + (3 * p[1][d] - p[0][d] - 3 * p[2][d] + p[3][d]) * u ** 3);
      const n = cr(0) * shut + a.off; const y = cr(1); const x = f.x + f.nx * n; const z = f.z + f.nz * n;
      const deep = top - y; const spot = noise(x * 0.5, y * 0.5, z * 0.5);
      let c = blend(C.gumEdge, C.gum, smooth(0, 1.6, deep));
      c = blend(c, C.gumDeep, smooth(5.5, 10, deep + (spot - 0.5) * 3) * 0.8);
      c = blend(c, C.gumDeep, 0.12 * spot + 0.16 * a.u ** 4 * (1 - smooth(0, 3, deep)));
      if (hot) c = blend(c, C.sore, hot * (1 - smooth(2.2, 5, deep + (spot - 0.5) * 1.4)) * 0.92);
      const fine = (noise(x * 1.7, y * 1.7, z * 1.7) - 0.5) * 0.16 * smooth(0.6, 2, deep);
      ring.push(loft.vertex(x + f.nx * fine, J.up * y, z + f.nz * fine, c));
    }
    if (prev) loft.ring(prev, ring); else first = ring;
    prev = ring;
  }
  for (const ring of [first, prev]) {
    const mid = [0, 1, 2].map((d) => ring.reduce((sum, v) => sum + loft.p[v * 3 + d], 0) / ring.length);
    loft.cap(ring, loft.vertex(mid[0], mid[1], mid[2], C.gumDeep), ring === first);
  }
  return loft.geometry();
}

/** Поверхность между язычными стенками десны: нёбо (upper) или дно полости рта (lower). */
function vaultGeometry(J) {
  const C = ink(); const up = J.key === 'upper'; const loft = new Loft(false);
  const ROWS = 70; const BACK = up ? 22 : 0; const COLS = 64; let prev = null;
  for (let i = 0; i <= ROWS + BACK; i++) {
    const s = (Math.min(i, ROWS) / ROWS) * (J.send + (up ? 3 : -5)); const f = J.at(s); const a = along(J, Math.min(s, J.send)); const b = Math.max(0, i - ROWS) / (BACK || 1);
    const n = a.off - (a.bl * 0.45 + 1.6); const X = Math.max(0.05, f.x + f.nx * n) * (1 - 0.18 * b * b); const Z = f.z + f.nz * n - 17 * b;
    const edge = -a.H - 4.6; const dome = (up ? 12.5 : 5) * (1 - Math.exp(-X / 8)) * (1 - 0.55 * b); const row = [];
    for (let k = 0; k <= COLS; k++) {
      const u = (k / COLS) * 2 - 1; const x = X * u;
      let y = edge - dome * (1 - Math.abs(u) ** 2.5) + 6.5 * b * b * (1 - 0.3 * u * u);
      let c = up ? C.palate : C.floor;
      if (up) { // поперечные складки спереди и срединный шов
        const ridge = smooth(2, 7, Z) * (1 - smooth(17, 20, Z)) * Math.sin((Z + Math.abs(x) * 0.45) * 1.9) * smooth(0.03, 0.2, Math.abs(u)) * (1 - smooth(0.6, 0.9, Math.abs(u)));
        y += 0.42 * ridge + 0.4 * Math.exp(-((x / 0.9) ** 2)) * smooth(16, 10, Z) * (1 - b);
        c = blend(c, C.gumDeep, clamp(0.12 * noise(x * 0.4, 2, Z * 0.4) + 0.55 * b - 0.1 * ridge, 0, 1));
      }
      row.push(loft.vertex(x, J.up * y, Z, c));
    }
    if (prev) for (let k = 0; k < COLS; k++) { loft.tri(prev[k], prev[k + 1], row[k]); loft.tri(prev[k + 1], row[k + 1], row[k]); }
    prev = row;
  }
  return loft.geometry();
}

function tongueGeometry() {
  const C = ink(); const g = new THREE.SphereGeometry(1, 110, 80); const p = g.attributes.position; const col = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i); const y = p.getY(i); const z = p.getZ(i); const top = Math.max(0, y);
    const X = spow(x, 0.86) * 17 * (1 - 0.2 * Math.max(0, z) ** 2); const Z = -12 + z * 28;
    let Y = -8.5 + (y > 0 ? y * 7.2 : y * 6) + 3.4 * smooth(0.5, -0.8, z) * top - 1.5 * Math.exp(-((X / 2) ** 2)) * top * smooth(1, 0.5, z);
    const grain = noise(X * 1.5, Y * 1.5, Z * 1.5);
    Y += (grain - 0.5) * 0.55 * top;
    p.setXYZ(i, X, Y, Z);
    col.push(...blend(C.tongue, C.tongueTop, top * (0.45 + 0.75 * grain)));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Внутренняя поверхность щёк и глотка: видна только дальняя половина, край плавно исчезает. */
function cheekGeometry() {
  const C = ink(); const g = new THREE.SphereGeometry(1, 72, 48); const p = g.attributes.position; const col = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i); const y = p.getY(i); const z = p.getZ(i);
    p.setXYZ(i, x * 44, -18 + y * 40, -18 + z * 46);
    const c = blend(C.throat, C.cheek, smooth(0.25, 0.95, Math.hypot(x, y)) * 0.7);
    col.push(c[0], c[1], c[2], 1 - smooth(-0.15, 0.28, z));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.computeVertexNormals();
  return g;
}

/** Коффердам: лист с отверстием вокруг одного зуба. Строится в осях этого зуба. */
function damGeometry(t) {
  const loft = new Loft(false); const { md, bl, h: H } = t.spec; const SEG = 72; const ROWS = 26; let prev = null;
  for (let r = 0; r <= ROWS; r++) {
    const k = (r / ROWS) ** 1.5; const ring = [];
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * Math.PI * 2; const c = Math.cos(a); const s = Math.sin(a);
      const x = mix(spow(c, 0.7) * md * 0.5, spow(c, 0.34) * 27, k); const z = mix(spow(s, 0.7) * bl * 0.5, spow(s, 0.34) * 23, k); const d = Math.hypot(x, z) - 5;
      ring.push(loft.vertex(x, 3.1 + (H - 0.8) * smooth(0.2, 6, d) + 0.35 * Math.sin(a * 6) * smooth(6, 20, d), z, [1, 1, 1]));
    }
    if (prev) loft.ring(prev, ring);
    prev = ring;
  }
  return loft.geometry();
}

/* ===================== 3. Просмотр модели ===================== */

const ICONS = {
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  reset: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5h-5L7.8 7.5H4.5A1.5 1.5 0 0 0 3 9v9a1.5 1.5 0 0 0 1.5 1.5h15A1.5 1.5 0 0 0 21 18V9a1.5 1.5 0 0 0-1.5-1.5h-3.3z"/><circle cx="12" cy="13" r="3.4"/></svg>',
};
const LAYERS = ['gum', 'tongue', 'palate', 'cavity', 'roots', 'numbers'];
const cssVar = (name) => getComputedStyle(document.body).getPropertyValue(name).trim();

/** Общая часть 3D-просмотра и плоской схемы: панели, слои, список зубов, камера AR. */
class ViewShell {
  constructor() {
    this.view = 'full';
    this.layers = { gum: true, tongue: true, palate: true, cavity: true, roots: false, numbers: false };
    this.conds = new Map();
    this.marks = new Map();
    this.selected = null;
    this.tool = null;
    this.secret = false; // true: номера и названия скрыты, иначе упражнение подсказывает ответ
    this.gumPick = false;
    this.locked = false;
    this.onPick = null;
    this.stream = null;
    this.video = h('video', { muted: true, playsinline: true, hidden: true });
    this.video.muted = true;
    this.hint = h('p.cln-view__hint');
    this.tag = h('div.cln-tag', { hidden: true });
    this.box = h('div.cln-view__box', {}, this.video, this.hint, this.tag);
    this.head = h('div.cln-view__bar');
    this.foot = h('div.cln-view__bar.cln-view__bar--bottom');
    this.chart = h('details.cln-chart');
    this.el = h('div.cln-main', {}, h('div.cln-view', {}, this.head, this.box, this.foot), this.chart);
  }

  /** Вернуть модель в исходное состояние перед новым экраном. */
  setup({ onPick = null, secret = false, gumPick = false, view = 'full' } = {}) {
    this.onPick = onPick; this.secret = secret; this.gumPick = gumPick; this.locked = false; this.selected = null;
    this.marks.clear();
    this.layers = { gum: true, tongue: true, palate: true, cavity: true, roots: false, numbers: false };
    for (const id of [...this.conds.keys()]) this.setCondition(id, null);
    this.setDam(null); this.setTool(null); this.setView(view); this.applyLayers(); this.paint(); this.refresh();
  }

  refresh() {
    const button = (key, icon, fn) => h('button.cln-icon', { type: 'button', 'aria-label': tr(UI[key]), title: tr(UI[key]), html: ICONS[icon], onclick: fn });
    this.head.replaceChildren(
      this.tool ? h('span') : h('div.cln-seg', { role: 'group' }, ['full', 'upper', 'lower'].map((v) => h('button', { type: 'button', 'aria-pressed': String(this.view === v), onclick: () => { this.setView(v); this.refresh(); } }, tr(UI[v])))),
      h('div.cln-view__tools', {},
        button('zoomOut', 'minus', () => this.zoom(1.25)), button('zoomIn', 'plus', () => this.zoom(0.8)), button('reset', 'reset', () => { this.resetView(); this.refresh(); }),
        h('button.cln-icon.cln-icon--text', { type: 'button', 'aria-pressed': String(Boolean(this.stream)), onclick: () => this.toggleAR(), html: `${ICONS.camera}<span>${tr(this.stream ? UI.arOff : UI.ar)}</span>` })),
    );
    this.foot.hidden = Boolean(this.tool); this.el.hidden = Boolean(this.flat && this.tool);
    this.foot.replaceChildren(h('div.cln-layers', {}, LAYERS.filter((k) => !(k === 'numbers' && this.secret) && this.hasLayer(k)).map((k) => h('button.cln-toggle', {
      type: 'button', 'aria-pressed': String(this.layers[k]), onclick: () => { this.layers[k] = !this.layers[k]; this.applyLayers(); this.refresh(); },
    }, tr(UI[k])))));
    this.hint.textContent = this.flat ? (this.tool ? '' : tr(UI.hintFlat)) : tr(this.tool ? UI.hintTool : UI.hint);
    this.refreshChart();
    this.refreshTag();
  }

  hasLayer() { return true; }

  refreshChart() {
    this.chart.hidden = Boolean(this.tool);
    const quad = (q) => {
      const list = TEETH.filter((t) => t.q === q);
      if (q === 1 || q === 4) list.reverse();
      return h('div.cln-chart__q', { role: 'group', 'aria-label': tr(QUADRANTS[q]) }, list.map((t) => h('button', {
        type: 'button', 'data-tooth': t.id, 'aria-pressed': String(this.selected === t.id),
        'aria-label': this.secret ? tr(longName(t.id)) : `${t.id}, ${tr(longName(t.id))}`, onclick: () => this.pick(t.id),
      }, this.secret ? '·' : String(t.id))));
    };
    const focused = this.chart.contains(document.activeElement) ? document.activeElement.dataset.tooth : null;
    this.chart.replaceChildren(h('summary', {}, tr(UI.chart)), h('div.cln-chart__grid', {}, [1, 2, 4, 3].map(quad)));
    if (focused) this.chart.querySelector(`[data-tooth="${focused}"]`)?.focus();
  }

  refreshTag() {
    this.tag.hidden = !this.selected || this.secret || Boolean(this.tool);
    if (!this.tag.hidden) this.tag.replaceChildren(h('b', {}, String(this.selected)), tr(longName(this.selected)));
  }

  pick(id) { if (!this.locked && this.onPick) this.onPick(id); }

  select(id) { this.selected = id; this.paint(); this.refreshChart(); this.refreshTag(); }

  mark(id, tone) { if (tone) this.marks.set(id, tone); else this.marks.delete(id); this.paint(); }

  async toggleAR() {
    if (this.stream) { this.stopAR(); this.refresh(); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) { toast(UI.arNone); return; }
    const close = () => ask.remove();
    const ask = h('div.cln-consent', { role: 'dialog', 'aria-label': tr(UI.ar) }, h('p', {}, tr(UI.arAsk)),
      h('button.ps-btn.ps-btn--primary', { type: 'button', onclick: () => { close(); this.startAR(); } }, tr(UI.arOn)),
      h('button.ps-btn.ps-btn--ghost', { type: 'button', onclick: close }, tr(UI.arSkip)));
    this.box.querySelector('.cln-consent')?.remove();
    this.box.append(ask);
    ask.querySelector('button').focus();
  }

  async startAR() {
    try {
      if (window.PSim?.camera?.start) this.stream = await window.PSim.camera.start(this.video, { facing: 'environment' });
      else this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (!this.stream) throw new Error('no stream');
      if (this.video.srcObject !== this.stream) this.video.srcObject = this.stream;
      await this.video.play();
      this.video.hidden = false;
      if (!this.el.isConnected) this.stopAR();
    } catch { this.stopAR(); toast(UI.arFail); }
    this.applyLayers();
    this.refresh();
  }

  stopAR() {
    if (!this.stream) return;
    window.PSim?.camera?.stop?.();
    this.stream.getTracks?.().forEach((t) => t.stop());
    this.stream = null; this.video.srcObject = null; this.video.hidden = true;
    this.applyLayers();
  }

  /** Поместить просмотр в страницу. */
  attach(host) { host.append(this.el); this.refresh(); }

  release() { this.onPick = null; this.locked = true; this.stopAR(); }
}

/* ---------- 3D-сцена ---------- */

const HINGE = { y: 20, z: -52 }; // ось височно-нижнечелюстного сустава относительно окклюзионной плоскости
const OPEN = 0.56; // раскрытие рта, рад

class MouthView extends ViewShell {
  constructor() {
    super();
    this.flat = false;
    this.lite = window.PSim?.device?.isMobile ?? (matchMedia('(pointer: coarse)').matches && innerWidth < 1024);
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer = r;
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.08;
    r.shadowMap.enabled = !this.lite;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.shadowMap.autoUpdate = false;
    this.canvas = r.domElement;
    this.canvas.setAttribute('role', 'img');
    this.box.prepend(this.canvas);
    this.box.prepend(this.video);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(28, 1, 4, 900);
    this.scene.add(this.camera);
    this.controls = new OrbitControls(this.camera, this.canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.09, enablePan: false, minDistance: 34, maxDistance: 420, minPolarAngle: 0.06, maxPolarAngle: Math.PI - 0.06, rotateSpeed: 0.8 });
    this.controls.addEventListener('change', () => { this.dirty = true; });

    if (RoomEnvironment) {
      const pmrem = new THREE.PMREMGenerator(r);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }
    const envK = this.scene.environment ? 1 : 2.4;
    this.scene.add(new THREE.HemisphereLight(0xfff4ec, 0x7a5050, 0.75 * envK));
    const lamp = new THREE.DirectionalLight(0xfffaf2, 1.15); // стоматологический светильник: движется вместе с взглядом
    lamp.position.set(-14, 20, 30); this.camera.add(lamp); this.camera.add(lamp.target); lamp.target.position.set(0, 0, -100);
    this.key = new THREE.DirectionalLight(0xfff6ea, 1.5);
    this.key.castShadow = !this.lite;
    Object.assign(this.key.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 10, far: 330 });
    this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.0006; this.key.shadow.normalBias = 0.35; this.key.shadow.radius = 5;
    this.scene.add(this.key, this.key.target);

    this.tweens = new Set(); this.dirty = true; this.raf = 0; this.open = OPEN; this.teeth = new Map(); this.hits = []; this.hot = null;
    this.buildMouth();
    this.bindPointer();
    new ResizeObserver(() => this.size()).observe(this.box);
    this.placeCamera(this.cameraFor('full'), true);
    this.applyLayers();
  }

  buildMouth() {
    const tissue = (extra) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.32, clearcoatRoughness: 0.36, side: THREE.DoubleSide, envMapIntensity: 0.55, ...extra });
    this.mouth = new THREE.Group();
    const upper = new THREE.Group();
    this.hinge = new THREE.Group(); this.hinge.position.set(0, HINGE.y, HINGE.z);
    const lower = new THREE.Group(); lower.position.set(0, -HINGE.y, -HINGE.z); this.hinge.add(lower);
    this.jaws = { upper, lower };
    this.mouth.add(upper, this.hinge);
    this.gums = {}; this.soft = {};
    const put = (parent, geo, mat, name) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    for (const key of ['upper', 'lower']) this.gums[key] = put(this.jaws[key], gumGeometry(JAWS[key]), tissue(), 'gum');
    this.soft.palate = put(upper, vaultGeometry(JAWS.upper), tissue(), 'palate');
    this.soft.floor = put(lower, vaultGeometry(JAWS.lower), tissue(), 'floor');
    this.soft.tongue = put(lower, tongueGeometry(), tissue({ roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.4 }), 'tongue');
    this.soft.cavity = put(this.mouth, cheekGeometry(), tissue({ side: THREE.BackSide, transparent: true, depthWrite: false, roughness: 0.6, clearcoat: 0.15 }), 'cavity');
    this.soft.cavity.castShadow = false; this.soft.cavity.renderOrder = -1;

    const enamel = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.30, clearcoat: 0.65, clearcoatRoughness: 0.14, envMapIntensity: 0.72 });
    const accent = new THREE.Color(cssVar('--ps-accent') || 'rgb(6,182,212)');
    const X = new THREE.Vector3(); const Y = new THREE.Vector3(); const Z = new THREE.Vector3(); const M = new THREE.Matrix4();
    for (const J of Object.values(JAWS)) {
      for (const t of J.slots) {
        const f = J.at(t.s); const mesh = new THREE.Mesh(toothGeometry(t, null), enamel.clone());
        Y.set(0, J.up, 0); Z.set(f.nx, 0, f.nz); X.crossVectors(Y, Z);
        mesh.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
        mesh.rotateX(THREE.MathUtils.degToRad(t.spec.tilt + (hash(t.id, 1, 2) - 0.5) * 2)); mesh.rotateY((hash(t.id, 5, 1) - 0.5) * 0.05);
        mesh.position.set(f.x + f.nx * t.spec.off, -t.spec.h * J.up, f.z + f.nz * t.spec.off);
        mesh.castShadow = mesh.receiveShadow = true; mesh.userData.tooth = t.id;
        this.jaws[J.key].add(mesh);
        const label = this.makeLabel(t.id, accent); label.position.set(f.x + f.nx * (t.spec.bl * 0.5 + 6.5), -J.up * 3.5, f.z + f.nz * (t.spec.bl * 0.5 + 6.5));
        this.jaws[J.key].add(label);
        this.teeth.set(t.id, { t, mesh, label, f });
      }
    }
    this.tools = new THREE.Group(); this.tools.visible = false;
    this.scene.add(this.mouth, this.tools);
    this.setOpen(OPEN);
  }

  makeLabel(id, accent) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 80; const g = c.getContext('2d');
    g.fillStyle = 'rgba(8,12,18,.88)'; g.strokeStyle = `#${accent.getHexString()}`; g.lineWidth = 4;
    g.beginPath(); g.moveTo(22, 5); g.arcTo(123, 5, 123, 75, 18); g.arcTo(123, 75, 5, 75, 18); g.arcTo(5, 75, 5, 5, 18); g.arcTo(5, 5, 123, 5, 18); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = cssVar('--ps-text') || 'white'; g.font = '600 46px "JetBrains Mono", Consolas, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(id), 64, 43);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, toneMapped: false })); s.scale.set(5.6, 3.5, 1); s.renderOrder = 5; s.visible = false;
    return s;
  }

  setOpen(angle) { this.open = angle; this.hinge.rotation.x = angle; this.shadows(); }

  shadows() { this.renderer.shadowMap.needsUpdate = true; this.dirty = true; }

  /* --- состояние --- */

  hasLayer(k) { return !(k === 'cavity' && this.view !== 'full') && !(k === 'tongue' && this.view === 'upper') && !(k === 'palate' && this.view === 'lower'); }

  applyLayers() {
    if (!this.mouth) return;
    const { gum, tongue, palate, cavity, roots, numbers } = this.layers; const v = this.view;
    this.jaws.upper.visible = v !== 'lower'; this.jaws.lower.visible = v !== 'upper';
    for (const g of [this.gums.upper, this.gums.lower]) {
      g.visible = gum; g.castShadow = !roots;
      if (g.material.transparent !== roots) { Object.assign(g.material, { transparent: roots, opacity: roots ? 0.2 : 1, depthWrite: !roots }); g.material.needsUpdate = true; }
    }
    this.soft.palate.visible = palate && !roots; this.soft.floor.visible = gum && !roots && !this.dam; this.soft.tongue.visible = tongue && !roots && !this.dam;
    this.soft.cavity.visible = cavity && v === 'full' && !roots && !this.stream;
    for (const { t, mesh } of this.teeth.values()) mesh.visible = !(this.dam && Math.abs(t.id - this.damId) === 1); // соседи закрыты листом коффердама
    for (const { label } of this.teeth.values()) label.visible = numbers && !this.secret;
    this.shadows();
  }

  setCondition(id, cond) {
    if (cond) this.conds.set(id, cond); else this.conds.delete(id);
    const { t, mesh } = this.teeth.get(id);
    mesh.geometry.dispose();
    mesh.geometry = toothGeometry(t, cond?.type === 'gingivitis' ? null : cond);
    const J = JAWS[t.jaw]; const sore = J.slots.find((x) => this.conds.get(x.id)?.type === 'gingivitis')?.id ?? null;
    const gum = this.gums[t.jaw];
    if ((gum.userData.sore ?? null) !== sore) { gum.geometry.dispose(); gum.geometry = gumGeometry(J, sore); gum.userData.sore = sore; }
    this.shadows();
  }

  paint() {
    const tone = { ok: '--ps-success', bad: '--ps-danger', ask: '--ps-accent' };
    for (const [id, { mesh }] of this.teeth) {
      const name = this.marks.get(id); const on = this.selected === id; const m = mesh.material;
      const css = name ? tone[name] : on ? '--ps-accent' : null;
      m.color.set(0xffffff); // оттенок умножается на цвет зуба, поэтому кариес и налёт остаются тёмными
      if (css) m.color.lerp(new THREE.Color(cssVar(css) || 'white'), name ? 0.62 : 0.3).multiplyScalar(1.12); else if (this.hot === id) m.color.multiplyScalar(1.14);
    }
    this.dirty = true;
  }

  /* --- камера --- */

  cameraFor(view) {
    const fit = Math.max(1, 1.22 / (this.camera.aspect || 1));
    if (view === 'upper') return { target: [0, 4, -7], r: 172 * fit, phi: 2.80, theta: 0 };
    if (view === 'lower') return { target: [0, -6, -8], r: 172 * fit, phi: 0.40, theta: 0 };
    return { target: [0, -14, 0], r: 205 * fit, phi: 1.50, theta: 0 };
  }

  placeCamera(to, instant) {

    const target = new THREE.Vector3(...to.target); const from = this.controls.target.clone();
    const now = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(from));
    let dTheta = (to.theta - now.theta) % (Math.PI * 2);
    if (dTheta > Math.PI) dTheta -= Math.PI * 2; if (dTheta < -Math.PI) dTheta += Math.PI * 2;
    const apply = (k) => {
      this.controls.target.lerpVectors(from, target, k);
      const s = new THREE.Spherical(mix(now.radius, to.r, k), mix(now.phi, to.phi, k), now.theta + dTheta * k);
      this.camera.position.setFromSpherical(s).add(this.controls.target); this.camera.lookAt(this.controls.target); this.dirty = true;
    };
    this.cameraTween?.cancel(); this.controls.enabled = true;
    if (instant || calmMotion() || !this.raf) { apply(1); return; }
    this.cameraTween = this.tween(750, apply, () => { this.controls.enabled = true; });
    this.controls.enabled = false;
  }

  tween(ms, step, done) {
    const t = { t0: performance.now(), cancel: () => { this.tweens.delete(t); } };
    t.tick = (now) => { const k = clamp((now - t.t0) / ms, 0, 1); step(k * k * (3 - 2 * k)); if (k >= 1) { this.tweens.delete(t); done?.(); } };
    this.tweens.add(t);
    return t;
  }

  setView(view) {
    this.view = view;
    const aim = view === 'full' ? OPEN : 0; const from = this.open;
    this.openTween?.cancel();
    if (from !== aim) {
      if (!this.raf || calmMotion()) this.setOpen(aim); else this.openTween = this.tween(650, (k) => this.setOpen(mix(from, aim, k)), () => this.setOpen(aim));
    }
    const s = view === 'upper' ? -1 : 1;
    this.key.position.set(-45, 150 * s, view === 'full' ? 130 : 45); this.key.target.position.set(0, view === 'full' ? -20 : 0, 0);
    if (view === 'full') this.key.position.set(-55, 50, 165);
    this.applyLayers();
    this.placeCamera(this.cameraFor(view));
  }

  resetView() { if (this.tool) this.placeCamera(this.toolCamera()); else this.setView(this.view); }

  zoom(k) {
    const off = this.camera.position.clone().sub(this.controls.target); off.setLength(clamp(off.length() * k, this.controls.minDistance, this.controls.maxDistance));
    this.camera.position.copy(this.controls.target).add(off); this.controls.update(); this.dirty = true;
  }

  /** Открыть челюсть зуба и подлететь к нему. steep: больше смотреть на жевательную поверхность. */
  focusTooth(id, { steep = false, r = 62 } = {}) {
    const { t, f } = this.teeth.get(id); const up = JAWS[t.jaw].up;
    if (this.view !== t.jaw) { this.setView(t.jaw); this.refresh(); }
    const k = t.index <= 3 ? [0.75, 0.75] : steep ? [0.3, 1] : [0.6, 0.85];
    const dir = new THREE.Vector3(f.nx * k[0], up * k[1], f.nz * k[0] + 0.12).normalize(); const s = new THREE.Spherical().setFromVector3(dir);
    const fit = Math.max(1, 1.1 / (this.camera.aspect || 1));
    this.placeCamera({ target: [f.x, -up * t.spec.h * 0.35, f.z], r: r * fit, phi: clamp(s.phi, 0.1, Math.PI - 0.1), theta: s.theta });
  }

  /* --- инструменты --- */

  toolCamera() { return { target: [0, 0, 0], r: 250 * Math.max(1, 1.25 / (this.camera.aspect || 1)), phi: 1.45, theta: 0.15 }; }

  setTool(key) {
    const changed = this.tool !== key; this.tool = key;
    if (!this.tools) return;
    this.mouth.visible = !key; this.tools.visible = Boolean(key); this.disposeTree(this.tools);
    if (key) { this.tools.add(makeInstrument(key)); this.tools.rotation.set(0, 0, 0); this.placeCamera(this.toolCamera(), changed); }
    this.shadows();
  }

  disposeTree(group) {
    group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
    group.clear();
  }

  setDam(id) {
    if (this.dam) { this.dam.geometry.dispose(); this.dam.material.dispose(); this.dam.removeFromParent(); this.dam = null; }
    this.damId = id;
    if (id) {
      const { t, mesh } = this.teeth.get(id);
      this.dam = new THREE.Mesh(damGeometry(t), new THREE.MeshPhysicalMaterial({ color: 0x2f8f9a, roughness: 0.62, side: THREE.DoubleSide, sheen: 0.4, envMapIntensity: 0.5 }));
      this.dam.receiveShadow = true; mesh.add(this.dam);
    }
    this.applyLayers();
  }

  /** Показать наконечник или фотополимерную лампу над зубом на время действия. */
  playTool(id, kind, ms) {
    const { t, mesh } = this.teeth.get(id); const g = new THREE.Group();
    if (kind === 'lamp') {
      const light = new THREE.PointLight(0x3a7bff, 420, 40); light.position.set(0, t.spec.h + 5, 1);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 2.6, 26, 32), new THREE.MeshStandardMaterial({ color: 0xe6ebf0, roughness: 0.4 })); tip.position.y = 14;
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 1, 32), new THREE.MeshBasicMaterial({ color: 0x8fb8ff })); const wand = new THREE.Group(); wand.add(tip, glow); wand.position.y = t.spec.h + 3; wand.rotation.set(-0.75, 0, 0.2); g.add(light, wand);
    } else {
      const hp = makeInstrument('handpiece', true); hp.scale.setScalar(0.62); g.add(hp); g.position.y = t.spec.h - 1.2; g.rotation.y = mesh.userData.tooth % 20 < 10 ? 0.9 : -0.9;
    }
    mesh.add(g);
    const shake = this.tween(ms, (k) => { if (kind !== 'lamp') { g.position.x = Math.sin(k * 40) * 1.1; g.position.z = Math.cos(k * 31) * 0.9; } this.dirty = true; });
    const stop = () => { clearTimeout(timer); shake.cancel(); if (g.parent) { g.removeFromParent(); this.disposeTree(g); this.shadows(); } };
    const timer = setTimeout(stop, ms);
    this.shadows();
    return stop;
  }

  /* --- ввод --- */

  bindPointer() {
    const ray = new THREE.Raycaster(); const p = new THREE.Vector2(); let down = null; let lastMove = 0;
    const find = (e) => {
      if (this.tool) return null;
      const r = this.canvas.getBoundingClientRect(); p.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(p, this.camera);
      const list = []; // скрытая челюсть не должна перехватывать нажатия
      for (const { t, mesh } of this.teeth.values()) if (this.jaws[t.jaw].visible && mesh.visible) list.push(mesh);
      for (const g of [this.gums.upper, this.gums.lower, this.soft.tongue, this.soft.palate]) if (g.visible && g.parent.visible && !g.material.transparent) list.push(g);
      const hit = ray.intersectObjects(list, false)[0]; if (!hit) return null;
      if (hit.object.userData.tooth) return hit.object.userData.tooth;
      if (!this.gumPick || hit.object.name !== 'gum') return null;
      const jaw = hit.object === this.gums.upper ? 'upper' : 'lower'; const q = this.jaws[jaw].worldToLocal(hit.point.clone()); let best = null; let min = 9;
      for (const { t, f } of this.teeth.values()) if (t.jaw === jaw) { const d = Math.hypot(q.x - f.x, q.z - f.z); if (d < min) { min = d; best = t.id; } }
      return best;
    };
    this.canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, id: e.pointerId, multi: down !== null && down.id !== e.pointerId }; });
    this.canvas.addEventListener('pointerup', (e) => {
      const d = down; down = null;
      if (!d || d.multi || d.id !== e.pointerId || e.button !== 0 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return; // это был поворот, а не выбор
      const id = find(e); if (id) this.pick(id);
    });
    this.canvas.addEventListener('pointercancel', () => { down = null; });
    this.canvas.addEventListener('pointermove', (e) => {
      if (down || e.pointerType !== 'mouse' || this.locked || !this.onPick || e.timeStamp - lastMove < 40) return;
      lastMove = e.timeStamp; const id = find(e); this.canvas.classList.toggle('is-hit', Boolean(id));
      if (id !== this.hot) { this.hot = id; this.paint(); }
    });
    this.canvas.addEventListener('pointerleave', () => { if (this.hot) { this.hot = null; this.paint(); } });
  }

  /* --- кадры --- */

  attach(host) { super.attach(host); this.size(); if (!this.raf) this.raf = requestAnimationFrame((t) => this.frame(t)); }

  size() {
    const w = this.box.clientWidth; const hgt = this.box.clientHeight; if (!w || !hgt) return;
    const before = this.camera.aspect; this.renderer.setSize(w, hgt, false); this.camera.aspect = w / hgt; this.camera.updateProjectionMatrix(); this.dirty = true;
    if (Math.abs(before - this.camera.aspect) > 0.12 && !this.selected) this.placeCamera(this.tool ? this.toolCamera() : this.cameraFor(this.view), true);
  }

  frame(now) {
    if (!this.el.isConnected) { this.raf = 0; return; } // экран убрали: цикл сам останавливается и вернётся в attach()
    this.raf = requestAnimationFrame((t) => this.frame(t));
    for (const t of [...this.tweens]) t.tick(now);
    if (this.controls.enabled) this.controls.update();
    if (this.tool && !calmMotion()) { this.tools.rotation.y = Math.sin(now / 2600) * 0.5; this.dirty = true; }
    if (!this.dirty) return;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
  }
}

/* ---------- Инструменты ---------- */

function sweep(points, radius, { seg = 90, rs = 20, flat = 1, mat }) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2] || 0)), false, 'centripetal');
  const fr = path.computeFrenetFrames(seg, false); const pos = []; const idx = []; const v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const c = path.getPointAt(i / seg); const r = radius(i / seg);
    for (let j = 0; j < rs; j++) {
      const a = (j / rs) * Math.PI * 2; v.copy(c).addScaledVector(fr.normals[i], Math.cos(a) * r).addScaledVector(fr.binormals[i], Math.sin(a) * r * flat); pos.push(v.x, v.y, v.z);
      if (i < seg) { const k = (j + 1) % rs; idx.push(i * rs + j, (i + 1) * rs + j, i * rs + k, i * rs + k, (i + 1) * rs + j, (i + 1) * rs + k); }
    }
  }
  for (const [i, flip] of [[0, true], [seg, false]]) { // торцы
    const c = path.getPointAt(i / seg); pos.push(c.x, c.y, c.z); const m = pos.length / 3 - 1;
    for (let j = 0; j < rs; j++) { const k = (j + 1) % rs; if (flip) idx.push(i * rs + j, i * rs + k, m); else idx.push(i * rs + k, i * rs + j, m); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, mat); mesh.castShadow = true;
  return mesh;
}

/** Инструмент из примитивов. Рабочая часть немного увеличена, чтобы её было легко узнать. */
function makeInstrument(key, tipAtOrigin = false) {
  const steel = () => new THREE.MeshStandardMaterial({ color: 0xdfe4e9, metalness: 0.72, roughness: 0.3, side: THREE.DoubleSide });
  const matte = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, side: THREE.DoubleSide, ...o });
  const g = new THREE.Group();
  const handle = (to = 14) => {
    g.add(sweep([[-82, 0], [-40, 0], [to, 0]], (t) => {
      const ends = Math.min(1, smooth(0, 0.03, t) * 0.5 + 0.5, 1 - smooth(0.9, 1, t) * 0.62); const grip = (t > 0.1 && t < 0.3) || (t > 0.62 && t < 0.9) ? 0.28 * Math.sin(t * 420) : 0;
      return 3.5 * ends + grip;
    }, { seg: 320, mat: steel() }));
  };
  const taper = (a, b) => (t) => mix(a, b, t);
  if (key === 'mirror') {
    handle(); g.add(sweep([[12, 0], [30, 0], [44, 4], [54, 9]], taper(1.5, 1.2), { mat: steel() }));
    const head = new THREE.Group(); head.position.set(66, 15, 0); head.rotation.set(1.05, 0, 0.5);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(13.4, 12.6, 2.2, 64), steel()); const glass = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 12.2, 0.3, 64), new THREE.MeshStandardMaterial({ color: 0xdcefff, metalness: 0.85, roughness: 0.12, emissive: 0x54708a, emissiveIntensity: 0.55 }));
    glass.position.y = 1.15; head.add(rim, glass); g.add(head);
  } else if (key === 'probe') {
    handle(); g.add(sweep([[12, 0], [34, 0], [48, 5], [60, 13], [71, 10], [73, 0], [66, -7]], (t) => mix(1.5, 0.16, t ** 0.8), { seg: 140, mat: steel() }));
  } else if (key === 'perio') {
    handle(); g.add(sweep([[12, 0], [34, 0], [48, 6], [58, 12]], taper(1.5, 0.95), { mat: steel() }));
    const a = [58, 12]; const b = [72, -19]; const at = (k) => [mix(a[0], b[0], k), mix(a[1], b[1], k)]; // шкала: чередование тёмных и светлых отрезков
    for (const [p, q, dark] of [[0, 0.2, 0], [0.2, 0.42, 1], [0.42, 0.62, 0], [0.62, 0.8, 1], [0.8, 1, 0]]) g.add(sweep([at(p), at((p + q) / 2), at(q)], () => (dark ? 0.98 : 0.9), { seg: 6, mat: dark ? matte(0x11151b) : steel() }));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1.35, 24, 16), steel()); ball.position.set(b[0], b[1], 0); g.add(ball);
  } else if (key === 'tweezers') {
    for (const s of [-1, 1]) g.add(sweep([[-82, 0, 0], [-66, 0, s * 4], [-20, 0, s * 8.5], [24, 0, s * 6], [46, 2, s * 3.4], [58, -5, s * 1.7], [68, -20, s * 0.6]], (t) => mix(4.2, 0.75, smooth(0.35, 1, t)), { seg: 160, flat: 0.32, mat: steel() }));
    g.rotation.x = 0.75;
  } else if (key === 'scaler') {
    handle(); g.add(sweep([[12, 0], [32, 0], [44, 7], [55, 9]], taper(1.6, 1.5), { mat: steel() }));
    g.add(sweep([[53, 9.2], [62, 8], [70, 1], [72, -9], [68, -16]], (t) => mix(4.2, 0.15, t ** 1.5), { seg: 80, rs: 3, flat: 0.7, mat: steel() }));
  } else if (key === 'suction') {
    g.add(sweep([[-82, 0], [-20, 0], [26, 0], [46, -3], [58, -14], [62, -27]], () => 4.3, { seg: 140, mat: new THREE.MeshPhysicalMaterial({ color: 0xdff2f6, roughness: 0.12, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }) }));
    g.add(sweep([[61.4, -23], [62.3, -29], [63, -36]], (t) => 5.5 * Math.sqrt(1 - Math.max(0, (t - 0.72) / 0.29) ** 2 * 0.9), { seg: 40, mat: matte(0x2f7fd6, { roughness: 0.35 }) }));
    for (let i = 0; i < 6; i++) { const slot = new THREE.Mesh(new THREE.CapsuleGeometry(0.7, 4, 4, 8), matte(0x0b1a2c)); const a = (i / 6) * Math.PI * 2; slot.position.set(62.2 + Math.cos(a) * 5.2, -29, Math.sin(a) * 5.2); slot.rotation.z = 0.1; g.add(slot); }
  } else { // угловой наконечник с бором
    const body = new THREE.Group();
    body.add(sweep([[-92, 0], [-30, 0], [6, 1], [34, 9], [52, 17]], (t) => (t < 0.06 ? 7.4 : mix(8.6, 5.3, smooth(0.1, 0.85, t)) + (t > 0.2 && t < 0.42 ? 0.22 * Math.sin(t * 300) : 0)), { seg: 260, rs: 32, mat: steel() }));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6.9, 0.7, 12, 48), matte(0xc23a3a, { roughness: 0.3 })); ring.rotation.y = Math.PI / 2; ring.position.set(-4, 0.5, 0); body.add(ring);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.0, 15, 40), steel()); head.position.set(57, 18, 0); const lid = new THREE.Mesh(new THREE.SphereGeometry(6.4, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), steel()); lid.scale.y = 0.35; lid.position.set(57, 25.5, 0);
    const bur = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 12, 16), steel()); bur.position.set(57, 5, 0); const tip = new THREE.Mesh(new THREE.CapsuleGeometry(1.7, 5, 8, 20), matte(0x9aa3ad, { metalness: 0.5, roughness: 0.85 })); tip.position.set(57, -3, 0);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 1.2, 20), matte(0x2f7fd6)); band.position.set(57, 6.5, 0);
    body.add(head, lid, bur, tip, band); g.add(body);
    if (tipAtOrigin) { body.position.set(-57, 7.5, 0); return g; }
  }
  const wrap = new THREE.Group(); g.position.set(2, -2, 0); const turn = new THREE.Group(); turn.add(g); turn.rotation.z = 0.42; wrap.add(turn);
  return wrap;
}

/* ---------- Плоская схема, если WebGL или Three.js недоступны ---------- */

class FlatView extends ViewShell {
  constructor() {
    super();
    this.flat = true; this.k = 1;
    this.svgBox = h('div', { style: 'position:absolute;inset:0' }); this.box.prepend(this.svgBox); this.box.prepend(this.video);
  }

  hasLayer(k) { return k === 'gum' || k === 'numbers'; }

  applyLayers() { this.draw(); }

  paint() { this.draw(); }

  setCondition(id, cond) { if (cond) this.conds.set(id, cond); else this.conds.delete(id); this.draw(); }

  setDam() {}

  setTool(key) { this.tool = key; this.draw(); }

  setView(v) { this.view = v; this.k = 1; this.draw(); }

  resetView() { this.k = 1; this.centre = null; this.draw(); }

  zoom(f) { this.k = clamp(this.k * f, 0.3, 1.4); this.draw(); }

  focusTooth(id) { const { jaw } = toothById(id); if (this.view !== jaw && this.view !== 'full') { this.view = jaw; this.refresh(); } this.draw(); }

  playTool() { return () => {}; }

  /** Вид сверху: верхняя дуга «аркой», нижняя «чашей», как в зубной карте. */
  draw() {
    if (!this.svgBox) return;
    const path = (J) => Array.from({ length: 81 }, (_, i) => { const f = J.at(((i - 40) / 40) * (J.send + 2)); return `${i ? 'L' : 'M'}${f.x.toFixed(2)} ${(f.z * J.up).toFixed(2)}`; }).join('');
    const ox = (J) => (J.key === 'upper' ? -37 : 37); let s = '';
    for (const J of Object.values(JAWS)) {
      if (this.tool || (this.view !== 'full' && this.view !== J.key)) continue;
      const sy = J.key === 'upper' ? -1 : 1; s += `<g transform="translate(0 ${ox(J)})">`;
      if (this.layers.gum) s += `<path class="cln-flat__gum" d="${path(J)}"/>`;
      for (const t of J.slots) {
        const f = J.at(t.s); const x = f.x; const y = f.z * sy; const deg = (Math.atan2(f.nz * sy, f.nx) * 180) / Math.PI + 90; const { md, bl } = t.spec; const c = this.conds.get(t.id); const m = this.marks.get(t.id);
        const colour = m === 'ok' ? 'var(--ps-success)' : m === 'bad' ? 'var(--ps-danger)' : m === 'ask' ? 'var(--ps-accent)' : '';
        const label = this.secret ? tr(longName(t.id)) : `${t.id}, ${tr(longName(t.id))}`; let inner = '';
        if (c?.type === 'caries' && (c.stage === 'decay' || c.stage === 'clean' || c.stage === 'prep')) inner = `<circle class="cln-flat__dark" r="${LESION_R[c.size] * (md / 11)}"/>`;
        if (c?.type === 'fracture') inner = `<path class="cln-flat__dark" d="M0 ${-bl / 2 - 0.5}L${md / 2 + 0.5} ${-bl / 2 - 0.5}L${md / 2 + 0.5} ${bl / 3}Z"/>`;
        if (c?.type === 'calculus') inner = `<rect class="cln-flat__calc" x="${-md / 2 + 0.6}" y="${-bl / 2 + 0.6}" width="${md - 1.2}" height="${bl - 1.2}" rx="2"/>`;
        if (c?.type === 'gingivitis') inner = `<path class="cln-flat__gum is-red" d="M${-md / 2} ${-bl / 2 - 2}Q0 ${-bl / 2 - 4} ${md / 2} ${-bl / 2 - 2}"/>`;
        s += `<g role="button" tabindex="0" aria-label="${label}" data-id="${t.id}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${deg.toFixed(1)})"><rect class="cln-flat__t${this.selected === t.id ? ' is-on' : ''}" ${colour ? `style="fill:${colour}"` : ''} x="${-md / 2}" y="${-bl / 2}" width="${md}" height="${bl}" rx="${Math.min(md, bl) * 0.34}"/>${inner}</g>`;
        if (this.layers.numbers && !this.secret) s += `<text x="${(x + f.nx * (bl / 2 + 5)).toFixed(1)}" y="${(y + f.nz * sy * (bl / 2 + 5) + 1.2).toFixed(1)}">${t.id}</text>`;
      }
      s += '</g>';
    }
    const single = this.view !== 'full'; const H = (single ? 78 : 164) * this.k; const cy = single ? (this.view === 'upper' ? -37 : 37) : 0; const keep = document.activeElement?.closest?.('.cln-flat') ? document.activeElement.dataset.id : null;
    this.svgBox.innerHTML = `<svg class="cln-flat" viewBox="${-60 * this.k} ${cy - H / 2} ${120 * this.k} ${H}" role="group" aria-label="${tr(UI.canvas)}">${s}</svg>`;
    for (const g of this.svgBox.querySelectorAll('[data-id]')) {
      const go = () => this.pick(Number(g.dataset.id)); g.addEventListener('click', go);
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    }
    if (keep) this.svgBox.querySelector(`[data-id="${keep}"]`)?.focus();
  }

}

async function createView() {
  try {
    THREE = await import('three');
    ({ OrbitControls } = await import('three/addons/controls/OrbitControls.js'));
    ({ RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js').catch(() => ({ RoomEnvironment: null })));
    return new MouthView();
  } catch (error) {
    console.info('[dental] 3D недоступно, включена плоская схема:', error?.message);
    toast(UI.flat);
    return new FlatView();
  }
}

/* ===================== 4. Упражнения ===================== */

let view = null; // один просмотр на всю страницу: WebGL-контекст не пересоздаётся между шагами

const FINDINGS = {
  caries: { name: L('Karies', 'Кариес'), sub: L('tünd boşluq, yumşalmış toxuma', 'тёмная полость, размягчённая ткань'), why: L('Çeynəmə səthində tünd boşluq var, kənarı təbaşir kimi ağarıb.', 'На жевательной поверхности тёмная полость, край меловидно побелел.') },
  fracture: { name: L('Tacın sınığı', 'Скол коронки'), sub: L('kəsici kənarın bir hissəsi yoxdur', 'нет части режущего края'), why: L('Kəsici kənarın bucağı sınıb, açıq dentin görünür.', 'Отколот угол режущего края, виден дентин.') },
  calculus: { name: L('Diş daşı', 'Зубной камень'), sub: L('boyun nahiyəsində sərt sarı-qəhvəyi ərp', 'твёрдый жёлто-коричневый налёт у шейки'), why: L('Diş ətinin kənarı boyunca sərt sarı-qəhvəyi çöküntü toplanıb.', 'Вдоль края десны скопились твёрдые жёлто-коричневые отложения.') },
  gingivitis: { name: L('Diş ətinin iltihabı', 'Воспаление десны'), sub: L('qızarmış və şişmiş diş əti', 'покрасневшая, отёкшая десна'), why: L('Dişin ətrafında diş əti qızarıb və şişib, dişin özü sağlamdır.', 'Десна вокруг зуба красная и отёкшая, сам зуб здоров.') },
};
const SIZES = {
  small: { name: L('Kiçik', 'Малое'), sub: L('yalnız fissurun içində', 'только в пределах фиссуры') },
  medium: { name: L('Orta', 'Среднее'), sub: L('fissurdan kənara çıxıb, qabarlara çatmayıb', 'вышло за фиссуру, бугры не затронуты') },
  large: { name: L('Geniş', 'Обширное'), sub: L('səthin çox hissəsi, qabarlara çatıb', 'большая часть поверхности, дошло до бугров') },
};
const TOOLS = {
  mirror: { name: L('Stomatoloji güzgü', 'Стоматологическое зеркало'), fn: L('Dolayı baxış və sahənin işıqlandırılması', 'Непрямой осмотр и подсветка поля'), why: L('Dəyirmi güzgü əl çatmayan səthləri göstərir, yanağı və dili kənara çəkir.', 'Круглое зеркало показывает недоступные поверхности и отводит щёку и язык.') },
  probe: { name: L('Bucaqlı zond', 'Угловой зонд'), fn: L('Fissurların və plombun kənarının yoxlanması', 'Проверка фиссур и краёв пломбы'), why: L('İti, qarmaq kimi əyilmiş ucu səthdəki nahamarlığı hiss etdirir.', 'Острый крючковидный кончик позволяет почувствовать неровности поверхности.') },
  perio: { name: L('Periodontal zond', 'Пародонтальный зонд'), fn: L('Diş əti cibinin dərinliyinin ölçülməsi', 'Измерение глубины десневого кармана'), why: L('Ucundakı zolaqlar millimetr şkalasıdır, küt ucu toxumanı zədələmir.', 'Полосы на кончике служат миллиметровой шкалой, тупой конец не травмирует ткань.') },
  tweezers: { name: L('Stomatoloji pinset', 'Стоматологический пинцет'), fn: L('Pambıq rulonun və kiçik materialların tutulması', 'Удержание ватных валиков и мелких материалов'), why: L('İki yaylı qol və əyilmiş uc kiçik əşyaları steril saxlayaraq ötürür.', 'Две пружинящие бранши с изогнутыми концами подают мелкие предметы стерильно.') },
  scaler: { name: L('Skeyler', 'Скейлер'), fn: L('Diş daşının təmizlənməsi', 'Удаление зубного камня'), why: L('Oraqvari iti tiyə diş ətinin üstündəki çöküntünü qoparır.', 'Серповидное острое лезвие скалывает отложения над десной.') },
  suction: { name: L('Tüpürcək sorucusu', 'Слюноотсос'), fn: L('Tüpürcəyin və suyun sorulması', 'Удаление слюны и воды'), why: L('Elastik şəffaf boru və dəlikli ucluq iş sahəsini quru saxlayır.', 'Гибкая прозрачная трубка с перфорированным наконечником держит поле сухим.') },
  handpiece: { name: L('Bucaqlı ucluq və frez', 'Угловой наконечник с бором'), fn: L('Zədələnmiş sərt toxumanın çıxarılması', 'Удаление поражённых твёрдых тканей'), why: L('Başlıqda fırlanan frez kariesli mina və dentini götürür.', 'Вращающийся в головке бор снимает поражённые эмаль и дентин.') },
};
const MATERIALS = {
  composite: { name: L('Kompozit', 'Композит'), sub: L('işıqla bərkiyir, rəngi seçilir', 'твердеет под светом, подбирается по цвету') },
  glass: { name: L('Şüşə-ionomer sement', 'Стеклоиономерный цемент'), sub: L('kimyəvi bərkiyir, flüor ayırır', 'твердеет химически, выделяет фтор') },
  amalgam: { name: L('Amalqam', 'Амальгама'), sub: L('metal ərinti, tarixi material', 'металлический сплав, исторический материал') },
};
const ACTIONS = [
  { id: 'isolate', name: L('Dişi kofferdamla təcrid et', 'Изолировать зуб коффердамом'), why: L('Əvvəlcə diş təcrid edilir: sahə quru qalır, pasiyent heç nə udmur.', 'Сначала зуб изолируют: поле остаётся сухим, пациент ничего не проглотит.') },
  { id: 'remove', name: L('Kariesli toxumanı təmizlə', 'Удалить кариозные ткани'), why: L('Adheziv və kompozit yalnız təmizlənmiş kavitetə qoyulur.', 'Адгезив и композит вносят только в очищенную полость.') },
  { id: 'etch', name: L('Aşındır və adheziv çək', 'Протравить и нанести адгезив'), why: L('Aşındırma və adheziv olmadan kompozit dişə yapışmır.', 'Без протравливания и адгезива композит не свяжется с зубом.') },
  { id: 'place', name: L('Kompoziti qat-qat qoy və işıqla bərkit', 'Внести композит слоями и засветить'), why: L('Cilalamaq üçün əvvəlcə material qoyulub bərkidilməlidir.', 'Чтобы полировать, материал сначала нужно внести и засветить.') },
  { id: 'polish', name: L('Dişləmi yoxla və cilala', 'Проверить прикус и отполировать'), why: L('Cilalama son mərhələdir.', 'Полировка выполняется последней.') },
];
const ACTION_DONE = {
  isolate: L('Diş təcrid olundu, iş sahəsi qurudur.', 'Зуб изолирован, рабочее поле сухое.'),
  remove: L('Tünd toxuma çıxarıldı, sağlam dentin görünür.', 'Тёмная ткань удалена, видно здоровый дентин.'),
  etch: L('Kavitet hazırdır: divarlar hamar, adheziv çəkilib.', 'Полость готова: стенки ровные, адгезив нанесён.'),
  place: L('Kompozit yerləşdirildi və işıqla bərkidildi.', 'Композит внесён и засвечен.'),
  polish: L('Qabarlar və fissurlar bərpa olundu, dişləm yoxlanıldı.', 'Бугры и фиссуры восстановлены, прикус проверен.'),
};
const ORDINAL = {
  az: ['birinci', 'ikinci', 'üçüncü', 'dördüncü', 'beşinci', 'altıncı', 'yeddinci', 'səkkizinci'],
  ru: ['первый', 'второй', 'третий', 'четвёртый', 'пятый', 'шестой', 'седьмой', 'восьмой'],
};
const fdiWhy = (id) => {
  const { q, index } = toothById(id);
  return L(`${id}: ${q} rəqəmi pasiyentin ${QUADRANTS[q].az} tərəfini, ${index} isə orta xətdən ${ORDINAL.az[index - 1]} dişi göstərir.`,
    `${id}: цифра ${q} означает ${QUADRANTS[q].ru} квадрант пациента, цифра ${index}: ${ORDINAL.ru[index - 1]} зуб от средней линии.`);
};

/**
 * Шаг по контракту §7.2. def.start(s) возвращает { body(), pick?(id), missing?() }.
 * Состояние живёт в замыкании, поэтому смена языка перерисовывает тексты, не сбрасывая шаг.
 */
function defineStep(def) {
  let live = null;
  return {
    id: def.id, title: def.title, context: def.context, goal: def.goal, timeLimitSec: def.limit, critical: false,
    mount(stage, api) { live?.close(); live = openSession(stage, api, def); },
    unmount() { live?.close(); live = null; },
  };
}

function openSession(stage, api, def) {
  const panel = h('aside.cln-panel.ps-card', { 'aria-label': tr(def.title) });
  const grid = h('div.cln-grid');
  const note = h('p.cln-disclaimer', {}, tr(UI.disclaimer));
  stage.append(h('div.cln-root', {}, grid, note));
  const s = {
    dots: Array(def.total).fill(''), errors: [], cost: { accuracy: 0, safety: 0 }, note: null, keys: [], closed: false, sent: false, timers: new Set(), stops: new Set(),
    /** Засчитать ошибку: текст попадёт в отчёт, баллы спишутся один раз в submit. */
    miss(text, { accuracy = 8, safety = 0 } = {}) { s.errors.push(text); s.cost.accuracy += accuracy; s.cost.safety += safety; },
    later(fn, ms) { const t = setTimeout(() => { s.timers.delete(t); if (!s.closed) fn(); }, ms); s.timers.add(t); },
    say(tone, text) { s.note = text ? { tone, text } : null; },
    draw({ focus = false } = {}) {
      if (s.closed) return;
      s.keys = [];
      panel.setAttribute('aria-label', tr(def.title)); note.textContent = tr(UI.disclaimer);
      const now = s.dots.findIndex((d) => !d);
      panel.replaceChildren(
        h('div.cln-task', {}, h('span', {}, tr(def.title)), h('span.cln-dots', { role: 'img', 'aria-label': `${s.dots.filter(Boolean).length} / ${s.dots.length}` }, s.dots.map((d, i) => h(`i${d ? `.is-${d}` : i === now ? '.is-now' : ''}`)))),
        ...run.body().flat().filter(Boolean),
      );
      if (focus) panel.querySelector('[data-next], .ps-choice:not(:disabled)')?.focus();
    },
    finish(timedOut = false) {
      if (s.sent || s.closed) return;
      s.sent = true;
      run.missing?.(timedOut);
      const total = def.total; const bad = s.errors.length; const good = s.dots.filter((d) => d === 'done').length;
      const unique = [...new Map(s.errors.map((e) => [e.az, e])).values()];
      const join = (k) => unique.map((e) => e[k]).join(' ');
      const correct = bad === 0 ? true : good >= total / 2 ? 'partial' : false;
      api.submit({
        correct,
        deltas: { accuracy: -Math.min(40, s.cost.accuracy), safety: -Math.min(40, s.cost.safety), speed: 0 },
        verdict: L(`İlk cəhddə düzgün cavab: ${good} / ${total}.`, `Верно с первой попытки: ${good} из ${total}.`),
        explain: def.explain,
        mistake: bad ? L(join('az'), join('ru')) : undefined,
        answer: `${good}/${total}`,
      });
    },
    close() {
      if (s.closed) return;
      s.closed = true; grid.inert = true; // ответ отправлен: панель больше не принимает нажатия
      s.timers.forEach(clearTimeout); s.stops.forEach((fn) => fn());
      document.removeEventListener('psim:lang', onLang); document.removeEventListener('keydown', onKey);
      view.release();
    },
  };
  const onLang = () => { view.refresh(); s.draw(); };
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)) return;
    const b = /^[1-9]$/.test(e.key) ? s.keys[Number(e.key) - 1] : null;
    if (b && !b.disabled) { e.preventDefault(); b.click(); }
  };
  document.addEventListener('psim:lang', onLang); document.addEventListener('keydown', onKey);
  api.onTimeout?.(() => s.finish(true));
  view.attach(grid); grid.append(panel);
  const run = def.start(s);
  s.draw();
  return s;
}

/** Варианты ответа. answer: выбранный id, right: верный id (подсветка появляется после ответа). */
function options(s, list, { answer = null, right = null, disabled = false, onPick }) {
  return h('div.ps-choice-list', { role: 'group' }, list.map((o, i) => {
    const done = answer !== null; const state = done && o.id === right ? '.is-correct' : done && o.id === answer ? '.is-wrong' : '';
    const b = h(`button.ps-choice${state}`, { type: 'button', 'aria-pressed': String(answer === o.id), disabled: done || disabled, 'data-id': o.id, onclick: () => onPick(o.id) },
      h('span.cln-key', { 'aria-hidden': 'true' }, String(i + 1)), h('span', {}, tr(o.name), o.sub && h('small', {}, tr(o.sub))));
    s.keys.push(b);
    return b;
  }));
}
const noteBox = (s) => s.note && h(`div.cln-note.cln-note--${s.note.tone}`, { role: 'status' }, h('b', {}, tr(s.note.tone === 'ok' ? UI.right : UI.wrong)), tr(s.note.text));
const nextButton = (s, last, fn) => h('button.ps-btn.ps-btn--primary.ps-btn--block', { type: 'button', 'data-next': true, onclick: fn }, tr(last ? UI.finish : UI.next));
const asOptions = (map, ids = Object.keys(map)) => ids.map((id) => ({ id, name: map[id].name, sub: map[id].sub }));

/* ---- 1. Осмотр ---- */
const stepExam = () => defineStep({
  id: 'dental-exam', limit: 240, total: 4,
  title: L('Ağız boşluğunun müayinəsi', 'Осмотр полости рта'),
  context: L('Pasiyent profilaktik müayinəyə gəlib. Ağız boşluğunda dörd tapıntı var və hər biri başqa dişdədir.', 'Пациент пришёл на профилактический осмотр. Во рту четыре находки, каждая у своего зуба.'),
  goal: L('Dörd tapıntını tapın və hər birinin növünü müəyyən edin.', 'Найдите четыре находки и определите вид каждой.'),
  explain: L('Müayinə ardıcıl aparılır: hər çənə ayrıca, hər dişin çeynəmə səthi, boynu və diş əti kənarı yoxlanılır.', 'Осмотр ведут последовательно: каждую челюсть отдельно, у каждого зуба жевательную поверхность, шейку и край десны.'),
  start(s) {
    const list = shuffle([
      { type: 'caries', id: pickOne([16, 17, 26, 27, 36, 37, 46, 47]) }, { type: 'fracture', id: pickOne([11, 12, 21, 22]) },
      { type: 'calculus', id: pickOne([31, 32, 41, 42]) }, { type: 'gingivitis', id: pickOne([13, 14, 23, 24, 34, 44]) },
    ]);
    let current = null; const found = [];
    view.setup({ gumPick: true, onPick: (id) => {
      if (found.some((f) => f.id === id)) return;
      current = id; s.say(null); view.select(id); view.focusTooth(id); s.draw();
    } });
    for (const f of list) view.setCondition(f.id, { type: f.type, size: 'medium', stage: 'decay' });
    const back = () => { current = null; view.select(null); view.setView(view.view); };
    function answer(type) {
      const real = list.find((f) => f.id === current);
      if (type === 'none') {
        if (real) { s.miss(L(`Diş ${current}: tapıntı nəzərdən qaçırıldı.`, `Зуб ${current}: находка пропущена.`), { accuracy: 6, safety: 5 }); s.say('bad', L('Bu dişə diqqətlə baxın: burada dəyişiklik var.', 'Посмотрите на этот зуб внимательнее: изменение есть.')); real.missed = true; } else { s.say('ok', L(`Diş ${current} sağlamdır. Axtarışa davam edin.`, `Зуб ${current} здоров. Ищите дальше.`)); back(); }
      } else if (!real) {
        s.miss(L(`Diş ${current} sağlamdır, amma tapıntı qeyd edildi.`, `Зуб ${current} здоров, но отмечена находка.`), { accuracy: 8 }); s.say('bad', L(`Diş ${current} sağlamdır. Fissurlar təbii olaraq bir az tünd görünür.`, `Зуб ${current} здоров. Фиссуры и в норме выглядят чуть темнее.`)); back();
      } else if (type !== real.type) {
        s.miss(L(`Diş ${current}: düzgün cavab «${FINDINGS[real.type].name.az}» idi.`, `Зуб ${current}: правильный ответ «${FINDINGS[real.type].name.ru}».`), { accuracy: 8 }); real.missed = true; s.say('bad', L('Tapıntı var, amma növü başqadır. Yenidən baxın.', 'Находка есть, но вид другой. Посмотрите ещё раз.'));
      } else {
        s.dots[found.length] = real.missed ? 'miss' : 'done'; found.push(real); view.mark(current, 'ok'); s.say('ok', FINDINGS[type].why); back();
      }
      s.draw({ focus: found.length === 4 });
    }
    return {
      missing() { for (const f of list) if (!found.includes(f)) s.miss(L(`Diş ${f.id}: «${FINDINGS[f.type].name.az}» tapıntısı qeyd edilmədi.`, `Зуб ${f.id}: не отмечена находка «${FINDINGS[f.type].name.ru}».`), { accuracy: 10, safety: 6 }); },
      body() {
        const all = found.length === 4;
        return [
          current ? h('h2', {}, `${tr(L('Diş', 'Зуб'))} ${current}: ${tr(L('nə görürsünüz?', 'что вы видите?'))}`) : h('h2', {}, tr(all ? L('Bütün tapıntılar qeyd edildi', 'Все находки отмечены') : L('Şübhəli dişi seçin', 'Выберите подозрительный зуб'))),
          !current && !all && h('p.cln-lead', {}, tr(L('Yuxarı və aşağı çənəni ayrıca açıb çeynəmə səthlərinə də baxın. Dişə toxunanda o yaxınlaşır.', 'Откройте верхнюю и нижнюю челюсть по отдельности, чтобы увидеть жевательные поверхности. При нажатии зуб приближается.'))),
          current && options(s, [...asOptions(FINDINGS), { id: 'none', name: L('Dəyişiklik yoxdur', 'Изменений нет') }], { onPick: answer }),
          noteBox(s),
          found.length > 0 && h('ul.cln-found', {}, found.map((f) => h('li', {}, h('span.cln-mono', {}, String(f.id)), tr(FINDINGS[f.type].name)))),
          all ? nextButton(s, true, () => s.finish()) : h('button.ps-btn.ps-btn--ghost.ps-btn--block', { type: 'button', onclick: () => s.finish() }, tr(L('Müayinəni bitir', 'Закончить осмотр'))),
        ];
      },
    };
  },
});

/* ---- 2. Номера FDI ---- */
const stepNumbering = () => defineStep({
  id: 'dental-fdi', limit: 180, total: 6,
  title: L('FDI diş nömrələnməsi', 'Нумерация зубов FDI'),
  context: L('Həkim kartı doldurur və dişləri yalnız nömrə ilə deyir. Yadda saxlayın: pasiyentin sağ tərəfi ekranda soldadır.', 'Врач заполняет карту и называет зубы только номерами. Помните: правая сторона пациента находится слева на экране.'),
  goal: L('Nömrəyə görə dişi tapın və işarələnmiş dişin nömrəsini deyin.', 'Находите зуб по номеру и называйте номер отмеченного зуба.'),
  explain: L('Birinci rəqəm kvadrantdır: 1 yuxarı sağ, 2 yuxarı sol, 3 aşağı sol, 4 aşağı sağ. İkinci rəqəm orta xətdən sayılır.', 'Первая цифра обозначает квадрант: 1 верхний правый, 2 верхний левый, 3 нижний левый, 4 нижний правый. Вторая считается от средней линии.'),
  start(s) {
    const quads = [...shuffle([1, 2, 3, 4]), ...shuffle([1, 2, 3, 4]).slice(0, 2)]; const used = new Set();
    const rounds = quads.map((q, i) => { let id; do { id = q * 10 + 1 + Math.floor(Math.random() * 8); } while (used.has(id)); used.add(id); return { id, kind: i % 2 ? 'name' : 'find' }; });
    for (const r of rounds.filter((x) => x.kind === 'name')) {
      const { q, index } = toothById(r.id); const mirror = [0, 2, 1, 4, 3][q]; const opposite = [0, 4, 3, 2, 1][q]; const near = index === 8 ? 7 : index + 1;
      r.options = shuffle([r.id, mirror * 10 + index, opposite * 10 + index, q * 10 + near]).map((id) => ({ id, name: String(id) }));
    }
    let n = 0; let answered = null; let tries = 0;
    const round = () => rounds[n];
    function open() {
      answered = null; tries = 0; s.say(null); view.setup({ secret: true, onPick: pick });
      if (round().kind === 'name') { view.setView(toothById(round().id).jaw); view.mark(round().id, 'ask'); view.refresh(); }
    }
    function done(ok, id) { s.dots[n] = ok ? 'done' : 'miss'; answered = id; view.locked = true; view.marks.clear(); view.mark(round().id, 'ok'); }
    const wrong = () => s.miss(L(`FDI ${round().id}: ${longName(round().id).az}.`, `FDI ${round().id}: ${longName(round().id).ru}.`), { accuracy: 8 });
    function pick(id) {
      const target = round().id; if (round().kind !== 'find' || answered) return;
      view.marks.clear();
      if (id === target) { done(tries === 0, id); s.say('ok', fdiWhy(target)); s.draw({ focus: true }); return; }
      tries++; view.mark(id, 'bad');
      if (tries === 1) { wrong(); s.say('bad', L(`Siz ${id} nömrəli dişi seçdiniz (${longName(id).az}). Bir cəhdiniz də var.`, `Вы выбрали зуб ${id} (${longName(id).ru}). Есть ещё одна попытка.`)); s.draw(); return; }
      done(false, id); view.mark(id, 'bad'); view.setView(toothById(target).jaw); view.refresh(); s.say('bad', fdiWhy(target)); s.draw({ focus: true });
    }
    function name(id) { const ok = id === round().id; if (!ok) wrong(); done(ok, id); s.say(ok ? 'ok' : 'bad', fdiWhy(round().id)); s.draw({ focus: true }); }
    open();
    return {
      missing() { for (let i = 0; i < rounds.length; i++) if (!s.dots[i]) s.miss(L(`FDI ${rounds[i].id} cavabsız qaldı.`, `FDI ${rounds[i].id}: нет ответа.`), { accuracy: 6 }); },
      body() {
        const r = round(); const last = n === rounds.length - 1;
        return [
          h('h2', {}, tr(r.kind === 'find' ? L('Bu dişi modeldə tapın', 'Найдите этот зуб на модели') : L('İşarələnmiş dişin nömrəsi hansıdır?', 'Какой номер у отмеченного зуба?'))),
          r.kind === 'find' && h('div.cln-big', {}, String(r.id)),
          r.kind === 'find' && !answered && h('p.cln-small', {}, tr(L('Pasiyentin sağı ekranda soldadır.', 'Правая сторона пациента слева на экране.'))),
          r.kind === 'name' && options(s, r.options, { answer: answered, right: r.id, onPick: name }),
          noteBox(s),
          answered && nextButton(s, last, () => { if (last) s.finish(); else { n++; open(); s.draw({ focus: round().kind === 'name' }); } }),
        ];
      },
    };
  },
});

/* ---- 3. Кариес ---- */
const stepCaries = () => defineStep({
  id: 'dental-caries', limit: 180, total: 3,
  title: L('Kariesin aşkarlanması', 'Выявление кариеса'),
  context: L('Üç pasiyentin hərəsində bir böyük azı dişi zədələnib. Zədənin ölçüsü müalicə planını dəyişir.', 'У каждого из трёх пациентов поражён один моляр. Размер поражения меняет план лечения.'),
  goal: L('Kariesli dişi tapın və zədənin ölçüsünü qiymətləndirin.', 'Найдите кариозный зуб и оцените размер поражения.'),
  explain: L('Ölçü çeynəmə səthinə nisbətdə qiymətləndirilir: yalnız fissur, fissurdan kənar sahə və ya qabarlara çatan geniş boşluq.', 'Размер оценивают относительно жевательной поверхности: только фиссура, область за её пределами или обширная полость до бугров.'),
  start(s) {
    const ids = shuffle([16, 17, 26, 27, 36, 37, 46, 47]); const rounds = shuffle(Object.keys(SIZES)).map((size, i) => ({ size, id: ids[i] }));
    let n = 0; let stage = 'find'; let tries = 0; let slipped = false; let answered = null;
    const round = () => rounds[n];
    function open() { stage = 'find'; tries = 0; slipped = false; answered = null; s.say(null); view.setup({ onPick: pick }); view.setCondition(round().id, { type: 'caries', size: round().size, stage: 'decay' }); }
    function zoomIn() { stage = 'size'; view.locked = true; view.marks.clear(); view.select(round().id); view.focusTooth(round().id, { steep: true, r: 44 }); }
    function pick(id) {
      if (stage !== 'find') return;
      if (id === round().id) { s.say('ok', L(`Diş ${id}: kariesli sahə tapıldı. İndi ölçüsünü qiymətləndirin.`, `Зуб ${id}: очаг найден. Теперь оцените размер.`)); zoomIn(); s.draw({ focus: true }); return; }
      tries++; slipped = true; view.select(id); view.mark(id, 'bad'); s.miss(L(`Diş ${id} sağlamdır, karies ${round().id} nömrəli dişdə idi.`, `Зуб ${id} здоров, кариес был у зуба ${round().id}.`), { accuracy: 6 });
      if (tries < 3) s.say('bad', L(`Diş ${id} sağlamdır. Digər çənəni də açıb baxın.`, `Зуб ${id} здоров. Проверьте и другую челюсть.`)); else { s.say('bad', L(`Kariesli diş ${round().id} nömrəlidir. İndi ölçüsünü qiymətləndirin.`, `Кариозный зуб: ${round().id}. Теперь оцените размер.`)); zoomIn(); }
      s.draw({ focus: stage === 'size' });
    }
    function size(id) {
      const ok = id === round().size; answered = id;
      if (!ok) s.miss(L(`Diş ${round().id}: zədənin ölçüsü «${SIZES[round().size].name.az}» idi.`, `Зуб ${round().id}: размер поражения «${SIZES[round().size].name.ru}».`), { accuracy: 8, safety: 4 });
      s.dots[n] = ok && !slipped ? 'done' : 'miss'; s.say(ok ? 'ok' : 'bad', L(`${SIZES[round().size].name.az}: ${SIZES[round().size].sub.az}.`, `${SIZES[round().size].name.ru}: ${SIZES[round().size].sub.ru}.`)); s.draw({ focus: true });
    }
    open();
    return {
      missing() { for (let i = 0; i < 3; i++) if (!s.dots[i]) s.miss(L(`Diş ${rounds[i].id}: karies qiymətləndirilmədi.`, `Зуб ${rounds[i].id}: кариес не оценён.`), { accuracy: 10, safety: 5 }); },
      body() {
        const last = n === 2;
        return [
          h('h2', {}, tr(stage === 'find' ? L(`Pasiyent ${n + 1}: kariesli dişi tapın`, `Пациент ${n + 1}: найдите кариозный зуб`) : L('Zədənin ölçüsü necədir?', 'Каков размер поражения?'))),
          stage === 'find' && h('p.cln-lead', {}, tr(L('Karies çeynəmə səthindədir. Onu görmək üçün yuxarı və ya aşağı çənəni açın.', 'Кариес на жевательной поверхности. Чтобы её увидеть, откройте верхнюю или нижнюю челюсть.'))),
          stage === 'size' && options(s, asOptions(SIZES), { answer: answered, right: round().size, onPick: size }),
          noteBox(s),
          answered && nextButton(s, last, () => { if (last) s.finish(); else { n++; open(); s.draw(); } }),
        ];
      },
    };
  },
});

/* ---- 4. Реставрация ---- */
const stepRestoration = () => defineStep({
  id: 'dental-restoration', limit: 240, total: 8,
  title: L('Dişin bərpası', 'Реставрация зуба'),
  context: L('Pasiyentin 36 nömrəli dişində orta ölçülü karies var. Siz assistentsiniz və mərhələlərin ardıcıllığına cavabdehsiniz.', 'У пациента кариес средней глубины в зубе 36. Вы ассистент и отвечаете за порядок этапов.'),
  goal: L('Dişi tapın, aləti və materialı seçin, beş əməliyyatı düzgün ardıcıllıqla yerinə yetirin.', 'Найдите зуб, выберите инструмент и материал, выполните пять действий в правильном порядке.'),
  explain: L('Ardıcıllıq nəticəni müəyyən edir: təcrid, təmizləmə, aşındırma və adheziv, qat-qat kompozit, sonda dişləm və cilalama.', 'Результат зависит от порядка: изоляция, очистка, протравка и адгезив, послойный композит, в конце прикус и полировка.'),
  start(s) {
    const ID = 36; const order = shuffle(ACTIONS); const tools = shuffle(['handpiece', 'perio', 'suction']); const mats = shuffle(Object.keys(MATERIALS));
    let phase = 0; let slipped = false; let busy = false; // 0 зуб, 1 инструмент, 2 материал, 3–7 действия, 8 готово
    const look = () => view.focusTooth(ID, { steep: true, r: 58 });
    const state = (stage) => view.setCondition(ID, stage === 'polish' ? null : { type: 'caries', size: 'medium', stage });
    const step = (text) => { s.dots[phase] = slipped ? 'miss' : 'done'; slipped = false; phase++; s.say('ok', text); };
    const fail = (report, say, cost) => { slipped = true; s.miss(report, cost); s.say('bad', say); };
    view.setup({ secret: true, onPick(id) {
      if (phase !== 0) return;
      if (id === ID) { view.marks.clear(); step(fdiWhy(ID)); view.secret = false; view.locked = true; view.select(ID); look(); view.refresh(); } else { view.marks.clear(); view.mark(id, 'bad'); fail(L('Bərpa üçün 36 əvəzinə başqa diş seçildi.', 'Для реставрации выбран не зуб 36.'), L(`Bu, ${id} nömrəli dişdir. 36 pasiyentin aşağı sol tərəfindədir.`, `Это зуб ${id}. Зуб 36 находится внизу слева у пациента.`), { accuracy: 8, safety: 6 }); }
      s.draw({ focus: phase === 1 });
    } });
    state('decay');
    function tool(id) {
      if (id === 'handpiece') step(TOOLS.handpiece.why); else fail(L('Kariesli toxumanı çıxarmaq üçün bucaqlı ucluq və frez lazımdır.', 'Для удаления кариозной ткани нужен угловой наконечник с бором.'), L(`${TOOLS[id].name.az}: ${TOOLS[id].fn.az.toLowerCase()}. Sərt toxumanı çıxarmır.`, `${TOOLS[id].name.ru}: ${TOOLS[id].fn.ru.toLowerCase()}. Твёрдые ткани не удаляет.`));
      s.draw({ focus: true });
    }
    function material(id) {
      if (id === 'composite') step(L('Kompozit dişin rənginə uyğunlaşdırılır və adheziv vasitəsilə yapışır.', 'Композит подбирают по цвету зуба, он фиксируется через адгезив.')); else fail(L('Bu bərpa üçün kompozit seçilməli idi.', 'Для этой реставрации нужен композит.'), L(`${MATERIALS[id].name.az}: ${MATERIALS[id].sub.az}. Şərtə uyğun deyil.`, `${MATERIALS[id].name.ru}: ${MATERIALS[id].sub.ru}. Условию не соответствует.`));
      s.draw({ focus: true });
    }
    function act(id) {
      const want = ACTIONS[phase - 3];
      if (id !== want.id) { fail(L(`Ardıcıllıq: ${want.why.az}`, `Порядок: ${want.why.ru}`), want.why, { accuracy: 5, safety: 5 }); s.draw({ focus: true }); return; }
      const visual = { isolate: [null, 0, () => view.setDam(ID)], remove: ['drill', 1700, () => state('clean')], etch: [null, 0, () => state('prep')], place: ['lamp', 1700, () => state('fill')], polish: ['drill', 1400, () => { state('polish'); view.setDam(null); }] }[id];
      const end = () => { busy = false; visual[2](); step(ACTION_DONE[id]); s.draw({ focus: true }); };
      look();
      if (!visual[0]) { end(); return; }
      busy = true; s.say(null); if (id === 'place') state('fill');
      s.stops.add(view.playTool(ID, visual[0], visual[1])); s.draw(); s.later(end, visual[1] + 60);
    }
    return {
      missing() { if (phase < 8) s.miss(L(`Bərpa yarımçıq qaldı: ${phase} / 8.`, `Реставрация не завершена: ${phase} / 8.`), { accuracy: (8 - phase) * 4, safety: 8 }); },
      body() {
        const done = ACTIONS.slice(0, Math.max(0, phase - 3));
        return [
          h('h2', {}, tr([
            L('36 nömrəli dişi tapın', 'Найдите зуб 36'), L('Kariesli toxumanı hansı alət çıxarır?', 'Каким инструментом удаляют кариозную ткань?'),
            L('Dişin rənginə uyğunlaşan və işıqla bərkiyən materialı seçin', 'Выберите материал, который подбирают по цвету зуба и отверждают светом'),
          ][phase] || (phase < 8 ? L('Növbəti əməliyyat hansıdır?', 'Какое действие следующее?') : L('Diş bərpa olundu', 'Зуб восстановлен')))),
          phase === 1 && options(s, tools.map((id) => ({ id, name: TOOLS[id].name })), { onPick: tool }),
          phase === 2 && options(s, asOptions(MATERIALS, mats), { onPick: material }),
          phase >= 3 && done.length > 0 && h('ul.cln-found', {}, done.map((a) => h('li', {}, h('span.cln-check', { html: ICONS.check }), tr(a.name)))),
          phase >= 3 && phase < 8 && options(s, order.filter((a) => !done.includes(a)), { disabled: busy, onPick: act }),
          noteBox(s),
          phase === 8 && nextButton(s, true, () => s.finish()),
        ];
      },
    };
  },
});

/* ---- 5. Инструменты ---- */
const stepInstruments = () => defineStep({
  id: 'dental-instruments', limit: 180, total: 5,
  title: L('Stomatoloji alətlərin tanınması', 'Распознавание инструментов'),
  context: L('Həkim aləti adı ilə istəyir. Assistent onu dərhal tanımalı və nə üçün lazım olduğunu bilməlidir.', 'Врач просит инструмент по названию. Ассистент должен сразу узнать его и понимать, для чего он нужен.'),
  goal: L('Beş alətin adını və funksiyasını müəyyən edin.', 'Определите название и назначение пяти инструментов.'),
  explain: L('Aləti iş hissəsinə görə tanıyın: güzgü səthi, iti qarmaq, millimetr şkalası, oraqvari tiyə və ya frez.', 'Узнавайте инструмент по рабочей части: зеркало, острый крючок, миллиметровая шкала, серповидное лезвие или бор.'),
  start(s) {
    const keys = Object.keys(TOOLS); const rounds = shuffle(keys).slice(0, 5).map((id) => { const set = () => shuffle([id, ...shuffle(keys.filter((k) => k !== id)).slice(0, 3)]); return { id, names: set(), uses: set() }; });
    let n = 0; let part = 'name'; let answered = null; let slipped = false;
    const round = () => rounds[n]; const flat = view.flat; // на плоской схеме инструмент не нарисован: спрашиваем название по функции
    view.setup();
    const open = () => { part = 'name'; answered = null; slipped = false; s.say(null); view.setTool(round().id); view.refresh(); };
    function pick(id) {
      const ok = id === round().id; answered = id; const t = TOOLS[round().id];
      if (!ok) { slipped = true; s.miss(L(`${t.name.az}: ${t.fn.az.toLowerCase()}.`, `${t.name.ru}: ${t.fn.ru.toLowerCase()}.`), { accuracy: 7, safety: part === 'use' ? 3 : 0 }); }
      if (part === 'use' || flat) s.dots[n] = slipped ? 'miss' : 'done';
      s.say(ok ? 'ok' : 'bad', part === 'name' && !flat ? t.name : t.why); s.draw({ focus: true });
    }
    function next() {
      if (part === 'name' && !flat) { part = 'use'; answered = null; s.say(null); s.draw({ focus: true }); return; }
      if (n === 4) { s.finish(); return; }
      n++; open(); s.draw({ focus: true });
    }
    open();
    return {
      missing() { for (let i = 0; i < 5; i++) if (!s.dots[i]) { const t = TOOLS[rounds[i].id]; s.miss(L(`${t.name.az} tanınmadı.`, `${t.name.ru}: инструмент не определён.`), { accuracy: 7 }); } },
      body() {
        const r = round(); const naming = part === 'name';
        return [
          h('h2', {}, flat ? `${tr(TOOLS[r.id].fn)}: ${tr(L('hansı alət?', 'какой инструмент?'))}` : tr(naming ? L('Bu hansı alətdir?', 'Что это за инструмент?') : L(`${TOOLS[r.id].name.az} nə üçündür?`, `Для чего нужен инструмент: ${TOOLS[r.id].name.ru.toLowerCase()}?`))),
          options(s, (naming ? r.names : r.uses).map((id) => ({ id, name: naming ? TOOLS[id].name : TOOLS[id].fn })), { answer: answered, right: r.id, onPick: pick }),
          noteBox(s),
          answered && nextButton(s, n === 4 && (part === 'use' || flat), next),
        ];
      },
    };
  },
});

const STEPS = [
  { key: 'exam', make: stepExam }, { key: 'numbering', make: stepNumbering }, { key: 'caries', make: stepCaries },
  { key: 'restoration', make: stepRestoration }, { key: 'instruments', make: stepInstruments },
];

/* ===================== 5. Запуск ===================== */

const $ = (id) => document.getElementById(id);
const PROGRESS_KEY = 'psim.v1.dental.progress';
const ATTEMPTS_KEY = 'psim.v1.attempts';
const METRICS = ['accuracy', 'safety', 'speed'];
const toneOf = (v) => `var(--ps-${v >= 70 ? 'success' : v >= 40 ? 'warning' : 'danger'})`;
const scoreOf = (m) => Math.round(m.accuracy * 0.4 + m.safety * 0.4 + m.speed * 0.2);
const levelOf = (score) => (score >= 90 ? 'Expert-ready' : score >= 80 ? 'Proficient' : score >= 70 ? 'Qualified' : 'Not yet');
const meters = (m) => h('div.cln-meters', {}, METRICS.map((k) => h('div.cln-meter', { style: `--value:${m[k] / 100};--cln-tone:${toneOf(m[k])}` }, h('span', {}, tr(UI[k])), h('span', {}, String(m[k])), h('i'))));

function attemptId() {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'; const d = new Date();
  const day = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `PSIM-CLN-${day}-${[...crypto.getRandomValues(new Uint8Array(6))].map((b) => abc[b % 36]).join('')}`;
}

function confirmLeave() {
  return new Promise((resolve) => {
    const d = h('dialog.cln-dialog', { 'aria-label': tr(UI.leaveYes) }, h('p', {}, tr(UI.leave)), h('div.cln-actions', {},
      h('button.ps-btn.ps-btn--primary', { type: 'button', onclick: () => d.close('') }, tr(UI.leaveNo)), h('button.ps-btn.ps-btn--ghost', { type: 'button', onclick: () => d.close('yes') }, tr(UI.leaveYes))));
    d.addEventListener('close', () => { d.remove(); resolve(d.returnValue === 'yes'); });
    document.body.append(d); d.showModal();
  });
}

/** Верхняя панель, пока её не рисует core.js. */
function topbar({ step = null, onExit = null } = {}) {
  const langs = h('div.cln-seg', { role: 'group', 'aria-label': 'AZ / RU' }, ['az', 'ru'].map((l) => h('button', { type: 'button', 'aria-pressed': String(lang() === l), onclick: () => setLang(l) }, l.toUpperCase())));
  $('ps-topbar').replaceChildren(h('div.cln-bar', {},
    h('a.cln-bar__brand', { href: '../index.html' }, 'PraktIQ'), h('span.cln-bar__title', {}, tr(UI.title)), h('span.ps-badge-mode', {}, '3D'), h('span.cln-bar__spacer'),
    step && h('span.cln-bar__step', {}, step), h('span.cln-bar__timer', { 'data-timer': true }), langs,
    onExit && h('button.ps-btn.ps-btn--ghost.ps-btn--sm', { type: 'button', onclick: onExit }, tr(UI.overview))));
  document.documentElement.lang = lang();
  document.title = `${tr(UI.title)} · PraktIQ`;
}

/**
 * Локальный исполнитель тех же шагов Step. Нужен в двух случаях:
 *  - отдельное упражнение (practice): без сертификата и без записи в общий список попыток;
 *  - полный курс, если shared/core.js ещё не готов.
 */
function runLocal(steps, { practice = null, onExit }) {
  const m = { accuracy: 100, safety: 100, speed: 100 }; const log = []; const startedAt = new Date();
  let i = 0; let phase = ''; let timer = 0; let active = null; let redraw = () => {};
  const stage = $('ps-stage'); const feedback = $('ps-feedback');
  document.body.classList.toggle('cln-wide', Boolean(practice));

  const clear = () => { clearInterval(timer); timer = 0; active?.unmount(stage); active = null; stage.replaceChildren(); feedback.replaceChildren(); };
  const leave = () => { document.removeEventListener('psim:lang', onLang); clear(); $('ps-metrics').replaceChildren(); onExit(); };
  const bar = () => topbar({ step: practice ? null : `${Math.min(i + 1, steps.length)} / ${steps.length}`, onExit: async () => { if (practice || phase === 'report' || await confirmLeave()) leave(); } });
  const metrics = () => { if (!practice) $('ps-metrics').replaceChildren(h('div.cln-metrics', {}, meters(m))); };
  const onLang = () => { bar(); metrics(); redraw(); };
  document.addEventListener('psim:lang', onLang);

  function context() {
    phase = 'context'; clear(); bar(); metrics(); const st = steps[i];
    redraw = () => stage.replaceChildren(h('div.cln-card.ps-card', {}, h('h1', {}, `${i + 1}. ${tr(st.title)}`), h('p', {}, tr(st.context)), h('p', {}, h('strong', {}, `${tr(UI.goal)}: `), tr(st.goal)),
      h('p', {}, h('strong', {}, `${tr(UI.limit)}: `), st.timeLimitSec ? h('span.cln-mono', {}, fmtTime(st.timeLimitSec)) : tr(UI.noLimit)),
      h('div.cln-actions', {}, h('button.ps-btn.ps-btn--primary', { type: 'button', onclick: action }, tr(UI.begin)))));
    redraw(); stage.querySelector('button').focus({ preventScroll: true });
  }

  function action() {
    phase = 'action'; clear(); redraw = () => {}; bar(); const st = steps[i]; const limit = practice ? 0 : st.timeLimitSec; const t0 = performance.now(); const late = []; let sent = false;
    const spent = () => (performance.now() - t0) / 1000; const left = () => (limit ? Math.max(0, limit - spent()) : Infinity);
    active = st;
    const api = {
      get lang() { return lang(); }, t: (k) => k, timeLeft: left, onTimeout: (fn) => late.push(fn), toast: (text) => toast(text),
      submit(r) {
        if (sent) return;
        sent = true; clearInterval(timer); const timedOut = limit && left() <= 0; const time = Math.round(spent()); const d = { accuracy: 0, safety: 0, speed: 0, ...r.deltas };
        if (timedOut) d.speed -= 20; else if (limit && time > limit * 0.75) d.speed -= 5;
        for (const k of METRICS) m[k] = clamp(m[k] + d[k], 0, 100);
        log.push({ id: st.id, title: st.title, correct: r.correct, timeSec: time, answer: r.answer ?? '', mistake: r.mistake ?? null });
        if (practice) report(); else result(r, d, timedOut);
      },
    };
    const tick = () => {
      const el = document.querySelector('[data-timer]');
      if (el) { el.textContent = fmtTime(limit ? Math.ceil(left()) : spent()); el.classList.toggle('is-low', Boolean(limit) && left() <= 10); }
      if (limit && left() <= 0 && !sent) late.forEach((fn) => fn());
    };
    st.mount(stage, api); timer = setInterval(tick, 250); tick();
    stage.scrollIntoView({ block: 'start' });
  }

  function result(r, d, timedOut) {
    phase = 'feedback'; metrics(); active?.unmount(stage);
    const tone = r.correct === true ? 'success' : r.correct === 'partial' ? 'warning' : 'danger'; const last = i === steps.length - 1;
    redraw = () => feedback.replaceChildren(h('div.cln-feedback', { role: 'status', style: `--cln-tone:var(--ps-${tone})` },
      h('h2', {}, tr(r.correct === true ? UI.right : r.correct === 'partial' ? UI.partly : UI.wrong)), h('p', {}, `${timedOut ? `${tr(UI.timeUp)} ` : ''}${tr(r.verdict)}`), h('p', {}, tr(r.explain)),
      h('p.cln-mono', {}, METRICS.filter((k) => d[k]).map((k) => `${tr(UI[k])} ${d[k] > 0 ? '+' : '−'}${Math.abs(d[k])}`).join('   ')),
      h('button.ps-btn.ps-btn--primary', { type: 'button', onclick: () => { i++; if (last) report(); else context(); } }, tr(last ? UI.finish : UI.next))));
    redraw(); feedback.querySelector('button').focus();
  }

  function report() {
    phase = 'report'; clear(); const score = scoreOf(m); const passed = score >= 70; const id = attemptId(); const finishedAt = new Date(); let text;
    if (practice) {
      const all = readJSON(PROGRESS_KEY, {}); const p = all && typeof all === 'object' ? all : {}; const old = p[practice] || { attempts: 0, best: 0 };
      p[practice] = { attempts: old.attempts + 1, best: Math.max(old.best || 0, score), last: finishedAt.toISOString() }; writeJSON(PROGRESS_KEY, p);
    } else {
      const list = readJSON(ATTEMPTS_KEY, []);
      writeJSON(ATTEMPTS_KEY, [{ id, track: 'clinic', startedAt: startedAt.toISOString(), finishedAt: finishedAt.toISOString(), durationSec: Math.round((finishedAt - startedAt) / 1000), lang: lang(), metrics: { ...m }, score, level: levelOf(score), passed, steps: log.map(({ title, ...x }) => x) }, ...(Array.isArray(list) ? list : [])].slice(0, 50));
      document.body.classList.add('cln-wide');
    }
    redraw = () => {
      bar(); const errors = log.filter((x) => x.mistake); text = practice ? log[0].title : UI.report;
      stage.replaceChildren(h('div.cln-card.ps-card', {}, h('h1', {}, tr(text)), h('p.cln-score', {}, h('b', {}, String(score)), '/ 100'), h('p', {}, tr(passed ? UI.passed : UI.failed)), meters(m),
        errors.length ? [h('h2', {}, tr(UI.mistakes)), h('ul.cln-list', {}, errors.map((x) => h('li', {}, !practice && h('strong', {}, `${tr(x.title)}: `), tr(x.mistake))))] : h('p', {}, tr(UI.clean)),
        !practice && h('p', {}, `${tr(UI.attempt)}: `, h('span.cln-mono', {}, id)), h('p.cln-small', {}, tr(UI.disclaimer)),
        h('div.cln-actions', {}, h('button.ps-btn.ps-btn--primary', { type: 'button', onclick: () => { document.removeEventListener('psim:lang', onLang); clear(); launch(practice); } }, tr(UI.again)), h('button.ps-btn.ps-btn--ghost', { type: 'button', onclick: leave }, tr(UI.overview)), !practice && h('a.ps-btn.ps-btn--ghost', { href: '../index.html' }, tr(UI.hub)))));
    };
    redraw(); window.scrollTo({ top: 0 }); stage.querySelector('button').focus({ preventScroll: true });
  }

  if (practice) action(); else context();
}

/** Запустить одно упражнение (key) или полный курс (null). */
function launch(key) {
  if (key) { runLocal([STEPS.find((s) => s.key === key).make()], { practice: key, onExit: home }); return; }
  const steps = STEPS.map((s) => s.make()); const ps = core();
  if (!ps) { runLocal(steps, { onExit: home }); return; }
  document.body.classList.remove('cln-wide'); $('ps-stage').replaceChildren(); $('ps-topbar').replaceChildren();
  ps.init({ track: 'clinic', title: UI.title, mode: ['AR', '3D'], i18n: { az: {}, ru: {} }, steps, onComplete() { view.release(); } });
}

/* ---------- Обзорный экран ---------- */

function home() {
  const stage = $('ps-stage'); let chosen = null;
  document.body.classList.add('cln-wide');
  const panel = h('aside.cln-panel.ps-card'); const grid = h('div.cln-grid'); const note = h('p.cln-disclaimer');
  stage.replaceChildren(h('div.cln-root', {}, grid, note));
  view.setup({ onPick(id) { chosen = chosen === id ? null : id; view.select(chosen); if (chosen) view.focusTooth(chosen); else view.setView(view.view); draw(); } });
  view.attach(grid); grid.append(panel);

  function toothCard() {
    const t = toothById(chosen); const n = ROOTS[t.jaw][t.index - 1]; const rootsText = t.index === 8 ? L('fərqli ola bilər', 'бывает по-разному') : String(n);
    return [
      h('div.cln-big', {}, String(chosen)), h('h2', {}, tr(longName(chosen))),
      h('dl.cln-facts', {}, h('dt', {}, tr(L('Vəzifəsi', 'Функция'))), h('dd', {}, tr(ROLES[t.index - 1])), h('dt', {}, tr(L('Kökləri', 'Корни'))), h('dd', {}, tr(rootsText)), h('dt', {}, tr(L('Çıxma yaşı', 'Прорезывание'))), h('dd', {}, `${ERUPTION[t.jaw][t.index - 1]} ${tr(L('yaş', 'лет'))}`)),
      h('p.cln-small', {}, tr(L('Kökləri görmək üçün modelin altındakı «Köklər» düyməsini açın.', 'Чтобы увидеть корни, включите слой «Корни» под моделью.'))), h('hr.cln-sep'),
    ];
  }
  function draw() {
    const saved = readJSON(PROGRESS_KEY, {}) || {};
    topbar(); note.textContent = tr(UI.disclaimer);
    panel.replaceChildren(...[
      chosen ? toothCard() : [h('h1', {}, tr(UI.title)), h('p.cln-lead', {}, tr(UI.lead)), h('p.cln-small', {}, tr(UI.pickTooth))],
      h('button.ps-btn.ps-btn--primary.ps-btn--block', { type: 'button', onclick: () => go(null) }, tr(UI.startFull)), h('p.cln-small', {}, tr(UI.fullNote)),
      h('h3', {}, tr(UI.practice)),
      h('div.cln-ex', {}, STEPS.map((s) => h('button', { type: 'button', 'data-ex': s.key, onclick: () => go(s.key) }, h('span', {}, tr(titles[s.key])), saved[s.key] && h('span.cln-mono', {}, `${tr(UI.best)} ${saved[s.key].best}`)))),
    ].flat());
  }
  const titles = Object.fromEntries(STEPS.map((s) => [s.key, s.make().title]));
  const onLang = () => { view.refresh(); draw(); };
  const go = (key) => { document.removeEventListener('psim:lang', onLang); view.release(); launch(key); };
  document.addEventListener('psim:lang', onLang);
  draw();
}

async function boot() {
  document.body.classList.add('cln-wide');
  topbar();
  $('ps-stage').replaceChildren(h('p.cln-view__load', { style: 'position:static;min-height:50dvh' }, tr(UI.loading)));
  await new Promise((r) => setTimeout(r, 30)); // дать браузеру показать строку загрузки
  view = await createView();
  document.addEventListener('visibilitychange', () => { if (document.hidden && view.stream) { view.stopAR(); view.refresh(); } });
  window.addEventListener('pagehide', () => view.stopAR());
  home();
}

boot();
