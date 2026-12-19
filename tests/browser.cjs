/* Local Chromium checks. The MediaPipe import is stubbed; no sensor data is generated. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { once } = require('node:events');

const root = path.resolve(__dirname,'..');
const types = {'.js':'text/javascript','.svg':'image/svg+xml','.css':'text/css','.html':'text/html'};
const server = http.createServer((req,res)=>{
  const route = new URL(req.url,'http://localhost').pathname.slice(1) || 'index.html';
  const filename = path.resolve(root,route);
  if (!filename.startsWith(root+path.sep) || !types[path.extname(route)] || !fs.existsSync(filename)) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader('Content-Type',types[path.extname(route)]);
  fs.createReadStream(filename).pipe(res);
});
const sizes = [[1366,768],[390,844],[844,390],[360,740],[740,360],[1024,768],[768,1024],[320,568]];
const failures=[];
function check(condition,description){if(!condition) failures.push(description)}
async function visible(page,selector) {
  const rect=await page.locator(selector).boundingBox();
  const {width,height}=page.viewportSize();
  return rect && rect.x>=-1 && rect.y>=-1 && rect.x+rect.width<=width+1 && rect.y+rect.height<=height+1;
}
async function test(url,browser) {
  for (const [width,height] of sizes) {
    const mobile = Math.min(width,height)<600;
    const label = width+'×'+height;
    const page = await browser.newPage({
      viewport:{width,height},isMobile:mobile,hasTouch:mobile,
      reducedMotion:width===740?'reduce':'no-preference'
    });
    page.setDefaultTimeout(4500);
    page.on('pageerror',e=>failures.push(label+' '+e.message));
    page.on('response',res=>{if(res.status()>=400) failures.push(label+' '+res.url())});
    await page.route('https://**/*',route=>route.fulfill({
      contentType:'text/javascript',body:'export const HandLandmarker={}, FilesetResolver={};'
    }));
    await page.goto(url);
    await page.waitForSelector('.hero-capy svg');
    await page.waitForTimeout(350);
    const home=await page.evaluate(()=>({
      overflow:document.documentElement.scrollWidth-innerWidth,
      loaded:[...document.querySelectorAll('.hero-card img,.play-art img')].every(el=>el.naturalWidth)
    }));
    check(home.overflow<=1 && home.loaded,label+' title and artwork '+JSON.stringify(home));
    check(await visible(page,'#multiplayerEntry'),label+' mode selection');
    await page.click('#helpBtn');
    assert.equal(await page.locator('#guide[open] li').count(),5);
    await page.click('#guide button');
    await page.click('#soundBtn');
    assert.equal(await page.locator('#soundBtn').getAttribute('aria-pressed'),'false');
    await page.click('#soundBtn');
    assert.equal(await page.locator('#soundBtn').getAttribute('aria-pressed'),'true');
    if (width===740) assert(await page.locator('#motionBtn').isDisabled());
    else {
      await page.click('#motionBtn');
      assert(await page.evaluate(()=>CuteDartV11.reduced()));
      await page.click('#motionBtn');
    }
    await page.click('#classicEntry');
    await page.click('[data-mode="practice"]');
    check(await visible(page,'#board'),label+' classic target');
    if (height>=720 || width>600) check(await visible(page,'#classicHome'),label+' classic controls');
    const board=await page.locator('#board').boundingBox();
    const cx=board.x+board.width/2, cy=board.y+board.height/2;
    await page.mouse.move(cx-20,cy-20);
    await page.mouse.down();
    await page.mouse.move(cx,cy,{steps:4});
    await page.mouse.up();
    await page.waitForFunction(()=>state.totalDarts===1);
    assert.equal(await page.locator('#score').textContent(),'50');
    assert.equal(await page.locator('.v11-classic-play .dance').count(),1);
    if(width===740) assert.equal(await page.locator('.v11-particle').count(),0);
    await page.click('#restartBtn');
    assert.equal(await page.locator('#score').textContent(),'0');
    await page.click('#classicHome');
    await page.click('#cameraEntry');
    const size=async()=>(await page.locator('#arBoard').boundingBox()).width;
    const start=await size();
    await page.click('#smallerBoard');assert((await size())<start);
    await page.click('#biggerBoard');assert(Math.abs((await size())-start)<1);
    await page.locator('#arBoard').scrollIntoViewIfNeeded();
    const prior=await page.locator('#arBoard').boundingBox();
    await page.mouse.move(prior.x+prior.width/2,prior.y+prior.height/2);
    await page.mouse.down();
    await page.mouse.move(prior.x+prior.width/2+20,prior.y+prior.height/2+22,{steps:4});
    await page.mouse.up();
    const moved=await page.locator('#arBoard').boundingBox();
    assert(moved.x>prior.x+10 && moved.y>prior.y+10,label+' board drag');
    await page.click('#resetBoard');
    assert.equal(await page.locator('#arBoard').evaluate(el=>el.style.left),'50%');
    await page.click('#cameraHomeBtn');
    await page.click('#multiplayerEntry');
    const count = [320,360,740,1024].includes(width)?4:2;
    if(count===4){await page.click('#multiPlus');await page.click('#multiPlus')}
    for (const i of [1,2,3,0].slice(0,count)) await page.locator('.character-card').nth(i).click();
    await page.click('#multiStart');
    await page.click('#cameraThrowMode');
    await page.waitForFunction(()=>document.fullscreenElement && cuteDartCanThrow());
    await page.evaluate(()=>{
      // Enter at the existing accepted-throw boundary, with no live camera.
      for(const p of [{x:235,y:101},{x:225,y:124},{x:210,y:210}]) cuteDartGestureThrow(p);
    });
    await page.waitForTimeout(780);
    assert.equal(await page.locator('#cameraStage .combo-face b').textContent(),'3');
    assert.equal(await page.locator('.leader strong').textContent(),'171');
    const overlaps=await page.evaluate(()=>{
      const zone=document.querySelector('.throw-zone').getBoundingClientRect();
      const errors=[];
      for(const selector of ['.multi-player-board','.v11-summary','.combo-panel','#cameraThrowMode','.distance-chip','.gesture-big','.v11-mascot']) {
        const node=document.querySelector('#cameraScreen '+selector);
        const r=node.getBoundingClientRect();
        if (!r.width && selector==='.v11-mascot') continue;
        if (r.left<zone.right && r.right>zone.left && r.top<zone.bottom && r.bottom>zone.top) errors.push(selector+' overlaps throw zone');
        if (r.left<-.5 || r.right>innerWidth+.5 || r.top<-.5 || r.bottom>innerHeight+.5) errors.push(selector+' offscreen');
      }
      if (!document.querySelector('#cameraStage .v11-mascot').hidden &&
          !document.querySelector('#cameraStage .v11-mascot.dance')) errors.push('wrong mascot');
      return errors;
    });
    check(!overlaps.length,label+' '+overlaps.join(', '));
    if(width!==740){
      await page.waitForSelector(".result-board-fx.show canvas");
      const result=await page.locator(".result-board-fx canvas").boundingBox();
      assert.deepEqual(result,await page.locator("#arBoard").boundingBox());
      assert.equal(await page.locator(".target-guide").isVisible(),false);
    }
    await page.click('#cameraThrowMode');
    await page.waitForFunction(()=>!document.fullscreenElement);
    await page.click('#cameraHomeBtn');
    assert.equal(await page.locator('#homeScreen.active').count(),1);
    assert.equal(await page.locator('.v11-particle,.v11-impact,.stardust,.flight-dart.show').count(),0);
    console.log(label,count+'P fullscreen, pointer, audio, controls, HUD checked');
    await page.close();
  }
  assert.deepEqual(failures,[]);
}
(async()=>{
  server.listen(0,'127.0.0.1');await once(server,'listening');
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROME_BIN || undefined});
    console.log('Chromium '+browser.version());
    await test('http://127.0.0.1:'+server.address().port+'/',browser);
    console.log('PASS '+sizes.length+' viewport scenarios (no physical camera or device)');
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error=>{console.error(error,failures);process.exitCode=1});
