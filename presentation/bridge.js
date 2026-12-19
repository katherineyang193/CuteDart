/* Observe accepted throws. The original engine still owns all score and gesture decisions. */
(() => {
  const { EffectController, MascotController, SoundController, ScoreSummaryController, TimedController } = window.CuteDartV11;
  const { Match, direction } = window.CuteDartCombo;
  const { Arena, Podium, roster, roll } = window.CuteDartArena;
  const cfg = window.CuteDartV11Config;
  const sound = new SoundController(), podium = new Podium();
  const classic = document.createElement('div');
  classic.className = 'v11-classic-play';
  const board = document.querySelector('#gameScreen .board-wrap');
  board.before(classic);
  classic.appendChild(board);
  const camera = document.getElementById('cameraStage');
  const contexts = {
    classic: {host:classic, board:document.getElementById('board')},
    camera: {host:camera, board:document.getElementById('arBoard')}
  };

  function overlap(a,b) {
    return a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top;
  }
  function placeMascot(c, dance=false) {
    const el = c.mascot.el;
    el.hidden = false;
    el.style.left = '';
    el.style.right = '12px';
    if (c===contexts.classic) return; // Dedicated grid cell.
    const hr = c.host.getBoundingClientRect();
    if (!hr.width) return;
    const size = el.getBoundingClientRect().width || cfg.mascotSize;
    const obstacles = [c.board, c.summary.el, c.arena.el,
      ...camera.querySelectorAll('.throw-zone,.camera-hud,.multi-player-board,.distance-chip,.gesture-big'),
      document.getElementById('cameraThrowMode')]
      .map(e=>e.getBoundingClientRect()).filter(r=>r.width);
    // On portrait phones use the space above the roster for a larger character.
    if (getComputedStyle(el).getPropertyValue('--dock').trim()==='top') {
      el.style.left = '4px';
      el.style.right = '';
      el.style.bottom = (hr.height-size-3)+'px';
      el.hidden = obstacles.some(r=>overlap({left:hr.left,right:hr.left+size+5,top:hr.top,bottom:hr.top+size+4},r));
      return;
    }
    const bottom = hr.bottom - 78;
    const center = hr.left + (hr.width-size)/2;
    const inset = hr.width < 600 ? 3 : 12;
    const right = hr.right - size - inset, left = hr.left + inset;
    const xs = dance ? [center,right,left] : [right,center,left];
    for (const y of [bottom,hr.bottom-10,hr.top+hr.height*.72,hr.top+hr.height*.5]) {
      const x = xs.find(x=>!obstacles.some(r=>overlap({
        left:x-8,right:x+size+8,top:y-size-35,bottom:y+8
      },r)));
      if (x !== undefined) {
        el.style.right = '';
        el.style.left = (x-hr.left)+'px';
        el.style.bottom = (hr.bottom-y)+'px';
        return;
      }
    }
    el.hidden = true;
  }

  Object.entries(contexts).forEach(([mode,c])=>{
    c.effect = new EffectController(c.host,c.board);
    c.mascot = new MascotController(c.host,sound);
    c.summary = new ScoreSummaryController(c.host,mode,sound);
    c.arena = new Arena(c.host,mode);
    c.timing = new TimedController();
    c.match = new Match();
    c.mascot.onIdle = ()=>placeMascot(c);
  });
  const solo = contexts.classic, cam = contexts.camera;
  const viewNow = ()=>window.cuteDartMatchView?.();
  const homeBest = document.getElementById('bestComboHome');
  try { homeBest.textContent = Number(localStorage.getItem(cfg.comboKey)) || 0; } catch {}
  function reset(mode, newMatch=false) {
    const c = contexts[mode];
    c.timing.clear();
    c.effect.reset();
    c.mascot.reset();
    c.summary.reset();
    c.arena.reset();
    c.summary.el.querySelector('.v11-total b').classList.remove('rolling');
    if (newMatch) c.match = new Match();
    sound.clear();
  }
  function present(c,p,h,view=null) {
    const index = view?.current ?? 0;
    const remaining = view?.players[index].score;
    const previous = c.match.players[index].score;
    const ended = view ? (view.turnDarts===3 || h.label==='BUST' || remaining===0) :
      c===solo ? (state.darts.length===3 || (state.mode!=='practice' && state.score===0)) :
        c.summary.rows.length===2;
    const event = c.match.accept(h,index,remaining,ended);
    const action = direction(h,event);
    if (event.combo > Number(homeBest.textContent)) {
      homeBest.textContent = event.combo;
      try { localStorage.setItem(cfg.comboKey, String(event.combo)); } catch {}
    }
    c.timing.clear();
    const priorTotal = c.summary.rows.length===3 ? 0 : c.summary.el.querySelector('.v11-total b').textContent;
    c.summary.add(h);
    if (event.bust) c.summary.bust();
    if (ended && c.summary.rows.length<3) c.summary.finish();
    roll(c.summary.el.querySelector('.v11-total b'),priorTotal);
    roster(c.match,view,previous);
    c.effect.reset();
    c.mascot.reset();
    c.arena.show(event,action,view);
    const fire = ()=>{
      const tier = c.effect.hit(p,h);
      sound.play(event.valid ? tier : 'miss');
      c.mascot.react(action);
      placeMascot(c,tier==='bull');
    };
    if (c===cam) c.timing.later(fire,cfg.cameraImpactDelayMs);
    else fire();
  }

  const baseCamera = cameraThrow;
  cameraThrow = function(p) {
    if (window.cuteDartCanThrow && !window.cuteDartCanThrow()) return;
    const before = cameraState.darts, h = hitScore(p.x,p.y);
    baseCamera(p);
    if (cameraState.darts===before) return;
    if (cameraBadge.textContent==='BUST') { h.label='BUST'; h.score=0; }
    present(cam,p,h,viewNow());
  };

  const baseCommit = commitThrow;
  commitThrow = function(p) {
    if (!state.darts.length && solo.summary.rows.length) solo.summary.reset();
    const before = state.turn, previous = state.score;
    baseCommit(p);
    hintEl.textContent = state.darts.length < 3 ? '拖曳準心，再投一鏢！' : '回合結束！';
    document.getElementById('restartBtn').disabled = false;
    document.getElementById('classicHome').disabled = false;
    const h = {...state.darts.at(-1), score:state.turn-before};
    roll(scoreEl,previous);
    roll(turnEl,before);
    present(solo,p,h);
    document.getElementById('gameScreen').classList.toggle('round-done',
      state.darts.length===3 || (state.mode!=='practice' && state.score===0));
    if (state.mode!=='practice' && state.score===0) {
      document.getElementById('endTurnBtn').disabled = true;
    }
  };

  const baseShow = show;
  show = function(which) {
    podium.clear();
    reset('camera',true);
    if (which!=='camera') {
      window.cuteDartResetImpact?.();
      window.cuteDartResetCameraTimers?.();
    }
    if (which!=='game') reset('classic',which!=='result');
    baseShow(which);
    if (which==='result') {
      podium.celebrate(solo.match,null);
      sound.play('dance');
    }
    if (window.scrollY) window.scrollTo(0,0);
  };

  // Invalidate delayed UI transitions when the user restarts or leaves during settlement.
  const baseNew = newGame, baseFinish = finishTurn, baseGameOver = finishGame;
  const end = document.getElementById('endTurnBtn');
  // A flying dart belongs to this round until the engine commits it.
  canvas.addEventListener('pointerup',()=>{
    if (!state.animating) return;
    end.disabled = true;
    document.getElementById('restartBtn').disabled = true;
    document.getElementById('classicHome').disabled = true;
  });
  end.removeEventListener('click',baseFinish);
  end.addEventListener('click',()=>finishTurn());
  function bindTurn(match) {
    const turn = state.darts;
    finishTurn = function() {
      if (match!==solo.match || turn!==state.darts || !turn.length) return;
      if (solo.summary.rows.length<3) {
        solo.summary.finish();
        solo.match.endTurn();
      }
      baseFinish();
      turnEl.classList.remove('rolling');
      document.getElementById('gameScreen').classList.remove('round-done');
      bindTurn(match);
    };
  }
  newGame = function(...args) {
    reset('classic',true);
    baseNew(...args);
    const match = solo.match;
    bindTurn(match);
    finishGame = ()=>{ if (match===solo.match) baseGameOver(); };
    end.disabled = true;
    document.getElementById('gameScreen').classList.remove('round-done');
    scoreEl.classList.remove('rolling');
    turnEl.classList.remove('rolling');
    scoreEl.nextElementSibling.textContent = state.mode==='practice' ? '累計分數' : '剩餘分數';
    solo.arena.welcome(match.players[0]);
    sound.play('entrance');
  };
  document.getElementById('classicHome').addEventListener('click',()=>show('home'));

  const baseReset = window.cuteDartResetRoundUI;
  window.cuteDartResetRoundUI = ()=>{ baseReset?.(); reset('camera'); };
  window.addEventListener('dart:match', ({detail:{phase,view}})=>{
    if (phase==='start') cam.match = new Match(view.players.map(p=>p.score));
    const match = cam.match;
    if (phase==='victory') {
      reset('camera');
      podium.celebrate(match,view);
      sound.play('dance');
    } else if (phase==='switch') {
      cam.arena.call.textContent = 'YOUR TURN!';
      cam.arena.note.textContent = '下一位 · '+view.players[(view.current+1)%view.players.length].name;
    } else {
      roster(match,view);
      cam.arena.welcome(match.players[view.current],view,phase!=='turn');
      if (phase==='turn') sound.play('entrance');
      placeMascot(cam);
    }
  });
  document.addEventListener('pointerdown',()=>sound.unlock(),{passive:true});
  document.getElementById('soundBtn').addEventListener('click',()=>{if (!state.sound) sound.clear();});
  document.getElementById('cameraThrowMode').addEventListener('click',()=>{
    if (!cameraThrowing) {
      cam.timing.clear();
      cam.mascot.reset();
      cam.effect.reset();
      cam.arena.reset();
      window.cuteDartResetImpact?.();
      sound.clear();
      return;
    }
    const view = viewNow();
    const player = cam.match.players[view?.current ?? 0];
    cam.arena.welcome(player,view,!player.darts);
    roster(cam.match,view);
    placeMascot(cam);
    sound.play('entrance');
  });
  const position = ()=>placeMascot(cam,cam.mascot.el.classList.contains('dance'));
  window.addEventListener('resize',position);
  document.addEventListener('fullscreenchange',position);
  new MutationObserver(position).observe(cam.board,{attributes:true,attributeFilter:['style']});
  window.addEventListener('pagehide',()=>{
    reset('camera'); reset('classic'); podium.clear(); window.cuteDartResetImpact?.();
  });
  window.CuteDartV11.controllers = {contexts,sound,reset,podium};
})();
