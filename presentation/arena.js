/* UI for the read-only match model. No work in the camera frame loop. */
(() => {
  const cfg = window.CuteDartV11Config;
  const { reduced, TimedController, paintCapy } = window.CuteDartV11;
  const { standings, level } = window.CuteDartCombo;
  const $ = selector => document.querySelector(selector);
  const colors = ['#ffd452','#62dcfb','#ff946b','#79f3c1','#cd9eff','#ff99bf'];

  function restart(el, name) {
    el.classList.remove(name);
    if (!reduced()) {
      void el.offsetWidth;
      el.classList.add(name);
    }
  }
  // Scroll the previous face up, leaving the engine's real value readable at all times.
  function roll(el, previous) {
    if (!el || previous == null || String(previous) === el.textContent || reduced()) return;
    el.dataset.previous = String(previous);
    el.style.setProperty('--roll', cfg.rollMs + 'ms');
    restart(el, 'rolling');
  }
  function sprinkle(parent, count, victory = false) {
    if (reduced()) return;
    const fragment = document.createDocumentFragment();
    for (let i=0; i<count; i++) {
      const bit = document.createElement('i');
      bit.className = victory ? 'ribbon' : 'stardust';
      const a = i * 2 * Math.PI / count;
      bit.style.setProperty('--x', Math.cos(a) * (i%2 ? 72 : 48) + 'px');
      bit.style.setProperty('--y', Math.sin(a) * 46 + 'px');
      bit.style.setProperty('--delay', (i%7) * (victory ? 110 : 29) + 'ms');
      bit.style.color = colors[i%colors.length];
      if (victory) bit.style.left = ((i*37)%100) + '%';
      fragment.appendChild(bit);
    }
    parent.appendChild(fragment);
  }

  class Arena extends TimedController {
    constructor(host, mode) {
      super();
      this.camera = mode === 'camera';
      this.el = document.createElement('div');
      this.el.className = 'combo-panel';
      this.el.setAttribute('aria-live','polite');
      this.el.innerHTML = `
        <div class="combo-face">
          <b>0</b><div><strong>COMBO</strong><div class="combo-track" aria-hidden="true">
          ${'<i></i>'.repeat(cfg.levels.length - 1)}</div></div>
          <div class="combo-stars" aria-hidden="true"></div>
        </div>
        <div class="match-call"><strong></strong><span></span></div>`;
      if (this.camera) host.appendChild(this.el);
      else host.before(this.el);
      this.face = this.el.querySelector('.combo-face');
      this.number = this.face.querySelector('b');
      this.title = this.face.querySelector('strong');
      this.track = this.face.querySelectorAll('.combo-track i');
      this.stars = this.face.querySelector('.combo-stars');
      this.call = this.el.querySelector('.match-call strong');
      this.note = this.el.querySelector('.match-call span');
      this.reset();
    }
    reset() {
      this.clear();
      this.el.classList.remove('pulse','tight');
      this.stars.replaceChildren();
      this.meter(0);
      this.call.textContent = '';
      this.note.textContent = '';
      if (this.camera) {
        document.querySelectorAll('.multi-player').forEach(el=>el.classList.remove('cheer','shock'));
      }
    }
    meter(n) {
      const rank = level(n);
      this.number.textContent = n;
      this.face.setAttribute('aria-label', n+' COMBO'+(rank ? ' · '+rank.title : ''));
      this.face.dataset.level = rank?.style || '';
      this.title.textContent = rank?.title || 'COMBO';
      this.track.forEach((pip,i) => pip.classList.toggle('lit', i<n));
    }
    welcome(p, view, first = true) {
      this.reset();
      this.meter(p.combo);
      const player = view?.players[view.current];
      this.call.textContent = first ? 'READY? GO!' : 'YOUR TURN!';
      this.note.textContent = player ? `${player.name} ${p.behind ? '加油，追得上！' : '輪到你！'}` : '連續命中，挑戰 6 連擊！';
      restart(this.el,'pulse');
    }
    show(event, direction, view) {
      this.clear();
      this.stars.replaceChildren();
      this.meter(event.combo);
      const { combo, race, turnEnd, round, valid, tier, bust } = event;
      const name = view?.players[event.index].name;
      const closing = race && race.winner < 0 && (race.close || race.gap === 0);
      this.el.classList.toggle('tight', !!closing);
      const roundText = turnEnd ? (view && bust ? '回合 BUST' : `回合 ${round} 分`) : '';
      const gapText = closing ? (race.gap ? `差 ${race.gap} 分！` : '平手！') : '';
      const caption = direction.winning ? 'WIN!' : direction.cue;
      this.call.textContent = caption || roundText || (combo > 1 ? `${combo} COMBO!` : '好球！');
      this.note.textContent = [direction.winning && event.comeback ? 'COMEBACK!' : '',
        name, caption ? roundText : '', gapText].filter(Boolean).join(' · ') ||
        (valid ? `連續命中 ${combo} 鏢` : '下一鏢重新累積');
      restart(this.el,'pulse');
      if (combo >= 3) sprinkle(this.stars, combo >= cfg.levels.length - 1 ? cfg.finaleStars : cfg.comboStars);
      if (view && valid) {
        document.querySelectorAll('.multi-player').forEach((el,i) => {
          if (event.index===i) el.classList.add('cheer');
          else if (tier!=='normal') el.classList.add('shock');
        });
      }
      this.later(() => {
        this.stars.replaceChildren();
        this.el.classList.remove('pulse');
        document.querySelectorAll('.multi-player').forEach(el=>el.classList.remove('cheer','shock'));
      }, cfg.cueMs);
    }
  }

  function roster(match, view, previous) {
    if (!view) return;
    const {leader, gap} = standings(view.players.map(p=>p.score));
    const board = $('.multi-player-board');
    board.dataset.seats = view.players.length;
    board.querySelector('b').textContent = `${view.startScore} 對戰${gap === 0 ? ' · 平手' : ' · 差 '+gap+' 分'}`;
    document.querySelectorAll('.multi-player').forEach((el,i) => {
      const active = view.current === i;
      const p = match.players[i];
      el.classList.toggle('leader', i === leader);
      el.querySelector('.player-meta')?.remove();
      const meta = document.createElement('div');
      meta.className = 'player-meta';
      const r = active && view.turnDarts ? (p.busted ? 'BUST' : view.turnDarts === 3 || p.score === 0 ? p.last : p.round) : p.last;
      const label = active && view.turnDarts ? '本輪' : '上輪';
      meta.innerHTML = `<span>${label} ${r ?? '—'}</span><span>${p.combo} COMBO</span>`;
      el.appendChild(meta);
      el.setAttribute('aria-label', [active?'投擲中':'等待',view.players[i].name,
        i===leader?'領先':'',p.score+' 分',meta.textContent].join(' '));
      if (active) roll(el.querySelector('strong'), previous);
    });
  }

  class Podium extends TimedController {
    clear() {
      super.clear();
      document.querySelectorAll('.confetti,.match-recap,.champion-capy').forEach(el=>el.remove());
      $('.multi-turn-banner').classList.remove('reverse-win');
      $('.result-mascot').replaceChildren();
    }
    celebrate(match, view) {
      this.clear();
      const duel = !!view;
      const index = view?.current ?? 0;
      const winner = match.players[index];
      const host = $(duel ? '.multi-turn-banner' : '.result-card');
      const capy = document.createElement('div');
      capy.className = 'champion-capy ' + (winner.comeback ? 'fiesta' : 'dance');
      capy.innerHTML = '<div class="v11-capy-art"></div>';
      paintCapy(capy.firstChild);
      if (!duel) {
        $('.result-mascot').append(capy);
        $('#finalCombo').textContent = winner.best;
        $('#finalBest').textContent = Math.max(Number($('#finalBest').textContent),winner.bestRound);
      } else {
        host.classList.toggle('reverse-win', winner.comeback);
        host.querySelector('b').textContent = (winner.comeback ? 'COMEBACK! ' : '🏆 ') + view.players[index].name + ' 勝利！';
        host.append(capy);
        const recap = document.createElement('div');
        recap.className = 'match-recap';
        recap.innerHTML = '<div><span>玩家</span><span>剩餘</span><span>最高回合</span><span>最長連擊</span></div>';
        match.players.forEach((p,i) => {
          const row = document.createElement('div');
          row.classList.toggle('winner', i===index);
          row.innerHTML = `<span>${i===index?'👑 ':''}${view.players[i].name}</span><span>${p.score}</span><span>${p.bestRound}</span><span>${p.best}</span>`;
          recap.append(row);
        });
        host.append(recap);
      }
      const paper = document.createElement('div');
      paper.className = 'confetti';
      paper.setAttribute('aria-hidden','true');
      sprinkle(paper, cfg.confetti, true);
      host.append(paper);
      this.later(()=>paper.remove(), cfg.victoryMs);
    }
  }

  window.CuteDartArena = { Arena, Podium, roster, roll };
})();
