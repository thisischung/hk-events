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
  }
};
