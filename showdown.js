/* =====================================================================
   HK POP! — Signature Unique Features (showdown.js)
   1. ⚔️ FOOD FIGHT! — 4-Round Roy Lichtenstein 1-vs-1 Bracket to settle
      "What should we eat tonight?" in 10 seconds + WhatsApp Winner Share
   2. 🗓️ MY HK WEEKEND DECK — Full Saved Events + Restaurants Drawer with
      Multi-Event Bundle .ICS Calendar Download & WhatsApp List Share
   3. 🌙 KOWLOON NEON POP-ART THEME — Classic Newsprint vs OLED Neon Noir
   ===================================================================== */

window.HK_SHOWDOWN = {
  bracketPool: [],
  currentPair: [],
  round: 1,
  maxRounds: 4,
  winner: null,

  /* ---- 1. ⚔️ FOOD FIGHT! 1-vs-1 Showdown ---- */
  openFoodFight(spots, lang, jumpSpotFn, shareFn) {
    const modal = document.getElementById('fightModal');
    if (!modal || !spots || spots.length < 2) return;
    this.lang = lang;
    this.jumpSpotFn = jumpSpotFn;
    this.shareFn = shareFn;

    // Shuffle spots for a fresh 5-contender gauntlet (4 quick KOs -> 1 Champion)
    const shuffled = [...spots].sort(() => Math.random() - 0.5);
    this.bracketPool = shuffled.slice(0, 5);
    this.round = 1;
    this.maxRounds = Math.min(4, this.bracketPool.length - 1);
    this.winner = null;
    this.currentPair = [this.bracketPool.shift(), this.bracketPool.shift()];

    this.renderFight();
    modal.classList.add('open');
  },

  renderFight() {
    const stage = document.getElementById('fightStage');
    const prog = document.getElementById('fightProgress');
    if (!stage) return;

    const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const labelName = sp => (this.lang === 'zh' && sp.name_zh) ? sp.name_zh : sp.name;

    if (this.winner) {
      const w = this.winner;
      if (prog) prog.textContent = this.lang === 'zh' ? '🏆 今晚冠軍誕生！' : '🏆 TONIGHT’S CHAMPION!';
      const gmaps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(w.name + ' ' + w.district + ' Hong Kong')}`;
      stage.innerHTML = `
        <div class="fight-winner-card">
          <div class="winner-burst">WINNER!</div>
          <div class="fight-winner-hero" style="background-image:url('${esc(w.image || '')}')"></div>
          <div class="fight-winner-body">
            <div class="fight-meta">${esc(w.district)} · ${esc(w.price_tier)} · ${esc(w.cuisine)}</div>
            <h3>${esc(labelName(w))}</h3>
            <p class="fight-take">${esc(w.our_take || w.must_try)}</p>
            <div class="fight-mtr">MTR: ${esc(w.mtr)}</div>
            <div class="modal-actions" style="margin-top:12px;">
              <button class="comic-btn btn-red" id="btnFightGoSpot">View Card →</button>
              <a class="comic-btn btn-cyan" href="${gmaps}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>
              <button class="comic-btn btn-yellow" id="btnFightShareWin">Share Winner to WhatsApp ↗</button>
              <button class="comic-btn" id="btnFightRematch">↻ Rematch</button>
            </div>
          </div>
        </div>
      `;
      document.getElementById('btnFightGoSpot')?.addEventListener('click', () => {
        document.getElementById('fightModal')?.classList.remove('open');
        this.jumpSpotFn(w.id);
      });
      document.getElementById('btnFightShareWin')?.addEventListener('click', e => {
        this.shareFn({
          title: `🏆 HK POP! Food Fight Winner: ${w.name}`,
          text: `🏆 Food Fight settled it — we're eating at ${w.name} (${w.district}, ${w.price_tier})! Order: ${w.must_try}`,
          hash: `#spot=${w.id}`,
          buttonEl: e.currentTarget
        });
      });
      document.getElementById('btnFightRematch')?.addEventListener('click', () => {
        this.openFoodFight(window.__HK_ALL_SPOTS__ || [], this.lang, this.jumpSpotFn, this.shareFn);
      });
      return;
    }

    const [left, right] = this.currentPair;
    if (prog) {
      prog.textContent = this.lang === 'zh'
        ? `第 ${this.round} / ${this.maxRounds} 回合 — 揀一間！`
        : `ROUND ${this.round} OF ${this.maxRounds} — TAP YOUR PICK!`;
    }

    const cardHtml = (sp, side) => `
      <button class="fighter-card fighter-${side}" data-pick="${side}">
        <div class="fighter-img" style="background-image:url('${esc(sp.image || '')}')">
          <span class="fighter-price">${esc(sp.price_tier)} · ${esc(sp.district)}</span>
        </div>
        <div class="fighter-body">
          <div class="fighter-cuisine">${esc(sp.cuisine)}</div>
          <div class="fighter-name">${esc(labelName(sp))}</div>
          <div class="fighter-order"><strong>Order:</strong> ${esc(sp.must_try.slice(0, 95))}</div>
        </div>
      </button>
    `;

    stage.innerHTML = `
      <div class="fight-arena">
        ${cardHtml(left, 'left')}
        <div class="vs-starburst">VS!</div>
        ${cardHtml(right, 'right')}
      </div>
    `;

    stage.querySelectorAll('[data-pick]').forEach(btn => {
      btn.addEventListener('click', e => {
        const chosen = btn.dataset.pick === 'left' ? left : right;
        window.HK_EXT?.popBurst(this.round === this.maxRounds ? 'KO!!' : 'POW!', e.clientX, e.clientY);
        if (this.bracketPool.length === 0) {
          this.winner = chosen;
        } else {
          this.round += 1;
          this.currentPair = [chosen, this.bracketPool.shift()];
        }
        this.renderFight();
      });
    });
  },

  /* ---- 2. 🗓️ MY HK WEEKEND DECK (Saved Bundle + Multi-.ICS) ---- */
  openSavedDeck(events, spots, savedIds, lang, openEventFn, jumpSpotFn, shareFn, clearFn) {
    const modal = document.getElementById('deckModal');
    const body = document.getElementById('deckBody');
    if (!modal || !body) return;

    const savedEvents = events.filter(e => savedIds.has(e.id)).sort((a, b) => a.date.localeCompare(b.date));
    const savedSpots = spots.filter(s => savedIds.has(s.id));
    const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    if (savedEvents.length === 0 && savedSpots.length === 0) {
      body.innerHTML = `
        <div class="empty-state" style="box-shadow:none;border-width:2px;">
          <h3>YOUR DECK IS EMPTY!</h3>
          <p>Tap <strong>☆ Save</strong> on any event or restaurant to build your Hong Kong weekend lineup, then export everything to Apple/Google Calendar in one click.</p>
        </div>
      `;
      modal.classList.add('open');
      return;
    }

    body.innerHTML = `
      <div class="deck-actions-top">
        ${savedEvents.length > 0 ? `<button class="comic-btn btn-cyan" id="btnDeckIcs">📅 Export ${savedEvents.length} Event${savedEvents.length > 1 ? 's' : ''} (.ics)</button>` : ''}
        ${(savedEvents.length + savedSpots.length) >= 2 ? `<button class="comic-btn btn-red" id="btnDeckPoll">🗳️ Create Group Poll ↗</button>` : ''}
        <button class="comic-btn btn-yellow" id="btnDeckShare">Share My HK List ↗</button>
        <button class="comic-btn" id="btnDeckClear">Clear All</button>
      </div>
      ${savedEvents.length > 0 ? `
        <div class="deck-section-label">SAVED EVENTS (${savedEvents.length})</div>
        <div class="day-list-stack">
          ${savedEvents.map(ev => `
            <button class="day-list-item" data-deck-ev="${ev.id}">
              <div>
                <div style="font-weight:700;font-size:14px;">${esc(ev.title)}</div>
                <div style="font-size:11.5px;color:#555;">${esc(ev.date)} · ${esc(ev.time)} · ${esc(ev.venue)} (${esc(ev.district)})</div>
              </div>
              <span class="day-list-pill">${esc(ev.is_free ? 'FREE' : ev.price)}</span>
            </button>
          `).join('')}
        </div>
      ` : ''}
      ${savedSpots.length > 0 ? `
        <div class="deck-section-label" style="margin-top:14px;">SAVED EATS &amp; BARS (${savedSpots.length})</div>
        <div class="day-list-stack">
          ${savedSpots.map(sp => `
            <button class="day-list-item" data-deck-spot="${sp.id}">
              <div>
                <div style="font-weight:700;font-size:14px;">${esc(sp.name)}</div>
                <div style="font-size:11.5px;color:#555;">${esc(sp.district)} · ${esc(sp.cuisine)} · ${esc(sp.mtr)}</div>
              </div>
              <span class="day-list-pill">${esc(sp.price_tier)}</span>
            </button>
          `).join('')}
        </div>
      ` : ''}
    `;

    body.querySelectorAll('[data-deck-ev]').forEach(b => {
      b.addEventListener('click', () => {
        const ev = savedEvents.find(x => x.id === b.dataset.deckEv);
        if (ev) { modal.classList.remove('open'); openEventFn(ev); }
      });
    });
    body.querySelectorAll('[data-deck-spot]').forEach(b => {
      b.addEventListener('click', () => {
        modal.classList.remove('open');
        jumpSpotFn(b.dataset.deckSpot);
      });
    });

    document.getElementById('btnDeckIcs')?.addEventListener('click', () => {
      const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HK POP!//Weekend Deck//EN'];
      savedEvents.forEach(ev => {
        const d = ev.date.replace(/-/g, '');
        lines.push(
          'BEGIN:VEVENT',
          `UID:${ev.id}@hkpop.local`,
          `DTSTART;VALUE=DATE:${d}`,
          `DTEND;VALUE=DATE:${d}`,
          `SUMMARY:${ev.title}`,
          `LOCATION:${ev.venue}, ${ev.district}, Hong Kong`,
          `DESCRIPTION:${ev.our_take || ev.blurb}`,
          'END:VEVENT'
        );
      });
      lines.push('END:VCALENDAR');
      const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'hkpop-weekend-deck.ics';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      window.HK_EXT?.popBurst('SAVED!');
    });

    document.getElementById('btnDeckPoll')?.addEventListener('click', e => {
      const ids = [...savedEvents.map(x => x.id), ...savedSpots.map(x => x.id)].slice(0, 6);
      const pollHash = `#poll=${encodeURIComponent(ids.join(','))}`;
      shareFn({
        title: '🗳️ Vote on our Hong Kong plan! (HK POP!)',
        text: `🗳️ Help us pick! Tap the link to vote on ${ids.length} Hong Kong options:`,
        hash: pollHash,
        buttonEl: e.currentTarget
      });
    });

    document.getElementById('btnDeckShare')?.addEventListener('click', e => {
      const txt = [
        '🗓️ My HK POP! Weekend Deck:',
        ...savedEvents.map(ev => `• ${ev.date.slice(5)}: ${ev.title} @ ${ev.venue}`),
        ...savedSpots.map(sp => `• Eat: ${sp.name} (${sp.district}, ${sp.price_tier})`)
      ].join('\n');
      shareFn({ title: 'My HK POP! Weekend Deck', text: txt, hash: '', buttonEl: e.currentTarget });
    });

    document.getElementById('btnDeckClear')?.addEventListener('click', () => {
      clearFn();
      modal.classList.remove('open');
    });

    modal.classList.add('open');
  },

  /* ---- 3. 🌙 Kowloon Neon Pop-Art Theme Toggle ---- */
  initTheme() {
    const saved = localStorage.getItem('hkpop_theme') || 'paper';
    if (saved === 'neon') document.documentElement.classList.add('theme-neon');
    this.syncThemeBtn();
  },
  toggleTheme() {
    const isNeon = document.documentElement.classList.toggle('theme-neon');
    localStorage.setItem('hkpop_theme', isNeon ? 'neon' : 'paper');
    this.syncThemeBtn();
    window.HK_EXT?.popBurst(isNeon ? 'NEON!' : 'POP!', window.innerWidth / 2, 90);
  },
  syncThemeBtn() {
    const btn = document.getElementById('btnThemeToggle');
    if (!btn) return;
    const isNeon = document.documentElement.classList.contains('theme-neon');
    btn.textContent = isNeon ? '☀ Paper' : '🌙 Neon';
  },

  /* ---- 4. 🎡 Pop-Art Dinner Roulette Wheel ---- */
  wheelSpots: [],
  wheelAngle: 0,
  wheelSpinning: false,
  wheelWinner: null,

  openWheel(spots, jumpSpotFn) {
    const modal = document.getElementById('wheelModal');
    if (!modal || !spots || spots.length < 2) return;
    this.jumpSpotFn = jumpSpotFn;
    this.wheelSpots = [...spots].sort(() => Math.random() - 0.5).slice(0, 8);
    this.wheelAngle = 0;
    this.wheelSpinning = false;
    this.wheelWinner = null;
    document.getElementById('btnWheelGo')?.classList.add('hidden');
    const res = document.getElementById('wheelResult');
    if (res) res.textContent = `${this.wheelSpots.length} HK SPOTS LOADED — TAP SPIN!`;
    this.drawWheel();
    modal.classList.add('open');
  },

  drawWheel() {
    const canvas = document.getElementById('wheelCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const r = cx - 6;
    const n = this.wheelSpots.length;
    const arc = (Math.PI * 2) / n;
    const palette = ['#FFD400', '#E62429', '#009FE3', '#FFFFFF', '#00A859', '#FF6A00', '#E6007E', '#FBF5E6'];

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < n; i++) {
      const a0 = this.wheelAngle + i * arc;
      const a1 = a0 + arc;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = palette[i % palette.length];
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#111111';
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a0 + arc / 2);
      ctx.textAlign = 'right';
      const darkBg = ['#E62429', '#009FE3', '#00A859', '#FF6A00', '#E6007E'].includes(palette[i % palette.length]);
      ctx.fillStyle = darkBg ? '#FFFFFF' : '#111111';
      ctx.font = '700 13px "Space Grotesk", sans-serif';
      const label = this.wheelSpots[i].name.slice(0, 18);
      ctx.fillText(label, r - 12, 5);
      ctx.restore();
    }

    // Center hub
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#111111';
    ctx.fill();
    ctx.fillStyle = '#FFD400';
    ctx.font = 'bold 14px Bangers, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HK!', cx, cy + 5);
  },

  spinWheel() {
    if (this.wheelSpinning || this.wheelSpots.length < 2) return;
    this.wheelSpinning = true;
    document.getElementById('btnWheelGo')?.classList.add('hidden');
    const totalSpin = Math.PI * (8 + Math.random() * 6);
    const startAngle = this.wheelAngle;
    const duration = 2600;
    const t0 = performance.now();

    const step = now => {
      const p = Math.min(1, (now - t0) / duration);
      const ease = 1 - Math.pow(1 - p, 3);
      this.wheelAngle = startAngle + totalSpin * ease;
      this.drawWheel();
      if (p < 1) {
        requestAnimationFrame(step);
      } else {
        this.wheelSpinning = false;
        const n = this.wheelSpots.length;
        const arc = (Math.PI * 2) / n;
        // Pointer is at top (-PI/2)
        const norm = ((-Math.PI / 2 - this.wheelAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        const idx = Math.floor(norm / arc) % n;
        const win = this.wheelSpots[idx];
        this.wheelWinner = win;
        const res = document.getElementById('wheelResult');
        if (res) res.textContent = `🎯 WINNER: ${win.name} (${win.district} · ${win.price_tier})`;
        document.getElementById('btnWheelGo')?.classList.remove('hidden');
        window.HK_EXT?.popBurst('BOOM!');
      }
    };
    requestAnimationFrame(step);
  },

  /* ---- 5. 🗳️ Zero-Backend WhatsApp Group Poll Ballot ---- */
  openPoll(ids, events, spots, shareFn) {
    const modal = document.getElementById('pollModal');
    const body = document.getElementById('pollBody');
    if (!modal || !body) return;

    const items = ids.map(id => {
      const ev = events.find(e => e.id === id);
      if (ev) return { id, name: ev.title, sub: `${ev.date} · ${ev.venue} (${ev.district})`, badge: ev.is_free ? 'FREE' : ev.price };
      const sp = spots.find(s => s.id === id);
      if (sp) return { id, name: sp.name, sub: `${sp.district} · ${sp.cuisine}`, badge: sp.price_tier };
      return null;
    }).filter(Boolean);

    if (items.length === 0) return;
    const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    let chosen = null;

    const renderBallot = () => {
      body.innerHTML = `
        <p style="margin:0 0 12px;font-size:13.5px;font-weight:600;">Tap your pick below, then reply straight back to your WhatsApp group:</p>
        <div class="day-list-stack">
          ${items.map(it => `
            <button class="poll-option ${chosen?.id === it.id ? 'voted' : ''}" data-vote-id="${esc(it.id)}">
              <div>
                <div style="font-weight:700;font-size:15px;">${chosen?.id === it.id ? '✓ ' : ''}${esc(it.name)}</div>
                <div style="font-size:11.5px;color:#555;margin-top:2px;">${esc(it.sub)}</div>
              </div>
              <span class="day-list-pill">${esc(it.badge)}</span>
            </button>
          `).join('')}
        </div>
        <div class="modal-actions" style="margin-top:14px;">
          <button class="comic-btn btn-red" id="btnSendVote" ${chosen ? '' : 'disabled'}>Reply Vote to WhatsApp ↗</button>
        </div>
      `;
      body.querySelectorAll('[data-vote-id]').forEach(btn => {
        btn.addEventListener('click', e => {
          chosen = items.find(x => x.id === btn.dataset.voteId);
          window.HK_EXT?.popBurst('VOTE!', e.clientX, e.clientY);
          renderBallot();
        });
      });
      document.getElementById('btnSendVote')?.addEventListener('click', e => {
        if (!chosen) return;
        shareFn({
          title: `🗳️ My HK POP! Vote: ${chosen.name}`,
          text: `🗳️ I voted for: ${chosen.name} (${chosen.sub})!`,
          hash: window.location.hash,
          buttonEl: e.currentTarget
        });
      });
    };

    renderBallot();
    modal.classList.add('open');
  },

  /* ---- 6. 💬 Live "Ask HK POP!" Concierge ($0 Smart HK Intent + Optional Worker LLM) ---- */
  async runAskConcierge(query, events, spots, openEventFn, jumpSpotFn) {
    const out = document.getElementById('askResults');
    if (!out) return;
    const q = (query || '').trim();
    if (!q) return;

    const ql = q.toLowerCase();
    const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    // Parse Hong Kong intents
    const wantFree = /\b(free|\$0|cheap|budget|under 100|under \$100)\b/.test(ql);
    const wantRain = /\b(rain|rainy|indoor|typhoon|t3|t8)\b/.test(ql);
    const wantDog = /\b(dog|pet|puppy|pup)\b/.test(ql);
    const wantKid = /\b(kid|kids|family|child|children|stroller)\b/.test(ql);
    const wantEdm = /\b(edm|dj|techno|house|rave|club|afterparty|party|dance)\b/.test(ql);
    const wantDate = /\b(date|romantic|wine|cocktail|bar|drinks|whisky)\b/.test(ql);
    const wantLate = /\b(late|midnight|supper|3am|night|宵夜)\b/.test(ql);
    const wantConcert = /\b(concert|live|band|jazz|music|fkj|khalid|simple plan)\b/.test(ql);

    const distKeywords = {
      'Central': ['central', 'soho', 'sheung wan', 'lkf', 'peel', 'wyndham', 'kennedy town'],
      'Wan Chai': ['wan chai', 'wanchai', 'starstreet', 'happy valley'],
      'Causeway Bay': ['causeway bay', 'cwb', 'tai hang', 'tin hau', 'north point'],
      'West Kowloon': ['west kowloon', 'westk', 'm+', 'freespace'],
      'TST & Yau Ma Tei': ['tst', 'tsim sha tsui', 'jordan', 'mong kok', 'yau ma tei', 'hung hom', 'kowloon'],
      'Sham Shui Po': ['sham shui po', 'ssp', 'tai nan'],
      'Lantau & Islands': ['lantau', 'asiaworld', 'awe', 'cheung chau']
    };
    let targetDist = null;
    for (const [dist, kws] of Object.entries(distKeywords)) {
      if (kws.some(k => ql.includes(k))) { targetDist = dist; break; }
    }

    const scoreEvent = ev => {
      let s = 0;
      const hay = `${ev.title} ${ev.venue} ${ev.district} ${ev.blurb} ${ev.our_take || ''} ${ev.category}`.toLowerCase();
      if (targetDist && ev.district === targetDist) s += 5;
      if (wantFree && ev.is_free) s += 4;
      if (wantRain && ev.indoor) s += 4;
      if (wantDog && ev.pet_friendly) s += 5;
      if (wantKid && ev.kid_friendly) s += 5;
      if (wantEdm && ev.category === 'edm') s += 6;
      if (wantConcert && ev.category === 'concerts') s += 5;
      if (ev.our_take) s += 2;
      if (ev.gem) s += 1;
      ql.split(/\s+/).filter(w => w.length > 2).forEach(w => { if (hay.includes(w)) s += 2; });
      return s;
    };

    const scoreSpot = sp => {
      let s = 0;
      const hay = `${sp.name} ${sp.cuisine} ${sp.district} ${sp.must_try} ${sp.our_take || ''}`.toLowerCase();
      if (targetDist && sp.district === targetDist) s += 5;
      if (wantFree && (sp.under_100 || sp.price_tier === '$')) s += 4;
      if (wantRain && sp.indoor) s += 3;
      if (wantDog && sp.pet_friendly) s += 5;
      if (wantKid && sp.kid_friendly) s += 5;
      if (wantDate && (sp.date_spot || sp.type === 'bar')) s += 5;
      if (wantLate && sp.late_night) s += 5;
      if (sp.our_take) s += 2;
      ql.split(/\s+/).filter(w => w.length > 2).forEach(w => { if (hay.includes(w)) s += 2; });
      return s;
    };

    const topEvents = [...events].map(e => ({ e, s: scoreEvent(e) })).sort((a, b) => b.s - a.s).slice(0, 4).map(x => x.e);
    const topSpots = [...spots].map(sp => ({ sp, s: scoreSpot(sp) })).sort((a, b) => b.s - a.s).slice(0, 4).map(x => x.sp);
    const topSnacks = (window.HK_SNACKS || []).slice(0, 6).map(s => ({ name: s.name, where: s.where, price: s.price, district: s.district }));

    let aiSummary = '';
    let aiMode = false;
    if (window.HK_ASK_API_URL) {
      out.innerHTML = `<div class="result-caption">⚡ ASKING HK POP! LIVE AI CONCIERGE…</div>`;
      try {
        const res = await fetch(window.HK_ASK_API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: q,
            context: {
              events: topEvents.map(e => ({ title: e.title, date: e.date, venue: e.venue, district: e.district, price: e.price, take: e.our_take || e.blurb })),
              spots: topSpots.map(s => ({ name: s.name, district: s.district, cuisine: s.cuisine, price: s.price_tier, must_try: s.must_try })),
              snacks: topSnacks
            }
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (data.reply) {
            aiSummary = data.reply;
            aiMode = true;
          }
        }
      } catch (_) {}
    }

    if (!aiSummary) {
      const vibeBits = [
        targetDist ? `in ${targetDist}` : 'across Hong Kong',
        wantRain ? 'staying indoor & rain-safe' : '',
        wantFree ? 'keeping it budget-friendly' : '',
        wantDog ? 'with dog-friendly access' : '',
        wantEdm ? 'leaning into proper sound systems' : '',
        wantDate ? 'with a dialed-in cocktail/wine vibe' : ''
      ].filter(Boolean).join(', ');
      aiSummary = `Here is the sharpest match ${vibeBits}: start at ${topSpots[0]?.name || 'a local counter'} (${topSpots[0]?.district || 'Central'}), then pair it with ${topEvents[0]?.title || 'a live gig'} at ${topEvents[0]?.venue || 'town'}.`;
    }

    out.innerHTML = `
      <div class="insider-bubble"><span class="insider-label">${aiMode ? '⚡ HK POP! LIVE AI CONCIERGE' : 'HK POP! CONCIERGE'}</span>${esc(aiSummary)}</div>
      <div class="day-list-stack">
        ${topSpots.slice(0, 2).map(sp => `
          <button class="day-list-item" data-ask-spot="${esc(sp.id)}">
            <div>
              <div style="font-weight:700;font-size:14px;">🍽 ${esc(sp.name)}</div>
              <div style="font-size:11.5px;color:#555;">${esc(sp.district)} · ${esc(sp.cuisine)} · ${esc(sp.price_tier)}</div>
            </div>
            <span class="day-list-pill">EAT →</span>
          </button>
        `).join('')}
        ${topEvents.slice(0, 2).map(ev => `
          <button class="day-list-item" data-ask-ev="${esc(ev.id)}">
            <div>
              <div style="font-weight:700;font-size:14px;">⚡ ${esc(ev.title)}</div>
              <div style="font-size:11.5px;color:#555;">${esc(ev.date)} · ${esc(ev.venue)} (${esc(ev.district)})</div>
            </div>
            <span class="day-list-pill">${esc(ev.is_free ? 'FREE' : ev.price)}</span>
          </button>
        `).join('')}
      </div>
    `;

    out.querySelectorAll('[data-ask-spot]').forEach(b => {
      b.addEventListener('click', () => {
        document.getElementById('askModal')?.classList.remove('open');
        jumpSpotFn(b.dataset.askSpot);
      });
    });
    out.querySelectorAll('[data-ask-ev]').forEach(b => {
      b.addEventListener('click', () => {
        const ev = events.find(x => x.id === b.dataset.askEv);
        if (ev) {
          document.getElementById('askModal')?.classList.remove('open');
          openEventFn(ev);
        }
      });
    });
  },

  /* ---- 7. 🍡 Top 3 Hong Kong Snacks of the Day (Grocery · Street Stall · Snack Shop) ---- */
  snackOffset: 0,

  renderDailySnacks(lang, shareFn) {
    const grid = document.getElementById('snacksGrid');
    const titleEl = document.getElementById('snacksTitle');
    const all = window.HK_SNACKS || [];
    if (!grid || all.length === 0) return;

    // Deterministic HKT daily seed so every morning rotates to 3 fresh snacks
    const hkt = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Hong_Kong' }));
    const daySeed = hkt.getFullYear() * 366 + hkt.getMonth() * 31 + hkt.getDate() + this.snackOffset;

    const pickFrom = slot => {
      const pool = all.filter(s => s.slot === slot);
      if (!pool.length) return null;
      return pool[Math.abs(daySeed) % pool.length];
    };
    const picks = [pickFrom('grocery'), pickFrom('street'), pickFrom('shop')].filter(Boolean);

    if (titleEl) {
      titleEl.textContent = lang === 'zh'
        ? '🍡 今日香港三大零食推介'
        : `🍡 TOP 3 HK SNACKS TODAY (${hkt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase()})`;
    }

    let tried = new Set();
    try { tried = new Set(JSON.parse(localStorage.getItem('hkpop_snacks_tried') || '[]')); } catch (_) {}
    const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    grid.innerHTML = picks.map(sn => {
      const isTried = tried.has(sn.id);
      const mapQ = encodeURIComponent(`${sn.name} Hong Kong`);
      return `
        <article class="snack-card">
          <div class="snack-top slot-${esc(sn.slot)}">
            <span>${esc(sn.where)}</span>
            <span class="snack-price">${esc(sn.district)}</span>
          </div>
          ${sn.image ? `
            <div class="snack-hero">
              <img src="${esc(sn.image)}" alt="${esc(sn.name)}" decoding="async" onerror="this.parentElement.remove()" />
              <span class="snack-price-float">${esc(sn.price)}</span>
            </div>
          ` : ''}
          <div class="snack-body">
            <div class="snack-name">${esc(lang === 'zh' ? sn.name_zh : sn.name)}</div>
            <div class="snack-zh">${esc(lang === 'zh' ? sn.name : sn.name_zh)}</div>
            <p class="snack-take">${esc(sn.take)}</p>
            <div class="snack-actions">
              <button class="comic-btn ${isTried ? 'btn-yellow' : ''}" data-snack-tried="${esc(sn.id)}">${isTried ? '✓ Tried!' : '☆ Try It'}</button>
              <a class="comic-btn" href="https://www.google.com/maps/search/?api=1&query=${mapQ}" target="_blank" rel="noopener">Find ↗</a>
              <button class="comic-btn btn-cyan" data-snack-share="${esc(sn.id)}">Share ↗</button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    grid.querySelectorAll('[data-snack-tried]').forEach(btn => {
      btn.addEventListener('click', e => {
        const id = btn.dataset.snackTried;
        if (tried.has(id)) tried.delete(id);
        else {
          tried.add(id);
          window.HK_EXT?.popBurst('YUM!', e.clientX, e.clientY);
        }
        try { localStorage.setItem('hkpop_snacks_tried', JSON.stringify([...tried])); } catch (_) {}
        this.renderDailySnacks(lang, shareFn);
      });
    });

    grid.querySelectorAll('[data-snack-share]').forEach(btn => {
      btn.addEventListener('click', e => {
        const sn = picks.find(x => x.id === btn.dataset.snackShare);
        if (!sn) return;
        shareFn({
          title: `🍡 HK POP! Snack Drop: ${sn.name}`,
          text: `🍡 Today's HK Snack Drop: ${sn.name} (${sn.name_zh}) — ${sn.price} at ${sn.where}. ${sn.take}`,
          hash: '#eats',
          buttonEl: e.currentTarget
        });
      });
    });
  }
};
