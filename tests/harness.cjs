const {JSDOM} = require('jsdom');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');

// Use the real non-module script order and a deterministic clock. No camera or CDN.
module.exports = function fixture() {
  const dom = new JSDOM(read('index.html'),{runScripts:'dangerously', url:'http://localhost/'});
  const w = dom.window, d = w.document;
  let now = 0, id = 0, sounds = 0;
  const tasks = new Map();
  w.setTimeout = (fn,ms=0)=>{tasks.set(++id,{fn,time:now+ms});return id};
  w.clearTimeout = i=>tasks.delete(i);
  function tick(ms) {
    const end = now+ms;
    for (;;) {
      const next = [...tasks].sort((a,b)=>a[1].time-b[1].time).find(x=>x[1].time<=end);
      if (!next) break;
      tasks.delete(next[0]);
      now = next[1].time;
      next[1].fn();
    }
    now = end;
  }
  w.HTMLCanvasElement.prototype.getContext = ()=>new Proxy({}, {get:(_,key)=>key==='measureText'?()=>({width:20}):()=>{}});
  w.HTMLElement.prototype.getAnimations = ()=>[];
  w.HTMLElement.prototype.animate = ()=>({cancel(){}});
  w.requestAnimationFrame = ()=>{};
  w.matchMedia = ()=>({matches:false});
  w.fetch = async()=>({ok:true,text:async()=>read('assets/capybara.svg')});
  w.AudioContext = class {
    constructor(){this.currentTime=0;this.destination={}}
    resume(){}
    createOscillator(){return {frequency:{},connect(){},disconnect(){},start(){sounds++},stop(){}}}
    createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}}}
  };
  const errors = [];
  w.addEventListener('error',e=>errors.push(e.message));
  for (const tag of d.querySelectorAll('script[src]:not([type=module])')) {
    const script=d.createElement('script');
    script.textContent=read(tag.getAttribute('src').split('?')[0]);
    d.body.appendChild(script);
  }
  const $ = selector=>d.querySelector(selector);
  function multiplayer(score=301, count=2) {
    if (!$('.multi-setup').classList.contains('open')) $('#multiplayerEntry').click();
    while (Number($('#multiCount').textContent)<count) $('#multiPlus').click();
    $('[data-score="'+score+'"]').click();
    for (const i of [1,2,3,0].slice(0,count)) d.querySelectorAll('.character-card')[i].click();
    $('#multiStart').click();
  }
  return {w,d,$,tick,tasks,errors,multiplayer,get sounds(){return sounds}};
};
