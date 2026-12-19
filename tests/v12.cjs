const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const fixture = require('./harness.cjs');
const sandbox = {window:{}};
for (const file of ['config','combo']) {
  vm.runInNewContext(fs.readFileSync('presentation/'+file+'.js','utf8'),sandbox);
}
const { Match, standings, direction, tierOf } = sandbox.window.CuteDartCombo;
const hit = {label:'20',score:20,kind:'single'};
const bullHit = {label:'BULL',score:50,kind:'bull'};
const missHit = {label:'MISS',score:0,kind:'miss'};
const bustHit = {...bullHit,score:0,label:'BUST'};

test('verified V1.2.1 engine, tracker, round UI and original art',()=>{
  const expected = {
    "assets/capybara.svg":"8105e5dbbfc136a39c456b1af648d0de4f2fd1bc",
    "characters.js":"d6f53ce5c8e8d68836762659569bc762b86764af",
    "game.js":"fe907357700c353d2cc4bcf4bc9b7e50bacff950",
    "gesture.js":"0ccb7b6ab869eebf7f96bfc1e22ef6aa0643eca8",
    "round-ui.js":"3e2421dffc1e82a6a5c2fd9151412aaab7b8eba8"
  };
  for (const [file,sha] of Object.entries(expected)) {
    const buf=fs.readFileSync(file);
    const actual=crypto.createHash('sha1').update('blob '+buf.length+'\0').update(buf).digest('hex');
    assert.equal(actual,sha,file);
  }
});
test('streaks count past 6 without changing hit objects or scores',()=>{
  const m=new Match();
  for (let i=1;i<=90;i++) {
    const event=m.accept(Object.freeze(hit),0,null,i%3===0);
    assert.equal(event.combo,i);
    assert.equal(event.round,20*((i-1)%3+1));
    assert.equal(m.players[0].score,null);
  }
  assert.equal(m.players[0].best,90);
  assert.equal(m.players[0].bestRound,60);
  assert.equal(m.accept(missHit).combo,0);
  assert.equal(m.accept(hit).combo,1);
  assert.equal(m.accept(bustHit).combo,0);
  assert.equal(new Match().players[0].best,0);
});
test('independent animation selection, all tiers, bull priority, miss and bust',()=>{
  const m=new Match();
  const moves=['wiggle','clap','wiggle','hop','mega','fiesta','fiesta'];
  const titles=[undefined,'NICE COMBO!','SUPER COMBO!','ON FIRE!','MEGA COMBO!','UNSTOPPABLE!','UNSTOPPABLE!'];
  for (let i=0;i<moves.length;i++) {
    const event=m.accept(hit);
    assert.equal(direction(hit,event).move,moves[i]);
    assert.equal(event.level?.title,titles[i]);
  }
  assert.equal(direction(bullHit,m.accept(bullHit)).move,'dance');
  assert.equal(tierOf(bustHit),'normal');
  assert.equal(direction(bustHit,m.accept(bustHit)).move,'puzzled');
  assert.equal(direction(missHit,m.accept(missHit)).cue,'MISS');
  const triple={...hit,score:60,kind:'triple'};
  assert.equal(direction(triple,m.accept(triple)).cue,'GREAT SHOT!');
  assert.equal(direction(triple,m.accept(triple)).cue,'ON FIRE!');
});
test('lowest remaining score leads, ties have no crown, zero alone wins',()=>{
  assert.equal(standings([301,301]).leader,-1);
  assert.equal(standings([11,11,48]).leader,-1);
  assert.equal(standings([30,3,51,9]).leader,1);
  assert.equal(standings([30,3,51,9]).winner,-1);
  assert.equal(standings([22,3,0,9]).winner,2);
  const m=new Match([301,301]);
  assert.equal(m.accept(hit,0,281).comeback,false);
  assert.equal(m.accept(hit,1,281).comeback,false);
  assert.equal(m.accept(hit,1,261).comeback,true);
  assert.equal(m.accept(hit,1,241).comeback,false);
});

const single={x:235,y:101}, triple={x:225,y:124}, double={x:235,y:67}, bull={x:210,y:210}, miss={x:2,y:2};
const t17={x:224,y:296};
function setup(t) {
  const game=fixture();
  const {w,$,tick}=game;
  const {contexts,sound,podium}=w.CuteDartV11.controllers;
  const {classic,camera}=contexts;
  const shot=p=>w.commitThrow(p);
  const air=p=>w.cameraThrow(p);
  const turn=points=>{
    for(const p of points) air(p);
    tick(w.cuteDartResultHoldMs+1500);
  };
  t.after(()=>{assert.deepEqual(game.errors,[]);w.close()});
  return {...game,classic,camera,sound,podium,shot,air,turn};
}

test('20 + 20 + 60 stays 100, three darts, 6+ across turns, early finish, MISS and restart',t=>{
  const {w,$,tick,classic,shot}=setup(t);
  w.newGame('practice');
  [single,single,triple].forEach(shot);
  assert.equal($('#score').textContent,'100');
  assert.equal($('#turnScore').textContent,'100');
  assert.equal(classic.arena.number.textContent,'3');
  assert.equal(classic.arena.title.textContent,'SUPER COMBO!');
  assert.equal(classic.summary.el.querySelector('.v11-total b').textContent,'100');
  tick(850);
  [single,single,bull].forEach(shot);
  assert.equal(classic.mascot.el.className,'v11-mascot dance');
  assert.equal(classic.arena.title.textContent,'UNSTOPPABLE!');
  assert.equal(classic.arena.number.textContent,'6');
  assert.equal($('#score').textContent,'190');
  tick(850);
  shot(single);$('#endTurnBtn').click();shot(single);
  assert.equal(classic.summary.rows.length,1);
  assert.equal(classic.arena.number.textContent,'8');
  shot(miss);
  assert.equal(classic.arena.number.textContent,'0');
  assert.equal(classic.mascot.el.className,'v11-mascot puzzled');
  shot(single);
  assert.equal(classic.arena.number.textContent,'1');
  $('#restartBtn').click();shot(single);tick(900);
  assert.equal($('#turnScore').textContent,'20','no stale turn callback');
  assert.equal(classic.match.players[0].best,1);
  $('#classicHome').click();
  assert.equal($('#bestComboHome').textContent,'8');
  w.newGame('301');
  assert.equal(classic.arena.number.textContent,'0');
  assert.equal($('#score').textContent,'301');
});

test('301 / 501 BUST remains per dart, no false bull, win and rematch',t=>{
  const {w,$,tick,classic,shot}=setup(t);
  for (const mode of ['301','501']) {
    w.newGame(mode);
    shot(triple);
    assert.equal(w.eval('state.score'),Number(mode)-60);
    w.newGame(mode);
    w.eval('state.score=51');
    shot(bull);
    assert.equal(w.eval('state.score'),51);
    assert.equal(classic.mascot.el.className,'v11-mascot puzzled');
    assert.equal(classic.effect.layer.querySelector('.bull'),null);
    w.newGame(mode);
    w.eval('state.score=40');
    [single,bull].forEach(shot);
    assert.equal(w.eval('state.turn'),20);
    assert.equal(w.eval('state.score'),20);
    assert.equal(classic.match.players[0].combo,0);
    shot(single);
    tick(700);
    assert($('#resultScreen.active .champion-capy.dance'));
    assert.equal($('#finalBest').textContent,'40');
    assert.equal($('#finalCombo').textContent,'1');
    $('#againBtn').click();
    assert.equal($('#score').textContent,mode);
    assert.equal(classic.match.players[0].combo,0);
    assert.equal($('.confetti'),null);
    w.eval('state.score=20');shot(single);$('#restartBtn').click();tick(1000);
    assert($('#gameScreen.active'),'stale win did not replace new game');
  }
});

test('camera practice, pause and resume, rapid hits, cleanup and sound controls',t=>{
  const {w,$,air,tick,camera,tasks,sound}=setup(t);
  $('#cameraEntry').click();$('#cameraThrowMode').click();
  for(let i=0;i<20;i++) {
    [bull,single,triple].forEach(air);
    assert.equal(camera.timing.timers.size,1);
    assert.equal(camera.arena.timers.size,1);
    tick(520);
    assert.equal(camera.effect.layer.childElementCount,1);
    tick(2600);
  }
  assert.equal(camera.match.players[0].combo,60);
  assert.equal(w.eval('cameraState.score'),2600);
  $('#cameraThrowMode').click();
  assert.equal(camera.effect.layer.childElementCount,0);
  $('#cameraThrowMode').click();
  assert.equal(camera.arena.number.textContent,'60');
  air(miss);tick(520);
  assert.equal(camera.arena.number.textContent,'0');
  $('#soundBtn').click();assert.equal(sound.nodes.size,0);
  air(bull);tick(520);assert.equal(sound.nodes.size,0);
  $('#soundBtn').click();air(bull);tick(520);
  assert(sound.nodes.size>0);
  $('#cameraThrowMode').click();$('#cameraHomeBtn').click();tick(15000);
  assert.equal(camera.match.players[0].combo,0);
  assert.equal(camera.mascot.timers.size+camera.effect.timers.size+camera.arena.timers.size,0);
  assert.equal($('#cameraStage .v11-particle'),null);
  assert.equal(tasks.size,0);
  assert.equal(sound.nodes.size,0);
});
test('multiplayer lock, separate streaks, bust to 1 restores whole turn and clears only that player',t=>{
  const {w,$,tick,multiplayer,air,turn,camera}=setup(t);
  multiplayer();
  air(single);
  assert.equal(camera.match.players[0].combo,0);
  tick(2300);
  turn([triple,triple,triple]);
  assert.equal(camera.arena.number.textContent,'0');
  assert.equal(camera.arena.call.textContent,'YOUR TURN!');
  assert.equal($('.leader strong').textContent,'121');
  turn([single,single,single]);
  assert.equal(camera.arena.number.textContent,'3');
  air(triple);assert.equal(camera.arena.number.textContent,'4');
  air(triple);air(single);
  assert.equal($('.multi-player.active strong').textContent,'121');
  assert.equal(camera.summary.el.querySelector('.v11-total b').textContent,'BUST');
  assert.equal(camera.match.players[0].combo,0);
  assert.equal(camera.match.players[0].last,0);
  assert.equal(camera.match.players[1].combo,3);
  tick(w.cuteDartResultHoldMs+1500);air(single);
  assert.equal(camera.arena.number.textContent,'4');
  assert.equal(w.cuteDartCurrentCharacter().name,'Hina');
  $('#cameraHomeBtn').click();tick(10000);
  assert.equal(w.cuteDartMatchView(),null);
});
test('real two-player 301 comeback checkout, crown, role reactions, victory summary and auto-return',t=>{
  const {w,$,tick,multiplayer,air,turn,camera,tasks}=setup(t);
  multiplayer();tick(2300);
  assert.equal($('.leader'),null);
  turn([triple,triple,triple]); // Kai 121
  turn([bull,bull,bull]);       // Hina 151
  turn([single,single,single]); // Kai 61
  air(triple);                 // Hina 91
  assert($('.multi-player.active.cheer'));
  assert($('.multi-player.shock'));
  assert.match(camera.arena.note.textContent,/差 30 分/);
  assert.equal(w.hitScore(t17.x,t17.y).label,'T17');
  air(t17);                    // Hina 40
  assert.equal(camera.arena.call.textContent,'COMEBACK!');
  assert.equal($('.leader strong').textContent,'40');
  air(double);                 // Hina 0
  assert.equal($('.leader strong').textContent,'0');
  assert.equal(camera.match.players[1].combo,6);
  tick(w.cuteDartResultHoldMs);
  assert($('.victory.show .champion-capy.fiesta'));
  assert.match($('.victory b').textContent,/COMEBACK! Hina/);
  assert.equal($('.winner').children[1].textContent,'0');
  assert.equal($('.winner').children[2].textContent,'151');
  assert.equal($('.winner').children[3].textContent,'6');
  assert.equal($('.match-recap').children[1].children[1].textContent,'61');
  tick(10000);
  assert($('#homeScreen.active'));
  assert.equal($('.confetti'),null);
  assert.equal(w.cuteDartMatchView(),null);
  assert.equal(tasks.size,0);
});
test('four seats in 501, each new turn keeps only its own streak, low motion still shows points',t=>{
  const {w,$,tick,multiplayer,air,turn,camera}=setup(t);
  $('#motionBtn').click();
  multiplayer(501,4);tick(2300);
  turn([single,single,single]);
  turn([single,miss,single]);
  turn([miss,miss,miss]);
  turn([miss,single,bull]);
  assert.deepEqual(Array.from(camera.match.players,p=>p.combo),[3,1,0,2]);
  assert.deepEqual(Array.from(camera.match.players,p=>p.score),[441,461,501,431]);
  air(bull);tick(520);
  assert.equal(camera.arena.number.textContent,'4');
  assert.equal($('.v11-particle'),null);
  assert.equal($('.v11-freeze'),null);
  assert.equal($('.flight-dart.show'),null);
  assert.equal($('.v11-impact strong').textContent,'+50');
  $('#cameraHomeBtn').click();tick(10000);
  assert.equal(camera.match.players.length,1);
});
