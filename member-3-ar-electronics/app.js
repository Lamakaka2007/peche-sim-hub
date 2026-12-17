import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const STORAGE_KEY = 'elektrolab_state_v3';

const LAB_META = {
  1: {
    goal: 'Məqsəd: 9V DC mənbə ilə LED-i yanmadan işə salmaq üçün düzgün qoruyucu müqavimət seçin.',
    desc: 'Ohm qanunu (I = (V_mənbə - V_led) / R) ilə 330Ω və ya 1kΩ seçin və 3D açarı qapayın.',
    hint: '3D açara klikləyərək dövrəni qapayın. Sürüşdürərək 3D baxışı dəyişə bilərsiniz.',
    mode: 'Elektronika • Ohm Qanunu'
  },
  2: {
    goal: 'Məqsəd: Zədəli 3D dövrəni Multimetr ilə yoxlayın və 3 nasazlığı aradan qaldırın.',
    desc: 'TP1–TP4 pinlərini ölçün, sonra qırmızı zədəli naqilə, 10Ω rezistora və tərs LED-ə klikləyib təmir edin.',
    hint: 'TP1–TP4 pinləri gərginliyi ölçür; qırmızı komponentlərə kliklədikdə təmir olunur.',
    mode: 'Elektronika • Diaqnostika'
  },
  3: {
    goal: 'Məqsəd: Ardıcıl (Series) və Paralel (Parallel) bağlantının cərəyan və parlaqlığa təsirini müqayisə edin.',
    desc: 'Bağlantı rejimini dəyişin və açarı qapayın. Paralel qoşulmada gərginlik tam qalır, cərəyan isə iki qat artır.',
    hint: 'Paralel rejimdə hər iki LED tam parlaqlıqla yanır. Test etdikdən sonra təsdiqləyin.',
    mode: 'Elektronika • Ardıcıl / Paralel'
  },
  4: {
    goal: 'Məqsəd: Qaranlıqda robotun fənərini və DC mühərrikini avtomatik işə salan LDR dövrəsini qurun.',
    desc: 'Rele məntiqini qoşun, həddi (20%–60%) təyin edin və işığı həddən aşağı salaraq test edin.',
    hint: '3D Rele moduluna klikləyərək qoşun, sonra işıq sürgüsünü sola çəkin.',
    mode: 'Robotika • LDR Sensor'
  },
  5: {
    goal: 'Məqsəd: PWM (Pulse Width Modulation) siqnalı ilə robot mühərrikinin sürətini və istiqamətini idarə edin.',
    desc: 'PWM faizini (Duty Cycle 25%–90%) tənzimləyin və İrəli/Geri istiqamətini test edin.',
    hint: 'PWM faizi artdıqca orta gərginlik (V_avg) və 3D mühərrikin fırlanma sürəti artır.',
    mode: 'Robotika • PWM Sürət'
  },
  6: {
    goal: 'Məqsəd: HC-SR04 ultrasonik sensoru ilə maneə yaxınlaşanda robotu avtomatik dayandırın.',
    desc: 'Maneə məsafəsini 30 sm-dən aşağı salaraq xəbərdarlıq LED-inin yanmasını və mühərrikin dayanmasını yoxlayın.',
    hint: 'Məsafə sürgüsünü sola çəkdikdə 3D maneə bloku sensora yaxınlaşır.',
    mode: 'Robotika • Ultrasonik'
  },
  7: {
    goal: 'Məqsəd: RC dövrəsində kondensatorun yüklənmə və boşalma zaman sabitini (τ = R × C) müşahidə edin.',
    desc: 'R (Ω) və C (µF) dəyərlərini seçin, sonra Şarj və Boşalma rejimlərini test edin.',
    hint: 'Kondensator dolduqca gərginlik 9V-a yaxınlaşır, boşaldıqda isə LED-i tədricən söndürür.',
    mode: 'Elektronika • RC Kondensator'
  },
  8: {
    goal: 'Məqsəd: PWM impuls eni (0.5 ms – 2.5 ms) ilə 3D Servo mühərrikin bucağını (0°–180°) idarə edin.',
    desc: 'Bucaq sürgüsünü və ya klaviatura xanasını istifadə edərək 0° və 180° mövqelərini test edin.',
    hint: 'Servo qolu verilən bucağa uyğun olaraq 3D masada dəqiq fırlanır.',
    mode: 'Robotika • Servo 0°–180°'
  },
  9: {
    goal: 'Məqsəd: 220V şəbəkədə Avtomat Qoruyucunun (Breaker) artıq yüklənmə zamanı dövrəni açmasını test edin.',
    desc: 'Yük cərəyanını avtomat həddindən (16A) yuxarı qaldıraraq qorumanın işə düşməsini yoxlayın, sonra sıfırlayın.',
    hint: '3D Avtomat açarına klikləyərək onu yenidən qoşa bilərsiniz.',
    mode: 'Energetika • 220V Mühafizə'
  },
  10: {
    goal: 'Məqsəd: Sənaye İoT avtomatikasında AND və OR məntiq qapılarının çıxış siqnalını test edin.',
    desc: 'Qapı növünü (AND / OR) seçin və 3D Giriş A / Giriş B açarlarını dəyişərək çıxış lampasını yoxlayın.',
    hint: 'AND qapısında yalnız A=1 və B=1 olduqda çıxış yanır; OR qapısında biri kifayətdir.',
    mode: 'Sənaye İoT • Məntiq'
  }
};

const state = {
  view: 'lobby',
  activeLab: 1,
  activeFilter: 'all',
  fsToolMode: 'use',
  customParts: [],
  xp: 0,
  completedLabs: { 1: false, 2: false, 3: false, 4: false, 5: false, 6: false, 7: false, 8: false, 9: false, 10: false },
  scores: {
    assembly: 65,
    diagnostics: 65,
    safety: 85,
    physics: 65
  },
  attemptId: 'EL-2026-' + Math.floor(1000 + Math.random() * 9000),
  lab1: { voltage: 9, resistor: 330, switchClosed: false, ledBurned: false },
  lab2: {
    switchClosed: true,
    wireBroken: true,
    resistorValue: 10,
    ledReversed: true,
    activeProbe: 'TP1',
    probedPoints: { TP1: true, TP2: false, TP3: false, TP4: false }
  },
  lab3: { mode: 'parallel', switchClosed: false, r1: 330, r2: 330, testedSeries: false, testedParallel: false },
  lab4: { lightLevel: 72, threshold: 35, relayConnected: false },
  lab5: { dutyCycle: 60, direction: 'forward', enabled: false, testedForward: false, testedReverse: false },
  lab6: { distanceCm: 75, thresholdCm: 30, testedStop: false, testedClear: false },
  lab7: { rOhm: 1000, cUf: 1000, mode: 'charge', testedCharge: true, testedDischarge: false },
  lab8: { angle: 90, testedMin: false, testedMax: false },
  lab9: { loadAmps: 10, limitAmps: 16, tripped: false, testedTrip: false },
  lab10: { gate: 'AND', inA: false, inB: false, testedAnd: false, testedOr: false }
};

const el = {
  lobby: document.getElementById('el-lobby'),
  simulator: document.getElementById('el-simulator'),
  navLobbyBtn: document.getElementById('el-nav-lobby-btn'),
  enterLabBtn: document.getElementById('el-enter-lab-btn'),
  enterSandboxBtn: document.getElementById('el-enter-sandbox-btn'),
  xp: document.getElementById('el-xp'),
  completed: document.getElementById('el-completed'),
  safetyInd: document.getElementById('el-safety-indicator'),
  safetyText: document.getElementById('el-safety-text'),
  filterBtns: Array.from(document.querySelectorAll('.el-filter-btn')),
  labTabs: Array.from(document.querySelectorAll('.el-lab-tab')),
  tasksList: document.getElementById('el-tasks-list'),
  tasksProgress: document.getElementById('el-tasks-progress'),
  contextGoal: document.getElementById('el-context-goal'),
  contextDesc: document.getElementById('el-context-desc'),
  stageWrap: document.getElementById('el-stage-wrap'),
  canvas: document.getElementById('el-3d-canvas'),
  labelsLayer: document.getElementById('el-3d-labels'),
  circuitChip: document.getElementById('el-circuit-state-chip'),
  stageHint: document.getElementById('el-stage-hint'),
  meterModeChip: document.getElementById('el-meter-mode-chip'),
  mVoltage: document.getElementById('el-m-voltage'),
  mCurrent: document.getElementById('el-m-current'),
  mResistance: document.getElementById('el-m-resistance'),
  mPower: document.getElementById('el-m-power'),
  scopeCanvas: document.getElementById('el-scope-canvas'),
  scopeLabel: document.getElementById('el-scope-label'),
  controls: document.getElementById('el-controls'),
  feedback: document.getElementById('el-feedback'),
  fbTitle: document.getElementById('el-fb-title'),
  fbText: document.getElementById('el-fb-text'),
  verifyBtn: document.getElementById('el-verify-btn'),
  resetLabBtn: document.getElementById('el-reset-lab-btn'),
  camIsoBtn: document.getElementById('el-cam-iso-btn'),
  camTopBtn: document.getElementById('el-cam-top-btn'),
  fullscreenBtn: document.getElementById('el-fullscreen-btn'),
  fsHud: document.getElementById('el-fs-hud'),
  fsTitle: document.getElementById('el-fs-title'),
  fsChip: document.getElementById('el-fs-chip'),
  fsSafety: document.getElementById('el-fs-safety'),
  fsSafetyText: document.getElementById('el-fs-safety-text'),
  fsIsoBtn: document.getElementById('el-fs-iso-btn'),
  fsTopBtn: document.getElementById('el-fs-top-btn'),
  fsExitBtn: document.getElementById('el-fs-exit-btn'),
  fsMeter: document.getElementById('el-fs-meter'),
  fsControls: document.getElementById('el-fs-controls'),
  openGuideBtn: document.getElementById('el-open-guide-btn'),
  guideModal: document.getElementById('el-guide-modal'),
  closeGuideBtn: document.getElementById('el-close-guide-btn'),
  openReportBtn: document.getElementById('el-open-report-btn'),
  certModal: document.getElementById('el-cert-modal'),
  closeModalBtn: document.getElementById('el-close-modal-btn'),
  continueBtn: document.getElementById('el-continue-btn'),
  printCertBtn: document.getElementById('el-print-cert-btn'),
  certStatus: document.getElementById('el-cert-status'),
  certHeadline: document.getElementById('el-cert-headline'),
  certId: document.getElementById('el-cert-id'),
  certQr: document.getElementById('el-cert-qr'),
  radarSvg: document.getElementById('el-radar-svg'),
  skillBars: document.getElementById('el-skill-bars'),
  gapList: document.getElementById('el-gap-list')
};

/* ==========================================================================
   Persistence
   ========================================================================== */
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (typeof saved.xp === 'number') state.xp = saved.xp;
    if (saved.completedLabs) state.completedLabs = { ...state.completedLabs, ...saved.completedLabs };
    if (saved.scores) state.scores = { ...state.scores, ...saved.scores };
    if (saved.attemptId) state.attemptId = saved.attemptId;
  } catch (_) {}
}

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        xp: state.xp,
        completedLabs: state.completedLabs,
        scores: state.scores,
        attemptId: state.attemptId
      })
    );
  } catch (_) {}
}

/* ==========================================================================
   Physics Engine (All 6 Labs)
   ========================================================================== */
function computeLab1() {
  const V_SRC = Math.max(0, Number(state.lab1.voltage) || 0);
  const V_LED = 2.0;
  const R = Math.max(0, Number(state.lab1.resistor) || 0);
  const closed = state.lab1.switchClosed;

  if (!closed) {
    return {
      voltage: V_SRC,
      currentMa: 0,
      resistance: R,
      powerMw: 0,
      safety: 'safe',
      safetyLabel: 'Təhlükəsiz',
      chipText: 'Dövrə açıqdır',
      chipClass: 'ps-chip',
      ledState: state.lab1.ledBurned ? 'burned' : 'off',
      fbType: state.lab1.ledBurned ? 'danger' : 'info',
      fbTitle: state.lab1.ledBurned ? 'LED sıradan çıxıb' : 'Dövrə açıqdır (Açar OFF)',
      fbText: state.lab1.ledBurned
        ? 'Əvvəlki həddindən artıq cərəyan LED-i yandırıb. "Yanmış LED-i Dəyiş" düyməsinə klikləyin.'
        : 'Gərginlik və müqaviməti seçin, sonra 3D açarı qapayın.'
    };
  }

  if (state.lab1.ledBurned) {
    return {
      voltage: V_SRC,
      currentMa: 0,
      resistance: R,
      powerMw: 0,
      safety: 'danger',
      safetyLabel: 'LED sıradan çıxıb!',
      chipText: 'Açıq (LED yanmış)',
      chipClass: 'ps-chip ps-chip--danger',
      ledState: 'burned',
      fbType: 'danger',
      fbTitle: 'Zədələnmiş LED',
      fbText: 'Yanmış LED dövrəni keçirmir. Açarı açın, LED-i yeniləyin və uyğun müqavimət seçin.'
    };
  }

  if (V_SRC <= V_LED) {
    return {
      voltage: V_SRC,
      currentMa: 0,
      resistance: R,
      powerMw: 0,
      safety: 'safe',
      safetyLabel: 'Təhlükəsiz',
      chipText: 'Gərginlik aşağıdır',
      chipClass: 'ps-chip',
      ledState: 'off',
      fbType: 'warning',
      fbTitle: 'Gərginlik LED həddindən aşağıdır',
      fbText: `LED-in açılması üçün mənbə gərginliyi 2.0V-dan böyük olmalıdır (hazırda ${V_SRC}V).`
    };
  }

  const currentMa = R === 0 ? 900.0 : ((V_SRC - V_LED) / R) * 1000;
  if (R === 0 || currentMa > 30) {
    return {
      voltage: V_SRC,
      currentMa,
      resistance: R,
      powerMw: V_SRC * currentMa,
      safety: 'danger',
      safetyLabel: 'Qısaqapanma riski!',
      chipText: R === 0 ? 'Qısaqapanma (0Ω)' : 'Yüksək cərəyan',
      chipClass: 'ps-chip ps-chip--danger',
      ledState: 'burned',
      fbType: 'danger',
      fbTitle: R === 0 ? 'Qısaqapanma: LED yandı!' : 'Yüksək cərəyan: LED yandı!',
      fbText: `Diqqət: ${V_SRC}V gərginlikdə ${R}Ω müqavimət yetərsizdir, cərəyan ${currentMa.toFixed(1)} mA olur (maks. 30 mA) və LED yanır.`
    };
  }

  return {
    voltage: V_SRC,
    currentMa,
    resistance: R,
    powerMw: V_SRC * currentMa,
    safety: 'safe',
    safetyLabel: 'Təhlükəsiz',
    chipText: currentMa >= 12 ? 'Normal işləmə (Parlaq)' : 'Normal işləmə (Zəif)',
    chipClass: 'ps-chip ps-chip--success',
    ledState: currentMa >= 12 ? 'bright' : 'dim',
    fbType: 'success',
    fbTitle: 'Dövrə təhlükəsiz işləyir',
    fbText: `I = (${V_SRC}V - 2V) / ${R}Ω = ${currentMa.toFixed(1)} mA. Təsdiqləmək üçün "Yoxla və Təsdiqlə" düyməsini sıxın.`
  };
}

function computeLab2() {
  const l2 = state.lab2;
  const allFixed = !l2.wireBroken && l2.resistorValue === 330 && !l2.ledReversed;

  const probeReadings = {
    TP1: { v: 9.0, label: 'Batareya (+) çıxışı: 9.00 V sabit gərginlik var.' },
    TP2: {
      v: l2.switchClosed ? 9.0 : 0.0,
      label: l2.switchClosed ? 'Açardan sonrakı nöqtə: 9.00 V keçir.' : 'Açar açıqdır: 0.00 V.'
    },
    TP3: {
      v: l2.switchClosed && !l2.wireBroken ? 9.0 : 0.0,
      label: l2.wireBroken ? 'Qırılmış naqildən sonra: 0.00 V (Açıq dövrə). Qırmızı naqilə klikləyin.' : 'Naqil bütövdür: 9.00 V.'
    },
    TP4: {
      v: l2.switchClosed && !l2.wireBroken ? (l2.ledReversed ? 9.0 : 2.0) : 0.0,
      label: l2.wireBroken
        ? 'LED anodunda gərginlik yoxdur (0.00 V).'
        : l2.ledReversed
          ? 'LED tərs qoşulub (9.00 V bloklanır)! 3D LED-ə klikləyib çevirin.'
          : 'LED düzgün qütblüdür: 2.00 V.'
    }
  };
  const probeInfo = probeReadings[l2.activeProbe] || probeReadings.TP1;

  if (l2.wireBroken) {
    return {
      voltage: probeInfo.v,
      currentMa: 0,
      resistance: l2.resistorValue,
      powerMw: 0,
      safety: 'warning',
      safetyLabel: 'Açıq dövrə',
      chipText: 'Nasazlıq: Qırılmış naqil',
      chipClass: 'ps-chip ps-chip--warning',
      allFixed: false,
      fbType: 'warning',
      fbTitle: `Diaqnostika (${l2.activeProbe})`,
      fbText: probeInfo.label
    };
  }
  if (l2.resistorValue !== 330) {
    return {
      voltage: probeInfo.v,
      currentMa: 0,
      resistance: l2.resistorValue,
      powerMw: 0,
      safety: 'danger',
      safetyLabel: 'Qısaqapanma riski!',
      chipText: 'Nasazlıq: 10Ω müqavimət',
      chipClass: 'ps-chip ps-chip--danger',
      allFixed: false,
      fbType: 'danger',
      fbTitle: 'Yanlış müqavimət (10Ω)',
      fbText: '10Ω çox kiçikdir. Qırmızı 3D rezistora klikləyərək 330Ω ilə əvəz edin.'
    };
  }
  if (l2.ledReversed) {
    return {
      voltage: probeInfo.v,
      currentMa: 0,
      resistance: 330,
      powerMw: 0,
      safety: 'warning',
      safetyLabel: 'Tərs qütb',
      chipText: 'Nasazlıq: Tərs LED',
      chipClass: 'ps-chip ps-chip--warning',
      allFixed: false,
      fbType: 'warning',
      fbTitle: 'LED tərs qütblüdür',
      fbText: 'Qırmızı 3D LED-ə klikləyərək qütbləri (+ / -) çevirin.'
    };
  }

  const iMa = ((9.0 - 2.0) / 330) * 1000;
  return {
    voltage: probeInfo.v,
    currentMa: l2.switchClosed ? iMa : 0,
    resistance: 330,
    powerMw: l2.switchClosed ? 9.0 * iMa : 0,
    safety: 'safe',
    safetyLabel: 'Təhlükəsiz',
    chipText: 'Dövrə təmir olundu',
    chipClass: 'ps-chip ps-chip--success',
    allFixed: true,
    fbType: 'success',
    fbTitle: 'Bütün nasazlıqlar düzəldildi!',
    fbText: `Cərəyan ${iMa.toFixed(1)} mA axır. İndi "Yoxla və Təsdiqlə" düyməsini sıxın.`
  };
}

function computeLab3() {
  const { mode, switchClosed, r1, r2 } = state.lab3;
  const R1 = Math.max(10, Number(r1) || 330);
  const R2 = Math.max(10, Number(r2) || 330);
  if (switchClosed) {
    if (mode === 'series') state.lab3.testedSeries = true;
    else state.lab3.testedParallel = true;
  }
  const V_SRC = 9.0;
  const rEq = mode === 'series' ? R1 + R2 : Math.round((R1 * R2) / (R1 + R2));

  if (!switchClosed) {
    return {
      voltage: V_SRC,
      currentMa: 0,
      resistance: rEq,
      powerMw: 0,
      safety: 'safe',
      safetyLabel: 'Təhlükəsiz',
      chipText: 'Açar açıqdır',
      chipClass: 'ps-chip',
      ledBrightness: 'off',
      fbType: 'info',
      fbTitle: `${mode === 'series' ? 'Ardıcıl' : 'Paralel'} bağlantı hazırdır`,
      fbText: 'R1/R2 dəyərlərini yazıb açarı qapayın və hər iki LED-in parlaqlığını müqayisə edin.'
    };
  }

  if (mode === 'series') {
    const iMa = ((V_SRC - 4.0) / rEq) * 1000;
    return {
      voltage: V_SRC,
      currentMa: iMa,
      resistance: rEq,
      powerMw: V_SRC * iMa,
      safety: 'safe',
      safetyLabel: 'Təhlükəsiz',
      chipText: `Ardıcıl: ${iMa.toFixed(1)} mA`,
      chipClass: 'ps-chip ps-chip--accent',
      ledBrightness: iMa >= 12 ? 'bright' : 'dim',
      fbType: 'info',
      fbTitle: 'Ardıcıl bağlantı: Gərginlik bölünür',
      fbText: `R_eq = ${R1} + ${R2} = ${rEq}Ω, cərəyan ${iMa.toFixed(1)} mA olur. İndi Paralel rejimi də yoxlayın!`
    };
  }

  const i1 = ((V_SRC - 2.0) / R1) * 1000;
  const i2 = ((V_SRC - 2.0) / R2) * 1000;
  const iTotal = i1 + i2;
  return {
    voltage: V_SRC,
    currentMa: iTotal,
    resistance: rEq,
    powerMw: V_SRC * iTotal,
    safety: 'safe',
    safetyLabel: 'Təhlükəsiz',
    chipText: `Paralel: ${iTotal.toFixed(1)} mA`,
    chipClass: 'ps-chip ps-chip--success',
    ledBrightness: 'bright',
    fbType: 'success',
    fbTitle: 'Paralel bağlantı: Tam gərginlik (9V)',
    fbText: `R_eq = ${rEq}Ω, hər qola tam 9V düşür və cəmi cərəyan ${iTotal.toFixed(1)} mA olur.`
  };
}

function computeLab4() {
  const l4 = state.lab4;
  const V_CC = 9.0;
  const R_REF = 2000;
  const darkFactor = (100 - l4.lightLevel) / 100;
  const rLdr = Math.round(200 + darkFactor * darkFactor * 18000);
  const vNode = V_CC * (rLdr / (rLdr + R_REF));
  const triggered = l4.relayConnected && l4.lightLevel <= l4.threshold;
  const currentMa = triggered ? 185.0 : Number(((V_CC / (rLdr + R_REF)) * 1000).toFixed(1));

  if (!l4.relayConnected) {
    return {
      voltage: vNode,
      currentMa,
      resistance: rLdr,
      powerMw: V_CC * currentMa,
      triggered: false,
      safety: 'safe',
      safetyLabel: 'Təhlükəsiz',
      chipText: 'Rele açıqdır',
      chipClass: 'ps-chip',
      fbType: 'info',
      fbTitle: 'Rele qoşulmayıb',
      fbText: 'Rele məntiqini qoşun, sonra işıq sürgüsünü həddən aşağı çəkin.'
    };
  }

  if (triggered) {
    return {
      voltage: V_CC,
      currentMa,
      resistance: rLdr,
      powerMw: V_CC * currentMa,
      triggered: true,
      safety: 'safe',
      safetyLabel: 'Təhlükəsiz',
      chipText: 'Fənər & Mühərrik AKTİV',
      chipClass: 'ps-chip ps-chip--success',
      fbType: 'success',
      fbTitle: 'Qaranlıqda avtomatik işə düşdü!',
      fbText: `İşıq ${l4.lightLevel}% ≤ ${l4.threshold}%. LDR = ${rLdr}Ω, rele qapandı və DC mühərrik işləyir.`
    };
  }

  return {
    voltage: vNode,
    currentMa,
    resistance: rLdr,
    powerMw: V_CC * currentMa,
    triggered: false,
    safety: 'safe',
    safetyLabel: 'Təhlükəsiz',
    chipText: 'Gözləmə (İşıqlı)',
    chipClass: 'ps-chip ps-chip--accent',
    fbType: 'info',
    fbTitle: 'İşıq səviyyəsi yüksəkdir',
    fbText: `İşıq sürgüsünü ${l4.threshold}%-dən aşağı çəkin.`
  };
}

function computeLab5() {
  const { dutyCycle, direction, enabled } = state.lab5;
  if (enabled && dutyCycle > 0) {
    if (direction === 'forward') state.lab5.testedForward = true;
    else state.lab5.testedReverse = true;
  }
  if (!enabled || dutyCycle === 0) {
    return {
      voltage: 0,
      currentMa: 0,
      resistance: 25,
      powerMw: 0,
      rpm: 0,
      safety: 'safe',
      safetyLabel: 'Təhlükəsiz',
      chipText: 'Mühərrik dayanıb',
      chipClass: 'ps-chip',
      fbType: 'info',
      fbTitle: 'PWM Mühərrik hazırdır',
      fbText: 'Mühərriki işə salın və PWM faizini (25%–90%) tənzimləyərək sürəti müşahidə edin.'
    };
  }

  const vAvg = 9.0 * (dutyCycle / 100);
  const currentMa = 350.0 * (dutyCycle / 100);
  const rpm = Math.round(2400 * (dutyCycle / 100));
  return {
    voltage: vAvg,
    currentMa,
    resistance: 25,
    powerMw: vAvg * currentMa,
    rpm,
    safety: 'safe',
    safetyLabel: 'Təhlükəsiz',
    chipText: `${direction === 'forward' ? 'İrəli' : 'Geri'} • ${rpm} RPM`,
    chipClass: 'ps-chip ps-chip--success',
    fbType: 'success',
    fbTitle: `PWM ${dutyCycle}% (${direction === 'forward' ? 'İrəli' : 'Geri'})`,
    fbText: `Orta gərginlik V_avg = ${vAvg.toFixed(2)} V, sürət ≈ ${rpm} RPM. Təsdiqləmək üçün "Yoxla və Təsdiqlə" sıxın.`
  };
}

function computeLab6() {
  const { distanceCm, thresholdCm } = state.lab6;
  const stopped = distanceCm <= thresholdCm;
  if (stopped) state.lab6.testedStop = true;
  else state.lab6.testedClear = true;

  if (stopped) {
    return {
      voltage: 5.0,
      currentMa: 45.0,
      resistance: 110,
      powerMw: 225.0,
      stopped: true,
      safety: 'warning',
      safetyLabel: 'Maneə aşkarlandı!',
      chipText: `DAYANDI (${distanceCm} sm)`,
      chipClass: 'ps-chip ps-chip--danger',
      fbType: 'warning',
      fbTitle: `Maneə yaxındır (${distanceCm} sm ≤ ${thresholdCm} sm)`,
      fbText: 'HC-SR04 əks-səda vaxtını ölçdü: təhlükəsizlik üçün robot dayandı və qırmızı xəbərdarlıq LED-i yandı!'
    };
  }

  return {
    voltage: 5.0,
    currentMa: 160.0,
    resistance: 31,
    powerMw: 800.0,
    stopped: false,
    safety: 'safe',
    safetyLabel: 'Yol açıqdır',
    chipText: `Hərəkət edir (${distanceCm} sm)`,
    chipClass: 'ps-chip ps-chip--success',
    fbType: 'success',
    fbTitle: `Yol açıqdır (${distanceCm} sm)`,
    fbText: `Maneə ${thresholdCm} sm-dən uzaqdır. Test üçün məsafəni ${thresholdCm} sm-dən aşağı salın.`
  };
}

function computeLab7() {
  const R = Math.max(100, Number(state.lab7.rOhm) || 1000);
  const C = Math.max(10, Number(state.lab7.cUf) || 1000);
  const tauSec = (R * (C / 1e6));
  const isCharge = state.lab7.mode === 'charge';
  if (isCharge) state.lab7.testedCharge = true;
  else state.lab7.testedDischarge = true;

  const vCap = isCharge ? 8.55 : 2.85;
  const iMa = (9.0 / R) * 1000 * (isCharge ? 0.35 : 0.65);

  return {
    voltage: vCap,
    currentMa: iMa,
    resistance: R,
    powerMw: vCap * iMa,
    tauSec,
    isCharge,
    safety: 'safe',
    safetyLabel: 'Təhlükəsiz',
    chipText: `τ = ${tauSec.toFixed(2)} san • ${isCharge ? 'Şarj' : 'Boşalma'}`,
    chipClass: isCharge ? 'ps-chip ps-chip--success' : 'ps-chip ps-chip--accent',
    fbType: isCharge ? 'success' : 'info',
    fbTitle: isCharge ? 'Kondensator yüklənir (Şarj)' : 'Kondensator boşalır (LED qidalanır)',
    fbText: `Zaman sabiti τ = R × C = ${tauSec.toFixed(2)} saniyədir. Tam dolma/boşalma ≈ 5τ (${(tauSec * 5).toFixed(1)} san) çəkir.`
  };
}

function computeLab8() {
  const angle = Math.max(0, Math.min(180, Number(state.lab8.angle) || 0));
  if (angle <= 15) state.lab8.testedMin = true;
  if (angle >= 165) state.lab8.testedMax = true;
  const pulseMs = 0.5 + (angle / 180) * 2.0;
  const currentMa = 110 + Math.abs(angle - 90) * 0.4;

  return {
    voltage: 5.0,
    currentMa,
    resistance: 45,
    powerMw: 5.0 * currentMa,
    angle,
    pulseMs,
    safety: 'safe',
    safetyLabel: 'Təhlükəsiz',
    chipText: `Bucaq: ${angle}° (${pulseMs.toFixed(2)} ms)`,
    chipClass: 'ps-chip ps-chip--success',
    fbType: 'success',
    fbTitle: `Servo mövqeyi: ${angle}°`,
    fbText: `PWM impuls eni ${pulseMs.toFixed(2)} ms (50 Hz). 0° və 180° mövqelərini test etdikdən sonra təsdiqləyin.`
  };
}

function computeLab9() {
  const { loadAmps, limitAmps } = state.lab9;
  if (loadAmps > limitAmps) {
    state.lab9.tripped = true;
    state.lab9.testedTrip = true;
  }
  const tripped = state.lab9.tripped;
  const rEq = Math.round(220 / Math.max(1, loadAmps));
  return {
    voltage: tripped ? 0 : 220,
    currentMa: tripped ? 0 : loadAmps * 1000,
    resistance: rEq,
    powerMw: tripped ? 0 : 220 * loadAmps * 1000,
    tripped,
    safety: tripped ? 'danger' : 'safe',
    safetyLabel: tripped ? 'Avtomat Atdı!' : 'Təhlükəsiz',
    chipText: tripped ? `Qoruma Açıldı (> ${limitAmps}A)` : `Normal Yük (${loadAmps}A)`,
    chipClass: tripped ? 'ps-chip ps-chip--danger' : 'ps-chip ps-chip--success',
    fbType: tripped ? 'danger' : 'success',
    fbTitle: tripped ? `Avtomat atdı! (${loadAmps}A > ${limitAmps}A)` : `Şəbəkə stabildir (${loadAmps}A)`,
    fbText: tripped
      ? 'Həddindən artıq yüklənmə səbəbindən avtomat dövrəni qorumaq üçün ayırdı. Yükü azaldın və avtomatı bərpa edin.'
      : `220V şəbəkədə ${loadAmps}A yük təhlükəsizdir. Test üçün yükü ${limitAmps}A-dən yuxarı qaldırın.`
  };
}

function computeLab10() {
  const { gate, inA, inB } = state.lab10;
  const out = gate === 'AND' ? inA && inB : inA || inB;
  if (gate === 'AND' && out) state.lab10.testedAnd = true;
  if (gate === 'OR' && out) state.lab10.testedOr = true;

  return {
    voltage: out ? 5.0 : 0.0,
    currentMa: out ? 20.0 : 0.0,
    resistance: 250,
    powerMw: out ? 100.0 : 0.0,
    out,
    safety: 'safe',
    safetyLabel: 'Təhlükəsiz',
    chipText: `${gate}: A=${inA ? 1 : 0}, B=${inB ? 1 : 0} → Q=${out ? 1 : 0}`,
    chipClass: out ? 'ps-chip ps-chip--success' : 'ps-chip',
    fbType: out ? 'success' : 'info',
    fbTitle: `${gate} Qapısı: Çıxış ${out ? '1 (AKTİV)' : '0 (PASSİV)'}`,
    fbText: gate === 'AND'
      ? 'AND qapısı yalnız hər iki giriş (A=1 və B=1) aktiv olduqda çıxış verir.'
      : 'OR qapısı girişlərdən ən azı biri (A=1 və ya B=1) aktiv olduqda çıxış verir.'
  };
}

function getSim() {
  switch (state.activeLab) {
    case 1: return computeLab1();
    case 2: return computeLab2();
    case 3: return computeLab3();
    case 4: return computeLab4();
    case 5: return computeLab5();
    case 6: return computeLab6();
    case 7: return computeLab7();
    case 8: return computeLab8();
    case 9: return computeLab9();
    default: return computeLab10();
  }
}

/* ==========================================================================
   Three.js 3D Workbench
   ========================================================================== */
const scene3D = {
  initialized: false,
  renderer: null,
  scene: null,
  camera: null,
  controls: null,
  ambientLight: null,
  dirLight: null,
  circuitGroup: null,
  particlesGroup: null,
  clickableMeshes: [],
  labelAnchors: [],
  flowCurve: null,
  flowSpeed: 0,
  flowActive: false,
  motorRotor: null,
  motorSpinSpeed: 0,
  smokeParticles: [],
  smokeActive: false,
  raycaster: new THREE.Raycaster(),
  pointerDownPos: { x: 0, y: 0 },
  clock: new THREE.Clock()
};

function init3D() {
  if (scene3D.initialized) return;
  scene3D.initialized = true;
  const width = el.stageWrap.clientWidth || 720;
  const height = el.stageWrap.clientHeight || 440;

  const renderer = new THREE.WebGLRenderer({ canvas: el.canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
  camera.position.set(0, 7.6, 9.4);

  const controls = new OrbitControls(camera, el.canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI / 2.15;
  controls.minDistance = 5;
  controls.maxDistance = 18;
  controls.target.set(0, 0.3, 0);

  const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.78);
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.15);
  dirLight.position.set(6, 12, 8);
  dirLight.castShadow = true;
  const rimLight = new THREE.DirectionalLight(0xf59e0b, 0.25);
  rimLight.position.set(-8, 5, -6);
  scene.add(ambientLight, dirLight, rimLight);

  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(13.2, 0.3, 7.4),
    new THREE.MeshStandardMaterial({ color: 0x111722, roughness: 0.75, metalness: 0.2 })
  );
  desk.position.y = -0.25;
  desk.receiveShadow = true;
  scene.add(desk);

  const grid = new THREE.GridHelper(13, 26, 0x334155, 0x1e293b);
  grid.position.y = -0.09;
  scene.add(grid);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(11.4, 0.22, 5.4),
    new THREE.MeshStandardMaterial({ color: 0x172030, roughness: 0.6, metalness: 0.15 })
  );
  board.receiveShadow = true;
  scene.add(board);

  const railGeo = new THREE.BoxGeometry(10.8, 0.03, 0.12);
  const railPos = new THREE.Mesh(railGeo, new THREE.MeshStandardMaterial({ color: 0xef4444 }));
  railPos.position.set(0, 0.12, -2.3);
  const railNeg = new THREE.Mesh(railGeo, new THREE.MeshStandardMaterial({ color: 0x3b82f6 }));
  railNeg.position.set(0, 0.12, 2.3);
  scene.add(railPos, railNeg);

  scene3D.renderer = renderer;
  scene3D.scene = scene;
  scene3D.camera = camera;
  scene3D.controls = controls;
  scene3D.ambientLight = ambientLight;
  scene3D.dirLight = dirLight;
  scene3D.circuitGroup = new THREE.Group();
  scene3D.particlesGroup = new THREE.Group();
  scene.add(scene3D.circuitGroup, scene3D.particlesGroup);

  new ResizeObserver(() => {
    const w = el.stageWrap.clientWidth;
    const h = el.stageWrap.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }).observe(el.stageWrap);

  const boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.12);
  let dragObj = null;

  function getMouseVec(e) {
    const rect = el.canvas.getBoundingClientRect();
    return new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
  }

  el.canvas.addEventListener('pointerdown', (e) => {
    scene3D.pointerDownPos = { x: e.clientX, y: e.clientY };
    if (state.fsToolMode === 'move') {
      scene3D.raycaster.setFromCamera(getMouseVec(e), camera);
      const hits = scene3D.raycaster.intersectObjects(scene3D.clickableMeshes, true);
      if (hits.length > 0) {
        let obj = hits[0].object;
        while (obj && obj.parent !== scene3D.circuitGroup) obj = obj.parent;
        if (obj) {
          dragObj = obj;
          controls.enabled = false;
        }
      }
    }
  });

  el.canvas.addEventListener('pointerup', (e) => {
    if (dragObj) {
      const partId = dragObj.userData.customPartId;
      if (partId) {
        const part = state.customParts.find((p) => p.id === partId);
        if (part) {
          part.x = dragObj.position.x;
          part.z = dragObj.position.z;
        }
      }
      dragObj = null;
      controls.enabled = true;
      if (partId) renderAll();
      return;
    }
    if (Math.hypot(e.clientX - scene3D.pointerDownPos.x, e.clientY - scene3D.pointerDownPos.y) > 6) return;
    scene3D.raycaster.setFromCamera(getMouseVec(e), camera);
    const hits = scene3D.raycaster.intersectObjects(scene3D.clickableMeshes, true);
    if (hits.length > 0) {
      let obj = hits[0].object;
      while (obj && !obj.userData.onClick && !obj.userData.customPartId) obj = obj.parent;
      if (obj?.userData.customPartId && state.fsToolMode === 'wire') {
        const part = state.customParts.find((p) => p.id === obj.userData.customPartId);
        if (part) { part.connected = !part.connected; renderAll(); }
        return;
      }
      if (obj?.userData.onClick) obj.userData.onClick();
    }
  });

  el.canvas.addEventListener('pointermove', (e) => {
    if (dragObj) {
      const pt = new THREE.Vector3();
      scene3D.raycaster.setFromCamera(getMouseVec(e), camera);
      if (scene3D.raycaster.ray.intersectPlane(boardPlane, pt)) {
        dragObj.position.x = Math.max(-5.0, Math.min(5.0, pt.x));
        dragObj.position.z = Math.max(-2.1, Math.min(2.1, pt.z));
      }
      el.canvas.style.cursor = 'move';
      return;
    }
    scene3D.raycaster.setFromCamera(getMouseVec(e), camera);
    const hits = scene3D.raycaster.intersectObjects(scene3D.clickableMeshes, true);
    el.canvas.style.cursor = hits.length > 0 ? (state.fsToolMode === 'move' ? 'move' : 'pointer') : 'grab';
  });

  animate3D();
}

function clear3DGroup(group) {
  while (group.children.length > 0) group.remove(group.children[0]);
}

function createWire3D(points, colorHex, broken = false) {
  const grp = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.4, metalness: 0.3 });
  if (broken) {
    const p1 = points[0];
    const p2 = points[1];
    const mid1 = new THREE.Vector3().lerpVectors(p1, p2, 0.35).setY(0.55);
    const mid2 = new THREE.Vector3().lerpVectors(p1, p2, 0.65).setY(0.55);
    grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p1, mid1]), 8, 0.055, 8, false), mat));
    grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([mid2, p2]), 8, 0.055, 8, false), mat));
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 0.8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
    hit.position.copy(new THREE.Vector3().lerpVectors(p1, p2, 0.5));
    grp.add(hit);
    return grp;
  }
  grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, 0.05, 8, false), mat));
  return grp;
}

function createBattery3D(x, z) {
  const grp = new THREE.Group();
  grp.position.set(x, 0.12, z);
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 1.35, 0.85),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.35 })
  );
  body.position.y = 0.675;
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(1.22, 0.36, 0.87),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })
  );
  band.position.y = 1.1;
  grp.add(body, band);
  return grp;
}

function createSwitch3D(x, z, closed, onClick) {
  const grp = new THREE.Group();
  grp.position.set(x, 0.12, z);
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.28, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
  );
  base.position.y = 0.14;
  const leverPivot = new THREE.Group();
  leverPivot.position.set(-0.25, 0.3, 0);
  leverPivot.rotation.z = closed ? 0 : 0.65;
  const lever = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.72, 10),
    new THREE.MeshStandardMaterial({ color: closed ? 0x22c55e : 0xf59e0b, metalness: 0.6 })
  );
  lever.rotation.z = Math.PI / 2;
  lever.position.x = 0.32;
  leverPivot.add(lever);
  grp.add(base, leverPivot);
  grp.userData.onClick = onClick;
  scene3D.clickableMeshes.push(grp);
  return grp;
}

function createResistor3D(x, z, ohms, isFault = false, onClick = null) {
  const grp = new THREE.Group();
  grp.position.set(x, 0.45, z);
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 1.1, 16),
    new THREE.MeshStandardMaterial({ color: isFault ? 0x7f1d1d : 0xd6b88d, roughness: 0.55 })
  );
  body.rotation.z = Math.PI / 2;
  const lead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 1.7, 8),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8 })
  );
  lead.rotation.z = Math.PI / 2;
  grp.add(body, lead);

  const bandColors = {
    0: [0x0f172a, 0x0f172a, 0x0f172a],
    10: [0x78350f, 0x0f172a, 0x0f172a],
    100: [0x78350f, 0x0f172a, 0x78350f],
    330: [0xf97316, 0xf97316, 0x78350f],
    1000: [0x78350f, 0x0f172a, 0xef4444]
  }[ohms] || [0xf97316, 0xf97316, 0x78350f];

  [-0.28, 0, 0.28].forEach((bx, idx) => {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.23, 0.23, 0.1, 16),
      new THREE.MeshStandardMaterial({ color: bandColors[idx] })
    );
    band.rotation.z = Math.PI / 2;
    band.position.x = bx;
    grp.add(band);
  });

  if (onClick) {
    grp.userData.onClick = onClick;
    scene3D.clickableMeshes.push(grp);
  }
  return grp;
}

function createLed3D(x, z, ledState, reversed = false, onClick = null, colorHex = 0xf59e0b) {
  const grp = new THREE.Group();
  grp.position.set(x, 0.12, z);
  const socket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.5, 0.24, 20),
    new THREE.MeshStandardMaterial({ color: reversed ? 0x7f1d1d : 0x1e293b })
  );
  socket.position.y = 0.12;
  grp.add(socket);

  const domeGroup = new THREE.Group();
  domeGroup.position.y = 0.55;
  if (reversed) domeGroup.rotation.z = Math.PI;

  const isLit = ledState === 'bright' || ledState === 'dim';
  const isBurned = ledState === 'burned';
  const domeMat = new THREE.MeshStandardMaterial({
    color: isBurned ? 0x1c1917 : isLit ? colorHex : 0x475569,
    emissive: isLit ? colorHex : isBurned ? 0x450a0a : 0x000000,
    emissiveIntensity: ledState === 'bright' ? 1.8 : ledState === 'dim' ? 0.65 : isBurned ? 0.4 : 0,
    transparent: !isBurned,
    opacity: isBurned ? 1 : 0.92
  });

  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.36, 20), domeMat);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  cap.position.y = 0.18;
  domeGroup.add(cyl, cap);
  grp.add(domeGroup);

  if (isLit) {
    const light = new THREE.PointLight(colorHex, ledState === 'bright' ? 2.8 : 1.0, 6);
    light.position.y = 1.0;
    grp.add(light);
  }
  if (onClick) {
    grp.userData.onClick = onClick;
    scene3D.clickableMeshes.push(grp);
  }
  return grp;
}

function createMotor3D(x, z, spinSpeed, lampOn = false) {
  const motorGrp = new THREE.Group();
  motorGrp.position.set(x, 0.12, z);
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 1.1, 20),
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.35 })
  );
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.58;
  motorGrp.add(body);

  const rotor = new THREE.Group();
  rotor.position.set(0.65, 0.58, 0);
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.2, 12),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.5 })
  );
  hub.rotation.z = Math.PI / 2;
  rotor.add(hub);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.75, 0.18),
      new THREE.MeshStandardMaterial({ color: spinSpeed !== 0 ? 0x22c55e : 0x94a3b8 })
    );
    blade.rotation.x = (i * Math.PI * 2) / 3;
    blade.position.y = Math.cos(blade.rotation.x) * 0.32;
    blade.position.z = Math.sin(blade.rotation.x) * 0.32;
    rotor.add(blade);
  }
  motorGrp.add(rotor);
  scene3D.motorRotor = rotor;
  scene3D.motorSpinSpeed = spinSpeed;

  if (lampOn) {
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 2.0 })
    );
    lamp.position.set(0, 1.35, 0);
    const beamCone = new THREE.Mesh(
      new THREE.ConeGeometry(1.1, 2.6, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
    );
    beamCone.rotation.z = -Math.PI / 2;
    beamCone.position.set(1.3, 1.35, 0);
    const spot = new THREE.PointLight(0xf59e0b, 3.2, 8);
    spot.position.set(0.6, 1.4, 0);
    motorGrp.add(lamp, beamCone, spot);
  }
  return motorGrp;
}

function build3DScene(sim) {
  if (!scene3D.scene) return;
  clear3DGroup(scene3D.circuitGroup);
  clear3DGroup(scene3D.particlesGroup);
  scene3D.clickableMeshes = [];
  scene3D.labelAnchors = [];
  scene3D.flowActive = false;
  scene3D.flowCurve = null;
  scene3D.motorRotor = null;
  scene3D.motorSpinSpeed = 0;
  scene3D.smokeParticles = [];
  scene3D.smokeActive = false;
  scene3D.ambientLight.intensity = 0.78;
  scene3D.dirLight.intensity = 1.15;

  const g = scene3D.circuitGroup;

  if (state.activeLab === 1) {
    const closed = state.lab1.switchClosed;
    const isFlowing = closed && !state.lab1.ledBurned && sim.safety === 'safe';
    const wCol = closed && sim.safety === 'danger' ? 0xef4444 : isFlowing ? 0xf59e0b : 0x64748b;

    g.add(createBattery3D(-4.2, 0));
    g.add(createSwitch3D(-1.6, -1.5, closed, toggleLab1Switch));
    g.add(createResistor3D(1.5, -1.5, state.lab1.resistor, state.lab1.resistor <= 100));
    g.add(createLed3D(4.2, 0, sim.ledState, false, state.lab1.ledBurned ? replaceLab1Led : null));

    g.add(createWire3D([new THREE.Vector3(-4.2, 0.3, -0.4), new THREE.Vector3(-4.2, 0.3, -1.5), new THREE.Vector3(-2.1, 0.3, -1.5)], wCol));
    g.add(createWire3D([new THREE.Vector3(-1.1, 0.3, -1.5), new THREE.Vector3(0.65, 0.3, -1.5)], wCol));
    g.add(createWire3D([new THREE.Vector3(2.35, 0.3, -1.5), new THREE.Vector3(4.2, 0.3, -1.5), new THREE.Vector3(4.2, 0.3, -0.4)], wCol));
    g.add(createWire3D([new THREE.Vector3(4.2, 0.3, 0.4), new THREE.Vector3(4.2, 0.3, 1.6), new THREE.Vector3(-4.2, 0.3, 1.6), new THREE.Vector3(-4.2, 0.3, 0.4)], wCol));

    if (isFlowing) {
      setupFlowParticles([new THREE.Vector3(-4.2, 0.35, -1.5), new THREE.Vector3(4.2, 0.35, -1.5), new THREE.Vector3(4.2, 0.35, 1.6), new THREE.Vector3(-4.2, 0.35, 1.6), new THREE.Vector3(-4.2, 0.35, -1.5)], state.lab1.resistor === 1000 ? 0.16 : 0.38);
    }
    if (sim.ledState === 'burned') setupSmokeParticles(4.2, 0.9, 0);

    scene3D.labelAnchors = [
      { pos: new THREE.Vector3(-4.2, 1.9, 0), text: '9V DC', status: '' },
      { pos: new THREE.Vector3(-1.6, 1.0, -1.5), text: `Açar: ${closed ? 'Qapalı' : 'Açıq'}`, status: closed ? 'is-ok' : 'is-active' },
      { pos: new THREE.Vector3(1.5, 1.0, -1.5), text: `R = ${state.lab1.resistor === 1000 ? '1kΩ' : state.lab1.resistor + 'Ω'}`, status: state.lab1.resistor <= 100 ? 'is-fault' : '' },
      { pos: new THREE.Vector3(4.2, 1.4, 0), text: sim.ledState === 'burned' ? 'LED Yandı!' : 'LED (2V)', status: sim.ledState === 'burned' ? 'is-fault' : sim.ledState !== 'off' ? 'is-ok' : '' }
    ];
  } else if (state.activeLab === 2) {
    const l2 = state.lab2;
    const isFlowing = l2.switchClosed && sim.allFixed;
    const wCol = isFlowing ? 0xf59e0b : 0x64748b;

    g.add(createBattery3D(-4.2, 0));
    g.add(createSwitch3D(-1.9, -1.5, l2.switchClosed, () => { state.lab2.switchClosed = !state.lab2.switchClosed; renderAll(); }));

    const brokenWire = createWire3D([new THREE.Vector3(-1.2, 0.3, -1.5), new THREE.Vector3(0.2, 0.3, -1.5)], l2.wireBroken ? 0xef4444 : wCol, l2.wireBroken);
    if (l2.wireBroken) { brokenWire.userData.onClick = fixLab2Wire; scene3D.clickableMeshes.push(brokenWire); }
    g.add(brokenWire);

    g.add(createResistor3D(1.6, -1.5, l2.resistorValue, l2.resistorValue !== 330, l2.resistorValue !== 330 ? fixLab2Resistor : null));
    g.add(createLed3D(4.2, 0, isFlowing ? 'bright' : 'off', l2.ledReversed, l2.ledReversed ? fixLab2Led : null));

    g.add(createWire3D([new THREE.Vector3(-4.2, 0.3, -0.4), new THREE.Vector3(-4.2, 0.3, -1.5), new THREE.Vector3(-2.5, 0.3, -1.5)], wCol));
    g.add(createWire3D([new THREE.Vector3(2.45, 0.3, -1.5), new THREE.Vector3(4.2, 0.3, -1.5), new THREE.Vector3(4.2, 0.3, -0.4)], wCol));
    g.add(createWire3D([new THREE.Vector3(4.2, 0.3, 0.4), new THREE.Vector3(4.2, 0.3, 1.6), new THREE.Vector3(-4.2, 0.3, 1.6), new THREE.Vector3(-4.2, 0.3, 0.4)], wCol));

    [{ id: 'TP1', x: -4.2, z: -1.5 }, { id: 'TP2', x: -1.2, z: -1.5 }, { id: 'TP3', x: 0.25, z: -1.5 }, { id: 'TP4', x: 4.2, z: -1.5 }].forEach((p) => {
      const isAct = l2.activeProbe === p.id;
      const pin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.48, 12),
        new THREE.MeshStandardMaterial({ color: isAct ? 0x60a5fa : 0x334155, emissive: isAct ? 0x3b82f6 : 0x000000, emissiveIntensity: 0.9 })
      );
      pin.position.set(p.x, 0.42, p.z);
      pin.userData.onClick = () => { state.lab2.activeProbe = p.id; state.lab2.probedPoints[p.id] = true; renderAll(); };
      scene3D.clickableMeshes.push(pin);
      g.add(pin);
    });

    if (isFlowing) {
      setupFlowParticles([new THREE.Vector3(-4.2, 0.35, -1.5), new THREE.Vector3(4.2, 0.35, -1.5), new THREE.Vector3(4.2, 0.35, 1.6), new THREE.Vector3(-4.2, 0.35, 1.6), new THREE.Vector3(-4.2, 0.35, -1.5)], 0.35);
    }

    scene3D.labelAnchors = [
      { pos: new THREE.Vector3(-4.2, 1.9, 0), text: '9V (TP1)', status: l2.activeProbe === 'TP1' ? 'is-active' : '' },
      { pos: new THREE.Vector3(-0.5, 1.0, -1.5), text: l2.wireBroken ? 'Qırıq naqil!' : 'Naqil OK', status: l2.wireBroken ? 'is-fault' : 'is-ok' },
      { pos: new THREE.Vector3(1.6, 1.0, -1.5), text: l2.resistorValue !== 330 ? '10Ω Yanlış!' : '330Ω OK', status: l2.resistorValue !== 330 ? 'is-fault' : 'is-ok' },
      { pos: new THREE.Vector3(4.2, 1.4, 0), text: l2.ledReversed ? 'Tərs LED!' : 'LED OK', status: l2.ledReversed ? 'is-fault' : 'is-ok' }
    ];
  } else if (state.activeLab === 3) {
    const { mode, switchClosed } = state.lab3;
    const wCol = switchClosed ? 0xf59e0b : 0x64748b;
    g.add(createBattery3D(-4.2, 0));
    g.add(createSwitch3D(-1.9, -1.5, switchClosed, () => { state.lab3.switchClosed = !state.lab3.switchClosed; renderAll(); }));

    if (mode === 'series') {
      g.add(createResistor3D(0.5, -1.5, 330));
      g.add(createLed3D(2.4, -1.5, sim.ledBrightness));
      g.add(createResistor3D(4.2, -0.5, 330));
      g.add(createLed3D(4.2, 1.2, sim.ledBrightness));
      g.add(createWire3D([new THREE.Vector3(-4.2, 0.3, -0.4), new THREE.Vector3(-4.2, 0.3, -1.5), new THREE.Vector3(-2.5, 0.3, -1.5)], wCol));
      g.add(createWire3D([new THREE.Vector3(-1.3, 0.3, -1.5), new THREE.Vector3(4.2, 0.3, -1.5), new THREE.Vector3(4.2, 0.3, 1.6), new THREE.Vector3(-4.2, 0.3, 1.6), new THREE.Vector3(-4.2, 0.3, 0.4)], wCol));
      if (switchClosed) {
        setupFlowParticles([new THREE.Vector3(-4.2, 0.35, -1.5), new THREE.Vector3(4.2, 0.35, -1.5), new THREE.Vector3(4.2, 0.35, 1.6), new THREE.Vector3(-4.2, 0.35, 1.6), new THREE.Vector3(-4.2, 0.35, -1.5)], 0.16);
      }
      scene3D.labelAnchors = [
        { pos: new THREE.Vector3(-4.2, 1.9, 0), text: '9V DC', status: '' },
        { pos: new THREE.Vector3(0.5, 1.0, -1.5), text: 'R1 = 330Ω', status: '' },
        { pos: new THREE.Vector3(2.4, 1.3, -1.5), text: 'LED 1 (Zəif)', status: switchClosed ? 'is-active' : '' },
        { pos: new THREE.Vector3(4.2, 1.3, 1.2), text: 'LED 2 (Zəif)', status: switchClosed ? 'is-active' : '' }
      ];
    } else {
      g.add(createResistor3D(1.0, -1.4, 330));
      g.add(createLed3D(3.8, -1.4, sim.ledBrightness));
      g.add(createResistor3D(1.0, 1.2, 330));
      g.add(createLed3D(3.8, 1.2, sim.ledBrightness));
      g.add(createWire3D([new THREE.Vector3(-4.2, 0.3, -0.4), new THREE.Vector3(-4.2, 0.3, -1.4), new THREE.Vector3(3.8, 0.3, -1.4)], wCol));
      g.add(createWire3D([new THREE.Vector3(-1.2, 0.3, -1.4), new THREE.Vector3(-1.2, 0.3, 1.2), new THREE.Vector3(3.8, 0.3, 1.2)], wCol));
      g.add(createWire3D([new THREE.Vector3(3.8, 0.3, -1.4), new THREE.Vector3(3.8, 0.3, 1.6), new THREE.Vector3(-4.2, 0.3, 1.6), new THREE.Vector3(-4.2, 0.3, 0.4)], wCol));
      if (switchClosed) {
        setupFlowParticles([new THREE.Vector3(-4.2, 0.35, -1.4), new THREE.Vector3(3.8, 0.35, -1.4), new THREE.Vector3(3.8, 0.35, 1.6), new THREE.Vector3(-4.2, 0.35, 1.6), new THREE.Vector3(-4.2, 0.35, -1.4)], 0.38);
      }
      scene3D.labelAnchors = [
        { pos: new THREE.Vector3(-4.2, 1.9, 0), text: '9V DC', status: '' },
        { pos: new THREE.Vector3(3.8, 1.3, -1.4), text: 'LED 1 (Parlaq)', status: switchClosed ? 'is-ok' : '' },
        { pos: new THREE.Vector3(3.8, 1.3, 1.2), text: 'LED 2 (Parlaq)', status: switchClosed ? 'is-ok' : '' }
      ];
    }
  } else if (state.activeLab === 4) {
    const l4 = state.lab4;
    const active = sim.triggered;
    const lightRatio = l4.lightLevel / 100;
    scene3D.ambientLight.intensity = 0.25 + lightRatio * 0.75;
    scene3D.dirLight.intensity = 0.2 + lightRatio * 1.1;

    g.add(createBattery3D(-4.2, 0));

    const ldrGrp = new THREE.Group();
    ldrGrp.position.set(-1.6, 0.12, -1.4);
    const ldrBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.26, 20), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    ldrBase.position.y = 0.13;
    const ldrDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 20), new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: lightRatio * 0.75 }));
    ldrDisc.position.y = 0.29;
    ldrGrp.add(ldrBase, ldrDisc);
    g.add(ldrGrp);

    const relayGrp = new THREE.Group();
    relayGrp.position.set(1.2, 0.12, -1.4);
    const relayBox = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 1.0), new THREE.MeshStandardMaterial({ color: l4.relayConnected ? 0x1d4ed8 : 0x334155 }));
    relayBox.position.y = 0.375;
    relayGrp.add(relayBox);
    relayGrp.userData.onClick = toggleLab4Relay;
    scene3D.clickableMeshes.push(relayGrp);
    g.add(relayGrp);

    g.add(createMotor3D(4.1, 0, active ? 10 : 0, active));

    const wCol = active ? 0xf59e0b : 0x64748b;
    g.add(createWire3D([new THREE.Vector3(-4.2, 0.3, -0.4), new THREE.Vector3(-4.2, 0.3, -1.4), new THREE.Vector3(0.5, 0.3, -1.4)], l4.relayConnected ? 0x60a5fa : 0x64748b));
    g.add(createWire3D([new THREE.Vector3(1.9, 0.3, -1.4), new THREE.Vector3(4.1, 0.3, -1.4), new THREE.Vector3(4.1, 0.3, -0.4)], wCol));
    g.add(createWire3D([new THREE.Vector3(4.1, 0.3, 0.4), new THREE.Vector3(4.1, 0.3, 1.6), new THREE.Vector3(-4.2, 0.3, 1.6), new THREE.Vector3(-4.2, 0.3, 0.4)], wCol));

    if (active) {
      setupFlowParticles([new THREE.Vector3(-4.2, 0.35, -1.4), new THREE.Vector3(4.1, 0.35, -1.4), new THREE.Vector3(4.1, 0.35, 1.6), new THREE.Vector3(-4.2, 0.35, 1.6), new THREE.Vector3(-4.2, 0.35, -1.4)], 0.42);
    }

    scene3D.labelAnchors = [
      { pos: new THREE.Vector3(-4.2, 1.9, 0), text: '9V Robot', status: '' },
      { pos: new THREE.Vector3(-1.6, 1.0, -1.4), text: `LDR: ${l4.lightLevel}%`, status: '' },
      { pos: new THREE.Vector3(1.2, 1.35, -1.4), text: l4.relayConnected ? (active ? 'Rele: QAPALI' : 'Rele: QOŞULU') : 'Rele: AÇIQ (Kliklə)', status: active ? 'is-ok' : 'is-active' },
      { pos: new THREE.Vector3(4.1, 1.9, 0), text: active ? 'Fənər & Mühərrik AKTİV' : 'Mühərrik', status: active ? 'is-ok' : '' }
    ];
  } else if (state.activeLab === 5) {
    const l5 = state.lab5;
    const active = l5.enabled && l5.dutyCycle > 0;
    const dirSign = l5.direction === 'forward' ? 1 : -1;
    const spinSpeed = active ? (l5.dutyCycle / 100) * 16 * dirSign : 0;

    g.add(createBattery3D(-4.2, 0));

    // PWM Driver Module
    const drv = new THREE.Group();
    drv.position.set(0, 0.12, -1.2);
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.45, 1.3), new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45 }));
    pcb.position.y = 0.225;
    const sink = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.7), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7 }));
    sink.position.y = 0.65;
    drv.add(pcb, sink);
    drv.userData.onClick = () => { state.lab5.enabled = !state.lab5.enabled; renderAll(); };
    scene3D.clickableMeshes.push(drv);
    g.add(drv);

    g.add(createMotor3D(4.0, 0, spinSpeed, false));

    const wCol = active ? 0xf59e0b : 0x64748b;
    g.add(createWire3D([new THREE.Vector3(-4.2, 0.3, -0.4), new THREE.Vector3(-4.2, 0.3, -1.2), new THREE.Vector3(-1.0, 0.3, -1.2)], wCol));
    g.add(createWire3D([new THREE.Vector3(1.0, 0.3, -1.2), new THREE.Vector3(4.0, 0.3, -1.2), new THREE.Vector3(4.0, 0.3, -0.4)], wCol));
    g.add(createWire3D([new THREE.Vector3(4.0, 0.3, 0.4), new THREE.Vector3(4.0, 0.3, 1.6), new THREE.Vector3(-4.2, 0.3, 1.6), new THREE.Vector3(-4.2, 0.3, 0.4)], wCol));

    if (active) {
      setupFlowParticles([new THREE.Vector3(-4.2, 0.35, -1.2), new THREE.Vector3(4.0, 0.35, -1.2), new THREE.Vector3(4.0, 0.35, 1.6), new THREE.Vector3(-4.2, 0.35, 1.6), new THREE.Vector3(-4.2, 0.35, -1.2)], 0.15 + (l5.dutyCycle / 100) * 0.4);
    }

    scene3D.labelAnchors = [
      { pos: new THREE.Vector3(-4.2, 1.9, 0), text: '9V DC', status: '' },
      { pos: new THREE.Vector3(0, 1.2, -1.2), text: `PWM: ${l5.enabled ? l5.dutyCycle + '%' : 'OFF (Kliklə)'}`, status: active ? 'is-ok' : 'is-active' },
      { pos: new THREE.Vector3(4.0, 1.6, 0), text: `${sim.rpm} RPM`, status: active ? 'is-ok' : '' }
    ];
  } else if (state.activeLab === 6) {
    // Lab 6: HC-SR04 Ultrasonic Sensor + Movable Obstacle + Alert LED
    const l6 = state.lab6;
    const stopped = sim.stopped;

    const sens = new THREE.Group();
    sens.position.set(-3.6, 0.12, 0);
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.9, 1.8), new THREE.MeshStandardMaterial({ color: 0x1d4ed8 }));
    pcb.position.y = 0.65;
    const eyeGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.45, 20);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.75, roughness: 0.25 });
    const eye1 = new THREE.Mesh(eyeGeo, eyeMat);
    eye1.rotation.z = Math.PI / 2;
    eye1.position.set(0.22, 0.65, -0.46);
    const eye2 = new THREE.Mesh(eyeGeo, eyeMat);
    eye2.rotation.z = Math.PI / 2;
    eye2.position.set(0.22, 0.65, 0.46);
    sens.add(pcb, eye1, eye2);
    g.add(sens);

    g.add(createLed3D(-3.6, -1.7, 'bright', false, null, stopped ? 0xef4444 : 0x22c55e));

    const obsX = -1.8 + ((l6.distanceCm - 5) / 145) * 6.4;
    const obs = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 1.6, 2.0),
      new THREE.MeshStandardMaterial({ color: stopped ? 0xef4444 : 0x475569, roughness: 0.5 })
    );
    obs.position.set(obsX, 0.92, 0);
    g.add(obs);

    const wave = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 0.45, 24),
      new THREE.MeshBasicMaterial({ color: stopped ? 0xef4444 : 0x60a5fa, side: THREE.DoubleSide })
    );
    wave.rotation.y = Math.PI / 2;
    wave.position.set((-3.2 + obsX) / 2, 0.7, 0);
    g.add(wave);

    scene3D.labelAnchors = [
      { pos: new THREE.Vector3(-3.6, 1.6, 0), text: 'HC-SR04 Sensor', status: '' },
      { pos: new THREE.Vector3(-3.6, 1.2, -1.7), text: stopped ? 'DAYAN! (Qırmızı)' : 'Yol Açıq (Yaşıl)', status: stopped ? 'is-fault' : 'is-ok' },
      { pos: new THREE.Vector3(obsX, 2.0, 0), text: `Maneə: ${l6.distanceCm} sm`, status: stopped ? 'is-fault' : '' }
    ];
  } else if (state.activeLab === 7) {
    // Lab 7: RC Capacitor Charging / Discharging
    const isCharge = sim.isCharge;
    g.add(createBattery3D(-4.2, 0));
    g.add(createResistor3D(-1.2, -1.4, 1000));

    // Electrolytic Capacitor 3D
    const capGrp = new THREE.Group();
    capGrp.position.set(1.6, 0.12, -1.4);
    const capBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 1.35, 20),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.4, metalness: 0.3 })
    );
    capBody.position.y = 0.675;
    const capRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.24, 20),
      new THREE.MeshStandardMaterial({ color: isCharge ? 0x22c55e : 0xf59e0b, emissive: isCharge ? 0x22c55e : 0xf59e0b, emissiveIntensity: 0.7 })
    );
    capRing.position.y = 1.1;
    capGrp.add(capBody, capRing);
    capGrp.userData.onClick = () => { state.lab7.mode = isCharge ? 'discharge' : 'charge'; renderAll(); };
    scene3D.clickableMeshes.push(capGrp);
    g.add(capGrp);

    g.add(createLed3D(4.2, 0, isCharge ? 'dim' : 'bright'));

    const wCol = isCharge ? 0x22c55e : 0xf59e0b;
    g.add(createWire3D([new THREE.Vector3(-4.2, 0.3, -0.4), new THREE.Vector3(-4.2, 0.3, -1.4), new THREE.Vector3(4.2, 0.3, -1.4), new THREE.Vector3(4.2, 0.3, -0.4)], wCol));
    g.add(createWire3D([new THREE.Vector3(4.2, 0.3, 0.4), new THREE.Vector3(4.2, 0.3, 1.6), new THREE.Vector3(-4.2, 0.3, 1.6), new THREE.Vector3(-4.2, 0.3, 0.4)], wCol));
    setupFlowParticles([new THREE.Vector3(-4.2, 0.35, -1.4), new THREE.Vector3(4.2, 0.35, -1.4), new THREE.Vector3(4.2, 0.35, 1.6), new THREE.Vector3(-4.2, 0.35, 1.6), new THREE.Vector3(-4.2, 0.35, -1.4)], isCharge ? 0.28 : 0.18);

    scene3D.labelAnchors = [
      { pos: new THREE.Vector3(-4.2, 1.9, 0), text: '9V DC', status: '' },
      { pos: new THREE.Vector3(-1.2, 1.0, -1.4), text: `R = ${state.lab7.rOhm}Ω`, status: '' },
      { pos: new THREE.Vector3(1.6, 1.7, -1.4), text: `C = ${state.lab7.cUf}µF (${isCharge ? 'Şarj' : 'Boşalma'})`, status: isCharge ? 'is-ok' : 'is-active' },
      { pos: new THREE.Vector3(4.2, 1.4, 0), text: 'LED', status: 'is-ok' }
    ];
  } else if (state.activeLab === 8) {
    // Lab 8: SG90 Servo Motor (0° - 180°)
    const angle = sim.angle;
    g.add(createBattery3D(-4.0, 0));

    const servoGrp = new THREE.Group();
    servoGrp.position.set(1.2, 0.12, 0);
    const sBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 1.2, 1.0),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45 })
    );
    sBody.position.y = 0.6;
    const sShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.3, 16),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6 })
    );
    sShaft.position.set(0.4, 1.35, 0);

    const hornPivot = new THREE.Group();
    hornPivot.position.set(0.4, 1.52, 0);
    hornPivot.rotation.y = ((angle - 90) * Math.PI) / 180;
    const horn = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.12, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 })
    );
    horn.position.x = 0.55;
    hornPivot.add(horn);
    servoGrp.add(sBody, sShaft, hornPivot);
    g.add(servoGrp);

    g.add(createWire3D([new THREE.Vector3(-4.0, 0.3, 0), new THREE.Vector3(0.3, 0.3, 0)], 0xf59e0b));

    scene3D.labelAnchors = [
      { pos: new THREE.Vector3(-4.0, 1.9, 0), text: '5V PWM', status: '' },
      { pos: new THREE.Vector3(1.2, 2.0, 0), text: `Servo: ${angle}° (${sim.pulseMs.toFixed(2)} ms)`, status: 'is-ok' }
    ];
  } else if (state.activeLab === 9) {
    // Lab 9: 220V Circuit Breaker & Load Protection
    const tripped = sim.tripped;
    g.add(createBattery3D(-4.2, 0));
    const brk = createSwitch3D(0, -1.3, !tripped, () => {
      if (state.lab9.loadAmps <= state.lab9.limitAmps) {
        state.lab9.tripped = !state.lab9.tripped;
        renderAll();
      }
    });
    g.add(brk);
    g.add(createLed3D(4.0, 0, tripped ? 'off' : 'bright', false, null, tripped ? 0xef4444 : 0x22c55e));
    const wCol = tripped ? 0xef4444 : 0x22c55e;
    g.add(createWire3D([new THREE.Vector3(-4.2, 0.3, -0.4), new THREE.Vector3(-4.2, 0.3, -1.3), new THREE.Vector3(4.0, 0.3, -1.3), new THREE.Vector3(4.0, 0.3, -0.4)], wCol));
    g.add(createWire3D([new THREE.Vector3(4.0, 0.3, 0.4), new THREE.Vector3(4.0, 0.3, 1.6), new THREE.Vector3(-4.2, 0.3, 1.6), new THREE.Vector3(-4.2, 0.3, 0.4)], wCol));
    if (!tripped) setupFlowParticles([new THREE.Vector3(-4.2, 0.35, -1.3), new THREE.Vector3(4.0, 0.35, -1.3), new THREE.Vector3(4.0, 0.35, 1.6), new THREE.Vector3(-4.2, 0.35, 1.6), new THREE.Vector3(-4.2, 0.35, -1.3)], 0.35);

    scene3D.labelAnchors = [
      { pos: new THREE.Vector3(-4.2, 1.9, 0), text: '220V AC', status: '' },
      { pos: new THREE.Vector3(0, 1.1, -1.3), text: tripped ? 'AVTOMAT ATDI!' : `Avtomat (${state.lab9.limitAmps}A)`, status: tripped ? 'is-fault' : 'is-ok' },
      { pos: new THREE.Vector3(4.0, 1.4, 0), text: `Yük: ${state.lab9.loadAmps}A`, status: tripped ? 'is-fault' : 'is-ok' }
    ];
  } else {
    // Lab 10: AND / OR Logic Gate
    const { gate, inA, inB } = state.lab10;
    const out = sim.out;
    g.add(createSwitch3D(-3.4, -1.2, inA, () => { state.lab10.inA = !state.lab10.inA; renderAll(); }));
    g.add(createSwitch3D(-3.4, 1.2, inB, () => { state.lab10.inB = !state.lab10.inB; renderAll(); }));

    const gateBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.7, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 })
    );
    gateBox.position.set(0.2, 0.45, 0);
    gateBox.userData.onClick = () => { state.lab10.gate = gate === 'AND' ? 'OR' : 'AND'; renderAll(); };
    scene3D.clickableMeshes.push(gateBox);
    g.add(gateBox);

    g.add(createLed3D(3.8, 0, out ? 'bright' : 'off', false, null, 0x22c55e));
    g.add(createWire3D([new THREE.Vector3(-2.8, 0.3, -1.2), new THREE.Vector3(-0.7, 0.3, -0.5)], inA ? 0x22c55e : 0x64748b));
    g.add(createWire3D([new THREE.Vector3(-2.8, 0.3, 1.2), new THREE.Vector3(-0.7, 0.3, 0.5)], inB ? 0x22c55e : 0x64748b));
    g.add(createWire3D([new THREE.Vector3(1.1, 0.3, 0), new THREE.Vector3(3.3, 0.3, 0)], out ? 0x22c55e : 0x64748b));

    scene3D.labelAnchors = [
      { pos: new THREE.Vector3(-3.4, 1.0, -1.2), text: `Giriş A = ${inA ? 1 : 0}`, status: inA ? 'is-ok' : '' },
      { pos: new THREE.Vector3(-3.4, 1.0, 1.2), text: `Giriş B = ${inB ? 1 : 0}`, status: inB ? 'is-ok' : '' },
      { pos: new THREE.Vector3(0.2, 1.3, 0), text: `Qapı: ${gate}`, status: 'is-active' },
      { pos: new THREE.Vector3(3.8, 1.4, 0), text: `Çıxış Q = ${out ? 1 : 0}`, status: out ? 'is-ok' : '' }
    ];
  }

  // Render user-added 3D custom parts on the breadboard
  renderCustomParts3D(g);
}

function renderCustomParts3D(g) {
  state.customParts.forEach((p, idx) => {
    let mesh;
    if (p.type === 'resistor') mesh = createResistor3D(p.x, p.z, 330, !p.connected);
    else if (p.type === 'led') mesh = createLed3D(p.x, p.z, p.connected && p.active ? 'bright' : 'off');
    else if (p.type === 'switch') mesh = createSwitch3D(p.x, p.z, p.active, () => { p.active = !p.active; renderAll(); });
    else if (p.type === 'motor') mesh = createMotor3D(p.x, p.z, p.connected && p.active ? 10 : 0, false);
    else {
      // Buzzer
      mesh = new THREE.Group();
      mesh.position.set(p.x, 0.12, p.z);
      const bz = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.45, 20),
        new THREE.MeshStandardMaterial({ color: p.connected && p.active ? 0xf59e0b : 0x1e293b })
      );
      bz.position.y = 0.225;
      mesh.add(bz);
    }

    mesh.userData.customPartId = p.id;
    if (!mesh.userData.onClick) {
      mesh.userData.onClick = () => { p.active = !p.active; renderAll(); };
    }
    scene3D.clickableMeshes.push(mesh);
    g.add(mesh);

    if (p.connected) {
      g.add(createWire3D([new THREE.Vector3(p.x, 0.25, p.z), new THREE.Vector3(p.x, 0.25, -2.3)], 0x60a5fa));
      g.add(createWire3D([new THREE.Vector3(p.x, 0.25, p.z), new THREE.Vector3(p.x, 0.25, 2.3)], 0x3b82f6));
    }

    scene3D.labelAnchors.push({
      pos: new THREE.Vector3(p.x, 1.15, p.z),
      text: `${p.label} #${idx + 1}${p.connected ? '' : ' (Ayrılıb)'}`,
      status: p.connected ? 'is-ok' : 'is-fault'
    });
  });
}

function setupFlowParticles(points, speed) {
  scene3D.flowCurve = new THREE.CatmullRomCurve3(points);
  scene3D.flowSpeed = speed;
  scene3D.flowActive = true;
  const geo = new THREE.SphereGeometry(0.11, 10, 10);
  const mat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.userData.offset = i / 10;
    scene3D.particlesGroup.add(m);
  }
}

function setupSmokeParticles(x, y, z) {
  scene3D.smokeActive = true;
  const geo = new THREE.SphereGeometry(0.22, 10, 10);
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.55 });
    const m = new THREE.Mesh(geo, mat);
    m.userData = { baseX: x + (Math.random() - 0.5) * 0.35, baseY: y, baseZ: z + (Math.random() - 0.5) * 0.35, phase: i * 0.28 };
    scene3D.particlesGroup.add(m);
    scene3D.smokeParticles.push(m);
  }
}

function updateProjectedLabels() {
  if (!scene3D.camera || !scene3D.labelAnchors.length) {
    el.labelsLayer.innerHTML = '';
    return;
  }
  const w = el.stageWrap.clientWidth;
  const h = el.stageWrap.clientHeight;
  let html = '';
  scene3D.labelAnchors.forEach((item) => {
    const v = item.pos.clone().project(scene3D.camera);
    if (v.z > 1) return;
    const x = (v.x * 0.5 + 0.5) * w;
    const y = (-v.y * 0.5 + 0.5) * h;
    html += `<div class="el-3d-tag ${item.status}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px">${item.text}</div>`;
  });
  el.labelsLayer.innerHTML = html;
}

function animate3D() {
  requestAnimationFrame(animate3D);
  const dt = scene3D.clock.getDelta();
  const elapsed = scene3D.clock.elapsedTime;

  if (scene3D.flowActive && scene3D.flowCurve) {
    scene3D.particlesGroup.children.forEach((m) => {
      if (typeof m.userData.offset === 'number') {
        const t = (elapsed * scene3D.flowSpeed + m.userData.offset) % 1;
        m.position.copy(scene3D.flowCurve.getPointAt(t));
      }
    });
  }
  if (scene3D.smokeActive) {
    scene3D.smokeParticles.forEach((m) => {
      const p = (elapsed * 0.55 + m.userData.phase) % 1;
      m.position.set(m.userData.baseX, m.userData.baseY + p * 1.8, m.userData.baseZ);
      m.scale.setScalar(0.6 + p * 1.4);
      m.material.opacity = (1 - p) * 0.5;
    });
  }
  if (scene3D.motorSpinSpeed !== 0 && scene3D.motorRotor) {
    scene3D.motorRotor.rotation.x += dt * scene3D.motorSpinSpeed;
  }

  scene3D.controls?.update();
  scene3D.renderer?.render(scene3D.scene, scene3D.camera);
  updateProjectedLabels();
}

/* ==========================================================================
   Controls Renderer (All 6 Labs)
   ========================================================================== */
function renderControls() {
  if (state.activeLab === 1) {
    const resistors = [
      { val: 0, label: '0 Ω', tag: 'Birbaşa' },
      { val: 100, label: '100 Ω', tag: 'Riskli' },
      { val: 330, label: '330 Ω', tag: 'Optimal' },
      { val: 1000, label: '1 kΩ', tag: 'Qənaət' }
    ];
    el.controls.innerHTML = `
      <div class="el-control-group">
        <div class="el-control-label"><span>Mənbə Gərginliyi (V)</span><span class="ps-mono">${state.lab1.voltage} V</span></div>
        <div class="el-input-row">
          <input id="ctrl-l1-volt" class="el-num-input" type="number" min="0" max="24" step="0.5" value="${state.lab1.voltage}" aria-label="Mənbə gərginliyi">
          <span class="el-input-unit">V</span>
        </div>
      </div>
      <div class="el-control-group">
        <div class="el-control-label"><span>Müqavimət (R) — Seçin və ya yazın</span></div>
        <div class="el-resistor-grid">
          ${resistors.map((r) => `<button type="button" class="el-option-btn ${state.lab1.resistor === r.val ? 'is-selected' : ''}" data-res="${r.val}"><span class="ps-mono">${r.label}</span><span class="ps-chip">${r.tag}</span></button>`).join('')}
        </div>
        <div class="el-input-row">
          <input id="ctrl-l1-res-num" class="el-num-input" type="number" min="0" max="100000" step="10" value="${state.lab1.resistor}" aria-label="Xüsusi müqavimət dəyəri">
          <span class="el-input-unit">Ω</span>
        </div>
      </div>
      <div class="el-control-group">
        <div class="el-control-label"><span>Açar (Switch)</span><span class="ps-mono">${state.lab1.switchClosed ? 'ON' : 'OFF'}</span></div>
        <button id="ctrl-l1-switch" type="button" class="ps-btn ${state.lab1.switchClosed ? 'ps-btn--primary' : ''} ps-btn--block">${state.lab1.switchClosed ? 'Açarı Aç (OFF)' : 'Açarı Qapa (ON)'}</button>
      </div>
      ${state.lab1.ledBurned ? `<div class="el-control-group"><button id="ctrl-l1-replace" type="button" class="ps-btn ps-btn--danger ps-btn--block">Yanmış LED-i Dəyiş</button></div>` : ''}
    `;
    document.getElementById('ctrl-l1-volt')?.addEventListener('input', (e) => {
      state.lab1.voltage = Math.max(0, Math.min(24, Number(e.target.value) || 0));
      checkLab1Burn();
      syncLive();
    });
    document.getElementById('ctrl-l1-res-num')?.addEventListener('input', (e) => {
      state.lab1.resistor = Math.max(0, Number(e.target.value) || 0);
      checkLab1Burn();
      syncLive();
    });
    el.controls.querySelectorAll('[data-res]').forEach((b) => b.addEventListener('click', () => { state.lab1.resistor = Number(b.dataset.res); checkLab1Burn(); renderAll(); }));
    document.getElementById('ctrl-l1-switch')?.addEventListener('click', toggleLab1Switch);
    document.getElementById('ctrl-l1-replace')?.addEventListener('click', replaceLab1Led);
    return;
  }

  if (state.activeLab === 2) {
    const l2 = state.lab2;
    el.controls.innerHTML = `
      <div class="el-control-group">
        <div class="el-control-label"><span>Multimetr Zondları</span><span class="ps-mono">${l2.activeProbe}</span></div>
        <div class="el-resistor-grid">
          ${['TP1', 'TP2', 'TP3', 'TP4'].map((tp) => `<button type="button" class="el-option-btn ${l2.activeProbe === tp ? 'is-selected' : ''}" data-tp="${tp}"><span class="ps-mono">${tp}</span><span class="ps-chip">${l2.probedPoints[tp] ? 'Ölçüldü' : 'Yoxla'}</span></button>`).join('')}
        </div>
      </div>
      <div class="el-control-group">
        <div class="el-control-label"><span>Təmir Addımları</span></div>
        <button id="ctrl-l2-wire" type="button" class="ps-btn ps-btn--block" ${!l2.wireBroken ? 'disabled' : ''}>${l2.wireBroken ? '1. Qırılmış Naqili Bərpa Et' : '1. Naqil Bərpa Olunub'}</button>
        <div class="el-input-row">
          <input id="ctrl-l2-res-num" class="el-num-input" type="number" min="1" max="10000" value="${l2.resistorValue}" aria-label="Rezistor dəyəri">
          <button id="ctrl-l2-res" type="button" class="ps-btn ps-btn--sm" ${l2.resistorValue === 330 ? 'disabled' : ''}>330Ω Et</button>
        </div>
        <button id="ctrl-l2-led" type="button" class="ps-btn ps-btn--block" ${!l2.ledReversed ? 'disabled' : ''}>${l2.ledReversed ? '3. Tərs LED-i Çevir' : '3. LED Düzgündür'}</button>
      </div>
    `;
    el.controls.querySelectorAll('[data-tp]').forEach((b) => b.addEventListener('click', () => { state.lab2.activeProbe = b.dataset.tp; state.lab2.probedPoints[b.dataset.tp] = true; renderAll(); }));
    document.getElementById('ctrl-l2-wire')?.addEventListener('click', fixLab2Wire);
    document.getElementById('ctrl-l2-res')?.addEventListener('click', fixLab2Resistor);
    document.getElementById('ctrl-l2-res-num')?.addEventListener('input', (e) => {
      state.lab2.resistorValue = Math.max(1, Number(e.target.value) || 1);
      syncLive();
    });
    document.getElementById('ctrl-l2-led')?.addEventListener('click', fixLab2Led);
    return;
  }

  if (state.activeLab === 3) {
    const l3 = state.lab3;
    el.controls.innerHTML = `
      <div class="el-control-group">
        <div class="el-control-label"><span>Bağlantı Növü</span><span class="ps-mono">${l3.mode === 'series' ? 'Ardıcıl' : 'Paralel'}</span></div>
        <div class="el-resistor-grid">
          <button type="button" class="el-option-btn ${l3.mode === 'series' ? 'is-selected' : ''}" data-l3mode="series"><span>Ardıcıl</span><span class="ps-chip">R1+R2</span></button>
          <button type="button" class="el-option-btn ${l3.mode === 'parallel' ? 'is-selected' : ''}" data-l3mode="parallel"><span>Paralel</span><span class="ps-chip">R1||R2</span></button>
        </div>
      </div>
      <div class="el-control-group">
        <div class="el-control-label"><span>R1 və R2 Müqavimətləri (Ω)</span></div>
        <div class="el-input-row">
          <input id="ctrl-l3-r1" class="el-num-input" type="number" min="10" max="10000" step="10" value="${l3.r1}" aria-label="R1 müqaviməti">
          <span class="el-input-unit">Ω</span>
          <input id="ctrl-l3-r2" class="el-num-input" type="number" min="10" max="10000" step="10" value="${l3.r2}" aria-label="R2 müqaviməti">
          <span class="el-input-unit">Ω</span>
        </div>
      </div>
      <div class="el-control-group">
        <button id="ctrl-l3-sw" type="button" class="ps-btn ${l3.switchClosed ? 'ps-btn--primary' : ''} ps-btn--block">${l3.switchClosed ? 'Açarı Aç (OFF)' : 'Açarı Qapa (ON)'}</button>
      </div>
    `;
    document.getElementById('ctrl-l3-r1')?.addEventListener('input', (e) => { state.lab3.r1 = Math.max(10, Number(e.target.value) || 10); syncLive(); });
    document.getElementById('ctrl-l3-r2')?.addEventListener('input', (e) => { state.lab3.r2 = Math.max(10, Number(e.target.value) || 10); syncLive(); });
    el.controls.querySelectorAll('[data-l3mode]').forEach((b) => b.addEventListener('click', () => { state.lab3.mode = b.dataset.l3mode; renderAll(); }));
    document.getElementById('ctrl-l3-sw')?.addEventListener('click', () => { state.lab3.switchClosed = !state.lab3.switchClosed; renderAll(); });
    return;
  }

  if (state.activeLab === 4) {
    const l4 = state.lab4;
    el.controls.innerHTML = `
      <div class="el-control-group">
        <div class="el-control-label"><span>İşıq Səviyyəsi (LDR)</span></div>
        <div class="el-input-row">
          <input id="ctrl-l4-light" class="el-range" type="range" min="0" max="100" value="${l4.lightLevel}">
          <input id="ctrl-l4-light-num" class="el-num-input el-num-input--compact" type="number" min="0" max="100" value="${l4.lightLevel}" aria-label="İşıq səviyyəsi rəqəmlə">
          <span class="el-input-unit">%</span>
        </div>
      </div>
      <div class="el-control-group">
        <div class="el-control-label"><span>Rele Həddi (≤ %)</span></div>
        <div class="el-input-row">
          <input id="ctrl-l4-thresh" class="el-range" type="range" min="10" max="80" value="${l4.threshold}">
          <input id="ctrl-l4-thresh-num" class="el-num-input el-num-input--compact" type="number" min="10" max="80" value="${l4.threshold}" aria-label="Rele həddi rəqəmlə">
          <span class="el-input-unit">%</span>
        </div>
      </div>
      <div class="el-control-group">
        <button id="ctrl-l4-relay" type="button" class="ps-btn ${l4.relayConnected ? 'ps-btn--primary' : ''} ps-btn--block">${l4.relayConnected ? 'Rele Məntiqini Ayır' : 'Rele Məntiqini Qoş'}</button>
      </div>
    `;
    const l4Range = document.getElementById('ctrl-l4-light');
    const l4Num = document.getElementById('ctrl-l4-light-num');
    const t4Range = document.getElementById('ctrl-l4-thresh');
    const t4Num = document.getElementById('ctrl-l4-thresh-num');
    l4Range?.addEventListener('input', (e) => { state.lab4.lightLevel = Number(e.target.value); if (l4Num) l4Num.value = e.target.value; syncLive(); });
    l4Num?.addEventListener('input', (e) => { const v = Math.max(0, Math.min(100, Number(e.target.value) || 0)); state.lab4.lightLevel = v; if (l4Range) l4Range.value = String(v); syncLive(); });
    t4Range?.addEventListener('input', (e) => { state.lab4.threshold = Number(e.target.value); if (t4Num) t4Num.value = e.target.value; syncLive(); });
    t4Num?.addEventListener('input', (e) => { const v = Math.max(10, Math.min(80, Number(e.target.value) || 10)); state.lab4.threshold = v; if (t4Range) t4Range.value = String(v); syncLive(); });
    document.getElementById('ctrl-l4-relay')?.addEventListener('click', toggleLab4Relay);
    return;
  }

  if (state.activeLab === 5) {
    const l5 = state.lab5;
    el.controls.innerHTML = `
      <div class="el-control-group">
        <div class="el-control-label"><span>PWM Güc (Duty Cycle)</span></div>
        <div class="el-input-row">
          <input id="ctrl-l5-duty" class="el-range" type="range" min="0" max="100" value="${l5.dutyCycle}">
          <input id="ctrl-l5-duty-num" class="el-num-input el-num-input--compact" type="number" min="0" max="100" value="${l5.dutyCycle}" aria-label="PWM faizi rəqəmlə">
          <span class="el-input-unit">%</span>
        </div>
      </div>
      <div class="el-control-group">
        <div class="el-control-label"><span>İstiqamət</span></div>
        <div class="el-resistor-grid">
          <button type="button" class="el-option-btn ${l5.direction === 'forward' ? 'is-selected' : ''}" data-dir="forward"><span>İrəli</span><span class="ps-chip">+</span></button>
          <button type="button" class="el-option-btn ${l5.direction === 'reverse' ? 'is-selected' : ''}" data-dir="reverse"><span>Geri</span><span class="ps-chip">-</span></button>
        </div>
      </div>
      <div class="el-control-group">
        <button id="ctrl-l5-en" type="button" class="ps-btn ${l5.enabled ? 'ps-btn--primary' : ''} ps-btn--block">${l5.enabled ? 'Mühərriki Dayandır' : 'Mühərriki İşə Sal'}</button>
      </div>
    `;
    const dRange = document.getElementById('ctrl-l5-duty');
    const dNum = document.getElementById('ctrl-l5-duty-num');
    dRange?.addEventListener('input', (e) => { state.lab5.dutyCycle = Number(e.target.value); if (dNum) dNum.value = e.target.value; syncLive(); });
    dNum?.addEventListener('input', (e) => { const v = Math.max(0, Math.min(100, Number(e.target.value) || 0)); state.lab5.dutyCycle = v; if (dRange) dRange.value = String(v); syncLive(); });
    el.controls.querySelectorAll('[data-dir]').forEach((b) => b.addEventListener('click', () => { state.lab5.direction = b.dataset.dir; renderAll(); }));
    document.getElementById('ctrl-l5-en')?.addEventListener('click', () => { state.lab5.enabled = !state.lab5.enabled; renderAll(); });
    return;
  }

  // Lab 6
  if (state.activeLab === 6) {
    const l6 = state.lab6;
    el.controls.innerHTML = `
      <div class="el-control-group">
        <div class="el-control-label"><span>Maneə Məsafəsi (HC-SR04)</span></div>
        <div class="el-input-row">
          <input id="ctrl-l6-dist" class="el-range" type="range" min="5" max="150" value="${l6.distanceCm}">
          <input id="ctrl-l6-dist-num" class="el-num-input el-num-input--compact" type="number" min="5" max="150" value="${l6.distanceCm}" aria-label="Maneə məsafəsi rəqəmlə">
          <span class="el-input-unit">sm</span>
        </div>
      </div>
      <div class="el-control-group">
        <div class="el-control-label"><span>Dayanma Həddi (≤ sm)</span></div>
        <div class="el-input-row">
          <input id="ctrl-l6-thresh" class="el-range" type="range" min="15" max="60" value="${l6.thresholdCm}">
          <input id="ctrl-l6-thresh-num" class="el-num-input el-num-input--compact" type="number" min="15" max="60" value="${l6.thresholdCm}" aria-label="Dayanma həddi rəqəmlə">
          <span class="el-input-unit">sm</span>
        </div>
      </div>
    `;
    const distRange = document.getElementById('ctrl-l6-dist');
    const distNum = document.getElementById('ctrl-l6-dist-num');
    const thRange = document.getElementById('ctrl-l6-thresh');
    const thNum = document.getElementById('ctrl-l6-thresh-num');
    distRange?.addEventListener('input', (e) => { state.lab6.distanceCm = Number(e.target.value); if (distNum) distNum.value = e.target.value; syncLive(); });
    distNum?.addEventListener('input', (e) => { const v = Math.max(5, Math.min(150, Number(e.target.value) || 5)); state.lab6.distanceCm = v; if (distRange) distRange.value = String(v); syncLive(); });
    thRange?.addEventListener('input', (e) => { state.lab6.thresholdCm = Number(e.target.value); if (thNum) thNum.value = e.target.value; syncLive(); });
    thNum?.addEventListener('input', (e) => { const v = Math.max(15, Math.min(60, Number(e.target.value) || 15)); state.lab6.thresholdCm = v; if (thRange) thRange.value = String(v); syncLive(); });
    return;
  }

  // Lab 7: RC Capacitor
  if (state.activeLab === 7) {
    const l7 = state.lab7;
    el.controls.innerHTML = `
      <div class="el-control-group">
        <div class="el-control-label"><span>Müqavimət R (Ω)</span></div>
        <div class="el-input-row">
          <input id="ctrl-l7-r" class="el-num-input" type="number" min="100" max="100000" step="100" value="${l7.rOhm}">
          <span class="el-input-unit">Ω</span>
        </div>
      </div>
      <div class="el-control-group">
        <div class="el-control-label"><span>Kondensator Tutumu C (µF)</span></div>
        <div class="el-input-row">
          <input id="ctrl-l7-c" class="el-num-input" type="number" min="10" max="10000" step="100" value="${l7.cUf}">
          <span class="el-input-unit">µF</span>
        </div>
      </div>
      <div class="el-control-group">
        <div class="el-resistor-grid">
          <button type="button" class="el-option-btn ${l7.mode === 'charge' ? 'is-selected' : ''}" data-rc="charge"><span>Şarj Et</span><span class="ps-chip">+9V</span></button>
          <button type="button" class="el-option-btn ${l7.mode === 'discharge' ? 'is-selected' : ''}" data-rc="discharge"><span>Boşalt</span><span class="ps-chip">LED</span></button>
        </div>
      </div>
    `;
    document.getElementById('ctrl-l7-r')?.addEventListener('input', (e) => { state.lab7.rOhm = Math.max(100, Number(e.target.value) || 100); syncLive(); });
    document.getElementById('ctrl-l7-c')?.addEventListener('input', (e) => { state.lab7.cUf = Math.max(10, Number(e.target.value) || 10); syncLive(); });
    el.controls.querySelectorAll('[data-rc]').forEach((b) => b.addEventListener('click', () => { state.lab7.mode = b.dataset.rc; renderAll(); }));
    return;
  }

  // Lab 8: Servo 0-180
  if (state.activeLab === 8) {
    const l8 = state.lab8;
    el.controls.innerHTML = `
      <div class="el-control-group">
        <div class="el-control-label"><span>Servo Bucağı (0°–180°)</span></div>
        <div class="el-input-row">
          <input id="ctrl-l8-ang" class="el-range" type="range" min="0" max="180" value="${l8.angle}">
          <input id="ctrl-l8-ang-num" class="el-num-input el-num-input--compact" type="number" min="0" max="180" value="${l8.angle}">
          <span class="el-input-unit">°</span>
        </div>
      </div>
      <div class="el-control-group">
        <div class="el-resistor-grid">
          <button type="button" class="el-option-btn ${l8.angle === 0 ? 'is-selected' : ''}" data-ang="0"><span>0°</span><span class="ps-chip">0.5ms</span></button>
          <button type="button" class="el-option-btn ${l8.angle === 90 ? 'is-selected' : ''}" data-ang="90"><span>90°</span><span class="ps-chip">1.5ms</span></button>
          <button type="button" class="el-option-btn ${l8.angle === 180 ? 'is-selected' : ''}" data-ang="180"><span>180°</span><span class="ps-chip">2.5ms</span></button>
        </div>
      </div>
    `;
    const aRange = document.getElementById('ctrl-l8-ang');
    const aNum = document.getElementById('ctrl-l8-ang-num');
    aRange?.addEventListener('input', (e) => { state.lab8.angle = Number(e.target.value); if (aNum) aNum.value = e.target.value; syncLive(); });
    aNum?.addEventListener('input', (e) => { const v = Math.max(0, Math.min(180, Number(e.target.value) || 0)); state.lab8.angle = v; if (aRange) aRange.value = String(v); syncLive(); });
    el.controls.querySelectorAll('[data-ang]').forEach((b) => b.addEventListener('click', () => { state.lab8.angle = Number(b.dataset.ang); renderAll(); }));
    return;
  }

  // Lab 9: Energetika Avtomat Qoruyucu
  if (state.activeLab === 9) {
    const l9 = state.lab9;
    el.controls.innerHTML = `
      <div class="el-control-group">
        <div class="el-control-label"><span>Yük Cərəyanı (A)</span></div>
        <div class="el-input-row">
          <input id="ctrl-l9-load" class="el-range" type="range" min="1" max="30" value="${l9.loadAmps}">
          <input id="ctrl-l9-load-num" class="el-num-input el-num-input--compact" type="number" min="1" max="30" value="${l9.loadAmps}">
          <span class="el-input-unit">A</span>
        </div>
      </div>
      <div class="el-control-group">
        <div class="el-control-label"><span>Avtomat Həddi (A)</span></div>
        <div class="el-resistor-grid">
          ${[10, 16, 25].map((lim) => `<button type="button" class="el-option-btn ${l9.limitAmps === lim ? 'is-selected' : ''}" data-lim="${lim}"><span class="ps-mono">${lim} A</span></button>`).join('')}
        </div>
      </div>
      ${l9.tripped ? '<div class="el-control-group"><button id="ctrl-l9-reset" type="button" class="ps-btn ps-btn--danger ps-btn--block">Avtomatı Bərpa Et</button></div>' : ''}
    `;
    const r9 = document.getElementById('ctrl-l9-load');
    const n9 = document.getElementById('ctrl-l9-load-num');
    r9?.addEventListener('input', (e) => { state.lab9.loadAmps = Number(e.target.value); if (n9) n9.value = e.target.value; syncLive(); });
    n9?.addEventListener('input', (e) => { const v = Math.max(1, Math.min(30, Number(e.target.value) || 1)); state.lab9.loadAmps = v; if (r9) r9.value = String(v); syncLive(); });
    el.controls.querySelectorAll('[data-lim]').forEach((b) => b.addEventListener('click', () => { state.lab9.limitAmps = Number(b.dataset.lim); renderAll(); }));
    document.getElementById('ctrl-l9-reset')?.addEventListener('click', () => { state.lab9.loadAmps = Math.min(state.lab9.loadAmps, state.lab9.limitAmps); state.lab9.tripped = false; renderAll(); });
    return;
  }

  // Lab 10: Logic Gates AND/OR
  const l10 = state.lab10;
  el.controls.innerHTML = `
    <div class="el-control-group">
      <div class="el-control-label"><span>Məntiq Qapısı</span></div>
      <div class="el-resistor-grid">
        <button type="button" class="el-option-btn ${l10.gate === 'AND' ? 'is-selected' : ''}" data-gate="AND"><span>AND (Və)</span></button>
        <button type="button" class="el-option-btn ${l10.gate === 'OR' ? 'is-selected' : ''}" data-gate="OR"><span>OR (Və ya)</span></button>
      </div>
    </div>
    <div class="el-control-group">
      <div class="el-resistor-grid">
        <button id="ctrl-l10-a" type="button" class="ps-btn ${l10.inA ? 'ps-btn--primary' : ''}">Giriş A: ${l10.inA ? '1' : '0'}</button>
        <button id="ctrl-l10-b" type="button" class="ps-btn ${l10.inB ? 'ps-btn--primary' : ''}">Giriş B: ${l10.inB ? '1' : '0'}</button>
      </div>
    </div>
  `;
  el.controls.querySelectorAll('[data-gate]').forEach((b) => b.addEventListener('click', () => { state.lab10.gate = b.dataset.gate; renderAll(); }));
  document.getElementById('ctrl-l10-a')?.addEventListener('click', () => { state.lab10.inA = !state.lab10.inA; renderAll(); });
  document.getElementById('ctrl-l10-b')?.addEventListener('click', () => { state.lab10.inB = !state.lab10.inB; renderAll(); });
}

/* ==========================================================================
   Actions & Verification
   ========================================================================== */
function checkLab1Burn() {
  if (state.lab1.switchClosed && !state.lab1.ledBurned && state.lab1.resistor <= 100) {
    state.lab1.ledBurned = true;
    state.scores.safety = Math.max(35, state.scores.safety - 12);
    el.stageWrap.classList.remove('is-danger-flash');
    void el.stageWrap.offsetWidth;
    el.stageWrap.classList.add('is-danger-flash');
  }
}

function toggleLab1Switch() { state.lab1.switchClosed = !state.lab1.switchClosed; checkLab1Burn(); renderAll(); }
function replaceLab1Led() { state.lab1.ledBurned = false; state.lab1.switchClosed = false; renderAll(); }
function fixLab2Wire() { state.lab2.wireBroken = false; renderAll(); }
function fixLab2Resistor() { state.lab2.resistorValue = 330; renderAll(); }
function fixLab2Led() { state.lab2.ledReversed = false; renderAll(); }
function toggleLab4Relay() { state.lab4.relayConnected = !state.lab4.relayConnected; renderAll(); }

function verifyCurrentLab() {
  const lab = state.activeLab;
  const sim = getSim();
  let passed = false;

  if (lab === 1) passed = state.lab1.switchClosed && !state.lab1.ledBurned && sim.safety === 'safe';
  else if (lab === 2) passed = state.lab2.switchClosed && sim.allFixed;
  else if (lab === 3) passed = state.lab3.switchClosed;
  else if (lab === 4) passed = sim.triggered && state.lab4.threshold >= 20 && state.lab4.threshold <= 60;
  else if (lab === 5) passed = state.lab5.enabled && state.lab5.dutyCycle >= 20;
  else if (lab === 6) passed = state.lab6.testedStop;
  else if (lab === 7) passed = state.lab7.testedCharge && state.lab7.testedDischarge;
  else if (lab === 8) passed = state.lab8.testedMin && state.lab8.testedMax;
  else if (lab === 9) passed = state.lab9.testedTrip && !state.lab9.tripped;
  else passed = state.lab10.testedAnd && state.lab10.testedOr;

  if (!passed) {
    setFeedback('warning', 'Təsdiq tamamlanmadı', 'Tapşırıqdakı şərti tam icra edib yenidən yoxlayın.');
    return;
  }

  if (!state.completedLabs[lab]) {
    state.completedLabs[lab] = true;
    state.xp += 150;
  } else {
    state.xp += 25;
  }

  state.scores.assembly = Math.min(100, state.scores.assembly + 6);
  state.scores.physics = Math.min(100, state.scores.physics + 6);
  if (lab === 2) state.scores.diagnostics = Math.min(100, state.scores.diagnostics + 18);

  saveState();
  renderAll();
  openCertificateModal();
}

/* ==========================================================================
   Certificate Modal
   ========================================================================== */
function openCertificateModal() {
  const { assembly, diagnostics, safety, physics } = state.scores;
  const avg = Math.round((assembly + diagnostics + safety + physics) / 4);
  const doneCount = Object.values(state.completedLabs).filter(Boolean).length;

  el.certHeadline.textContent = `Elektrik və Robotika üzrə Təsdiqlənmiş Məzun — ${avg}%`;
  el.certId.textContent = `ID: ${state.attemptId} • Tamamlanan: ${doneCount}/10`;
  el.certStatus.textContent = doneCount === 10 ? 'Tam Sertifikatlaşdırılıb' : 'İlkin Bacarıq Hesabatı';

  el.skillBars.innerHTML = [
    { label: 'Dövrə yığımı', val: assembly },
    { label: 'Diaqnostika', val: diagnostics },
    { label: 'Təhlükəsizlik', val: safety },
    { label: 'Fizika hesablamaları', val: physics }
  ]
    .map(
      (item) => `
    <div class="el-skill-row">
      <div class="el-skill-row__head"><span>${item.label}</span><strong class="ps-mono">${item.val}%</strong></div>
      <div class="ps-progress"><div class="ps-progress__bar" style="--value: ${(item.val / 100).toFixed(2)}"></div></div>
    </div>`
    )
    .join('');

  renderRadarChart([assembly, diagnostics, safety, physics]);
  renderGapAnalysis({ assembly, diagnostics, safety, physics }, doneCount);
  renderQrSvg(`${state.attemptId}|SCORE:${avg}|LABS:${doneCount}`);
  el.certModal.hidden = false;
}

function renderRadarChart(vals) {
  const cx = 130, cy = 120, maxR = 76;
  const labels = ['Dövrə yığımı', 'Diaqnostika', 'Təhlükəsizlik', 'Fizika'];
  const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];

  const gridPolys = [0.25, 0.5, 0.75, 1].map((s) => `<polygon points="${angles.map((a) => `${(cx + Math.cos(a) * maxR * s).toFixed(1)},${(cy + Math.sin(a) * maxR * s).toFixed(1)}`).join(' ')}" fill="none" stroke="rgba(148,163,184,0.18)"/>`).join('');
  const axes = angles.map((a) => `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(a) * maxR).toFixed(1)}" y2="${(cy + Math.sin(a) * maxR).toFixed(1)}" stroke="rgba(148,163,184,0.18)"/>`).join('');
  const dataPts = vals.map((v, i) => `${(cx + Math.cos(angles[i]) * (v / 100) * maxR).toFixed(1)},${(cy + Math.sin(angles[i]) * (v / 100) * maxR).toFixed(1)}`).join(' ');
  const labelNodes = labels.map((txt, i) => `<text x="${(cx + Math.cos(angles[i]) * (maxR + 22)).toFixed(1)}" y="${(cy + Math.sin(angles[i]) * (maxR + 18) + 4).toFixed(1)}" text-anchor="middle" fill="#AEB8C8" font-family="Inter" font-size="11">${txt}</text>`).join('');

  el.radarSvg.innerHTML = `${gridPolys}${axes}<polygon points="${dataPts}" fill="rgba(245,158,11,0.24)" stroke="#F59E0B" stroke-width="2.2"/>${labelNodes}`;
}

function renderGapAnalysis(scores, doneCount) {
  const tips = [];
  if (doneCount < 10) tips.push(`Tam sertifikat üçün qalan ${10 - doneCount} laboratoriyanı da tamamlayın.`);
  if (scores.safety < 80) tips.push('Təhlükəsizlik: Açarı qapamadan əvvəl müqaviməti hesablayın.');
  if (scores.diagnostics < 80) tips.push('Diaqnostika: Zədəli dövrədə TP1–TP4 nöqtələrini ardıcıl yoxlayın.');
  if (tips.length === 0) tips.push('Əla nəticə! Bütün Elektronika və Robotika laboratoriyalarını uğurla tamamladınız.');
  el.gapList.innerHTML = tips.map((t) => `<li>${t}</li>`).join('');
}

function renderQrSvg(seed) {
  const size = 15;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) { hash ^= seed.charCodeAt(i); hash = Math.imul(hash, 16777619); }
  let cells = '';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const isCorner = (x < 4 && y < 4) || (x >= size - 4 && y < 4) || (x < 4 && y >= size - 4);
      if (isCorner || (((hash >>> ((x * 7 + y * 13) % 24)) ^ (x * y)) & 1)) cells += `<rect x="${x}" y="${y}" width="1" height="1" fill="#0A0E14"/>`;
    }
  }
  el.certQr.innerHTML = `<svg viewBox="0 0 ${size} ${size}" width="100%" height="100%" shape-rendering="crispEdges">${cells}</svg>`;
}

/* ==========================================================================
   Master Render
   ========================================================================== */
function setFeedback(type, title, text) {
  el.feedback.className = `ps-feedback ps-feedback--${type}`;
  el.fbTitle.textContent = title;
  el.fbText.textContent = text;
}

function getLabTasks(sim) {
  if (state.activeLab === 1) {
    return [
      { text: 'Qoruyucu müqaviməti 330Ω və ya 1kΩ seçin', done: state.lab1.resistor >= 330 },
      { text: '3D açarı qapayın (ON)', done: state.lab1.switchClosed },
      { text: 'LED-i yanmadan təhlükəsiz işə salın', done: state.lab1.switchClosed && !state.lab1.ledBurned && sim.safety === 'safe' }
    ];
  }
  if (state.activeLab === 2) {
    const probedCount = Object.values(state.lab2.probedPoints).filter(Boolean).length;
    return [
      { text: 'Ən azı 2 test nöqtəsini (TP1–TP4) ölçün', done: probedCount >= 2 },
      { text: 'Qırılmış naqili və 10Ω rezistoru düzəldin', done: !state.lab2.wireBroken && state.lab2.resistorValue === 330 },
      { text: 'Tərs LED-in qütblərini çevirin', done: !state.lab2.ledReversed }
    ];
  }
  if (state.activeLab === 3) {
    return [
      { text: 'Açarı qapayın (ON)', done: state.lab3.switchClosed },
      { text: 'Ardıcıl (Series) rejimi test edin', done: state.lab3.testedSeries },
      { text: 'Paralel (Parallel) rejimi test edin', done: state.lab3.testedParallel }
    ];
  }
  if (state.activeLab === 4) {
    return [
      { text: 'Rele / Mühərrik məntiqini qoşun', done: state.lab4.relayConnected },
      { text: 'Həddi 20%–60% aralığında tənzimləyin', done: state.lab4.threshold >= 20 && state.lab4.threshold <= 60 },
      { text: 'İşığı həddən aşağı salıb fənəri yandırın', done: Boolean(sim.triggered) }
    ];
  }
  if (state.activeLab === 5) {
    return [
      { text: 'Mühərriki işə salın və PWM ≥ 25% edin', done: state.lab5.enabled && state.lab5.dutyCycle >= 25 },
      { text: 'İrəli istiqamətini test edin', done: state.lab5.testedForward },
      { text: 'Geri istiqamətini test edin', done: state.lab5.testedReverse }
    ];
  }
  if (state.activeLab === 6) {
    return [
      { text: 'Dayanma həddini 20–50 sm aralığında qoyun', done: state.lab6.thresholdCm >= 20 && state.lab6.thresholdCm <= 50 },
      { text: 'Maneəni yaxınlaşdırıb robotu dayandırın', done: state.lab6.testedStop },
      { text: 'Maneəni uzaqlaşdırıb yolu açın', done: state.lab6.testedClear }
    ];
  }
  if (state.activeLab === 7) {
    return [
      { text: 'R və C dəyərlərini təyin edin', done: state.lab7.rOhm >= 100 && state.lab7.cUf >= 10 },
      { text: 'Şarj (yüklənmə) rejimini yoxlayın', done: state.lab7.testedCharge },
      { text: 'Boşalma rejimini test edin', done: state.lab7.testedDischarge }
    ];
  }
  if (state.activeLab === 8) {
    return [
      { text: 'Servo bucağını 0°–15° aralığına gətirin', done: state.lab8.testedMin },
      { text: 'Servo bucağını 165°–180° aralığına gətirin', done: state.lab8.testedMax },
      { text: 'Orta mövqeni (90°) müşahidə edin', done: true }
    ];
  }
  if (state.activeLab === 9) {
    return [
      { text: 'Yükü 16A-dən yuxarı qaldırıb avtomatı atdırın', done: state.lab9.testedTrip },
      { text: 'Yükü azaldıb avtomatı bərpa edin', done: state.lab9.testedTrip && !state.lab9.tripped },
      { text: 'Şəbəkəni təhlükəsiz rejimdə saxlayın', done: !state.lab9.tripped }
    ];
  }
  return [
    { text: 'AND qapısında A=1, B=1 edib çıxış alın', done: state.lab10.testedAnd },
    { text: 'OR qapısında çıxış alın', done: state.lab10.testedOr },
    { text: 'Hər iki məntiq qapısını sınayın', done: state.lab10.testedAnd && state.lab10.testedOr }
  ];
}

function renderTasks(sim) {
  if (!el.tasksList || !el.tasksProgress) return;
  const tasks = getLabTasks(sim);
  const doneCount = tasks.filter((t) => t.done).length;
  el.tasksProgress.textContent = `${doneCount} / ${tasks.length}`;
  el.tasksProgress.className = `ps-chip ${doneCount === tasks.length ? 'ps-chip--success' : 'ps-chip--accent'}`;

  el.tasksList.innerHTML = tasks
    .map(
      (t) => `
    <li class="el-task-item ${t.done ? 'is-done' : ''}">
      <span class="el-task-check" aria-hidden="true">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
      </span>
      <span>${t.text}</span>
    </li>`
    )
    .join('');
}

function renderOscilloscope(sim) {
  if (!el.scopeCanvas) return;
  const ctx = el.scopeCanvas.getContext('2d');
  const w = el.scopeCanvas.clientWidth || 500;
  const h = 72;
  if (el.scopeCanvas.width !== w) el.scopeCanvas.width = w;
  ctx.clearRect(0, 0, w, h);

  // Subtle center grid line
  ctx.strokeStyle = 'rgba(148,163,184,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();

  ctx.strokeStyle = sim.safety === 'danger' ? '#EF4444' : '#F59E0B';
  ctx.lineWidth = 2;
  ctx.beginPath();

  if (state.activeLab === 5 || state.activeLab === 8) {
    const duty = state.activeLab === 5 ? (state.lab5.enabled ? state.lab5.dutyCycle / 100 : 0) : (sim.pulseMs / 2.5) * 0.25;
    el.scopeLabel.textContent = state.activeLab === 5 ? `PWM ${state.lab5.dutyCycle}%` : `Servo ${sim.pulseMs.toFixed(2)} ms`;
    const cycles = 4;
    const period = w / cycles;
    for (let i = 0; i < cycles; i++) {
      const x0 = i * period;
      const xHigh = x0 + period * duty;
      const yLow = h - 14;
      const yHigh = 14;
      if (i === 0) ctx.moveTo(x0, duty > 0 ? yHigh : yLow);
      if (duty > 0) {
        ctx.lineTo(xHigh, yHigh);
        ctx.lineTo(xHigh, yLow);
      }
      ctx.lineTo(x0 + period, yLow);
      if (i < cycles - 1 && duty > 0) ctx.lineTo(x0 + period, yHigh);
    }
  } else if (state.activeLab === 7) {
    el.scopeLabel.textContent = sim.isCharge ? 'RC Şarj Əyrisi' : 'RC Boşalma Əyrisi';
    for (let x = 0; x <= w; x += 4) {
      const t = (x / w) * 4.5;
      const norm = sim.isCharge ? 1 - Math.exp(-t) : Math.exp(-t);
      const y = h - 12 - norm * (h - 24);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  } else {
    const level = Math.min(1, sim.voltage / 9.0);
    el.scopeLabel.textContent = `DC ${sim.voltage.toFixed(2)}V`;
    const y = h - 14 - level * (h - 28);
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
}

function syncLive() {
  const meta = LAB_META[state.activeLab];
  const sim = getSim();
  const doneCount = Object.values(state.completedLabs).filter(Boolean).length;

  el.xp.textContent = String(state.xp);
  el.completed.textContent = `${doneCount} / 10`;
  el.safetyInd.className = `el-safety-indicator is-${sim.safety}`;
  el.safetyText.textContent = sim.safetyLabel;

  el.labTabs.forEach((tab) => {
    const id = Number(tab.dataset.lab);
    const cat = tab.dataset.cat;
    tab.hidden = state.activeFilter !== 'all' && state.activeFilter !== cat;
    const active = id === state.activeLab;
    const done = state.completedLabs[id];
    tab.classList.toggle('is-active', active);
    tab.classList.toggle('is-completed', done);
    tab.setAttribute('aria-pressed', String(active));

    const badge = document.getElementById(`el-badge-lab-${id}`);
    if (badge) {
      badge.className = done ? 'el-lab-tab__badge ps-chip ps-chip--success' : active ? 'el-lab-tab__badge ps-chip ps-chip--accent' : 'el-lab-tab__badge ps-chip';
      badge.textContent = done ? 'Tamamlandı' : active ? 'Aktiv' : 'Hazır';
    }
  });

  el.contextGoal.textContent = meta.goal;
  el.contextDesc.textContent = meta.desc;
  el.stageHint.textContent = meta.hint;
  el.meterModeChip.textContent = meta.mode;
  el.circuitChip.className = sim.chipClass;
  el.circuitChip.textContent = sim.chipText;

  el.mVoltage.textContent = `${sim.voltage.toFixed(2)} V`;
  el.mCurrent.textContent = `${sim.currentMa.toFixed(1)} mA`;
  el.mCurrent.className = `el-meter-cell__val ${sim.safety === 'danger' ? 'is-danger' : sim.currentMa > 0 ? 'is-success' : ''}`;
  el.mResistance.textContent = sim.resistance >= 1000 ? `${(sim.resistance / 1000).toFixed(2)} kΩ` : `${sim.resistance} Ω`;
  el.mPower.textContent = `${sim.powerMw.toFixed(1)} mW`;

  build3DScene(sim);
  renderTasks(sim);
  renderOscilloscope(sim);
  renderFullscreenHud(sim);
  setFeedback(sim.fbType, sim.fbTitle, sim.fbText);
}

function renderFullscreenHud(sim) {
  if (!el.stageWrap.classList.contains('is-maximized')) return;
  el.fsTitle.textContent = `Lab 0${state.activeLab} • ${LAB_META[state.activeLab].mode}`;
  el.fsChip.className = sim.chipClass;
  el.fsChip.textContent = sim.chipText;
  el.fsSafety.className = `el-safety-indicator is-${sim.safety}`;
  el.fsSafetyText.textContent = sim.safetyLabel;

  const rText = sim.resistance >= 1000 ? `${(sim.resistance / 1000).toFixed(2)} kΩ` : `${sim.resistance} Ω`;
  el.fsMeter.innerHTML = `
    <div class="el-fs-meter-item"><span>Gərginlik</span><strong style="color:var(--ps-accent)">${sim.voltage.toFixed(2)} V</strong></div>
    <div class="el-fs-meter-item"><span>Cərəyan</span><strong>${sim.currentMa.toFixed(1)} mA</strong></div>
    <div class="el-fs-meter-item"><span>Müqavimət</span><strong>${rText}</strong></div>
    <div class="el-fs-meter-item"><span>Güc</span><strong>${sim.powerMw.toFixed(1)} mW</strong></div>
  `;

  let ctrlHtml = '';
  if (state.activeLab === 1) {
    ctrlHtml = `
      <input id="fs-l1-res" class="el-num-input el-num-input--compact" type="number" min="0" max="100000" value="${state.lab1.resistor}" title="Müqavimət (Ω)">
      <span class="el-input-unit">Ω</span>
      <button id="fs-l1-sw" type="button" class="ps-btn ps-btn--sm ${state.lab1.switchClosed ? 'ps-btn--primary' : ''}">${state.lab1.switchClosed ? 'Açar: ON' : 'Açar: OFF'}</button>
      ${state.lab1.ledBurned ? '<button id="fs-l1-rep" type="button" class="ps-btn ps-btn--danger ps-btn--sm">LED Dəyiş</button>' : ''}
    `;
  } else if (state.activeLab === 2) {
    ctrlHtml = `
      ${['TP1', 'TP2', 'TP3', 'TP4'].map((tp) => `<button type="button" class="ps-btn ps-btn--sm ${state.lab2.activeProbe === tp ? 'ps-btn--primary' : ''}" data-fstp="${tp}">${tp}</button>`).join('')}
      ${state.lab2.wireBroken ? '<button id="fs-l2-wire" type="button" class="ps-btn ps-btn--danger ps-btn--sm">Naqili düzəlt</button>' : ''}
      ${state.lab2.resistorValue !== 330 ? '<button id="fs-l2-res" type="button" class="ps-btn ps-btn--danger ps-btn--sm">330Ω et</button>' : ''}
      ${state.lab2.ledReversed ? '<button id="fs-l2-led" type="button" class="ps-btn ps-btn--danger ps-btn--sm">LED çevir</button>' : ''}
    `;
  } else if (state.activeLab === 3) {
    ctrlHtml = `
      <button id="fs-l3-ser" type="button" class="ps-btn ps-btn--sm ${state.lab3.mode === 'series' ? 'ps-btn--primary' : ''}">Ardıcıl</button>
      <button id="fs-l3-par" type="button" class="ps-btn ps-btn--sm ${state.lab3.mode === 'parallel' ? 'ps-btn--primary' : ''}">Paralel</button>
      <button id="fs-l3-sw" type="button" class="ps-btn ps-btn--sm ${state.lab3.switchClosed ? 'ps-btn--primary' : ''}">${state.lab3.switchClosed ? 'ON' : 'OFF'}</button>
    `;
  } else if (state.activeLab === 4) {
    ctrlHtml = `
      <span class="el-input-unit">İşıq: ${state.lab4.lightLevel}%</span>
      <input id="fs-l4-light" class="el-range" style="width:120px" type="range" min="0" max="100" value="${state.lab4.lightLevel}">
      <button id="fs-l4-rel" type="button" class="ps-btn ps-btn--sm ${state.lab4.relayConnected ? 'ps-btn--primary' : ''}">${state.lab4.relayConnected ? 'Rele: ON' : 'Rele: OFF'}</button>
    `;
  } else if (state.activeLab === 5) {
    ctrlHtml = `
      <span class="el-input-unit">PWM: ${state.lab5.dutyCycle}%</span>
      <input id="fs-l5-duty" class="el-range" style="width:110px" type="range" min="0" max="100" value="${state.lab5.dutyCycle}">
      <button id="fs-l5-dir" type="button" class="ps-btn ps-btn--sm">${state.lab5.direction === 'forward' ? 'İrəli' : 'Geri'}</button>
      <button id="fs-l5-en" type="button" class="ps-btn ps-btn--sm ${state.lab5.enabled ? 'ps-btn--primary' : ''}">${state.lab5.enabled ? 'Dayandır' : 'İşə Sal'}</button>
    `;
  } else if (state.activeLab === 6) {
    ctrlHtml = `
      <span class="el-input-unit">Məsafə: ${state.lab6.distanceCm} sm</span>
      <input id="fs-l6-dist" class="el-range" style="width:140px" type="range" min="5" max="150" value="${state.lab6.distanceCm}">
    `;
  } else if (state.activeLab === 7) {
    ctrlHtml = `
      <button id="fs-l7-ch" type="button" class="ps-btn ps-btn--sm ${state.lab7.mode === 'charge' ? 'ps-btn--primary' : ''}">Şarj</button>
      <button id="fs-l7-dis" type="button" class="ps-btn ps-btn--sm ${state.lab7.mode === 'discharge' ? 'ps-btn--primary' : ''}">Boşalt</button>
    `;
  } else if (state.activeLab === 8) {
    ctrlHtml = `
      <span class="el-input-unit">Bucaq: ${state.lab8.angle}°</span>
      <input id="fs-l8-ang" class="el-range" style="width:140px" type="range" min="0" max="180" value="${state.lab8.angle}">
    `;
  } else if (state.activeLab === 9) {
    ctrlHtml = `
      <span class="el-input-unit">Yük: ${state.lab9.loadAmps}A</span>
      <input id="fs-l9-load" class="el-range" style="width:130px" type="range" min="1" max="30" value="${state.lab9.loadAmps}">
      ${state.lab9.tripped ? '<button id="fs-l9-rst" type="button" class="ps-btn ps-btn--danger ps-btn--sm">Avtomatı Bərpa Et</button>' : ''}
    `;
  } else {
    ctrlHtml = `
      <button id="fs-l10-g" type="button" class="ps-btn ps-btn--sm">${state.lab10.gate}</button>
      <button id="fs-l10-a" type="button" class="ps-btn ps-btn--sm ${state.lab10.inA ? 'ps-btn--primary' : ''}">A: ${state.lab10.inA ? 1 : 0}</button>
      <button id="fs-l10-b" type="button" class="ps-btn ps-btn--sm ${state.lab10.inB ? 'ps-btn--primary' : ''}">B: ${state.lab10.inB ? 1 : 0}</button>
    `;
  }

  el.fsControls.innerHTML = `${ctrlHtml}<button id="fs-verify-btn" type="button" class="ps-btn ps-btn--primary ps-btn--sm">Yoxla və Təsdiqlə</button>`;

  document.getElementById('fs-verify-btn')?.addEventListener('click', () => { toggleFullscreen(false); verifyCurrentLab(); });
  document.getElementById('fs-l1-res')?.addEventListener('input', (e) => { state.lab1.resistor = Math.max(0, Number(e.target.value) || 0); checkLab1Burn(); syncLive(); renderControls(); });
  document.getElementById('fs-l1-sw')?.addEventListener('click', toggleLab1Switch);
  document.getElementById('fs-l1-rep')?.addEventListener('click', replaceLab1Led);
  el.fsControls.querySelectorAll('[data-fstp]').forEach((b) => b.addEventListener('click', () => { state.lab2.activeProbe = b.dataset.fstp; state.lab2.probedPoints[b.dataset.fstp] = true; renderAll(); }));
  document.getElementById('fs-l2-wire')?.addEventListener('click', fixLab2Wire);
  document.getElementById('fs-l2-res')?.addEventListener('click', fixLab2Resistor);
  document.getElementById('fs-l2-led')?.addEventListener('click', fixLab2Led);
  document.getElementById('fs-l3-ser')?.addEventListener('click', () => { state.lab3.mode = 'series'; renderAll(); });
  document.getElementById('fs-l3-par')?.addEventListener('click', () => { state.lab3.mode = 'parallel'; renderAll(); });
  document.getElementById('fs-l3-sw')?.addEventListener('click', () => { state.lab3.switchClosed = !state.lab3.switchClosed; renderAll(); });
  document.getElementById('fs-l4-light')?.addEventListener('input', (e) => { state.lab4.lightLevel = Number(e.target.value); syncLive(); renderControls(); });
  document.getElementById('fs-l4-rel')?.addEventListener('click', toggleLab4Relay);
  document.getElementById('fs-l5-duty')?.addEventListener('input', (e) => { state.lab5.dutyCycle = Number(e.target.value); syncLive(); renderControls(); });
  document.getElementById('fs-l5-dir')?.addEventListener('click', () => { state.lab5.direction = state.lab5.direction === 'forward' ? 'reverse' : 'forward'; renderAll(); });
  document.getElementById('fs-l5-en')?.addEventListener('click', () => { state.lab5.enabled = !state.lab5.enabled; renderAll(); });
  document.getElementById('fs-l6-dist')?.addEventListener('input', (e) => { state.lab6.distanceCm = Number(e.target.value); syncLive(); renderControls(); });
  document.getElementById('fs-l7-ch')?.addEventListener('click', () => { state.lab7.mode = 'charge'; renderAll(); });
  document.getElementById('fs-l7-dis')?.addEventListener('click', () => { state.lab7.mode = 'discharge'; renderAll(); });
  document.getElementById('fs-l8-ang')?.addEventListener('input', (e) => { state.lab8.angle = Number(e.target.value); syncLive(); renderControls(); });
  document.getElementById('fs-l9-load')?.addEventListener('input', (e) => { state.lab9.loadAmps = Number(e.target.value); syncLive(); renderControls(); });
  document.getElementById('fs-l9-rst')?.addEventListener('click', () => { state.lab9.loadAmps = Math.min(state.lab9.loadAmps, state.lab9.limitAmps); state.lab9.tripped = false; renderAll(); });
  document.getElementById('fs-l10-g')?.addEventListener('click', () => { state.lab10.gate = state.lab10.gate === 'AND' ? 'OR' : 'AND'; renderAll(); });
  document.getElementById('fs-l10-a')?.addEventListener('click', () => { state.lab10.inA = !state.lab10.inA; renderAll(); });
  document.getElementById('fs-l10-b')?.addEventListener('click', () => { state.lab10.inB = !state.lab10.inB; renderAll(); });
}

function renderAll() {
  syncLive();
  renderControls();
}

/* ==========================================================================
   Events & Init
   ========================================================================== */
el.filterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.activeFilter = btn.dataset.filter;
    el.filterBtns.forEach((b) => {
      b.classList.toggle('is-active', b === btn);
      b.setAttribute('aria-selected', String(b === btn));
    });
    renderAll();
  });
});

el.labTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    state.activeLab = Number(tab.dataset.lab);
    renderAll();
  });
});

function toggleFullscreen(force) {
  const next = typeof force === 'boolean' ? force : !el.stageWrap.classList.contains('is-maximized');
  el.stageWrap.classList.toggle('is-maximized', next);
  el.fsHud.hidden = !next;
  document.body.style.overflow = next ? 'hidden' : '';
  if (next) renderFullscreenHud(getSim());
}

el.fullscreenBtn?.addEventListener('click', () => toggleFullscreen(true));
el.fsExitBtn?.addEventListener('click', () => toggleFullscreen(false));
el.fsIsoBtn?.addEventListener('click', () => { scene3D.camera?.position.set(0, 7.6, 9.4); scene3D.controls?.target.set(0, 0.3, 0); });
el.fsTopBtn?.addEventListener('click', () => { scene3D.camera?.position.set(0, 11.5, 0.4); scene3D.controls?.target.set(0, 0.3, 0); });

el.camIsoBtn.addEventListener('click', () => { scene3D.camera?.position.set(0, 7.6, 9.4); scene3D.controls?.target.set(0, 0.3, 0); });
el.camTopBtn.addEventListener('click', () => { scene3D.camera?.position.set(0, 11.5, 0.4); scene3D.controls?.target.set(0, 0.3, 0); });

function initLobbyDemos3D() {
  const configs = [
    { id: 'demo-3d-1', type: 'ohm' },
    { id: 'demo-3d-2', type: 'diag' },
    { id: 'demo-3d-3', type: 'servo' },
    { id: 'demo-3d-4', type: 'sandbox' }
  ];

  configs.forEach((cfg) => {
    const canvas = document.getElementById(cfg.id);
    if (!canvas) return;
    try {
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(280, 132, false);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, 280 / 132, 0.1, 50);
      camera.position.set(0, 3.2, 4.6);
      camera.lookAt(0, 0.3, 0);

      scene.add(new THREE.AmbientLight(0xdbeafe, 0.85));
      const dl = new THREE.DirectionalLight(0xffffff, 1.2);
      dl.position.set(4, 7, 5);
      scene.add(dl);

      const root = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 0.18, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x172030, roughness: 0.6 })
      );
      root.add(base);

      let animPart = null;
      if (cfg.type === 'ohm') {
        root.add(createBattery3D(-1.2, 0));
        root.add(createResistor3D(0, 0, 330));
        root.add(createLed3D(1.2, 0, 'bright'));
      } else if (cfg.type === 'diag') {
        root.add(createWire3D([new THREE.Vector3(-1.4, 0.3, 0), new THREE.Vector3(-0.2, 0.3, 0)], 0xef4444, true));
        root.add(createResistor3D(0.7, 0, 10, true));
        root.add(createLed3D(1.5, 0, 'off', true));
      } else if (cfg.type === 'servo') {
        const sBody = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.8), new THREE.MeshStandardMaterial({ color: 0x2563eb }));
        sBody.position.y = 0.55;
        const horn = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.25), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
        horn.position.set(0.3, 1.15, 0);
        root.add(sBody, horn);
        animPart = horn;
      } else {
        root.add(createSwitch3D(-1.1, -0.5, true, null));
        root.add(createResistor3D(0.1, -0.5, 330));
        root.add(createLed3D(1.2, -0.5, 'bright', false, null, 0x22c55e));
        root.add(createWire3D([new THREE.Vector3(-1.3, 0.25, 0.6), new THREE.Vector3(1.3, 0.25, 0.6)], 0x60a5fa));
      }
      scene.add(root);

      const tick = (t) => {
        requestAnimationFrame(tick);
        if (el.lobby.hidden) return;
        root.rotation.y = Math.sin(t * 0.0007) * 0.45;
        if (animPart) animPart.rotation.y = Math.sin(t * 0.0025) * 1.1;
        renderer.render(scene, camera);
      };
      requestAnimationFrame(tick);
    } catch (_) {}
  });
}

function showView(viewName) {
  state.view = viewName;
  const isLobby = viewName === 'lobby';
  el.lobby.hidden = !isLobby;
  el.simulator.hidden = isLobby;
  el.navLobbyBtn.hidden = isLobby;
  if (!isLobby) {
    init3D();
    renderAll();
    requestAnimationFrame(() => {
      const w = el.stageWrap.clientWidth;
      const h = el.stageWrap.clientHeight;
      if (w && h && scene3D.camera && scene3D.renderer) {
        scene3D.camera.aspect = w / h;
        scene3D.camera.updateProjectionMatrix();
        scene3D.renderer.setSize(w, h);
      }
    });
  }
}

el.navLobbyBtn?.addEventListener('click', () => { toggleFullscreen(false); showView('lobby'); });
el.enterLabBtn?.addEventListener('click', () => showView('simulator'));
el.enterSandboxBtn?.addEventListener('click', () => { showView('simulator'); toggleFullscreen(true); });

document.querySelectorAll('[data-jump-filter]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const f = btn.dataset.jumpFilter;
    state.activeFilter = f;
    el.filterBtns.forEach((b) => {
      b.classList.toggle('is-active', b.dataset.filter === f);
      b.setAttribute('aria-selected', String(b.dataset.filter === f));
    });
    const firstMatch = el.labTabs.find((t) => t.dataset.cat === f);
    if (firstMatch) state.activeLab = Number(firstMatch.dataset.lab);
    showView('simulator');
  });
});

document.querySelectorAll('[data-jump-lab]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.activeLab = Number(btn.dataset.jumpLab);
    showView('simulator');
    if (btn.dataset.jumpFs === 'true') toggleFullscreen(true);
  });
});

document.querySelectorAll('[data-fs-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.fsToolMode = btn.dataset.fsMode;
    document.querySelectorAll('[data-fs-mode]').forEach((b) => {
      b.classList.toggle('ps-btn--primary', b === btn);
    });
  });
});

const PART_LABELS = { resistor: 'Rezistor', led: 'LED', switch: 'Açar', motor: 'Mühərrik', buzzer: 'Buzzer' };
document.querySelectorAll('[data-add-part]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const type = btn.dataset.addPart;
    const count = state.customParts.length;
    state.customParts.push({
      id: 'part-' + Date.now() + '-' + count,
      type,
      label: PART_LABELS[type] || type,
      x: -2.4 + (count % 5) * 1.2,
      z: 0.7 + Math.floor(count / 5) * 0.9,
      connected: true,
      active: true
    });
    renderAll();
  });
});

document.getElementById('el-fs-clear-parts')?.addEventListener('click', () => {
  state.customParts = [];
  renderAll();
});

el.resetLabBtn.addEventListener('click', () => {
  if (state.activeLab === 1) state.lab1 = { voltage: 9, resistor: 330, switchClosed: false, ledBurned: false };
  else if (state.activeLab === 2) state.lab2 = { switchClosed: true, wireBroken: true, resistorValue: 10, ledReversed: true, activeProbe: 'TP1', probedPoints: { TP1: true, TP2: false, TP3: false, TP4: false } };
  else if (state.activeLab === 3) state.lab3 = { mode: 'parallel', switchClosed: false, r1: 330, r2: 330, testedSeries: false, testedParallel: false };
  else if (state.activeLab === 4) state.lab4 = { lightLevel: 72, threshold: 35, relayConnected: false };
  else if (state.activeLab === 5) state.lab5 = { dutyCycle: 60, direction: 'forward', enabled: false, testedForward: false, testedReverse: false };
  else if (state.activeLab === 6) state.lab6 = { distanceCm: 75, thresholdCm: 30, testedStop: false, testedClear: false };
  else if (state.activeLab === 7) state.lab7 = { rOhm: 1000, cUf: 1000, mode: 'charge', testedCharge: true, testedDischarge: false };
  else if (state.activeLab === 8) state.lab8 = { angle: 90, testedMin: false, testedMax: false };
  else if (state.activeLab === 9) state.lab9 = { loadAmps: 10, limitAmps: 16, tripped: false, testedTrip: false };
  else state.lab10 = { gate: 'AND', inA: false, inB: false, testedAnd: false, testedOr: false };
  state.customParts = [];
  renderAll();
});

el.verifyBtn.addEventListener('click', verifyCurrentLab);
el.openGuideBtn.addEventListener('click', () => { el.guideModal.hidden = false; });
el.closeGuideBtn.addEventListener('click', () => { el.guideModal.hidden = true; });
el.guideModal.addEventListener('click', (e) => { if (e.target === el.guideModal) el.guideModal.hidden = true; });

el.openReportBtn.addEventListener('click', openCertificateModal);
el.closeModalBtn.addEventListener('click', () => { el.certModal.hidden = true; });
el.continueBtn.addEventListener('click', () => {
  el.certModal.hidden = true;
  if (state.activeLab < 10 && state.completedLabs[state.activeLab]) {
    state.activeLab += 1;
    renderAll();
  }
});
el.printCertBtn.addEventListener('click', () => window.print());
el.certModal.addEventListener('click', (e) => { if (e.target === el.certModal) el.certModal.hidden = true; });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (el.stageWrap.classList.contains('is-maximized')) toggleFullscreen(false);
    el.certModal.hidden = true;
    el.guideModal.hidden = true;
  }
});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

loadState();
initLobbyDemos3D();
showView('lobby');
