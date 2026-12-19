(() => {
  const cfg = window.CuteDartV11Config;
  const $ = selector => document.querySelector(selector);
  window.CuteDartV11.paintCapy($('.hero-capy .v11-capy-art'));
  document.querySelectorAll('.versus img').forEach((img,i) => {
    img.src = window.CuteDartCharacters[i+1].avatar;
  });
  for (const panel of ['.multi-setup','#classicModes']) {
    const el = $(panel);
    const button = $(panel==='#classicModes' ? '#classicEntry' : '#multiplayerEntry');
    button.addEventListener('click',()=>el.querySelector('.menu-back').focus({preventScroll:true}));
    el.querySelector('.menu-back').onclick = () => {
      el.classList.remove('open');
      button.focus({preventScroll:true});
    };
  }
  document.querySelectorAll('#classicModes .mode-card').forEach(button=>{
    button.addEventListener('click',()=>$('#classicModes').classList.remove('open'));
  });
  // The original camera button stays disabled after a successful request.
  // Re-enable it for a new session, without touching the stream or the tracker.
  function prepareCamera() {
    $('#openCameraBtn').disabled=false;
    $('#openCameraBtn').textContent='📷 開啟相機';
  }
  $('#cameraEntry').addEventListener('click',prepareCamera);
  $('#multiStart').addEventListener('click',prepareCamera);
  $('#soundBtn').addEventListener('click',()=>$('#soundBtn').setAttribute('aria-pressed',String(state.sound)));
  $('#helpBtn').onclick = ()=>$('#guide').showModal();
  cfg.levels.forEach((rank,i)=>{
    if (!rank) return;
    const li=document.createElement('li');
    li.textContent=i + (i===cfg.levels.length-1 ? '+ ' : ' ') + rank.title;
    $('#tierList').appendChild(li);
  });
  let manual=false;
  try { manual=localStorage.getItem(cfg.motionKey)==='1'; } catch {}
  const system=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  function motion() {
    const low=!!(system?.matches || manual);
    document.documentElement.classList.toggle('low-motion', low);
    const btn=$('#motionBtn');
    btn.disabled=!!system?.matches;
    btn.title=btn.disabled?'已跟隨系統減少動態效果':'切換減少動態效果';
    btn.setAttribute('aria-pressed',String(low));
    btn.setAttribute('aria-label','減少動態效果');
    btn.textContent=low?'低動效':'動效開';
    if (low) {
      window.cuteDartResetImpact?.();
      Object.values(window.CuteDartV11.controllers.contexts).forEach(c=>c.effect.reset());
    }
  }
  $('#motionBtn').onclick = ()=>{
    manual=!manual;
    try { localStorage.setItem(cfg.motionKey,manual?'1':'0'); } catch {}
    motion();
  };
  system?.addEventListener?.('change',motion);
  motion();
})();
