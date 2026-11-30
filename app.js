/* =====================================================================
   HK POP! — App Logic (100% Static, $0 Backend)
   Features:
   - Month Comic-Panel Calendar View
   - Comic Strip List View
   - Free Leaflet + OpenStreetMap HK Map View
   - Multi-filter (Category, District, Search, Free Only, Weekends, Saved)
   - LocalStorage Bookmarks
   - Real .ICS Calendar File Export (Apple / Google / Outlook)
   ===================================================================== */

window.HK_ASK_API_URL = 'https://hk-pop-ask.hkpop-thisischung.workers.dev';

const CATEGORY_META = {
  concerts:  { label: 'Concerts',       cls: 'cat-concerts',  color: '#E62429', text: '#FFFFFF', short: '♪' },
  edm:       { label: 'EDM & DJs',      cls: 'cat-edm',       color: '#FF6A00', text: '#FFFFFF', short: '♫' },
  food:      { label: 'Food Fests',     cls: 'cat-food',      color: '#FFD400', text: '#111111', short: '★' },
  markets:   { label: 'Markets',        cls: 'cat-markets',   color: '#00A859', text: '#FFFFFF', short: '✦' },
  art:       { label: 'Art & Culture',  cls: 'cat-art',       color: '#009FE3', text: '#FFFFFF', short: '◆' },
  nightlife: { label: 'Nightlife',      cls: 'cat-nightlife', color: '#E6007E', text: '#FFFFFF', short: '⚡' }
};

const EAT_TYPE_META = {
  dining: { label: 'New Dining',        cls: 'eat-dining', short: '★' },
  cafe:   { label: 'Café & Bakery',     cls: 'eat-cafe',   short: '☕' },
  bar:    { label: 'New Bar',           cls: 'eat-bar',    short: '⚡' }
};

const MONTH_NAMES = [
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'
];

const I18N = {
  en: {
    tagline: 'HONG KONG EVENTS CALENDAR',
    tab_cal: 'Calendar',
    tab_list: 'Strip List',
    tab_map: 'HK Map',
    tab_eats: '★ New Eats',
    btn_spin: '⚡ Spin My Night',
    tab_saved: 'Saved',
    cat_all: 'All Events',
    cat_concerts: 'Concerts',
    cat_edm: 'EDM & DJs',
    cat_food: 'Food Fests',
    cat_markets: 'Markets',
    cat_art: 'Art & Culture',
    cat_nightlife: 'Nightlife',
    eat_all: 'All Spots',
    eat_radar: '📌 My Radar',
    eat_trending: '🔥 Blowing Up',
    eat_new: 'Fresh This Month',
    eat_missed: 'You Might Have Missed',
    eat_late: '🍜 Late-Night',
    eat_under100: '💸 Under $100',
    eat_date: '🍷 Date & Wine',
    eat_solo: '🔥 Solo Counter',
    eat_dining: 'Dining',
    eat_cafe: 'Cafés & Bakeries',
    eat_bar: 'Bars',
    eat_budget: 'Budget ($–$$)',
    flt_free: '★ Free Only',
    flt_gems: '◆ Hidden Gems',
    flt_kid: 'Kid-Friendly',
    flt_pet: 'Pet-Friendly',
    flt_indoor: '☂ Rain-Safe',
    flt_weekend: 'Weekends',
    stamp_title: '★ HK FOODIE STAMP CARD',
    flt_visited: '✓ Been There Only'
  },
  zh: {
    tagline: '香港玩樂節目日曆',
    tab_cal: '日曆',
    tab_list: '節目表',
    tab_map: '香港地圖',
    tab_eats: '★ 新開餐廳',
    btn_spin: '⚡ 今晚去邊',
    tab_saved: '已收藏',
    cat_all: '全部活動',
    cat_concerts: '音樂會',
    cat_edm: '電音 & DJ',
    cat_food: '美食節',
    cat_markets: '市集',
    cat_art: '藝術文化',
    cat_nightlife: '夜生活',
    eat_all: '全部餐廳',
    eat_radar: '📌 我的口袋名單',
    eat_trending: '🔥 人氣爆紅',
    eat_new: '本月新開',
    eat_missed: '必試遺珠',
    eat_late: '🍜 宵夜推介',
    eat_under100: '💸 $100以下',
    eat_date: '🍷 拍拖微醺',
    eat_solo: '🔥 獨食吧檯',
    eat_dining: '餐廳',
    eat_cafe: '咖啡烘焙',
    eat_bar: '酒吧',
    eat_budget: '親民 ($–$$)',
    flt_free: '★ 免費入場',
    flt_gems: '◆ 隱世推介',
    flt_kid: '親子友善',
    flt_pet: '寵物友善',
    flt_indoor: '☂ 室內避雨',
    flt_weekend: '週末精選',
    stamp_title: '★ 香港為食打卡冊',
    flt_visited: '✓ 只睇已打卡'
  }
};

const state = {
  events: [],
  spots: [],
  lang: localStorage.getItem('hkpop_lang') || 'en',
  view: 'calendar', // 'calendar' | 'list' | 'map' | 'eats'
  year: 2026,
  month: 11, // 0-indexed: 11 = December 2026
  category: 'all',
  eatsFilter: 'all', // 'all' | 'trending' | 'new' | 'missed' | 'dining' | 'cafe' | 'bar' | 'budget'
  district: 'all',
  search: '',
  freeOnly: false,
  gemsOnly: false,
  kidOnly: false,
  petOnly: false,
  indoorOnly: false,
  visitedOnly: false,
  weekendOnly: false,
  quickRange: 'none', // 'none' | 'tonight' | 'this_weekend'
  calMode: window.innerWidth <= 480 ? 'ribbon' : 'grid', // 'grid' | 'ribbon'
  mobileSelectedDate: null,
  mapShowEats: false,
  savedOnly: false,
  savedIds: new Set(JSON.parse(localStorage.getItem('hkpop_saved') || '[]')),
  visitedIds: new Set(JSON.parse(localStorage.getItem('hkpop_visited') || '[]')),
  activeEvent: null,
  spinVibe: 'surprise',
  currentPlan: null,
  map: null,
  markersLayer: null
};

// DOM Elements
const els = {
  calView: document.getElementById('calendarView'),
  listView: document.getElementById('listView'),
  mapView: document.getElementById('mapView'),
  eatsView: document.getElementById('eatsView'),
  calGrid: document.getElementById('calGrid'),
  desktopCal: document.getElementById('desktopCal'),
  mobileCal: document.getElementById('mobileCal'),
  btnCalGridMode: document.getElementById('btnCalGridMode'),
  btnCalRibbonMode: document.getElementById('btnCalRibbonMode'),
  mobileRibbon: document.getElementById('mobileRibbon'),
  mobileAgenda: document.getElementById('mobileAgenda'),
  listGrid: document.getElementById('listGrid'),
  eatsTrendingSection: document.getElementById('eatsTrendingSection'),
  eatsNewSection: document.getElementById('eatsNewSection'),
  eatsMissedSection: document.getElementById('eatsMissedSection'),
  eatsGridTrending: document.getElementById('eatsGridTrending'),
  eatsGridNew: document.getElementById('eatsGridNew'),
  eatsGridMissed: document.getElementById('eatsGridMissed'),
  teaserGrid: document.getElementById('teaserGrid'),
  eatsTeaser: document.getElementById('eatsTeaser'),
  categoryStrip: document.getElementById('categoryStrip'),
  eatsFilterStrip: document.getElementById('eatsFilterStrip'),
  emptyState: document.getElementById('emptyState'),
  monthHeading: document.getElementById('monthHeading'),
  resultCaption: document.getElementById('resultCaption'),
  districtSelect: document.getElementById('districtSelect'),
  searchInput: document.getElementById('searchInput'),
  btnFreeOnly: document.getElementById('btnFreeOnly'),
  btnGemsOnly: document.getElementById('btnGemsOnly'),
  btnKidOnly: document.getElementById('btnKidOnly'),
  btnPetOnly: document.getElementById('btnPetOnly'),
  btnIndoorOnly: document.getElementById('btnIndoorOnly'),
  btnVisitedOnly: document.getElementById('btnVisitedOnly'),
  btnWeekendOnly: document.getElementById('btnWeekendOnly'),
  btnLangToggle: document.getElementById('btnLangToggle'),
  btnSpinNight: document.getElementById('btnSpinNight'),
  spinModal: document.getElementById('spinModal'),
  spinPanels: document.getElementById('spinPanels'),
  stampProgress: document.getElementById('stampProgress'),
  btnModalVisited: document.getElementById('btnModalVisited'),
  btnQuickTonight: document.getElementById('btnQuickTonight'),
  btnQuickWeekend: document.getElementById('btnQuickWeekend'),
  btnMapToggleEats: document.getElementById('btnMapToggleEats'),
  btnModalShare: document.getElementById('btnModalShare'),
  btnMobileFilters: document.getElementById('btnMobileFilters'),
  filterInputs: document.getElementById('filterInputs'),
  mobileSearchProxy: document.getElementById('mobileSearchProxy'),
  activeFilterBadge: document.getElementById('activeFilterBadge'),
  btnSavedFilter: document.getElementById('btnSavedFilter'),
  savedCount: document.getElementById('savedCount'),
  modal: document.getElementById('eventModal'),
  modalTop: document.getElementById('modalTop'),
  modalCat: document.getElementById('modalCat'),
  modalTitle: document.getElementById('modalTitle'),
  modalTitleZh: document.getElementById('modalTitleZh'),
  modalTake: document.getElementById('modalTake'),
  modalBlurb: document.getElementById('modalBlurb'),
  modalDateTime: document.getElementById('modalDateTime'),
  modalPrice: document.getElementById('modalPrice'),
  modalVenue: document.getElementById('modalVenue'),
  modalMtr: document.getElementById('modalMtr'),
  btnModalSave: document.getElementById('btnModalSave'),
  btnModalIcs: document.getElementById('btnModalIcs'),
  btnModalLink: document.getElementById('btnModalLink')
};

/* ---------- Data Loading ---------- */
async function loadEvents() {
  try {
    const res = await fetch('./data/events.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    state.events = await res.json();
  } catch (err) {
    if (Array.isArray(window.HK_EVENTS_FALLBACK)) {
      state.events = window.HK_EVENTS_FALLBACK;
    } else {
      console.error('Failed to load events:', err);
      state.events = [];
    }
  }

  try {
    const resSpots = await fetch('./data/new-spots.json', { cache: 'no-store' });
    if (!resSpots.ok) throw new Error('HTTP ' + resSpots.status);
    state.spots = await resSpots.json();
  } catch (err) {
    state.spots = Array.isArray(window.HK_SPOTS_FALLBACK) ? window.HK_SPOTS_FALLBACK : [];
  }

  populateDistricts();
  updateSavedCounter();
  applyLang();
  window.HK_SHOWDOWN?.initTheme();
  window.__HK_ALL_SPOTS__ = state.spots;
  render();
  handleDeepLink();
  loadLiveHkWeather();
  loadSyncMeta();
}

/* ---------- Live Hong Kong Observatory Weather Widget ($0, No API Key) ---------- */
async function loadLiveHkWeather() {
  const pill = document.getElementById('hkWeatherPill');
  if (!pill) return;
  try {
    const res = await fetch('https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=rhrread&lang=en');
    if (!res.ok) return;
    const data = await res.json();
    const temps = data?.temperature?.data || [];
    const hko = temps.find(t => /observatory/i.test(t.place)) || temps[0];
    const tempVal = hko ? `${hko.value}°C` : '';
    const iconCode = Array.isArray(data.icon) ? data.icon[0] : null;
    const warnings = data.warningMessage || [];
    const isRain = (iconCode >= 62 && iconCode <= 65) || warnings.some(w => /rain|typhoon|storm/i.test(w));

    pill.classList.remove('hidden');
    pill.classList.toggle('is-rain', isRain);
    pill.textContent = isRain
      ? `☂ HK ${tempVal} · RAINING (TAP FOR INDOOR)`
      : `☀ HK NOW ${tempVal} · CLEAR`;

    pill.addEventListener('click', () => {
      state.indoorOnly = !state.indoorOnly;
      els.btnIndoorOnly.classList.toggle('active', state.indoorOnly);
      els.btnIndoorOnly.setAttribute('aria-pressed', String(state.indoorOnly));
      render();
    });
  } catch (_) {
    // Graceful no-op if offline
  }
}

async function loadSyncMeta() {
  const el = document.getElementById('footerSync');
  if (!el) return;
  try {
    const res = await fetch('./data/meta.json', { cache: 'no-store' });
    if (!res.ok) return;
    const m = await res.json();
    el.textContent = `Synced ${m.updated_hkt} · ${m.events_count} HK Events · ${m.spots_count} Spots`;
  } catch (_) {}
}

/* ---------- Roy Lichtenstein 1080x1350 Shareable Poster PNG Generator ---------- */
function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const words = String(text || '').split(/\s+/);
  let line = '';
  let lines = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= maxLines) return y + lines * lineHeight;
      line = words[i];
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) {
    ctx.fillText(line, x, y + lines * lineHeight);
    lines++;
  }
  return y + lines * lineHeight;
}

function drawHalftoneBg(ctx, w, h, bgColor, dotColor) {
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = dotColor;
  for (let y = 10; y < h; y += 18) {
    for (let x = 10; x < w; x += 18) {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function downloadCanvasPng(canvas, filename) {
  canvas.toBlob(async blob => {
    if (!blob) return;
    const file = new File([blob], filename, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'HK POP!' });
        return;
      } catch (_) {}
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, 'image/png');
}

function generateEventPoster(ev) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  const meta = CATEGORY_META[ev.category] || CATEGORY_META.art;

  drawHalftoneBg(ctx, 1080, 1350, '#FFD400', 'rgba(230,36,41,0.22)');

  // Outer comic border
  ctx.lineWidth = 20;
  ctx.strokeStyle = '#111111';
  ctx.strokeRect(10, 10, 1060, 1330);

  // Category header bar
  ctx.fillStyle = meta.color;
  ctx.fillRect(54, 58, 972, 104);
  ctx.lineWidth = 7;
  ctx.strokeRect(54, 58, 972, 104);
  ctx.fillStyle = meta.text;
  ctx.font = 'bold 54px Bangers, Impact, sans-serif';
  ctx.fillText(`${meta.short}  ${meta.label.toUpperCase()}  ·  HONG KONG`, 86, 128);

  // Main white panel
  ctx.fillStyle = '#111111';
  ctx.fillRect(68, 206, 972, 920);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(54, 192, 972, 920);
  ctx.lineWidth = 7;
  ctx.strokeRect(54, 192, 972, 920);

  // Event title
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 64px "Space Grotesk", -apple-system, sans-serif';
  let curY = wrapCanvasText(ctx, ev.title, 96, 290, 888, 76, 3);

  // Chinese subtitle
  if (ev.title_zh) {
    ctx.fillStyle = '#555555';
    ctx.font = '600 34px "Space Grotesk", -apple-system, sans-serif';
    ctx.fillText(ev.title_zh, 96, curY + 26);
    curY += 66;
  }

  // Details block
  ctx.fillStyle = '#FBF5E6';
  ctx.fillRect(96, curY + 18, 888, 220);
  ctx.lineWidth = 5;
  ctx.strokeRect(96, curY + 18, 888, 220);
  ctx.fillStyle = '#111111';
  ctx.font = '700 32px "IBM Plex Mono", monospace';
  ctx.fillText(`DATE : ${formatPrettyDate(ev.date)} · ${ev.time}`, 126, curY + 76);
  ctx.fillText(`SPOT : ${ev.venue} (${ev.district})`, 126, curY + 130);
  ctx.fillText(`MTR  : ${ev.mtr}`, 126, curY + 184);
  ctx.fillStyle = '#E62429';
  ctx.fillText(`PRICE: ${ev.is_free ? 'FREE ADMISSION!' : ev.price}`, 126, curY + 224);

  // Speech bubble (HK POP! TAKE or Blurb)
  const noteY = curY + 275;
  ctx.fillStyle = '#009FE3';
  ctx.fillRect(108, noteY + 12, 888, 225);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(96, noteY, 888, 225);
  ctx.lineWidth = 5;
  ctx.strokeRect(96, noteY, 888, 225);
  ctx.fillStyle = '#111111';
  ctx.fillRect(122, noteY + 22, 230, 38);
  ctx.fillStyle = '#009FE3';
  ctx.font = '700 24px "IBM Plex Mono", monospace';
  ctx.fillText(ev.our_take ? 'HK POP! TAKE' : 'ABOUT THIS', 138, noteY + 49);
  ctx.fillStyle = '#111111';
  ctx.font = '600 30px "Space Grotesk", -apple-system, sans-serif';
  wrapCanvasText(ctx, ev.our_take || ev.blurb, 122, noteY + 102, 836, 40, 3);

  // Footer masthead
  ctx.fillStyle = '#111111';
  ctx.fillRect(54, 1154, 972, 134);
  ctx.fillStyle = '#FFD400';
  ctx.font = 'bold 76px Bangers, Impact, sans-serif';
  ctx.fillText('HK POP!', 90, 1246);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.fillText('thisischung.github.io/hk-events', 450, 1236);

  downloadCanvasPng(canvas, `hkpop-${ev.id}.png`);
}

function generateSpinPoster(plan) {
  if (!plan) return;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');

  drawHalftoneBg(ctx, 1080, 1350, '#FBF5E6', 'rgba(17,17,17,0.12)');
  ctx.lineWidth = 20;
  ctx.strokeStyle = '#111111';
  ctx.strokeRect(10, 10, 1060, 1330);

  // Header
  ctx.fillStyle = '#E62429';
  ctx.fillRect(50, 50, 980, 120);
  ctx.lineWidth = 7;
  ctx.strokeRect(50, 50, 980, 120);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 66px Bangers, Impact, sans-serif';
  ctx.fillText('⚡ HK POP! — TONIGHT 3-PANEL PLAN', 84, 132);

  const stops = [
    { label: '01 · EAT',      color: '#FFD400', text: '#111111', item: plan.p1, isEv: false },
    { label: '02 · GO',       color: '#009FE3', text: '#FFFFFF', item: plan.p2, isEv: true },
    { label: '03 · NIGHTCAP', color: '#E6007E', text: '#FFFFFF', item: plan.p3, isEv: false }
  ];

  stops.forEach((s, idx) => {
    if (!s.item) return;
    const y = 204 + idx * 316;
    ctx.fillStyle = '#111111';
    ctx.fillRect(62, y + 12, 980, 286);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(50, y, 980, 286);
    ctx.lineWidth = 6;
    ctx.strokeRect(50, y, 980, 286);

    ctx.fillStyle = s.color;
    ctx.fillRect(50, y, 980, 66);
    ctx.strokeRect(50, y, 980, 66);
    ctx.fillStyle = s.text;
    ctx.font = 'bold 42px Bangers, Impact, sans-serif';
    ctx.fillText(`${s.label}  ·  ${s.item.district.toUpperCase()}`, 78, y + 48);

    const title = s.isEv ? s.item.title : s.item.name;
    const sub = s.isEv ? `${formatPrettyDate(s.item.date)} · ${s.item.venue}` : `${s.item.cuisine} · ${s.item.price_tier} · ${s.item.mtr}`;
    const note = s.item.our_take || (s.isEv ? s.item.blurb : s.item.must_try);

    ctx.fillStyle = '#111111';
    ctx.font = '700 38px "Space Grotesk", -apple-system, sans-serif';
    ctx.fillText(title.slice(0, 44), 78, y + 118);
    ctx.fillStyle = '#555555';
    ctx.font = '600 24px "IBM Plex Mono", monospace';
    ctx.fillText(sub.slice(0, 60), 78, y + 158);
    ctx.fillStyle = '#222222';
    ctx.font = '500 25px "Space Grotesk", -apple-system, sans-serif';
    wrapCanvasText(ctx, note, 78, y + 202, 920, 34, 2);
  });

  // Footer
  ctx.fillStyle = '#111111';
  ctx.fillRect(50, 1170, 980, 120);
  ctx.fillStyle = '#FFD400';
  ctx.font = 'bold 70px Bangers, Impact, sans-serif';
  ctx.fillText('HK POP!', 84, 1252);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.fillText('thisischung.github.io/hk-events', 440, 1244);

  downloadCanvasPng(canvas, 'hkpop-tonight-plan.png');
}

function applyLang() {
  const dict = I18N[state.lang] || I18N.en;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    if (dict[key]) el.textContent = dict[key];
  });
  if (els.btnLangToggle) {
    els.btnLangToggle.textContent = state.lang === 'zh' ? 'EN' : '繁體';
  }
}

function primaryText(en, zh) {
  return (state.lang === 'zh' && zh) ? zh : en;
}

function secondaryText(en, zh) {
  return (state.lang === 'zh' && zh) ? en : (zh || '');
}

function showToast(msg) {
  const el = document.getElementById('hkToast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(window.__hkToastTimer);
  window.__hkToastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

function getHktMinutes() {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Hong_Kong',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(new Date());
    const h = Number(parts.find(p => p.type === 'hour')?.value || 0);
    const m = Number(parts.find(p => p.type === 'minute')?.value || 0);
    return h * 60 + m;
  } catch (_) {
    return null;
  }
}

function isInTimeRange(rangeStr, nowMin) {
  if (!rangeStr || nowMin === null) return false;
  const m = rangeStr.match(/(\d{2}):(\d{2})\s*[–-]\s*(\d{2}):(\d{2})/);
  if (!m) return false;
  const start = Number(m[1]) * 60 + Number(m[2]);
  const end = Number(m[3]) * 60 + Number(m[4]);
  if (end < start) return nowMin >= start || nowMin <= end; // crosses midnight!
  return nowMin >= start && nowMin <= end;
}

function renderFlags(item) {
  const flags = [];
  const nowHkt = getHktMinutes();
  if (item.happy_hour && isInTimeRange(item.happy_hour, nowHkt)) {
    flags.push(`<span class="mini-flag happy-hour">🍸 ${state.lang === 'zh' ? '歡樂時光中' : 'HAPPY HOUR NOW'}</span>`);
  } else if (item.hours && isInTimeRange(item.hours, nowHkt)) {
    flags.push(`<span class="mini-flag open-now">● ${state.lang === 'zh' ? '營業中' : 'OPEN NOW'}</span>`);
  }
  if (item.kid_friendly) flags.push(`<span class="mini-flag kid">${state.lang === 'zh' ? '親子' : 'Kid-Friendly'}</span>`);
  if (item.pet_friendly) flags.push(`<span class="mini-flag pet">${state.lang === 'zh' ? '寵物友善' : 'Pet-Friendly'}</span>`);
  if (item.indoor) flags.push(`<span class="mini-flag indoor">${state.lang === 'zh' ? '☂ 室內' : '☂ Rain-Safe'}</span>`);
  if (item.cash_only) flags.push(`<span class="mini-flag cash">${state.lang === 'zh' ? '只收現金' : 'Cash Only'}</span>`);
  if (item.booking) flags.push(`<span class="mini-flag book">${escapeHtml(item.booking)}</span>`);
  if (window.HK_EXT?.userCoords && typeof item.lat === 'number') {
    const km = window.HK_EXT.distanceKm(window.HK_EXT.userCoords.lat, window.HK_EXT.userCoords.lng, item.lat, item.lng);
    if (km !== null) flags.push(`<span class="dist-tag">📍 ${window.HK_EXT.formatDist(km)}</span>`);
  }
  return flags.length ? `<div class="tag-row">${flags.join('')}</div>` : '';
}

function populateDistricts() {
  const districts = [...new Set([
    ...state.events.map(e => e.district),
    ...state.spots.map(s => s.district)
  ])].sort();
  districts.forEach(d => {
    const opt = document.createElement('option');
    opt.value = d;
    opt.textContent = d;
    els.districtSelect.appendChild(opt);
  });
}

function getQuickDates() {
  const allDates = [...new Set(state.events.map(e => e.date))].sort();
  const todayIso = new Date().toISOString().slice(0, 10);
  const upcoming = allDates.filter(d => d >= todayIso);
  const anchor = upcoming[0] || allDates[0] || todayIso;

  if (state.quickRange === 'tonight') {
    return new Set([allDates.includes(todayIso) ? todayIso : anchor]);
  }
  if (state.quickRange === 'this_weekend') {
    const [ay, am, ad] = anchor.split('-').map(Number);
    const dt = new Date(ay, am - 1, ad);
    const dow = dt.getDay(); // 0=Sun..6=Sat
    const daysToFri = dow === 0 ? -2 : (5 - dow);
    const fri = new Date(ay, am - 1, ad + daysToFri);
    const set = new Set();
    for (let k = 0; k < 3; k++) {
      const d = new Date(fri.getFullYear(), fri.getMonth(), fri.getDate() + k);
      set.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    }
    return set;
  }
  return null;
}

/* ---------- Filtering ---------- */
function getFilteredEvents(limitToMonth = true) {
  const q = state.search.trim().toLowerCase();
  const quickSet = getQuickDates();
  return state.events.filter(ev => {
    const [y, m, d] = ev.date.split('-').map(Number);
    if (quickSet) {
      if (!quickSet.has(ev.date)) return false;
    } else if (limitToMonth && (y !== state.year || (m - 1) !== state.month)) {
      return false;
    }
    if (state.category !== 'all' && ev.category !== state.category) return false;
    if (state.district !== 'all' && ev.district !== state.district) return false;
    if (state.freeOnly && !ev.is_free) return false;
    if (state.gemsOnly && !ev.gem) return false;
    if (state.kidOnly && !ev.kid_friendly) return false;
    if (state.petOnly && !ev.pet_friendly) return false;
    if (state.indoorOnly && !ev.indoor) return false;
    if (window.HK_EXT && !window.HK_EXT.matchesMtr(ev.district)) return false;
    if (state.savedOnly && !state.savedIds.has(ev.id)) return false;
    if (state.weekendOnly) {
      const dow = new Date(y, m - 1, d).getDay();
      if (dow !== 0 && dow !== 6) return false;
    }
    if (q) {
      const tagWords = [
        ev.is_free ? 'free $0' : '',
        ev.gem ? 'gem hidden underground' : '',
        ev.kid_friendly ? 'kid kids family children' : '',
        ev.pet_friendly ? 'pet dog dogs' : '',
        ev.indoor ? 'indoor rain rainy' : '',
        ev.mtr || ''
      ].join(' ');
      const hay = `${ev.title} ${ev.title_zh} ${ev.venue} ${ev.district} ${ev.blurb} ${ev.our_take || ''} ${ev.category} ${tagWords}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => {
    if (window.HK_EXT?.userCoords) {
      const { lat, lng } = window.HK_EXT.userCoords;
      const da = window.HK_EXT.distanceKm(lat, lng, a.lat, a.lng) ?? 999;
      const db = window.HK_EXT.distanceKm(lat, lng, b.lat, b.lng) ?? 999;
      return da - db;
    }
    return a.date.localeCompare(b.date) || a.time.localeCompare(b.time);
  });
}

function getFilteredSpots() {
  const monthKey = `${state.year}-${String(state.month + 1).padStart(2, '0')}`;
  const q = state.search.trim().toLowerCase();
  return state.spots.filter(sp => {
    if (sp.month !== monthKey) return false;
    if (state.district !== 'all' && sp.district !== state.district) return false;
    if (state.gemsOnly && !sp.gem) return false;
    if (state.kidOnly && !sp.kid_friendly) return false;
    if (state.petOnly && !sp.pet_friendly) return false;
    if (state.indoorOnly && !sp.indoor) return false;
    if (window.HK_EXT && !window.HK_EXT.matchesMtr(sp.district)) return false;
    if (state.visitedOnly && !state.visitedIds.has(sp.id)) return false;
    if (state.savedOnly && !state.savedIds.has(sp.id)) return false;
    if (state.eatsFilter === 'radar') {
      if (!sp.radar && sp.source !== 'My Radar') return false;
    } else if (state.eatsFilter === 'budget' || state.eatsFilter === 'under_100') {
      if (!sp.under_100 && sp.price_tier !== '$') return false;
    } else if (state.eatsFilter === 'late_night') {
      if (!sp.late_night) return false;
    } else if (state.eatsFilter === 'date_spot') {
      if (!sp.date_spot) return false;
    } else if (state.eatsFilter === 'solo_counter') {
      if (!sp.solo_counter) return false;
    } else if (state.eatsFilter === 'trending' || state.eatsFilter === 'new' || state.eatsFilter === 'missed') {
      const sec = sp.section || 'new';
      if (sec !== state.eatsFilter) return false;
    } else if (state.eatsFilter !== 'all' && sp.type !== state.eatsFilter) {
      return false;
    }
    if (q) {
      const tagWords = [
        sp.under_100 ? 'cheap budget under 100' : '',
        sp.late_night ? 'late night supper 宵夜' : '',
        sp.date_spot ? 'date wine romantic' : '',
        sp.solo_counter ? 'solo counter' : '',
        sp.cash_only ? 'cash only' : '',
        sp.pet_friendly ? 'pet dog patio' : '',
        sp.mtr || ''
      ].join(' ');
      const hay = `${sp.name} ${sp.name_zh} ${sp.cuisine} ${sp.district} ${sp.must_try} ${sp.our_take || ''} ${tagWords}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => {
    if (window.HK_EXT?.userCoords) {
      const { lat, lng } = window.HK_EXT.userCoords;
      const da = window.HK_EXT.distanceKm(lat, lng, a.lat, a.lng) ?? 999;
      const db = window.HK_EXT.distanceKm(lat, lng, b.lat, b.lng) ?? 999;
      return da - db;
    }
    return 0;
  });
}

function updateMobileFilterBadge() {
  if (!els.activeFilterBadge) return;
  let count = 0;
  if (state.district !== 'all') count++;
  if (state.freeOnly) count++;
  if (state.gemsOnly) count++;
  if (state.kidOnly) count++;
  if (state.petOnly) count++;
  if (state.indoorOnly) count++;
  if (state.weekendOnly) count++;
  els.activeFilterBadge.textContent = String(count);
  els.activeFilterBadge.classList.toggle('hidden', count === 0);
}

/* ---------- Master Render ---------- */
function render() {
  updateMobileFilterBadge();
  window.HK_SHOWDOWN?.renderDailySnacks(state.lang, shareItem);
  if (window.HK_EXT) {
    window.HK_EXT.renderMtrBar(state.events, state.spots, state.lang, render);
  }
  els.monthHeading.textContent = `${MONTH_NAMES[state.month]} ${state.year}`;
  const isEats = state.view === 'eats';

  // Swap event vs New Eats controls cleanly so the deck stays uncluttered
  els.categoryStrip.classList.toggle('hidden', isEats);
  els.eatsFilterStrip.classList.toggle('hidden', !isEats);
  els.btnFreeOnly.classList.toggle('hidden', isEats);
  els.btnWeekendOnly.classList.toggle('hidden', isEats);

  els.calView.classList.toggle('hidden', state.view !== 'calendar');
  els.listView.classList.toggle('hidden', state.view !== 'list');
  els.mapView.classList.toggle('hidden', state.view !== 'map');
  els.eatsView.classList.toggle('hidden', !isEats);

  if (isEats) {
    const spots = getFilteredSpots();
    els.resultCaption.textContent = `${spots.length} NEW SPOT${spots.length === 1 ? '' : 'S'} IN ${MONTH_NAMES[state.month]}`;
    els.emptyState.classList.toggle('hidden', spots.length > 0);
    renderEats(spots);
    return;
  }

  const events = getFilteredEvents(true);
  const freeCount = events.filter(e => e.is_free).length;

  els.resultCaption.textContent = `${events.length} EVENT${events.length === 1 ? '' : 'S'} IN ${MONTH_NAMES[state.month]} (${freeCount} FREE)`;

  const showEmpty = events.length === 0 && state.view !== 'calendar';
  els.emptyState.classList.toggle('hidden', !showEmpty);

  if (state.view === 'calendar') {
    const isRibbon = state.calMode === 'ribbon';
    els.desktopCal.classList.toggle('force-hide', isRibbon);
    els.desktopCal.classList.toggle('force-show', !isRibbon);
    els.mobileCal.classList.toggle('force-show', isRibbon);
    els.mobileCal.classList.toggle('force-hide', !isRibbon);
    els.btnCalGridMode.classList.toggle('active', !isRibbon);
    els.btnCalRibbonMode.classList.toggle('active', isRibbon);
    renderCalendar(events);
    renderMobileCalendar(events);
    renderEatsTeaser();
  } else if (state.view === 'list') {
    renderList(events);
  } else if (state.view === 'map') {
    renderMap(events);
  }
}

/* ---------- View 1: Calendar Grid ---------- */
function renderCalendar(events) {
  els.calGrid.innerHTML = '';

  const byDate = {};
  events.forEach(ev => {
    if (!byDate[ev.date]) byDate[ev.date] = [];
    byDate[ev.date].push(ev);
  });

  const firstDay = new Date(state.year, state.month, 1);
  const startDow = firstDay.getDay();
  const daysInMonth = new Date(state.year, state.month + 1, 0).getDate();
  const prevMonthDays = new Date(state.year, state.month, 0).getDate();

  const totalCells = Math.ceil((startDow + daysInMonth) / 7) * 7;

  for (let i = 0; i < totalCells; i++) {
    const cell = document.createElement('div');
    cell.className = 'cal-cell';

    let dayNum, cellYear = state.year, cellMonth = state.month, isOther = false;
    if (i < startDow) {
      dayNum = prevMonthDays - startDow + i + 1;
      isOther = true;
    } else if (i >= startDow + daysInMonth) {
      dayNum = i - (startDow + daysInMonth) + 1;
      isOther = true;
    } else {
      dayNum = i - startDow + 1;
    }

    const dow = i % 7;
    if (dow === 0 || dow === 6) cell.classList.add('is-weekend');
    if (isOther) cell.classList.add('other-month');

    const dateStr = !isOther
      ? `${cellYear}-${String(cellMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`
      : null;

    const dayEvents = dateStr ? (byDate[dateStr] || []) : [];
    if (dayEvents.length > 0) cell.classList.add('has-events');

    const head = document.createElement('div');
    head.className = 'cal-cell-head';
    head.innerHTML = `<span class="cal-day-num">${dayNum}</span>` +
      (dayEvents.length > 0 ? `<span class="cal-day-badge">${dayEvents.length}</span>` : '');
    cell.appendChild(head);

    const MAX_VISIBLE = 3;
    dayEvents.slice(0, MAX_VISIBLE).forEach(ev => {
      const meta = CATEGORY_META[ev.category] || CATEGORY_META.art;
      const chip = document.createElement('button');
      chip.className = `cal-event-chip ${meta.cls}`;
      chip.title = `${primaryText(ev.title, ev.title_zh)} (${ev.venue} · ${ev.price})`;
      chip.textContent = `${ev.is_free ? '★ ' : ''}${primaryText(ev.title, ev.title_zh)}`;
      chip.addEventListener('click', () => openModal(ev));
      cell.appendChild(chip);
    });

    if (dayEvents.length > MAX_VISIBLE) {
      const moreBtn = document.createElement('button');
      moreBtn.className = 'cal-more-btn';
      moreBtn.textContent = `+${dayEvents.length - MAX_VISIBLE} MORE →`;
      moreBtn.addEventListener('click', () => openDayModal(dateStr, dayEvents));
      cell.appendChild(moreBtn);
    }

    els.calGrid.appendChild(cell);
  }
}

/* ---------- View 1b: Mobile Day Ribbon & Agenda (<640px) ---------- */
function renderMobileCalendar(events) {
  if (!els.mobileRibbon || !els.mobileAgenda) return;
  els.mobileRibbon.innerHTML = '';
  els.mobileAgenda.innerHTML = '';

  const byDate = {};
  events.forEach(ev => {
    if (!byDate[ev.date]) byDate[ev.date] = [];
    byDate[ev.date].push(ev);
  });
  const dates = Object.keys(byDate).sort();

  if (dates.length === 0) {
    els.mobileAgenda.innerHTML = `<div class="empty-state"><h3>NO EVENTS</h3><p>Try another filter or month.</p></div>`;
    return;
  }

  if (!state.mobileSelectedDate || !byDate[state.mobileSelectedDate]) {
    state.mobileSelectedDate = dates[0];
  }

  const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  dates.forEach(dateStr => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dow = days[new Date(y, m - 1, d).getDay()];
    const btn = document.createElement('button');
    btn.className = `ribbon-day ${dateStr === state.mobileSelectedDate ? 'active' : ''}`;
    btn.innerHTML = `<small>${dow}</small><strong>${String(d).padStart(2, '0')}</strong><span class="ribbon-count">${byDate[dateStr].length}</span>`;
    btn.addEventListener('click', () => {
      state.mobileSelectedDate = dateStr;
      renderMobileCalendar(events);
    });
    els.mobileRibbon.appendChild(btn);
  });

  (byDate[state.mobileSelectedDate] || []).forEach(ev => {
    const meta = CATEGORY_META[ev.category] || CATEGORY_META.art;
    const item = document.createElement('button');
    item.className = 'day-list-item';
    item.innerHTML = `
      <div>
        <div style="font-weight:700;font-size:14px;">${escapeHtml(ev.title)}</div>
        <div style="font-size:11.5px;color:#555;margin-top:2px;">${escapeHtml(ev.time)} · ${escapeHtml(ev.venue)} (${escapeHtml(ev.district)})</div>
      </div>
      <span class="day-list-pill ${meta.cls}">${meta.short} ${ev.is_free ? 'FREE' : escapeHtml(ev.price)}</span>
    `;
    item.addEventListener('click', () => openModal(ev));
    els.mobileAgenda.appendChild(item);
  });
}

/* ---------- View 2: Comic Strip List ---------- */
function renderList(events) {
  els.listGrid.innerHTML = '';
  events.forEach(ev => {
    const meta = CATEGORY_META[ev.category] || CATEGORY_META.art;
    const isSaved = state.savedIds.has(ev.id);

    const card = document.createElement('article');
    card.className = 'comic-card';
    const takeHtml = ev.our_take
      ? `<div class="insider-bubble"><span class="insider-label">HK POP! TAKE</span>${escapeHtml(ev.our_take)}</div>`
      : '';
    const flagsHtml = renderFlags(ev);
    card.innerHTML = `
      <div class="card-banner ${meta.cls}">
        <span class="card-cat-label">${meta.short} ${meta.label}</span>
        <span class="card-date-tag">${formatPrettyDate(ev.date)}</span>
      </div>
      <div class="card-body">
        <h3 class="card-title">${escapeHtml(primaryText(ev.title, ev.title_zh))} ${isSaved ? '★' : ''}</h3>
        <div class="card-title-zh">${escapeHtml(secondaryText(ev.title, ev.title_zh))}</div>
        ${flagsHtml}
        ${takeHtml}
        <p class="card-blurb">${escapeHtml(ev.blurb)}</p>
        <div class="card-meta">
          <span>${escapeHtml(ev.venue)} · ${escapeHtml(ev.district)}</span>
          <span class="price-burst ${ev.is_free ? 'free' : ''}">${ev.is_free ? 'FREE!' : escapeHtml(ev.price)}</span>
        </div>
      </div>
    `;
    card.addEventListener('click', () => openModal(ev));
    els.listGrid.appendChild(card);
  });
}

/* ---------- View 3: Free Leaflet Map + Neighborhood Pulse Fly-To ---------- */
const PULSE_COORDS = {
  'Central':          [22.2819, 114.1556],
  'TST & Yau Ma Tei': [22.2980, 114.1722],
  'Wan Chai':         [22.2775, 114.1731],
  'Causeway Bay':     [22.2802, 114.1850],
  'West Kowloon':     [22.3010, 114.1580],
  'Sham Shui Po':     [22.3285, 114.1620],
  'Kowloon East':     [22.3160, 114.2150],
  'Lantau & Islands': [22.3190, 113.9420]
};

function renderMapPulse(events) {
  const bar = document.getElementById('mapPulseBar');
  if (!bar) return;
  const counts = {};
  events.forEach(e => { counts[e.district] = (counts[e.district] || 0) + 1; });
  if (state.mapShowEats) {
    getFilteredSpots().forEach(s => { counts[s.district] = (counts[s.district] || 0) + 1; });
  }
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  bar.innerHTML = '';

  const resetBtn = document.createElement('button');
  resetBtn.className = 'pulse-chip';
  resetBtn.innerHTML = `🗺 All HK <span class="pulse-cnt">${events.length}</span>`;
  resetBtn.addEventListener('click', () => {
    if (state.map) state.map.flyTo([22.295, 114.172], 12, { duration: 0.7 });
  });
  bar.appendChild(resetBtn);

  sorted.forEach(([dist, cnt]) => {
    if (!PULSE_COORDS[dist]) return;
    const btn = document.createElement('button');
    btn.className = 'pulse-chip';
    btn.innerHTML = `${escapeHtml(dist)} <span class="pulse-cnt">${cnt}</span>`;
    btn.addEventListener('click', () => {
      if (state.map) state.map.flyTo(PULSE_COORDS[dist], 15, { duration: 0.8 });
      showToast(`✈ Flying to ${dist} (${cnt} pins)`);
    });
    bar.appendChild(btn);
  });
}

function renderMap(events) {
  if (typeof L === 'undefined') return;
  renderMapPulse(events);

  if (!state.map) {
    state.map = L.map('hkMap').setView([22.295, 114.172], 12);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19
    }).addTo(state.map);
    state.markersLayer = L.layerGroup().addTo(state.map);
  }

  state.map.invalidateSize();
  state.markersLayer.clearLayers();

  const bounds = [];
  events.forEach(ev => {
    if (typeof ev.lat !== 'number' || typeof ev.lng !== 'number') return;
    const meta = CATEGORY_META[ev.category] || CATEGORY_META.art;
    const icon = L.divIcon({
      className: 'comic-pin-wrap',
      html: `<div class="comic-pin" style="background:${meta.color};color:${meta.text}">${meta.short}</div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });

    const marker = L.marker([ev.lat, ev.lng], { icon }).addTo(state.markersLayer);
    marker.bindTooltip(`<strong>${escapeHtml(ev.title)}</strong><br>${formatPrettyDate(ev.date)} · ${escapeHtml(ev.price)}`, {
      direction: 'top',
      offset: [0, -10]
    });
    marker.on('click', () => openModal(ev));
    bounds.push([ev.lat, ev.lng]);
  });

  if (state.mapShowEats) {
    getFilteredSpots().forEach(sp => {
      if (typeof sp.lat !== 'number' || typeof sp.lng !== 'number') return;
      const eatIcon = L.divIcon({
        className: 'comic-pin-wrap',
        html: `<div class="comic-pin eat-pin">🍽</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });
      const m = L.marker([sp.lat, sp.lng], { icon: eatIcon }).addTo(state.markersLayer);
      m.bindTooltip(`<strong>${escapeHtml(sp.name)}</strong><br>${escapeHtml(sp.cuisine)} · ${escapeHtml(sp.price_tier)}`, {
        direction: 'top',
        offset: [0, -10]
      });
      m.on('click', () => jumpToSpot(sp.id));
      bounds.push([sp.lat, sp.lng]);
    });
  }

  setTimeout(() => {
    state.map.invalidateSize();
    if (bounds.length > 0) {
      state.map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    }
  }, 80);
}

/* ---------- View 4: Monthly New Eats & Teaser ---------- */
function renderEatsTeaser() {
  const monthKey = `${state.year}-${String(state.month + 1).padStart(2, '0')}`;
  const monthSpots = state.spots.filter(s => s.month === monthKey);
  if (monthSpots.length === 0) {
    els.eatsTeaser.classList.add('hidden');
    return;
  }
  els.eatsTeaser.classList.remove('hidden');
  els.teaserGrid.innerHTML = '';

  monthSpots.slice(0, 3).forEach(sp => {
    const meta = EAT_TYPE_META[sp.type] || EAT_TYPE_META.dining;
    const card = document.createElement('div');
    card.className = 'teaser-mini';
    card.innerHTML = `
      <div class="teaser-mini-top">
        <span>${meta.short} ${escapeHtml(sp.cuisine)}</span>
        <span>${escapeHtml(sp.district)} · ${escapeHtml(sp.price_tier)}</span>
      </div>
      <div class="teaser-mini-name">${escapeHtml(sp.name)} <span style="font-weight:500;color:#555;font-size:12px;">${escapeHtml(sp.name_zh)}</span></div>
      <div class="teaser-mini-hook"><strong>Order:</strong> ${escapeHtml(sp.must_try)}</div>
    `;
    card.addEventListener('click', () => switchView('eats'));
    els.teaserGrid.appendChild(card);
  });
}

function buildSpotCard(sp) {
  const meta = EAT_TYPE_META[sp.type] || EAT_TYPE_META.dining;
  const isSaved = state.savedIds.has(sp.id);
  const isVisited = state.visitedIds.has(sp.id);
  const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(sp.name + ' ' + sp.district + ' Hong Kong')}`;

  const card = document.createElement('article');
  card.className = 'eat-card';
  card.dataset.spotId = sp.id;
  const imgHtml = sp.image
    ? `<img src="${escapeHtml(sp.image)}" alt="${escapeHtml(sp.name)}" loading="lazy" onerror="this.remove()" />`
    : '';
  const stampHtml = isVisited
    ? `<div class="been-stamp">${state.lang === 'zh' ? '已打卡 ✓' : 'BEEN THERE ✓'}</div>`
    : '';
  const takeHtml = sp.our_take
    ? `<div class="insider-bubble"><span class="insider-label">HK POP! TAKE</span>${escapeHtml(sp.our_take)}</div>`
    : '';
  const flagsHtml = renderFlags(sp);
  card.innerHTML = `
    <div class="eat-hero">
      ${imgHtml}
      ${stampHtml}
      <div class="eat-hero-badges">
        <span class="eat-type ${meta.cls}">${meta.short} ${meta.label}</span>
        ${(sp.radar || sp.source === 'My Radar') ? `<span class="eat-type" style="background:var(--yellow);color:#111;">📌 MY RADAR</span>` : ''}
        <span class="eat-price">${escapeHtml(sp.price_tier)} · ${escapeHtml(sp.district)}</span>
      </div>
    </div>
    <div class="eat-body">
      <div class="eat-name-row">
        <h3 class="eat-name">${escapeHtml(primaryText(sp.name, sp.name_zh))}</h3>
        <span class="eat-cuisine">${escapeHtml(sp.cuisine)}</span>
      </div>
      <div class="card-title-zh">${escapeHtml(secondaryText(sp.name, sp.name_zh))}</div>
      ${flagsHtml}
      ${takeHtml}
      <div class="eat-order-box">
        <span class="eat-order-label">${state.lang === 'zh' ? '必點推介!' : 'ORDER THIS!'}</span>${escapeHtml(sp.must_try)}
      </div>
      <div class="eat-loc">MTR: ${escapeHtml(sp.mtr)}</div>
      <div class="eat-actions">
        <button class="comic-btn ${isSaved ? 'active' : 'btn-yellow'}" data-save-spot="${sp.id}">${isSaved ? '★ Saved!' : '☆ Save'}</button>
        <button class="comic-btn ${isVisited ? 'active' : ''}" data-visit-spot="${sp.id}">${isVisited ? (state.lang === 'zh' ? '✓ 已打卡' : '✓ Been There') : (state.lang === 'zh' ? '打卡' : '✓ Stamp')}</button>
        <button class="comic-btn" data-share-spot="${sp.id}">Share ↗</button>
        <a class="comic-btn btn-cyan" href="${gmapsUrl}" target="_blank" rel="noopener noreferrer">Maps ↗</a>
        <a class="comic-btn" href="${escapeHtml(sp.url)}" target="_blank" rel="noopener noreferrer">Info ↗</a>
      </div>
    </div>
  `;
  card.querySelector('[data-save-spot]').addEventListener('click', () => {
    toggleSaveById(sp.id);
  });
  card.querySelector('[data-visit-spot]').addEventListener('click', () => {
    toggleVisitedById(sp.id);
  });
  card.querySelector('[data-share-spot]').addEventListener('click', e => {
    shareItem({
      title: `${sp.name} — HK POP!`,
      text: `${sp.name} (${sp.district}): ${sp.our_take || sp.must_try}`,
      hash: `#spot=${sp.id}`,
      buttonEl: e.currentTarget
    });
  });
  return card;
}

function renderEats(spots) {
  window.HK_SHOWDOWN?.renderDailySnacks(state.lang, shareItem);
  const monthKey = `${state.year}-${String(state.month + 1).padStart(2, '0')}`;
  const monthAll = state.spots.filter(s => s.month === monthKey);
  const triedCount = monthAll.filter(s => state.visitedIds.has(s.id)).length;
  if (els.stampProgress) {
    els.stampProgress.textContent = state.lang === 'zh'
      ? `本月已試 ${triedCount} / ${monthAll.length} 間`
      : `${triedCount} / ${monthAll.length} TRIED THIS MONTH`;
  }

  const trendingSpots = spots.filter(s => s.section === 'trending');
  const freshSpots = spots.filter(s => (s.section || 'new') === 'new');
  const missedSpots = spots.filter(s => s.section === 'missed');

  els.eatsTrendingSection.classList.toggle('hidden', trendingSpots.length === 0);
  els.eatsNewSection.classList.toggle('hidden', freshSpots.length === 0);
  els.eatsMissedSection.classList.toggle('hidden', missedSpots.length === 0);

  els.eatsGridTrending.innerHTML = '';
  trendingSpots.forEach(sp => els.eatsGridTrending.appendChild(buildSpotCard(sp)));

  els.eatsGridNew.innerHTML = '';
  freshSpots.forEach(sp => els.eatsGridNew.appendChild(buildSpotCard(sp)));

  els.eatsGridMissed.innerHTML = '';
  missedSpots.forEach(sp => els.eatsGridMissed.appendChild(buildSpotCard(sp)));
}

function switchView(viewName) {
  state.view = viewName;
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === viewName));
  document.querySelectorAll('[data-mob-view]').forEach(b => b.classList.toggle('active', b.dataset.mobView === viewName));
  render();
}

function toggleSaveById(id) {
  if (state.savedIds.has(id)) {
    state.savedIds.delete(id);
  } else {
    state.savedIds.add(id);
  }
  localStorage.setItem('hkpop_saved', JSON.stringify([...state.savedIds]));
  updateSavedCounter();
  render();
}

function toggleVisitedById(id) {
  const adding = !state.visitedIds.has(id);
  if (adding) {
    state.visitedIds.add(id);
    window.HK_EXT?.popBurst('YUM!');
  } else {
    state.visitedIds.delete(id);
  }
  localStorage.setItem('hkpop_visited', JSON.stringify([...state.visitedIds]));
  syncModalSaveButton();
  render();
}

/* ---------- ⚡ SPIN MY NIGHT (3-Panel Comic Strip Planner) ---------- */
function pickRandom(arr) {
  if (!arr || arr.length === 0) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateSpinPlan(vibe) {
  state.spinVibe = vibe;
  const spots = state.spots;
  const events = state.events;

  let eatPool = spots.filter(s => s.type !== 'bar');
  let goPool = events;
  let capPool = spots.filter(s => s.type === 'bar' || s.type === 'cafe');

  if (vibe === 'edm') {
    eatPool = spots.filter(s => s.district === 'Central' || s.district === 'TST & Yau Ma Tei');
    goPool = events.filter(e => e.category === 'edm');
    capPool = spots.filter(s => s.type === 'bar' || s.id.includes('sun-hing'));
  } else if (vibe === 'date') {
    eatPool = spots.filter(s => s.price_tier !== '$' && s.type === 'dining');
    goPool = events.filter(e => e.category === 'concerts' || e.category === 'art');
    capPool = spots.filter(s => s.type === 'bar');
  } else if (vibe === 'cheap') {
    eatPool = spots.filter(s => s.price_tier === '$' || s.price_tier === '$$');
    goPool = events.filter(e => e.is_free || e.category === 'art' || e.category === 'markets');
    capPool = spots.filter(s => s.type === 'cafe');
  } else if (vibe === 'family') {
    eatPool = spots.filter(s => s.kid_friendly || s.pet_friendly);
    goPool = events.filter(e => e.kid_friendly || e.pet_friendly);
    capPool = spots.filter(s => s.type === 'cafe' && (s.kid_friendly || s.pet_friendly));
  }

  const p1 = pickRandom(eatPool.length ? eatPool : spots);
  const sameDistrictEvents = p1 ? goPool.filter(e => e.district === p1.district) : [];
  const p2 = pickRandom(sameDistrictEvents.length ? sameDistrictEvents : (goPool.length ? goPool : events));
  const capFiltered = capPool.filter(s => !p1 || s.id !== p1.id);
  const p3 = pickRandom(capFiltered.length ? capFiltered : spots);

  state.currentPlan = { p1, p2, p3, vibe };
  renderSpinPanels();
}

function renderSpinPanels() {
  const plan = state.currentPlan;
  if (!plan || !els.spinPanels) return;
  const labels = state.lang === 'zh'
    ? ['01 · 食先', '02 · 主場', '03 · 續攤']
    : ['01 · EAT', '02 · GO', '03 · NIGHTCAP'];

  const panels = [
    { head: labels[0], cls: 'halftone-yellow', item: plan.p1, isEvent: false },
    { head: labels[1], cls: 'halftone-cyan',   item: plan.p2, isEvent: true },
    { head: labels[2], cls: 'halftone-red',    item: plan.p3, isEvent: false }
  ];

  els.spinPanels.innerHTML = '';
  panels.forEach(p => {
    const it = p.item;
    if (!it) return;
    const title = p.isEvent ? primaryText(it.title, it.title_zh) : primaryText(it.name, it.name_zh);
    const meta = p.isEvent
      ? `${formatPrettyDate(it.date)} · ${it.venue} (${it.district})`
      : `${it.district} · ${it.price_tier} · ${it.mtr}`;
    const note = it.our_take || (p.isEvent ? it.blurb : it.must_try);

    const card = document.createElement('div');
    card.className = 'strip-panel';
    card.innerHTML = `
      <div class="strip-panel-head ${p.cls}">
        <span>${p.head}</span>
        <span style="font-size:12px;font-family:var(--font-mono);">${escapeHtml(it.district)}</span>
      </div>
      <div class="strip-panel-body">
        <div class="strip-panel-title">${escapeHtml(title)}</div>
        <div class="strip-panel-meta">${escapeHtml(meta)}</div>
        <div class="strip-panel-note">${escapeHtml(note)}</div>
      </div>
    `;
    card.style.cursor = 'pointer';
    card.addEventListener('click', () => {
      els.spinModal.classList.remove('open');
      if (p.isEvent) openModal(it);
      else jumpToSpot(it.id);
    });
    els.spinPanels.appendChild(card);
  });
}

function jumpToSpot(spotId) {
  switchView('eats');
  setTimeout(() => {
    const el = document.querySelector(`[data-spot-id="${CSS.escape(spotId)}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('spot-highlight');
      setTimeout(() => el.classList.remove('spot-highlight'), 2400);
    }
  }, 80);
}

async function shareItem({ title, text, hash, buttonEl }) {
  const shareUrl = `${window.location.origin}${window.location.pathname}${hash}`;
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url: shareUrl });
      return;
    } catch (_) {
      // User cancelled or fallback to clipboard
    }
  }
  try {
    await navigator.clipboard.writeText(shareUrl);
    showToast('✓ Link copied — ready to paste in WhatsApp!');
    if (buttonEl) {
      const orig = buttonEl.textContent;
      buttonEl.textContent = '✓ Copied!';
      setTimeout(() => { buttonEl.textContent = orig; }, 1600);
    }
  } catch (_) {
    window.location.hash = hash;
  }
}

function handleDeepLink() {
  const h = window.location.hash || '';
  if (h.startsWith('#event=')) {
    const id = decodeURIComponent(h.slice('#event='.length));
    const ev = state.events.find(e => e.id === id);
    if (ev) {
      const [y, m] = ev.date.split('-').map(Number);
      state.year = y;
      state.month = m - 1;
      render();
      openModal(ev);
    }
  } else if (h.startsWith('#spot=')) {
    const id = decodeURIComponent(h.slice('#spot='.length));
    const sp = state.spots.find(s => s.id === id);
    if (sp) {
      const [y, m] = sp.month.split('-').map(Number);
      state.year = y;
      state.month = m - 1;
      jumpToSpot(id);
    }
  } else if (h.startsWith('#poll=')) {
    const ids = decodeURIComponent(h.slice('#poll='.length)).split(',').filter(Boolean);
    window.HK_SHOWDOWN?.openPoll(ids, state.events, state.spots, shareItem);
  }
}

/* ---------- Modal + Day Overflow Popout + Save + .ICS Export ---------- */
function openDayModal(dateStr, dayEvents) {
  state.activeEvent = null;
  els.modalTop.className = 'modal-top halftone-yellow';
  els.modalCat.textContent = `${formatPrettyDate(dateStr)} · ${dayEvents.length} EVENTS`;
  els.modalTitle.textContent = `Everything on ${formatPrettyDate(dateStr)}`;
  els.modalTitleZh.textContent = 'Click any event below for details & .ICS export';
  els.modalTake.classList.add('hidden');
  els.modalBlurb.classList.add('hidden');
  document.querySelector('.detail-grid').classList.add('hidden');
  document.querySelector('.modal-actions').classList.add('hidden');

  let stack = document.getElementById('dayListStack');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'dayListStack';
    stack.className = 'day-list-stack';
    els.modalBlurb.parentNode.insertBefore(stack, els.modalBlurb);
  }
  stack.classList.remove('hidden');
  stack.innerHTML = '';

  dayEvents.forEach(ev => {
    const meta = CATEGORY_META[ev.category] || CATEGORY_META.art;
    const item = document.createElement('button');
    item.className = 'day-list-item';
    item.innerHTML = `
      <div>
        <div style="font-weight:700;font-size:14px;">${escapeHtml(ev.title)}</div>
        <div style="font-size:11.5px;color:#555;margin-top:2px;">${escapeHtml(ev.time)} · ${escapeHtml(ev.venue)} (${escapeHtml(ev.district)})</div>
      </div>
      <span class="day-list-pill ${meta.cls}">${meta.short} ${ev.is_free ? 'FREE' : escapeHtml(ev.price)}</span>
    `;
    item.addEventListener('click', () => openModal(ev));
    stack.appendChild(item);
  });

  els.modal.classList.add('open');
}

function openModal(ev) {
  state.activeEvent = ev;
  const meta = CATEGORY_META[ev.category] || CATEGORY_META.art;
  const stack = document.getElementById('dayListStack');
  if (stack) stack.classList.add('hidden');
  els.modalBlurb.classList.remove('hidden');
  document.querySelector('.detail-grid').classList.remove('hidden');
  document.querySelector('.modal-actions').classList.remove('hidden');

  els.modalTop.className = `modal-top ${meta.cls}`;
  els.modalCat.textContent = `${meta.short} ${meta.label.toUpperCase()}`;
  els.modalTitle.textContent = ev.title;
  els.modalTitleZh.textContent = ev.title_zh;
  if (ev.our_take) {
    els.modalTake.innerHTML = `<span class="insider-label">HK POP! TAKE</span>${escapeHtml(ev.our_take)}`;
    els.modalTake.classList.remove('hidden');
  } else {
    els.modalTake.classList.add('hidden');
  }
  els.modalBlurb.textContent = ev.blurb;
  els.modalDateTime.textContent = `${formatPrettyDate(ev.date)} · ${ev.time}`;
  els.modalPrice.textContent = ev.is_free ? 'FREE ADMISSION!' : ev.price;
  els.modalVenue.textContent = `${ev.venue} (${ev.district})`;
  els.modalMtr.textContent = ev.mtr;
  els.btnModalLink.href = ev.url || '#';

  syncModalSaveButton();
  els.modal.classList.add('open');
}

function closeModal() {
  els.modal.classList.remove('open');
  state.activeEvent = null;
}

function syncModalSaveButton() {
  if (!state.activeEvent) return;
  const saved = state.savedIds.has(state.activeEvent.id);
  els.btnModalSave.textContent = saved ? '★ Saved!' : '☆ Save Event';
  els.btnModalSave.classList.toggle('active', saved);
  if (els.btnModalVisited) {
    const visited = state.visitedIds.has(state.activeEvent.id);
    els.btnModalVisited.textContent = visited ? '✓ Been There!' : '✓ Been There';
    els.btnModalVisited.classList.toggle('active', visited);
  }
}

function toggleSaveActive() {
  if (!state.activeEvent) return;
  const id = state.activeEvent.id;
  if (state.savedIds.has(id)) {
    state.savedIds.delete(id);
  } else {
    state.savedIds.add(id);
  }
  localStorage.setItem('hkpop_saved', JSON.stringify([...state.savedIds]));
  updateSavedCounter();
  syncModalSaveButton();
  render();
}

function updateSavedCounter() {
  els.savedCount.textContent = String(state.savedIds.size);
}

function downloadIcs(ev) {
  const dateCompact = ev.date.replace(/-/g, '');
  const timeMatch = ev.time.match(/(\d{2}):(\d{2})\s*[–-]\s*(\d{2}):(\d{2})/);
  let dtStart = `DTSTART;VALUE=DATE:${dateCompact}`;
  let dtEnd = `DTEND;VALUE=DATE:${dateCompact}`;

  if (timeMatch) {
    const [, sh, sm, eh, em] = timeMatch;
    dtStart = `DTSTART;TZID=Asia/Hong_Kong:${dateCompact}T${sh}${sm}00`;
    dtEnd = `DTEND;TZID=Asia/Hong_Kong:${dateCompact}T${eh}${em}00`;
  }

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HK POP!//Hong Kong Events Calendar//EN',
    'BEGIN:VEVENT',
    `UID:${ev.id}@hkpop.local`,
    dtStart,
    dtEnd,
    `SUMMARY:${ev.title} (${ev.title_zh})`,
    `LOCATION:${ev.venue}, ${ev.district}, Hong Kong`,
    `DESCRIPTION:${ev.blurb}\\nMTR: ${ev.mtr}\\nPrice: ${ev.price}\\nInfo: ${ev.url}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${ev.id}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast('📅 Downloaded .ICS calendar file!');
}

/* ---------- Utilities ---------- */
function formatPrettyDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  return `${days[dt.getDay()]} · ${MONTH_NAMES[m - 1]} ${String(d).padStart(2, '0')}`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ---------- Event Listeners ---------- */
document.querySelectorAll('[data-view]').forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

document.getElementById('btnTeaserAll').addEventListener('click', () => switchView('eats'));

document.querySelectorAll('#categoryStrip .cat-pill').forEach(pill => {
  pill.addEventListener('click', () => {
    state.category = pill.dataset.cat;
    document.querySelectorAll('#categoryStrip .cat-pill').forEach(p => p.classList.toggle('active', p === pill));
    render();
  });
});

document.querySelectorAll('#eatsFilterStrip .cat-pill').forEach(pill => {
  pill.addEventListener('click', () => {
    state.eatsFilter = pill.dataset.eats;
    document.querySelectorAll('#eatsFilterStrip .cat-pill').forEach(p => p.classList.toggle('active', p === pill));
    render();
  });
});

els.districtSelect.addEventListener('change', e => {
  state.district = e.target.value;
  render();
});

els.searchInput.addEventListener('input', e => {
  state.search = e.target.value;
  if (els.mobileSearchProxy) els.mobileSearchProxy.value = state.search;
  render();
});

if (els.mobileSearchProxy) {
  els.mobileSearchProxy.addEventListener('input', e => {
    state.search = e.target.value;
    els.searchInput.value = state.search;
    render();
  });
}

if (els.btnMobileFilters) {
  els.btnMobileFilters.addEventListener('click', () => {
    const open = els.filterInputs.classList.toggle('mobile-open');
    document.getElementById('mtrLineBar')?.classList.toggle('mobile-open', open);
    els.btnMobileFilters.classList.toggle('active', open);
    els.btnMobileFilters.setAttribute('aria-expanded', String(open));
  });
}

// Native iPhone Bottom Tab Bar + Drawer Quick Actions
document.querySelectorAll('[data-mob-view]').forEach(btn => {
  btn.addEventListener('click', () => {
    switchView(btn.dataset.mobView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
});
document.getElementById('btnMobSpin')?.addEventListener('click', () => {
  generateSpinPlan(state.spinVibe);
  els.spinModal.classList.add('open');
});
document.getElementById('btnMobileZine')?.addEventListener('click', () => {
  window.HK_EXT?.openZine(getFilteredEvents(true), getFilteredSpots(), state.lang, openModal, jumpToSpot);
});
document.getElementById('btnMobileGridToggle')?.addEventListener('click', () => {
  state.calMode = state.calMode === 'ribbon' ? 'grid' : 'ribbon';
  render();
});

els.btnFreeOnly.addEventListener('click', () => {
  state.freeOnly = !state.freeOnly;
  els.btnFreeOnly.classList.toggle('active', state.freeOnly);
  els.btnFreeOnly.setAttribute('aria-pressed', String(state.freeOnly));
  render();
});

els.btnGemsOnly.addEventListener('click', () => {
  state.gemsOnly = !state.gemsOnly;
  els.btnGemsOnly.classList.toggle('active', state.gemsOnly);
  els.btnGemsOnly.setAttribute('aria-pressed', String(state.gemsOnly));
  render();
});

els.btnKidOnly.addEventListener('click', () => {
  state.kidOnly = !state.kidOnly;
  els.btnKidOnly.classList.toggle('active', state.kidOnly);
  els.btnKidOnly.setAttribute('aria-pressed', String(state.kidOnly));
  render();
});

els.btnPetOnly.addEventListener('click', () => {
  state.petOnly = !state.petOnly;
  els.btnPetOnly.classList.toggle('active', state.petOnly);
  els.btnPetOnly.setAttribute('aria-pressed', String(state.petOnly));
  render();
});

els.btnIndoorOnly.addEventListener('click', () => {
  state.indoorOnly = !state.indoorOnly;
  els.btnIndoorOnly.classList.toggle('active', state.indoorOnly);
  els.btnIndoorOnly.setAttribute('aria-pressed', String(state.indoorOnly));
  render();
});

if (els.btnVisitedOnly) {
  els.btnVisitedOnly.addEventListener('click', () => {
    state.visitedOnly = !state.visitedOnly;
    els.btnVisitedOnly.classList.toggle('active', state.visitedOnly);
    els.btnVisitedOnly.setAttribute('aria-pressed', String(state.visitedOnly));
    render();
  });
}

if (els.btnLangToggle) {
  els.btnLangToggle.addEventListener('click', () => {
    state.lang = state.lang === 'en' ? 'zh' : 'en';
    localStorage.setItem('hkpop_lang', state.lang);
    applyLang();
    render();
  });
}

if (els.btnSpinNight) {
  els.btnSpinNight.addEventListener('click', () => {
    generateSpinPlan(state.spinVibe);
    els.spinModal.classList.add('open');
  });
}

document.getElementById('spinClose')?.addEventListener('click', () => {
  els.spinModal.classList.remove('open');
});
els.spinModal?.addEventListener('click', e => {
  if (e.target === els.spinModal) els.spinModal.classList.remove('open');
});
document.querySelectorAll('#spinVibes .cat-pill').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#spinVibes .cat-pill').forEach(b => b.classList.toggle('active', b === btn));
    generateSpinPlan(btn.dataset.vibe);
  });
});
document.getElementById('btnRespin')?.addEventListener('click', () => generateSpinPlan(state.spinVibe));
document.getElementById('btnSharePlan')?.addEventListener('click', e => {
  const p = state.currentPlan;
  if (!p) return;
  const lines = [
    '⚡ HK POP! Tonight Plan:',
    p.p1 ? `1) Eat: ${p.p1.name} (${p.p1.district})` : '',
    p.p2 ? `2) Go: ${p.p2.title} @ ${p.p2.venue}` : '',
    p.p3 ? `3) Nightcap: ${p.p3.name} (${p.p3.district})` : ''
  ].filter(Boolean).join('\n');
  shareItem({
    title: 'HK POP! — My 3-Panel HK Night Plan',
    text: lines,
    hash: p.p2 ? `#event=${p.p2.id}` : '',
    buttonEl: e.currentTarget
  });
});

if (els.btnModalVisited) {
  els.btnModalVisited.addEventListener('click', () => {
    if (state.activeEvent) toggleVisitedById(state.activeEvent.id);
  });
}

els.btnWeekendOnly.addEventListener('click', () => {
  state.weekendOnly = !state.weekendOnly;
  els.btnWeekendOnly.classList.toggle('active', state.weekendOnly);
  els.btnWeekendOnly.setAttribute('aria-pressed', String(state.weekendOnly));
  render();
});

els.btnSavedFilter.addEventListener('click', () => {
  if (window.HK_SHOWDOWN) {
    window.HK_SHOWDOWN.openSavedDeck(
      state.events,
      state.spots,
      state.savedIds,
      state.lang,
      openModal,
      jumpToSpot,
      shareItem,
      () => {
        state.savedIds.clear();
        localStorage.setItem('hkpop_saved', '[]');
        updateSavedCounter();
        render();
      }
    );
    return;
  }
  state.savedOnly = !state.savedOnly;
  els.btnSavedFilter.classList.toggle('active', state.savedOnly);
  render();
});

function setQuickRange(mode) {
  state.quickRange = state.quickRange === mode ? 'none' : mode;
  els.btnQuickTonight.classList.toggle('active', state.quickRange === 'tonight');
  els.btnQuickTonight.setAttribute('aria-pressed', String(state.quickRange === 'tonight'));
  els.btnQuickWeekend.classList.toggle('active', state.quickRange === 'this_weekend');
  els.btnQuickWeekend.setAttribute('aria-pressed', String(state.quickRange === 'this_weekend'));
  if (state.quickRange !== 'none' && state.view === 'eats') {
    switchView('calendar');
    return;
  }
  render();
}

els.btnQuickTonight.addEventListener('click', () => setQuickRange('tonight'));
els.btnQuickWeekend.addEventListener('click', () => setQuickRange('this_weekend'));

els.btnCalGridMode.addEventListener('click', () => {
  state.calMode = 'grid';
  render();
});

els.btnCalRibbonMode.addEventListener('click', () => {
  state.calMode = 'ribbon';
  render();
});

els.btnMapToggleEats.addEventListener('click', () => {
  state.mapShowEats = !state.mapShowEats;
  els.btnMapToggleEats.classList.toggle('active', state.mapShowEats);
  els.btnMapToggleEats.textContent = state.mapShowEats ? '✓ Showing New Eats on Map' : '+ Show New Eats on Map';
  render();
});

els.btnModalShare.addEventListener('click', e => {
  if (!state.activeEvent) return;
  const ev = state.activeEvent;
  shareItem({
    title: `${ev.title} — HK POP!`,
    text: `${ev.title} (${formatPrettyDate(ev.date)} · ${ev.venue}): ${ev.our_take || ev.blurb}`,
    hash: `#event=${ev.id}`,
    buttonEl: e.currentTarget
  });
});

document.getElementById('btnModalPoster')?.addEventListener('click', () => {
  if (state.activeEvent) generateEventPoster(state.activeEvent);
});

document.getElementById('btnSpinPoster')?.addEventListener('click', () => {
  if (state.currentPlan) generateSpinPoster(state.currentPlan);
});

// Wire MTR / Near Me / Sunday Zine / Submit Gem
document.getElementById('btnNearMe')?.addEventListener('click', e => {
  window.HK_EXT?.requestNearMe(e.currentTarget, render);
});
document.getElementById('btnOpenZine')?.addEventListener('click', () => {
  window.HK_EXT?.openZine(getFilteredEvents(true), getFilteredSpots(), state.lang, openModal, jumpToSpot);
});
document.getElementById('zineClose')?.addEventListener('click', () => {
  document.getElementById('zineModal')?.classList.remove('open');
});
document.getElementById('zineModal')?.addEventListener('click', e => {
  if (e.target.id === 'zineModal') e.currentTarget.classList.remove('open');
});
document.getElementById('btnPrintZine')?.addEventListener('click', () => window.print());

document.getElementById('btnOpenSubmitGem')?.addEventListener('click', () => {
  document.getElementById('submitGemModal')?.classList.add('open');
});
document.getElementById('submitGemClose')?.addEventListener('click', () => {
  document.getElementById('submitGemModal')?.classList.remove('open');
});
document.getElementById('submitGemModal')?.addEventListener('click', e => {
  if (e.target.id === 'submitGemModal') e.currentTarget.classList.remove('open');
});
document.getElementById('submitGemForm')?.addEventListener('submit', e => {
  e.preventDefault();
  window.HK_EXT?.submitGemForm(e.currentTarget);
});

// Wire 3-Stop Neighborhood Food Crawl
document.getElementById('btnOpenCrawl')?.addEventListener('click', () => {
  window.HK_EXT?.openFoodCrawl(state.spots, state.lang, jumpToSpot);
});
document.getElementById('crawlClose')?.addEventListener('click', () => {
  document.getElementById('crawlModal')?.classList.remove('open');
});
document.getElementById('crawlModal')?.addEventListener('click', e => {
  if (e.target.id === 'crawlModal') e.currentTarget.classList.remove('open');
});
document.querySelectorAll('#crawlAreas .cat-pill').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#crawlAreas .cat-pill').forEach(b => b.classList.toggle('active', b === btn));
    window.HK_EXT?.buildCrawl(btn.dataset.area, state.spots, state.lang, jumpToSpot);
  });
});
document.getElementById('btnShuffleCrawl')?.addEventListener('click', () => {
  window.HK_EXT?.buildCrawl(window.HK_EXT.crawlArea, state.spots, state.lang, jumpToSpot);
});
document.getElementById('btnShareCrawl')?.addEventListener('click', e => {
  const c = window.HK_EXT?.currentCrawl;
  if (!c) return;
  const lines = [
    `🍜 HK POP! ${c.areaKey} 3-Stop Food Crawl:`,
    ...c.stops.map((sp, i) => `${i + 1}) ${sp.name} (${sp.price_tier}) — ${sp.must_try.slice(0, 75)}`)
  ].join('\n');
  shareItem({
    title: `HK POP! — ${c.areaKey} 3-Stop Food Crawl`,
    text: lines,
    hash: c.stops[0] ? `#spot=${c.stops[0].id}` : '',
    buttonEl: e.currentTarget
  });
});

// Wire ⚔️ Food Fight!, 🌙 Kowloon Neon Theme, and 🗓️ Weekend Deck Close
document.getElementById('btnThemeToggle')?.addEventListener('click', () => {
  window.HK_SHOWDOWN?.toggleTheme();
});
document.getElementById('btnOpenFight')?.addEventListener('click', () => {
  window.HK_SHOWDOWN?.openFoodFight(state.spots, state.lang, jumpToSpot, shareItem);
});
document.getElementById('fightClose')?.addEventListener('click', () => {
  document.getElementById('fightModal')?.classList.remove('open');
});
document.getElementById('fightModal')?.addEventListener('click', e => {
  if (e.target.id === 'fightModal') e.currentTarget.classList.remove('open');
});
document.getElementById('deckClose')?.addEventListener('click', () => {
  document.getElementById('deckModal')?.classList.remove('open');
});
document.getElementById('deckModal')?.addEventListener('click', e => {
  if (e.target.id === 'deckModal') e.currentTarget.classList.remove('open');
});

// Wire 🎡 Roulette Wheel & 🗳️ Group Poll
document.getElementById('btnOpenWheel')?.addEventListener('click', () => {
  const pool = getFilteredSpots();
  window.HK_SHOWDOWN?.openWheel(pool.length >= 2 ? pool : state.spots, jumpToSpot);
});
document.getElementById('btnShuffleSnacks')?.addEventListener('click', e => {
  if (!window.HK_SHOWDOWN) return;
  window.HK_SHOWDOWN.snackOffset += 1;
  window.HK_EXT?.popBurst('CRUNCH!', e.clientX, e.clientY);
  window.HK_SHOWDOWN.renderDailySnacks(state.lang, shareItem);
});
document.getElementById('btnSpinWheelNow')?.addEventListener('click', () => {
  window.HK_SHOWDOWN?.spinWheel();
});
document.getElementById('btnWheelGo')?.addEventListener('click', () => {
  const w = window.HK_SHOWDOWN?.wheelWinner;
  if (w) {
    document.getElementById('wheelModal')?.classList.remove('open');
    jumpToSpot(w.id);
  }
});
document.getElementById('wheelClose')?.addEventListener('click', () => {
  document.getElementById('wheelModal')?.classList.remove('open');
});
document.getElementById('wheelModal')?.addEventListener('click', e => {
  if (e.target.id === 'wheelModal') e.currentTarget.classList.remove('open');
});
document.getElementById('pollClose')?.addEventListener('click', () => {
  document.getElementById('pollModal')?.classList.remove('open');
});
document.getElementById('pollModal')?.addEventListener('click', e => {
  if (e.target.id === 'pollModal') e.currentTarget.classList.remove('open');
});

// Wire 💬 Ask HK POP! Concierge + IG Caption Auto-Fill
document.getElementById('btnOpenAsk')?.addEventListener('click', () => {
  document.getElementById('askModal')?.classList.add('open');
  setTimeout(() => document.getElementById('askInput')?.focus(), 80);
});
document.getElementById('askClose')?.addEventListener('click', () => {
  document.getElementById('askModal')?.classList.remove('open');
});
document.getElementById('askModal')?.addEventListener('click', e => {
  if (e.target.id === 'askModal') e.currentTarget.classList.remove('open');
});
document.getElementById('askForm')?.addEventListener('submit', e => {
  e.preventDefault();
  const q = document.getElementById('askInput')?.value || '';
  window.HK_SHOWDOWN?.runAskConcierge(q, state.events, state.spots, openModal, jumpToSpot);
});
document.querySelectorAll('#askPrompts [data-ask-q]').forEach(btn => {
  btn.addEventListener('click', () => {
    const inp = document.getElementById('askInput');
    if (inp) inp.value = btn.dataset.askQ;
    window.HK_SHOWDOWN?.runAskConcierge(btn.dataset.askQ, state.events, state.spots, openModal, jumpToSpot);
  });
});

document.getElementById('btnParseIg')?.addEventListener('click', () => {
  const txt = (document.getElementById('igCaptionPaste')?.value || '').trim();
  const form = document.getElementById('submitGemForm');
  if (!txt || !form) return;
  const firstLine = txt.split(/[\n.!|]/)[0].trim().slice(0, 70);
  if (firstLine) form.gemName.value = firstLine;
  const tl = txt.toLowerCase();
  const distMap = [
    ['Wan Chai', ['wan chai', 'wanchai', 'starstreet']],
    ['Causeway Bay', ['causeway bay', 'cwb', 'tai hang', 'tin hau']],
    ['West Kowloon', ['west kowloon', 'westk', 'm+']],
    ['TST & Yau Ma Tei', ['tst', 'tsim sha tsui', 'jordan', 'mong kok']],
    ['Sham Shui Po', ['sham shui po', 'tai nan']],
    ['Central', ['central', 'sheung wan', 'soho', 'lkf', 'peel']]
  ];
  for (const [d, kws] of distMap) {
    if (kws.some(k => tl.includes(k))) { form.gemDistrict.value = d; break; }
  }
  const dateM = txt.match(/\b(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2}|\d{1,2}\/\d{1,2})\b/i);
  const priceM = txt.match(/\b(free|hk\$\s?\d+|\$\d+)\b/i);
  form.gemMeta.value = [dateM?.[0], priceM?.[0]].filter(Boolean).join(' · ') || 'See IG flyer';
  form.gemTake.value = txt.slice(0, 180);
  showToast('✓ Auto-filled from IG caption!');
});

// Power-user keyboard shortcuts (/ = search, S = Spin My Night, ←/→ = months, Esc = close all modals)
document.addEventListener('keydown', e => {
  const tag = (document.activeElement?.tagName || '').toLowerCase();
  if (e.key === 'Escape') {
    ['eventModal', 'spinModal', 'crawlModal', 'zineModal', 'submitGemModal', 'fightModal', 'deckModal', 'wheelModal', 'pollModal', 'askModal']
      .forEach(id => document.getElementById(id)?.classList.remove('open'));
    return;
  }
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
  if (e.key === '/') {
    e.preventDefault();
    (els.mobileSearchProxy && getComputedStyle(els.mobileSearchProxy).display !== 'none'
      ? els.mobileSearchProxy
      : els.searchInput)?.focus();
  } else if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey) {
    generateSpinPlan(state.spinVibe);
    els.spinModal.classList.add('open');
  } else if (e.key === 'ArrowLeft') {
    document.getElementById('btnPrevMonth')?.click();
  } else if (e.key === 'ArrowRight') {
    document.getElementById('btnNextMonth')?.click();
  }
});

window.addEventListener('hashchange', handleDeepLink);

document.getElementById('btnPrevMonth').addEventListener('click', () => {
  state.quickRange = 'none';
  els.btnQuickTonight.classList.remove('active');
  els.btnQuickWeekend.classList.remove('active');
  state.month -= 1;
  if (state.month < 0) { state.month = 11; state.year -= 1; }
  render();
});

document.getElementById('btnNextMonth').addEventListener('click', () => {
  state.quickRange = 'none';
  els.btnQuickTonight.classList.remove('active');
  els.btnQuickWeekend.classList.remove('active');
  state.month += 1;
  if (state.month > 11) { state.month = 0; state.year += 1; }
  render();
});

document.getElementById('btnResetFilters').addEventListener('click', () => {
  state.category = 'all';
  state.eatsFilter = 'all';
  state.district = 'all';
  state.search = '';
  state.freeOnly = false;
  state.gemsOnly = false;
  state.kidOnly = false;
  state.petOnly = false;
  state.weekendOnly = false;
  state.savedOnly = false;
  els.searchInput.value = '';
  els.districtSelect.value = 'all';
  els.btnFreeOnly.classList.remove('active');
  els.btnGemsOnly.classList.remove('active');
  els.btnKidOnly.classList.remove('active');
  els.btnPetOnly.classList.remove('active');
  els.btnWeekendOnly.classList.remove('active');
  els.btnSavedFilter.classList.remove('active');
  document.querySelectorAll('#categoryStrip .cat-pill').forEach(p => p.classList.toggle('active', p.dataset.cat === 'all'));
  document.querySelectorAll('#eatsFilterStrip .cat-pill').forEach(p => p.classList.toggle('active', p.dataset.eats === 'all'));
  render();
});

document.getElementById('modalClose').addEventListener('click', closeModal);
els.modal.addEventListener('click', e => { if (e.target === els.modal) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
els.btnModalSave.addEventListener('click', toggleSaveActive);
els.btnModalIcs.addEventListener('click', () => {
  if (state.activeEvent) downloadIcs(state.activeEvent);
});

loadEvents();
