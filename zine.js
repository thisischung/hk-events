/* =====================================================================
   HK POP! — Signature Pop-Art Modules (zine.js)
   1. Interactive Hong Kong MTR Line Explorer (Island, Tsuen Wan, Tung Chung, Tuen Ma, South Island)
   2. "Near Me" Live GPS Distance Calculator & Closest-First Sort (works on iPhone + Desktop fallback)
   3. "Sunday Comic Edition" — Auto-Generated Multi-Panel Weekend Newspaper Zine Spread
   4. "+ Submit a Hidden Gem" Zero-Backend GitHub Issue Submitter
   5. Roy Lichtenstein Onomatopoeia Micro-Bursts (POW!, ZAP!, POP!, YUM!)
   ===================================================================== */

const MTR_LINES = [
  {
    id: 'island',
    name: 'Island Line',
    name_zh: '港島綫',
    color: '#0071CE',
    text: '#FFFFFF',
    districts: ['Central', 'Wan Chai', 'Causeway Bay']
  },
  {
    id: 'tsuenwan',
    name: 'Tsuen Wan Line',
    name_zh: '荃灣綫',
    color: '#E2231A',
    text: '#FFFFFF',
    districts: ['Central', 'TST & Yau Ma Tei', 'Sham Shui Po', 'Sai Kung & NT']
  },
  {
    id: 'tungchung',
    name: 'Tung Chung / Airport',
    name_zh: '東涌 / 機場快綫',
    color: '#F7941D',
    text: '#111111',
    districts: ['Central', 'West Kowloon', 'Lantau & Islands']
  },
  {
    id: 'tuenma',
    name: 'Tuen Ma Line',
    name_zh: '屯馬綫',
    color: '#9A3820',
    text: '#FFFFFF',
    districts: ['West Kowloon', 'TST & Yau Ma Tei', 'Kowloon East']
  },
  {
    id: 'southisland',
    name: 'South Island / Stanley',
    name_zh: '南港島 / 赤柱',
    color: '#C6CE00',
    text: '#111111',
    districts: ['Southern', 'Central']
  }
];

window.HK_EXT = {
  activeMtrLine: null,
  userCoords: null,

  /* ---- 1. Onomatopoeia Pop-Art Burst ---- */
  popBurst(word, x, y) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = document.createElement('div');
    el.className = 'pop-burst-fx';
    el.textContent = word;
    const px = typeof x === 'number' ? x : window.innerWidth / 2;
    const py = typeof y === 'number' ? y : window.innerHeight / 2;
    el.style.left = `${px}px`;
    el.style.top = `${py}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 750);
  },

  /* ---- 2. Haversine Distance (km) ---- */
  distanceKm(lat1, lng1, lat2, lng2) {
    if (typeof lat1 !== 'number' || typeof lat2 !== 'number') return null;
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  },

  formatDist(km) {
    if (km === null || km === undefined) return '';
    if (km < 1) return `${Math.round(km * 1000)}m away`;
    return `${km.toFixed(1)} km away`;
  },

  /* ---- 3. MTR Line Bar Renderer ---- */
  renderMtrBar(events, spots, lang, onSelect) {
    const bar = document.getElementById('mtrLineBar');
    if (!bar) return;
    bar.innerHTML = '';

    const allBtn = document.createElement('button');
    allBtn.className = `mtr-chip ${!this.activeMtrLine ? 'active' : ''}`;
    allBtn.innerHTML = `<span class="mtr-dot" style="background:#111"></span>${lang === 'zh' ? '全部港鐵綫' : 'All MTR Lines'}`;
    allBtn.addEventListener('click', () => {
      this.activeMtrLine = null;
      onSelect();
    });
    bar.appendChild(allBtn);

    MTR_LINES.forEach(line => {
      const count = events.filter(e => line.districts.includes(e.district)).length;
      const btn = document.createElement('button');
      btn.className = `mtr-chip ${this.activeMtrLine === line.id ? 'active' : ''}`;
      btn.innerHTML = `<span class="mtr-dot" style="background:${line.color}"></span>${lang === 'zh' ? line.name_zh : line.name} <span class="mtr-cnt">${count}</span>`;
      btn.addEventListener('click', e => {
        this.activeMtrLine = this.activeMtrLine === line.id ? null : line.id;
        this.popBurst('ZAP!', e.clientX, e.clientY);
        onSelect();
      });
      bar.appendChild(btn);
    });
  },

  matchesMtr(district) {
    if (!this.activeMtrLine) return true;
    const line = MTR_LINES.find(l => l.id === this.activeMtrLine);
    return line ? line.districts.includes(district) : true;
  },

  /* ---- 4. Near Me GPS Handler ---- */
  requestNearMe(btn, onDone) {
    if (this.userCoords) {
      this.userCoords = null;
      btn.classList.remove('active');
      btn.textContent = '📍 Near Me';
      onDone();
      return;
    }

    const applyCoords = (lat, lng, label) => {
      this.userCoords = { lat, lng, label };
      btn.classList.add('active');
      btn.textContent = `📍 ${label} ✕`;
      this.popBurst('PING!', window.innerWidth / 2, 180);
      onDone();
    };

    if (!navigator.geolocation) {
      applyCoords(22.2819, 114.1556, 'Central HK');
      return;
    }

    btn.textContent = '📍 Locating…';
    navigator.geolocation.getCurrentPosition(
      pos => {
        const { latitude, longitude } = pos.coords;
        // If user is physically in HK (lat 22.1–22.6, lng 113.8–114.5), use exact GPS;
        // otherwise gracefully anchor to Central HK so testing abroad still works!
        const inHk = latitude >= 22.1 && latitude <= 22.6 && longitude >= 113.8 && longitude <= 114.5;
        if (inHk) {
          applyCoords(latitude, longitude, 'Near You');
        } else {
          applyCoords(22.2819, 114.1556, 'Central HK');
        }
      },
      () => {
        applyCoords(22.2819, 114.1556, 'Central HK');
      },
      { timeout: 5000 }
    );
  },

  /* ---- 5. Sunday Comic Edition Zine Spread ---- */
  openZine(events, spots, lang, openEventFn, jumpSpotFn) {
    const modal = document.getElementById('zineModal');
    const spread = document.getElementById('zineSpread');
    if (!modal || !spread) return;

    const headliners = events.filter(e => e.category === 'concerts' || e.category === 'edm').slice(0, 4);
    const gems = events.filter(e => e.gem && e.is_free).slice(0, 3);
    const hotEats = spots.filter(s => s.section === 'trending' || s.our_take).slice(0, 4);

    const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const title = (en, zh) => (lang === 'zh' && zh) ? zh : en;
    const briefObj = window.HK_BRIEFING || null;
    const briefHtml = briefObj && briefObj.briefing
      ? `<div class="insider-bubble" style="margin-bottom:14px;"><span class="insider-label">EDITOR'S WEEKEND BRIEFING</span>${esc(briefObj.briefing)}</div>`
      : '';

    spread.innerHTML = `
      <div class="zine-page-head halftone-yellow">
        <div>
          <div class="zine-kicker">SUNDAY COMIC EDITION · HONG KONG</div>
          <div class="zine-mast">WHAT'S POPPING IN THE 852</div>
        </div>
        <div class="zine-stamp-box">ISSUE #12<br>DEC 2026</div>
      </div>
      ${briefHtml}

      <div class="zine-panels">
        <!-- PANEL A: BIG GIGS & UNDERGROUND DJS -->
        <div class="zine-panel zine-panel-wide">
          <div class="zine-panel-bar halftone-red"><span>01 · LOUD ROOMS &amp; HEADLINERS</span><span>CONCERTS + EDM</span></div>
          <div class="zine-panel-list">
            ${headliners.map(ev => `
              <div class="zine-row" data-zine-ev="${ev.id}">
                <span class="zine-date-chip">${ev.date.slice(5)}</span>
                <div>
                  <strong>${esc(title(ev.title, ev.title_zh))}</strong>
                  <div class="zine-sub">${esc(ev.venue)} · ${esc(ev.district)} ${ev.our_take ? '— <em>' + esc(ev.our_take.slice(0, 88)) + '…</em>' : ''}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- PANEL B: FREE HIDDEN GEMS -->
        <div class="zine-panel">
          <div class="zine-panel-bar halftone-cyan"><span>02 · $0 FREE GEMS</span><span>UNDER THE RADAR</span></div>
          <div class="zine-panel-list">
            ${gems.map(ev => `
              <div class="zine-row" data-zine-ev="${ev.id}">
                <span class="zine-date-chip free">FREE</span>
                <div>
                  <strong>${esc(title(ev.title, ev.title_zh))}</strong>
                  <div class="zine-sub">${ev.date.slice(5)} · ${esc(ev.venue)}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- PANEL C: BLOWING UP EATS -->
        <div class="zine-panel zine-panel-full">
          <div class="zine-panel-bar halftone-yellow"><span>03 · TABLES &amp; QUEUES WORTH YOUR NIGHT</span><span>BLOWING UP + NEW EATS</span></div>
          <div class="zine-eats-strip">
            ${hotEats.map(sp => `
              <div class="zine-eat-mini" data-zine-spot="${sp.id}">
                <div class="zine-eat-top"><span>${esc(sp.district)}</span><span>${esc(sp.price_tier)}</span></div>
                <strong>${esc(title(sp.name, sp.name_zh))}</strong>
                <p>${esc((sp.our_take || sp.must_try).slice(0, 105))}…</p>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    spread.querySelectorAll('[data-zine-ev]').forEach(el => {
      el.addEventListener('click', () => {
        const ev = events.find(x => x.id === el.dataset.zineEv);
        if (ev) {
          modal.classList.remove('open');
          openEventFn(ev);
        }
      });
    });
    spread.querySelectorAll('[data-zine-spot]').forEach(el => {
      el.addEventListener('click', () => {
        modal.classList.remove('open');
        jumpSpotFn(el.dataset.zineSpot);
      });
    });

    modal.classList.add('open');
  },

  /* ---- 7. 3-Stop Neighborhood Food Crawl Builder ---- */
  crawlArea: 'Central',
  currentCrawl: null,

  openFoodCrawl(spots, lang, jumpSpotFn) {
    const modal = document.getElementById('crawlModal');
    if (!modal) return;
    this.buildCrawl(this.crawlArea, spots, lang, jumpSpotFn);
    modal.classList.add('open');
  },

  buildCrawl(areaKey, spots, lang, jumpSpotFn) {
    this.crawlArea = areaKey;
    const panelsEl = document.getElementById('crawlPanels');
    const summaryEl = document.getElementById('crawlSummary');
    if (!panelsEl) return;

    const areaDistricts = {
      'Central': ['Central'],
      'Wan Chai & CWB': ['Wan Chai', 'Causeway Bay'],
      'Kowloon': ['TST & Yau Ma Tei', 'West Kowloon'],
      'Sham Shui Po': ['Sham Shui Po']
    };
    const allowed = areaDistricts[areaKey] || ['Central'];
    const pool = spots.filter(s => allowed.includes(s.district));
    const pick = arr => arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;

    const warmups = pool.filter(s => s.type === 'cafe' || s.under_100);
    const s1 = pick(warmups.length ? warmups : pool);
    const mains = pool.filter(s => s.type === 'dining' && (!s1 || s.id !== s1.id));
    const s2 = pick(mains.length ? mains : pool.filter(s => !s1 || s.id !== s1.id));
    const caps = pool.filter(s => (s.type === 'bar' || s.type === 'cafe') && (!s1 || s.id !== s1.id) && (!s2 || s.id !== s2.id));
    const s3 = pick(caps.length ? caps : pool.filter(s => (!s1 || s.id !== s1.id) && (!s2 || s.id !== s2.id)));

    const stops = [s1, s2, s3].filter(Boolean);
    this.currentCrawl = { areaKey, stops };

    let totalKm = 0;
    for (let i = 0; i < stops.length - 1; i++) {
      const d = this.distanceKm(stops[i].lat, stops[i].lng, stops[i + 1].lat, stops[i + 1].lng);
      if (d !== null) totalKm += d;
    }
    const walkMin = Math.max(5, Math.round(totalKm * 13));
    const tierEst = { '$': 85, '$$': 220, '$$$': 480 };
    const estHkd = stops.reduce((sum, sp) => sum + (tierEst[sp.price_tier] || 180), 0);
    if (summaryEl) {
      summaryEl.textContent = `${areaKey.toUpperCase()} · ${stops.length} STOPS · ~${totalKm.toFixed(1)} KM (${walkMin} MIN WALK) · EST. ~HK$${estHkd}/PERSON`;
    }

    const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const labels = [
      { head: lang === 'zh' ? '01 · 頭盤小食' : '01 · WARM-UP', cls: 'halftone-yellow' },
      { head: lang === 'zh' ? '02 · 主打必食' : '02 · MAIN EVENT', cls: 'halftone-red' },
      { head: lang === 'zh' ? '03 · 甜品 / 飲番杯' : '03 · SWEET / NIGHTCAP', cls: 'halftone-cyan' }
    ];

    panelsEl.innerHTML = '';
    stops.forEach((sp, idx) => {
      const lb = labels[idx] || labels[0];
      const card = document.createElement('div');
      card.className = 'strip-panel';
      card.style.cursor = 'pointer';
      card.innerHTML = `
        <div class="strip-panel-head ${lb.cls}">
          <span>${lb.head}</span>
          <span style="font-size:12px;font-family:var(--font-mono);">${esc(sp.price_tier)}</span>
        </div>
        <div class="strip-panel-body">
          <div class="strip-panel-title">${esc(lang === 'zh' && sp.name_zh ? sp.name_zh : sp.name)}</div>
          <div class="strip-panel-meta">${esc(sp.district)} · ${esc(sp.mtr)}</div>
          <div class="strip-panel-note"><strong>Order:</strong> ${esc(sp.must_try)}</div>
        </div>
      `;
      card.addEventListener('click', () => {
        document.getElementById('crawlModal')?.classList.remove('open');
        jumpSpotFn(sp.id);
      });
      panelsEl.appendChild(card);
    });
  },

  /* ---- 6. Community Hidden Gem Submitter ($0 via GitHub Issue) ---- */
  submitGemForm(form) {
    const kind = form.gemKind.value;
    const name = form.gemName.value.trim();
    const district = form.gemDistrict.value;
    const dateOrPrice = form.gemMeta.value.trim();
    const take = form.gemTake.value.trim();
    if (!name) return;

    const title = `[Gem Submission · ${kind}] ${name} (${district})`;
    const body = [
      `### New Hidden Gem Submission for HK POP!`,
      `- **Type:** ${kind}`,
      `- **Name:** ${name}`,
      `- **District:** ${district}`,
      `- **Date / Price / Venue:** ${dateOrPrice || 'TBA'}`,
      `- **Insider Take:** ${take || 'N/A'}`,
      ``,
      `_Submitted via HK POP! web app_`
    ].join('\n');

    const ghUrl = `https://github.com/thisischung/hk-events/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
    window.open(ghUrl, '_blank', 'noopener,noreferrer');
    document.getElementById('submitGemModal')?.classList.remove('open');
    this.popBurst('POW!', window.innerWidth / 2, window.innerHeight / 2);
    form.reset();
  }
};

// Register Offline-First MTR Service Worker
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
