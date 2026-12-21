'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium, webkit, devices } = require('playwright');

const root = path.resolve(process.env.PAGES_ARTIFACT || 'dist');
const prefix = '/travel-itinerary/';
const storage = { ...require('./fixtures/full-backup-acceptance-fixture.json').storage };
const trips = JSON.parse(storage.trips_v1);
const mapStops = trips.bellora.days[2].timeline;
mapStops.forEach(stop=>{stop.area='Coast';});
Object.assign(mapStops[1], { lat:mapStops[0].lat, lon:mapStops[0].lon });
delete mapStops[3].lat;
delete mapStops[3].lon;
delete mapStops[3].placeQuery;
// Public test places, without GPS fields, reproduce a legacy phone copy.
trips['release-map-names']={
  id:'release-map-names',name:'Switzerland demo',startDate:'2027-06-01',endDate:'2027-06-02',
  days:[{title:'Named places',timeline:[{label:'Geneva Airport · arrivals',placeQuery:'Geneva Airport'},
    {label:'Chillon Castle',placeQuery:'Chillon Castle'}]},
  {title:'No recognized places',timeline:[{label:'Undisclosed appointment'}]}]
};
// An older customized sample must remain untouched when the updated example is added.
trips['japan-example']={id:'japan-example',exampleTemplate:'japan-week',name:'My edited first Japan example',
  startDate:'2027-10-18',endDate:'2027-10-18',days:[{title:'Keep my edit',timeline:[{label:'My original stop'}]}]};
storage.trips_v1 = JSON.stringify(trips);
const testTile = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+r2lYAAAAASUVORK5CYII=', 'base64');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.webp': 'image/webp', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.md': 'text/plain' };

function serve(request, response) {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  if (!pathname.startsWith(prefix)) return response.writeHead(404).end();
  const file = path.resolve(root, pathname.slice(prefix.length) || 'index.html');
  if (!file.startsWith(root + path.sep)) return response.writeHead(404).end();
  fs.readFile(file, (error, bytes) => {
    if (error) return response.writeHead(404).end();
    response.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-store' }).end(bytes);
  });
}
async function screenshotError(page, name) {
  const output = process.env.SMOKE_ARTIFACTS;
  if (!output) return;
  fs.mkdirSync(output, { recursive: true });
  await page.screenshot({ path: path.join(output, name + '.png') }).catch(() => {});
}

async function run(engine, base) {
  const webKit = engine === 'webkit';
  const executablePath = process.env[webKit ? 'SMOKE_WEBKIT_EXECUTABLE' : 'SMOKE_CHROMIUM_EXECUTABLE'];
  const browser = await (webKit ? webkit : chromium).launch({ executablePath });
  const context = await browser.newContext({ ...devices[webKit ? 'iPhone 13' : 'Pixel 7'], reducedMotion: 'reduce',
    serviceWorkers: webKit ? 'block' : 'allow' });
  const page = await context.newPage();
  const errors = [];
  const openGoogle=async(target,options)=>{
    const opened=context.waitForEvent('page',{timeout:4000});
    await target.tap(options);
    const popup=await opened;
    await popup.waitForURL('https://www.google.com/maps/**');
    const url=popup.url();await popup.close();
    assert.equal(await page.getByRole('dialog').count(),0);
    return new URL(url);
  };
  page.on('pageerror', error => errors.push(error.stack||error.message));
  await context.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
  await context.route('https://www.google.com/maps/**',route=>route.fulfill({contentType:'text/html',body:'<title>Mock Google Maps</title>'}));
  let mapTilesWorking=false;
  await context.route('https://tile.openstreetmap.org/**', route => mapTilesWorking?route.fulfill({contentType:'image/png',body:testTile}):route.abort());
  await context.addInitScript(entries => {
    // Stub provider availability; real network loss is exercised separately.
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
    if (localStorage.getItem('browser-smoke-fixture-loaded')) return;
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
    localStorage.setItem('browser-smoke-fixture-loaded', '1');
  }, storage);
  try {
    await page.goto(base);
    await page.getByRole('heading', { name: 'Your Trips', exact: true }).waitFor();
    const chrome=await page.evaluate(async()=>{
      const meta=document.querySelector('#themeColorMeta').content;
      const color=getComputedStyle(document.documentElement).backgroundColor;
      const manifest=await(await fetch('./manifest.json')).json();
      return {meta,color,manifestColor:manifest.theme_color,manifestBackground:manifest.background_color};
    });
    assert.equal(chrome.meta,chrome.color==='rgb(9, 9, 11)'?'#09090b':'#f5f5f7');
    assert.equal(chrome.manifestColor,'#09090b');
    assert.equal(chrome.manifestBackground,chrome.manifestColor);
    const assertSkyBlue=async()=>page.evaluate(()=>{
      const theme=document.documentElement.dataset.theme;
      const rootStyle=getComputedStyle(document.documentElement);
      const read=name=>rootStyle.getPropertyValue(name).trim();
      const lum=hex=>{
        const value=hex.slice(1);
        const channels=(value.length===3?[...value].map(c=>c+c):value.match(/../g)).map(c=>parseInt(c,16)/255);
        return channels.map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
          .reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0);
      };
      const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
      const accent=read('--accent'),ink=read('--primary-ink');
      return {theme,accent,contrast:Math.min(contrast(accent,ink),contrast(accent,read('--bg')),contrast(accent,read('--card')))};
    }).then(({theme,accent,contrast})=>{
      assert.equal(accent,theme==='dark'?'#7dd3fc':'#006a9e');
      assert.ok(contrast>=4.5,'brand text and selected-tile labels are readable');
    });
    await assertSkyBlue();
    const libraryBar = page.getByRole('navigation',{name:'Trip library actions'});
    assert.deepEqual(await libraryBar.getByRole('button').allTextContents(),['New trip','Import','Back up all data']);
    assert.equal(await libraryBar.evaluate(bar=>getComputedStyle(bar).position),'fixed');
    await page.waitForFunction(()=>document.querySelector('[data-trip="release-map-names"] img')?.naturalWidth>0);
    assert.match(await page.locator('[data-trip="release-map-names"] img').getAttribute('src'),/switzerland.webp$/);
    const gesturePolicy=await page.locator('[data-trip="bellora"]').evaluate(card=>{
      const emit=(node,type,props={})=>{
        const event=Object.assign(new Event(type,{bubbles:true,cancelable:true}),props);
        node.dispatchEvent(event);return event.defaultPrevented;
      };
      const editor=document.createElement('textarea'),map=document.createElement('div');
      map.className='online-map-canvas';card.append(editor,map);
      try{return {
        noPreviewTarget:card.tagName==='BUTTON'&&!card.closest('a[href]')&&!card.querySelector('img').draggable,
        context:emit(card,'contextmenu',{pointerType:'touch'}),
        pinch:!emit(card,'gesturestart')&&!emit(card,'gesturechange')&&!emit(card,'touchmove',{touches:[{},{}]}),
        mapPinch:!emit(map,'touchmove',{touches:[{},{}]}),
        textEdit:!emit(editor,'contextmenu',{pointerType:'touch'}),
        scroll:!emit(card,'touchmove',{touches:[{}]})
      };}finally{editor.remove();map.remove();}
    });
    assert.deepEqual(gesturePolicy,{noPreviewTarget:true,context:true,pinch:true,mapPinch:true,textEdit:true,scroll:true});
    await libraryBar.getByRole('button',{name:'Import',exact:true}).tap();
    const importMenu=page.getByRole('dialog',{name:'Import',exact:true});
    await importMenu.getByRole('button',{name:'Choose from Files'}).waitFor();
    await importMenu.getByRole('button',{name:'Paste itinerary JSON'}).waitFor();
    await importMenu.getByRole('button',{name:'Restore a backup'}).waitFor();
    assert.equal(await importMenu.getByText(/saved tickets/i).count(),0);
    assert.equal(await libraryBar.count(),0);
    const beforeExample=await page.evaluate(()=>JSON.parse(localStorage.getItem('trips_v1')));
    await importMenu.getByRole('button',{name:'Open Japan example'}).tap();
    await page.waitForURL('**/#/trip/japan-example-v2/day/1');
    await page.getByRole('button',{name:'Japan · Example Trip (hotel pins), back to Your Trips'}).waitFor();
    assert.equal(await page.locator('#dayTools').innerText(),'Day 1 of 7');
    await page.getByText('Haneda Terminal 3 arrival',{exact:true}).waitFor();
    const withExample=await page.evaluate(()=>JSON.parse(localStorage.getItem('trips_v1')));
    const {['japan-example-v2']:example,...unrelated}=withExample;
    assert.deepEqual(unrelated,beforeExample,'adding the example does not change imported trips');
    assert.equal(example.days.length,7);
    await page.getByRole('button',{name:'Show day on map'}).tap();
    await page.waitForURL('**/#/trip/japan-example-v2/map/1');
    await page.locator('.atlas-land, .map-schematic').first().waitFor();
    const hotelGroup=page.locator('.itinerary-map-marker').filter({hasText:'2 · 4'});
    assert.match(await hotelGroup.getAttribute('aria-label'),/Check in · Richmond Hotel Asakusa; 4\. Return · Richmond Hotel Asakusa/);
    await page.evaluate(()=>__app.router.go('/trips',{instant:true}));
    await libraryBar.waitFor();
    await libraryBar.getByRole('button',{name:'Import',exact:true}).tap();
    await importMenu.getByRole('button',{name:'Open Japan example'}).tap();
    await page.waitForURL('**/#/trip/japan-example-v2/day/1');
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('trips_v1'))),withExample,'reopening keeps the same copy and does not rewrite it');
    await page.locator('.day-choice[data-day="2"]').tap();
    await page.waitForURL('**/#/trip/japan-example-v2/day/3');
    const japanRows=page.locator('.itinerary-groups .companion-stop');
    const ropeway=japanRows.filter({hasText:'Mt. Fuji Panoramic Ropeway'});
    await ropeway.locator('.stop-optional').waitFor();
    assert.equal(await ropeway.locator('.stop-name').innerText(),'Mt. Fuji Panoramic Ropeway');
    assert.deepEqual(await japanRows.locator('[data-place-icon]').evaluateAll(nodes=>nodes.map(node=>node.dataset.placeIcon)),['bus','station','park','cable','bus','hotel']);
    assert.deepEqual(await page.locator('.stop-status[aria-hidden="false"]').allTextContents(),['Next']);
    const screenshotRoot=process.env.SMOKE_ARTIFACTS;
    if(screenshotRoot){fs.mkdirSync(screenshotRoot,{recursive:true});await page.screenshot({path:path.join(screenshotRoot,engine+'-japan-timeline.png')});}
    await page.getByRole('button',{name:'Edit itinerary'}).tap();
    await ropeway.getByRole('button',{name:'Edit Mt. Fuji Panoramic Ropeway'}).tap();
    const japanStopEditor=page.locator('#stopEditForm');
    assert.equal(await japanStopEditor.locator('#sfIcon').inputValue(),'cable');
    assert.equal(await japanStopEditor.locator('#sfOptional').isChecked(),true);
    assert.equal(await japanStopEditor.locator('#sfIcon option').count(),38);
    await japanStopEditor.locator('#sfIcon').selectOption('lake');
    assert.equal(await japanStopEditor.locator('#sfIconPreview path[fill-rule="evenodd"]').count(),1);
    await japanStopEditor.locator('#sfOptional').uncheck();
    await japanStopEditor.getByRole('button',{name:'Save',exact:true}).tap();
    await ropeway.locator('[data-place-icon="lake"]').waitFor();
    assert.equal(await ropeway.locator('.stop-optional').count(),0);
    const savedAppearance=await page.evaluate(()=>JSON.parse(localStorage.getItem('trips_v1'))['japan-example-v2'].days[2].timeline[3]);
    assert.equal(savedAppearance.placeIcon,'lake');
    assert.equal(savedAppearance.optional,undefined);
    assert.deepEqual([savedAppearance.lat,savedAppearance.lon],[example.days[2].timeline[3].lat,example.days[2].timeline[3].lon]);
    await page.getByRole('button',{name:'Finish editing'}).tap();
    await page.getByRole('button',{name:'Japan · Example Trip (hotel pins), back to Your Trips'}).tap();
    await libraryBar.waitFor();
    await page.evaluate(()=>{
      const download=__app.download;
      __app.download=(name,raw)=>{window.libraryBackup={name,format:JSON.parse(raw).format};__app.download=download;};
    });
    await libraryBar.getByRole('button',{name:'Back up all data'}).tap();
    await page.waitForFunction(()=>window.libraryBackup?.format==='travel-itinerary-backup');
    await page.locator('[data-trip="bellora"]').tap();
    await page.waitForURL('**/#/trip/bellora/day/3');
    await page.getByRole('button', { name: 'Trip', exact: true }).waitFor();
    assert.equal(await page.locator('#tabbar a[data-tab]').count(),0,'app tabs are not browser preview links');
    await page.locator('.trip-view h1').getByText('Bellora', { exact: false }).waitFor();
    await page.getByRole('button', { name: 'Show day on map' }).waitFor();
    assert.ok(await page.locator('.itinerary-area').last().evaluate(area=>{
      const end=[...area.querySelectorAll('.rail-dot')].at(-1).getBoundingClientRect();
      const paint=getComputedStyle(area,'::before');
      const bottom=area.getBoundingClientRect().top + parseFloat(paint.top) + parseFloat(paint.height);
      return Math.abs(bottom-(end.top+end.height/2)) <= 1;
    }), 'terminal timeline rail reaches no further than the last dot');
    const progress=async()=>page.evaluate(()=>{
      const area=document.querySelector('.itinerary-area');
      const rows=[...area.querySelectorAll('.companion-stop')];
      const reference=document.createElement('span');reference.style.color='var(--accent)';area.append(reference);
      const sky=getComputedStyle(reference).color;reference.remove();
      return {sky,rail:getComputedStyle(area,'::after').backgroundImage,dots:rows.map(row=>getComputedStyle(row.querySelector('.rail-dot .place-glyph')).color),check:getComputedStyle(rows[0].querySelector('.visit-circle')).backgroundColor};
    });
    const neutral=await progress();
    assert.equal(neutral.rail,'none');
    assert.equal(new Set(neutral.dots).size,1,'next and future markers start neutral');
    await page.emulateMedia({reducedMotion:'no-preference'});
    const anchors=()=>page.evaluate(()=>[...document.querySelectorAll('.rail-dot')].map(dot=>{const r=dot.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];}));
    const before=await anchors();
    await page.evaluate(()=>{window._dotBefore=document.querySelector('.rail-dot');});
    await page.locator('[data-visit="0"]').tap();
    await page.waitForFunction(()=>document.querySelector('[data-visit="0"]').getAttribute('aria-pressed')==='true');
    assert.equal(await page.evaluate(()=>window._dotBefore===document.querySelector('.rail-dot')),true,'completion keeps the same marker element');
    assert.deepEqual(await anchors(),before,'upcoming/completed states do not move the marker centers');
    await page.waitForFunction(()=>document.querySelector('.visited .rail-dot').getAnimations({subtree:true}).some(a=>a.transitionProperty==='transform'));
    await page.waitForFunction(()=>!document.querySelector('.visited .rail-dot').getAnimations({subtree:true}).length);
    const completed=await progress();
    assert.notEqual(completed.dots[0],neutral.dots[0]);
    assert.equal(completed.dots[0],completed.sky,'the completed icon uses the sky accent');
    assert.equal(completed.check,completed.sky,'the completed check uses the sky accent');
    assert.deepEqual(completed.dots.slice(1),neutral.dots.slice(1));
    assert.match(completed.rail,/linear-gradient/);
    assert.equal((completed.rail.match(/linear-gradient/g)||[]).length,1,'accent fades only toward the next stop');
    await page.locator('[data-visit="0"]').tap();
    await page.waitForFunction(()=>document.querySelector('[data-visit="0"]').getAttribute('aria-pressed')==='false');
    assert.equal((await progress()).rail,'none');
    assert.deepEqual(await anchors(),before,'undo stays anchored too');
    await page.getByRole('button', { name: 'Edit itinerary' }).waitFor();
    await page.getByRole('button', { name: /^Day information:/ }).tap();
    await page.getByRole('button', { name: 'Share this day' }).waitFor();
    await page.locator('#closeDayInfo').tap();
    await page.getByRole('navigation', {name:'Main navigation'}).waitFor();

    const selectedDayIsCentered=()=>page.waitForFunction(()=>{
      const strip=document.querySelector('#outlet .day-selector');
      const tile=strip?.querySelector('.day-choice.selected, [data-day-anchor]');
      if(!tile)return false;
      const route=location.hash.match(/\/(?:day|map)\/(\d+)$/);
      if(route&&Number(tile.dataset.day)!==Number(route[1])-1)return false;
      const a=strip.getBoundingClientRect(),b=tile.getBoundingClientRect();
      const offset=(b.left+b.width/2)-(a.left+a.width/2);
      return Math.abs(offset)<=1.2;
    });
    await selectedDayIsCentered();
    // The prior day disappears immediately. Only the new day fades in.
    const sampleDay=day=>page.evaluate(day=>{
      const outlet=document.querySelector('#outlet');
      const choice=outlet.querySelector('[data-day="'+day+'"]');
      choice.focus();
      const before=outlet.querySelector('.trip-header').getBoundingClientRect();
      const oldTimeline=outlet.querySelector('.companion-timeline');
      choice.click();
      const layer=document.querySelector('body > [data-day-wipe]'),live=outlet.querySelector('.companion-timeline');
      let wipe=null;
      if(layer){
        const cover=layer.firstElementChild;
        const animations=[cover,live].map(node=>node.getAnimations()[0]);
        const duration=animations[0].effect.getTiming().duration;
        animations.forEach(animation=>animation.pause());
        const frameAt=fraction=>{
          animations.forEach(animation=>animation.currentTime=duration*fraction);
          return {edge:cover.getBoundingClientRect().top,opacity:Number(getComputedStyle(live).opacity),
            anchor:live.getBoundingClientRect().top};
        };
        const start=frameAt(0),mid=frameAt(.5),end=frameAt(1);
        wipe={duration,start,mid,end,height:innerHeight,oldRemoved:!oldTimeline.isConnected,
          copies:document.querySelectorAll('.companion-timeline').length,
          covers:document.querySelectorAll('[data-day-wipe]').length,softEdge:getComputedStyle(cover).backgroundImage};
        animations.forEach(animation=>{animation.currentTime=0;animation.play();});
      }
      const face=outlet.querySelector('.day-choice.selected .day-face');
      const track=property=>face.getAnimations().find(animation=>property in animation.effect.getKeyframes()[0]);
      const tint=track('backgroundColor'),scale=track('scale');
      let colorFades=false,scaleGrows=false,colorSettlesFirst=false;
      if(tint&&scale){
        const colors=tint.effect.getKeyframes(),scales=scale.effect.getKeyframes();
        const colorDuration=tint.effect.getTiming().duration,scaleDuration=scale.effect.getTiming().duration;
        tint.pause();scale.pause();
        tint.currentTime=colorDuration/2;
        const mid=getComputedStyle(face).backgroundColor;
        colorFades=mid!==colors[0].backgroundColor&&mid!==colors[1].backgroundColor;
        tint.currentTime=colorDuration;scale.currentTime=colorDuration;
        const size=Number(getComputedStyle(face).scale);
        scaleGrows=Number(scales[0].scale)<size&&size<Number(scales[1].scale);
        colorSettlesFirst=getComputedStyle(face).backgroundColor===colors[1].backgroundColor&&colorDuration===160&&scaleDuration===360;
        tint.play();scale.play();
      }
      const after=outlet.querySelector('.trip-header').getBoundingClientRect();
      return {wipe,colorFades,scaleGrows,colorSettlesFirst,headerMoved:before.x!==after.x||before.y!==after.y,
        slides:outlet.getAnimations().length+document.querySelectorAll('.tab-motion-stage').length,
        focused:document.activeElement?.dataset.day===String(day)};
    },day);
    await page.emulateMedia({reducedMotion:'no-preference'});
    const curtains=await sampleDay(0);
    await page.waitForURL('**/#/trip/bellora/day/1');
    const wipe=curtains.wipe;
    assert.ok(wipe?.oldRemoved&&wipe.copies===1&&wipe.covers===1,'the old day is removed in the first task and never cloned');
    assert.ok(wipe.duration>0&&wipe.duration<=360,'the new day finishes revealing by the time its selected tile settles');
    assert.equal(wipe.start.opacity,0);
    assert.ok(wipe.start.opacity<wipe.mid.opacity&&wipe.mid.opacity<wipe.end.opacity,'only the incoming day fades');
    assert.equal(wipe.end.opacity,1);
    assert.ok(wipe.start.edge<wipe.mid.edge&&wipe.mid.edge<wipe.end.edge&&wipe.end.edge>=wipe.height-.2,'the reveal moves downward and clears the viewport');
    assert.equal(wipe.start.anchor,wipe.end.anchor,'the stops themselves stay in place');
    assert.match(wipe.softEdge,/linear-gradient/);
    assert.equal(curtains.colorFades,true);
    assert.equal(curtains.colorSettlesFirst,true,'date color finishes in 160 ms while the 360 ms scale animation is still running');
    assert.equal(curtains.scaleGrows,true,'Trip scales and blends color through a real intermediate frame');
    assert.equal(curtains.headerMoved,false);
    assert.equal(curtains.slides,0);
    assert.equal(curtains.focused,true);
    const interrupted=(await sampleDay(1)).wipe;
    assert.ok(interrupted?.oldRemoved&&interrupted.copies===1&&interrupted.covers===1,'a second choice replaces the incoming fade without retaining the old day');
    await page.waitForURL('**/#/trip/bellora/day/2');
    await page.waitForFunction(()=>!document.querySelector('[data-day-wipe]'));
    assert.equal((await sampleDay(1)).wipe,null,'tapping the selected day does not replay the wipe');
    await page.evaluate(async()=>{
      const spacer=document.createElement('div');spacer.id='dayFadeTestSpacer';spacer.style.height='950px';document.body.append(spacer);
      window.scrollTo(0,300);await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    const fadeAfterSwipe=await page.evaluate(async()=>{
      const view=document.querySelector('#outlet .companion-view');
      const oldTop=view.querySelector('.companion-timeline').getBoundingClientRect().top;
      const eventBase={bubbles:true,cancelable:true,pointerType:'touch',isPrimary:true,pointerId:5,button:0,clientY:320};
      for(const [type,clientX] of [['pointerdown',95],['pointermove',165],['pointerup',245]])view.dispatchEvent(new PointerEvent(type,{...eventBase,clientX}));
      const layer=document.querySelector('body > [data-day-wipe]');
      const wasReset=window.scrollY===0,oldRemoved=!view.isConnected;
      window.scrollTo(0,150);
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      return {oldTop,wasReset,oldRemoved,hasReveal:!!layer?.isConnected};
    });
    assert.ok(fadeAfterSwipe.oldTop<0&&fadeAfterSwipe.wasReset,'the scrolled swipe resets to the new day');
    assert.ok(fadeAfterSwipe.oldRemoved&&fadeAfterSwipe.hasReveal,'swiping from mid-scroll removes the old day immediately and keeps the incoming reveal');
    await page.waitForFunction(()=>!document.querySelector('[data-day-wipe]'));
    await page.evaluate(()=>{document.querySelector('#dayFadeTestSpacer').remove();window.scrollTo(0,0);});
    await sampleDay(1);
    await page.waitForURL('**/#/trip/bellora/day/2');
    await page.waitForFunction(()=>!document.querySelector('[data-day-wipe]'));
    const tabSlide = await page.evaluate(() => {
      const outlet=document.querySelector('#outlet');
      const point=node=>{const box=node.getBoundingClientRect();return [box.x,box.y,box.width,box.height];};
      const original=point(outlet.querySelector('.trip-switch'));
      document.querySelector('#tabbar [data-tab="convert"]').click();
      const stage=document.querySelector('.tab-motion-stage');
      const fixed=stage?.querySelector(':scope > .tab-motion-header .trip-switch');
      const animation=outlet.getAnimations()[0];
      animation.pause();
      // Sample the actual slide curve at 120 Hz independently of the test
      // machine's refresh rate. A fade-style ease used to jump 17% in one step.
      const duration=animation.effect.getTiming().duration;
      const offsets=[];
      for(let frame=0;frame<=Math.ceil(duration*120/1000);frame++){
        animation.currentTime=Math.min(duration,frame*1000/120);
        offsets.push(Math.abs(outlet.getBoundingClientRect().x)/innerWidth);
      }
      const smooth=offsets.slice(1).every((x,i)=>offsets[i]>x&&offsets[i]-x<.12);
      animation.currentTime=animation.effect.getTiming().duration/2;
      const during={stage:!!stage,fixed:point(fixed),bodyMoving:Math.abs(outlet.getBoundingClientRect().x)>1,
        sourceHidden:getComputedStyle(outlet.querySelector('.trip-main-header')).visibility==='hidden',
        oldHidden:[...stage.querySelectorAll('.motion-snapshot .trip-main-header')].every(el=>getComputedStyle(el).visibility==='hidden'),
        inert:stage.inert,duplicateIDs:fixed.closest('.tab-motion-header').querySelectorAll('[id]').length};
      animation.play();
      return {...during,original,smooth};
    });
    assert.deepEqual(tabSlide,{stage:true,fixed:tabSlide.original,bodyMoving:true,sourceHidden:true,oldHidden:true,inert:true,duplicateIDs:0,original:tabSlide.original,smooth:true});
    await page.waitForFunction(() => !document.querySelector('.tab-motion-stage'));
    assert.equal(await page.locator('#outlet[data-hold-trip-header]').count(),0,'live header returns after the slide');
    const preSwipeHeader=await page.locator('#outlet .trip-switch').boundingBox();
    const navBox=await page.locator('#tabbar').boundingBox();
    const startX=navBox.x+navBox.width*.58,startY=navBox.y+navBox.height/2;
    await page.mouse.move(startX,startY);
    await page.mouse.down();
    await page.mouse.move(startX+30,startY,{steps:3});
    const pinnedSwipe=page.locator('body > .tab-motion-stage > .tab-motion-header .trip-switch');
    await pinnedSwipe.waitFor();
    assert.deepEqual(await pinnedSwipe.boundingBox(),preSwipeHeader);
    await page.mouse.move(startX+120,startY,{steps:6});
    assert.deepEqual(await pinnedSwipe.boundingBox(),preSwipeHeader,'dragging the tab bar moves the content, not the header');
    await page.mouse.up();
    await page.waitForURL('**/#/trip/bellora/spend');
    await page.waitForFunction(()=>!document.querySelector('.tab-motion-stage'));
    assert.deepEqual(await page.locator('#outlet .trip-switch').boundingBox(),preSwipeHeader);
    await page.locator('#tabbar [data-tab="trip"]').tap();
    await page.waitForURL('**/#/trip/bellora/day/2');
    await page.waitForFunction(() => !document.querySelector('.tab-motion-stage'));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const reducedDay = await sampleDay(2);
    await page.waitForURL('**/#/trip/bellora/day/3');
    assert.equal(reducedDay.wipe,null);
    assert.equal(reducedDay.colorFades,false);
    assert.equal(reducedDay.scaleGrows,false);

    await selectedDayIsCentered();
    const savedViewport=page.viewportSize();
    await page.locator('#outlet [data-day="6"]').tap();
    await page.waitForURL('**/#/trip/bellora/day/7');
    await selectedDayIsCentered();
    const stripEnd=page.locator('#outlet .day-selector');
    await stripEnd.evaluate(strip=>{strip.scrollLeft-=55;});
    await stripEnd.locator('.day-choice.selected').tap();
    await selectedDayIsCentered();
    await page.setViewportSize({width:320,height:568});
    await selectedDayIsCentered();
    await page.setViewportSize(savedViewport);
    await page.locator('#outlet [data-day="2"]').tap();
    await page.waitForURL('**/#/trip/bellora/day/3');
    await selectedDayIsCentered();
    const sliderPose=()=>page.locator('#outlet .day-slider').evaluate(rail=>{
      const {width,height}=rail.getBoundingClientRect();
      const faces=[...rail.querySelectorAll('.day-face')].map(face=>{
        const {scale,rotate,translate}=getComputedStyle(face);
        return [scale,rotate,translate];
      });
      return {width,height,faces,tileWidth:rail.firstElementChild.getBoundingClientRect().width};
    });
    const tripSliderPose=await sliderPose();
    const phoneNarrowTileWidth=async()=>{
      await page.setViewportSize({width:320,height:568});
      await selectedDayIsCentered();
      const width=(await sliderPose()).tileWidth;
      await page.setViewportSize(savedViewport);
      await selectedDayIsCentered();
      return width;
    };
    const tripNarrowWidth=await phoneNarrowTileWidth();
    const swipeDay=async(viewSelector,dx,dy,selector)=>page.evaluate(({viewSelector,dx,dy,selector})=>{
      const view=document.querySelector(viewSelector),target=selector===':scope'?view:view.querySelector(selector),rect=target.getBoundingClientRect();
      const x=rect.left+rect.width/2,y=rect.top+Math.min(24,rect.height/2);
      const base={pointerId:17,isPrimary:true,pointerType:'touch',button:0,bubbles:true,cancelable:true};
      target.dispatchEvent(new PointerEvent('pointerdown',{...base,clientX:x,clientY:y}));
      view.dispatchEvent(new PointerEvent('pointermove',{...base,clientX:x+dx,clientY:y+dy}));
      (view.isConnected?view:window).dispatchEvent(new PointerEvent('pointerup',{...base,clientX:x+dx,clientY:y+dy}));
    },{viewSelector,dx,dy,selector});
    const swipeTripDay=(dx,dy,selector='.companion-timeline')=>swipeDay('#outlet .trip-view',dx,dy,selector);
    await swipeTripDay(12,112,'.day-selector');
    await swipeTripDay(12,112);
    assert.match(page.url(),/\/day\/3$/,'vertical swipes inside and outside the day strip do not navigate');
    await swipeTripDay(117,6,':scope');
    await page.waitForURL('**/#/trip/bellora/day/2');
    await selectedDayIsCentered();
    await swipeTripDay(-117,6);
    await page.waitForURL('**/#/trip/bellora/day/3');
    await selectedDayIsCentered();
    const sharedHeaderGeometry=()=>page.locator('#outlet .trip-main-header').evaluate(header=>{
      const box=selector=>{const {x,y,width,height}=header.querySelector(selector).getBoundingClientRect();return [x,y+scrollY,width,height].map(value=>Math.round(value*2)/2);};
      return {title:box('#tripSwitch'),menu:box('#tripMenuTrigger'),dates:box('.trip-date-range'),text:header.querySelector('.trip-date-range').textContent};
    });
    const tripHeader=await sharedHeaderGeometry();
    for (const [key, route, view] of [['map','map/3','map-route'], ['spend','spend','spending-view'], ['convert','currency','converter-view'], ['trip','day/3','trip-view']]) {
      await page.locator('#tabbar [data-tab="' + key + '"]').tap();
      await page.waitForURL('**/#/trip/bellora/' + route);
      await page.locator('#outlet > .'+view+' .trip-main-header').waitFor();
      await page.waitForFunction(()=>!document.querySelector('.tab-motion-stage'));
      if(key!=='convert')await selectedDayIsCentered();
      assert.equal(await page.locator('#outlet .day-selector').count(),key==='convert'?0:1);
      assert.equal(await page.locator('#outlet .trip-main-header .day-selector').count(),0);
      assert.equal(await page.locator('#outlet .trip-header').count(),1);
      assert.equal(await page.locator('#outlet .essentials-header').count(),0);
      assert.deepEqual(await sharedHeaderGeometry(),tripHeader,key+' matches the Trip header');
      await page.locator('#outlet #tripMenuTrigger').tap();
      const tripMenu=page.getByRole('dialog');
      await tripMenu.getByText('Trip options',{exact:true}).waitFor();
      await page.keyboard.press('Escape');
      await tripMenu.waitFor({state:'detached'});
    }
    const legacyTagline=await page.evaluate(()=>JSON.parse(localStorage.getItem('trips_v1')).bellora.tagline);
    assert.ok(legacyTagline);
    await page.locator('#outlet #tripMenuTrigger').tap();
    await page.getByRole('button',{name:'Edit details',exact:true}).tap();
    const tripForm=page.getByRole('dialog',{name:'Edit trip'});
    await tripForm.waitFor();
    assert.equal(await tripForm.locator('#tfTag').count(),0);
    assert.equal(await tripForm.getByText('Tagline',{exact:true}).count(),0);
    const tiles=tripForm.locator('.trip-detail-tile');
    assert.equal(await tiles.count(),6);
    assert.equal(await tripForm.getByText('Travellers',{exact:true}).count(),0);
    assert.equal(new Set(await tiles.evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().width+'×'+node.getBoundingClientRect().height))).size,1);
    const savedTravellers=await page.evaluate(()=>JSON.parse(localStorage.getItem('trips_v1')).bellora.travelers);
    await tripForm.locator('#tfHome').tap();
    const tripCurrencies=page.getByRole('dialog',{name:'Home currency',exact:true});
    await tripCurrencies.getByRole('button',{name:'JPY',exact:true}).tap();
    await tripForm.getByRole('textbox',{name:'Budget in JPY'}).waitFor();
    await tripForm.locator('#tfHome').tap();
    await tripCurrencies.getByRole('button',{name:'AED',exact:true}).tap();
    await tripForm.getByRole('textbox',{name:'Budget in AED'}).waitFor();
    await tripForm.getByRole('button',{name:'Save changes'}).tap();
    await tripForm.waitFor({state:'detached'});
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('trips_v1')).bellora.tagline),legacyTagline);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('trips_v1')).bellora.travelers),savedTravellers);
    await page.evaluate(()=>__app.router.go('/trip/bellora/summary',{instant:true}));
    const summaryPills=page.locator('#outlet .hero-pills .chip');
    await summaryPills.first().waitFor();
    assert.equal(await summaryPills.count(),2);
    assert.ok(!(await summaryPills.allTextContents()).includes(legacyTagline));
    await page.evaluate(()=>__app.router.go('/trip/bellora/day/3',{instant:true}));
    await page.locator('#tabbar [data-tab="convert"]').tap();
    await page.waitForURL('**/#/trip/bellora/currency');
    const amount=page.getByRole('textbox',{name:'From amount'});
    const from=page.locator('#converterFrom'),to=page.locator('#converterTo');
    const regionalCurrencies=async dialog=>{
      const names=['Middle East','Europe','Asia','Americas','Africa','Oceania'];
      assert.deepEqual(await dialog.locator('.spend-choice-region h4').allTextContents(),names);
      assert.equal(await dialog.getByRole('region',{name:'Middle East',exact:true}).getByRole('button',{name:'AED',exact:true}).count(),1);
      assert.equal(await dialog.getByRole('region',{name:'Europe',exact:true}).getByRole('button',{name:'CHF',exact:true}).count(),1);
    };
    const chooseCurrency=async(trigger,dialogName,code)=>{
      await trigger.tap();
      const dialog=page.getByRole('dialog',{name:dialogName,exact:true});
      await dialog.locator('.spend-day-choices').waitFor();
      await regionalCurrencies(dialog);
      assert.equal(await dialog.locator('select').count(),0);
      assert.equal(await dialog.getByRole('button',{name:(await trigger.innerText()).trim(),exact:true}).getAttribute('aria-current'),'true');
      await dialog.getByRole('button',{name:code,exact:true}).tap();
      await dialog.waitFor({state:'detached'});
      await trigger.getByText(code,{exact:true}).waitFor();
    };
    await chooseCurrency(from,'From currency','CHF');
    await chooseCurrency(to,'To currency','AED');
    await to.tap();
    await page.getByRole('button',{name:'Close to currency'}).tap();
    await page.getByRole('dialog',{name:'To currency',exact:true}).waitFor({state:'detached'});
    assert.equal(await page.evaluate(()=>document.activeElement.id),'converterTo');
    await page.getByRole('button',{name:'Clear',exact:true}).tap();
    assert.equal(await amount.inputValue(),'');
    const keypad=page.getByRole('group',{name:'Number keypad'});
    for(const digit of ['1','2','Decimal point','5'])await keypad.getByRole('button',{name:digit,exact:true}).tap();
    assert.equal(await amount.inputValue(),'12.5');
    const result=page.locator('#converterResult');
    const expected=await page.evaluate(()=>__app.fx.convert(12.5,'CHF','AED').toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}));
    assert.equal(await result.inputValue(),expected);
    await keypad.getByRole('button',{name:'Backspace'}).tap();
    assert.equal(await amount.inputValue(),'12.');
    assert.equal(await page.getByRole('button',{name:'Swap currencies'}).count(),0);
    await result.tap();
    await page.getByRole('button',{name:'Clear',exact:true}).tap();
    for(const digit of ['4','0'])await keypad.getByRole('button',{name:digit,exact:true}).tap();
    assert.equal(await result.inputValue(),'40');
    const reverse=await page.evaluate(()=>__app.fx.convert(40,'AED','CHF').toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}));
    assert.equal(await amount.inputValue(),reverse);
    await amount.fill('100');
    assert.equal(await result.inputValue(),await page.evaluate(()=>__app.fx.convert(100,'CHF','AED').toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})));
    assert.equal(await from.innerText(),'CHF');
    assert.equal(await to.innerText(),'AED');
    assert.equal(await page.locator('#tabbar [data-tab="convert"]').getAttribute('aria-current'),'page');
    await page.waitForFunction(()=>{
      const card=document.querySelector('.converter-card-output').getBoundingClientRect();
      const pad=document.querySelector('.converter-keypad').getBoundingClientRect();
      const bar=document.querySelector('#tabbar').getBoundingClientRect();
      return Math.abs((pad.top-card.bottom)-(bar.top-pad.bottom))<=2;
    },null,{timeout:4000});
    const originalViewport=page.viewportSize();
    await page.setViewportSize({width:320,height:568});
    const keypadFrame=await keypad.boundingBox(),converterBar=await page.locator('#tabbar').boundingBox();
    assert.ok(keypadFrame.y+keypadFrame.height<=converterBar.y-8,'phone keypad clears the tab bar and its backdrop');
    assert.ok(await keypad.locator('button').evaluateAll(keys=>keys.length===12&&keys.every(key=>{
      const r=key.getBoundingClientRect();
      return r.height>=44&&document.elementFromPoint(r.left+r.width/2,r.bottom-2)?.closest('button')===key;
    })),'all twelve keys keep a 44px target and receive taps through their bottom edge');
    assert.match(await page.locator('#converterRate').innerText(),/Saved rate|Built-in rate/);
    assert.equal(await page.locator('#converterRate').getAttribute('role'),'status');
    assert.equal(await page.getByRole('link',{name:'Rates by Exchange Rate API'}).getAttribute('href'),'https://www.exchangerate-api.com');
    assert.equal(await page.locator('#converterError').isHidden(),true);
    await amount.fill('invalid');
    await page.locator('#converterError').getByText('Enter a valid amount.').waitFor();
    await amount.fill('100');
    const key=keypad.getByRole('button',{name:'1',exact:true});
    assert.equal(await key.evaluate(button=>getComputedStyle(button).borderTopWidth),'0px');
    await page.setViewportSize(originalViewport);
    await page.evaluate(() => __app.router.go('/trip/bellora/day/3',{instant:true}));

    assert.deepEqual(await page.locator('#tabbar [data-tab]').evaluateAll(links=>links.map(link=>link.dataset.tab)),['trip','map','spend','convert']);
    await page.evaluate(()=>__app.router.go('/trip/bellora/essentials',{instant:true}));
    await page.locator('.trip-view h1').getByText('Bellora',{exact:false}).waitFor();
    assert.equal(await page.locator('[data-stop-tickets],.direction-btn').count(),0);
    const tripStop=page.locator('.companion-stop[data-stop="0"]');
    const tripTarget=tripStop.getByRole('link',{name:/in Google Maps$/});
    assert.equal(await page.locator('.companion-stop [data-stop-title] svg').count(),0,'Trip titles have no external-link arrows');
    assert.equal(new URL(await tripTarget.getAttribute('href')).searchParams.get('query'),'45,12');
    const tripUrl=await openGoogle(tripStop,{position:{x:8,y:12}});
    assert.equal(tripUrl.searchParams.get('query'),'45,12');
    await page.getByRole('button',{name:'Edit itinerary'}).tap();
    await tripStop.getByRole('button',{name:/^Edit /}).tap();
    const stopEditor=page.getByRole('dialog',{name:'Edit stop'});
    await stopEditor.waitFor();await stopEditor.getByRole('button',{name:'Cancel'}).tap();
    await stopEditor.waitFor({state:'detached'});
    await page.getByRole('button',{name:'Finish editing'}).tap();
    await tripTarget.waitFor();
    assert.equal(await page.evaluate(async bytes=>{
      const {TripTickets}=await import('./assets/tickets.js');
      const trip=__app.store.get('bellora');
      await TripTickets.add(__app,trip.id,2,0,new File([new Uint8Array(bytes)],'Archived.png',{type:'image/png'}));
      const backup=await TripTickets.validateBackup(await TripTickets.exportBackup(__app));
      return backup.tickets.some(file=>file.name==='Archived.png'&&file.blob.size===bytes.length);
    },[...testTile]),true,'older local files are preserved in full backups');
    assert.equal(await page.locator('[data-stop-tickets],.stop-ticket-button').count(),0);
    await page.getByRole('button',{name:'Trip options'}).tap();
    const tripOptions=page.getByRole('dialog',{name:'Trip options'});
    assert.deepEqual(await tripOptions.locator('.trip-options-actions button span').allTextContents(),['Trip preparation','Trip summary','Edit details','Trip JSON','Delete trip']);
    await tripOptions.getByRole('button',{name:'Trip JSON',exact:true}).tap();
    const tripJson=page.getByRole('dialog',{name:'Edit JSON',exact:true});
    await tripJson.waitFor();
    assert.equal(JSON.parse(await tripJson.locator('#jeText').inputValue()).id,'bellora');
    await page.evaluate(()=>{const app=__app;window._originalDownload=app.download;app.download=(name,text)=>{window._tripExport={name,data:JSON.parse(text)};};});
    await tripJson.getByRole('button',{name:'Export JSON',exact:true}).tap();
    const tripExport=await page.evaluate(()=>{__app.download=window._originalDownload;return window._tripExport;});
    assert.equal(tripExport.name,'bellora.json');
    assert.equal(tripExport.data.id,'bellora');
    await tripJson.getByRole('button',{name:'Cancel',exact:true}).tap();
    await tripOptions.getByRole('button',{name:'Delete trip',exact:true}).tap();
    const deleteTrip=page.getByRole('dialog',{name:/^Delete /});
    await deleteTrip.waitFor();
    assert.deepEqual(await deleteTrip.getByRole('button').allTextContents(),['Delete trip','Keep trip']);
    await page.waitForFunction(()=>document.activeElement?.id==='deleteTripCancel');
    const confirmation=await deleteTrip.evaluate(dialog=>{
      const box=dialog.getBoundingClientRect();
      const backdrop=document.querySelector('.sheet-backdrop--confirm');
      return {width:box.width,viewportWidth:innerWidth,center:box.top+box.height/2,
        viewportHeight:innerHeight,blur:getComputedStyle(backdrop).backdropFilter,
        backdrops:document.querySelectorAll('.sheet-backdrop').length,
        backgroundLocked:document.querySelector('#outlet').inert,
        drawerPaint:dialog.hasAttribute('data-edge-painted')};
    });
    assert.ok(Math.abs(confirmation.center/confirmation.viewportHeight-.52)<.04,'the dialog floats near the center of the viewport');
    assert.ok(confirmation.width<=confirmation.viewportWidth*.81);
    assert.equal(confirmation.blur,'blur(4px)');
    assert.equal(confirmation.backdrops,1);
    assert.equal(confirmation.backgroundLocked,true);
    assert.equal(confirmation.drawerPaint,false);
    if(screenshotRoot)await page.screenshot({path:path.join(screenshotRoot,engine+'-delete-confirmation.png')});
    const checkDeleteFade=async duration=>{
      // Observe the live animation at its midpoint, not merely the requested
      // keyframes. The card must remain painted, locked and partially visible.
      await page.waitForFunction(()=>document.querySelector('.sheet--confirm.closing')?.getAnimations().length);
      const snapshot=await deleteTrip.evaluate((sheet,duration)=>{
        const backdrop=document.querySelector('.sheet-backdrop--confirm');
        for(const el of [sheet,backdrop]){
          const fade=el.getAnimations()[0];
          fade.pause();fade.currentTime=duration/2;
        }
        const state=[Number(getComputedStyle(sheet).opacity),Number(getComputedStyle(backdrop).opacity),
          sheet.isConnected,document.querySelector('#outlet').inert,sheet.getAnimations()[0].effect.getTiming().duration];
        for(const el of [sheet,backdrop])el.getAnimations()[0].play();
        return state;
      },duration);
      assert.deepEqual(snapshot,[.5,.5,true,true,duration]);
      await deleteTrip.waitFor({state:'detached'});
    };
    await deleteTrip.getByRole('button',{name:'Keep trip',exact:true}).tap();
    await checkDeleteFade(160);
    assert.ok(await page.evaluate(()=>!!__app.store.get('bellora')),'Keep trip does not remove the trip');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(()=>{
      const animate=Element.prototype.animate;
      window.deleteMotion=[];
      Element.prototype.animate=function(frames,options){
        if(this.classList.contains('sheet--confirm'))window.deleteMotion.push(frames);
        return animate.call(this,frames,options);
      };
      window.restoreAnimate=()=>{Element.prototype.animate=animate;};
    });
    await page.getByRole('button',{name:'Trip options'}).tap();
    assert.equal(await page.locator('.sheet-backdrop--confirm').count(),0,'blur does not leak to the regular drawer');
    await tripOptions.getByRole('button',{name:'Delete trip',exact:true}).tap();
    await deleteTrip.waitFor();
    await page.waitForFunction(()=>document.querySelector('.sheet--confirm')?.getAnimations().length===0);
    await page.keyboard.press('Escape');
    await checkDeleteFade(280);
    const [enter,exit]=await page.evaluate(()=>{window.restoreAnimate();return window.deleteMotion;});
    assert.deepEqual(enter,[{transform:'scale(.96)',opacity:0},{transform:'scale(1)',opacity:1}]);
    assert.equal(exit.at(-1).opacity,0);
    assert.equal(exit[0].transform,exit.at(-1).transform,'exit fades at a fixed size and position');
    assert.ok(await page.evaluate(()=>!!__app.store.get('bellora')),'Escape does not remove the trip');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.locator('#tripSwitch').tap();
    const theme=await page.locator('html').getAttribute('data-theme');
    const opener=page.getByRole('button',{name:'App settings'});
    const appSettings=page.getByRole('dialog',{name:'App settings'});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await opener.tap();
    const grip=appSettings.locator('.sheet-handle');
    await grip.waitFor();
    await page.waitForFunction(()=>{const sheet=document.querySelector('.sheet[data-edge-painted]');return sheet&&!sheet.getAnimations().length;});
    const resting=await appSettings.evaluate(sheet=>{
      const r=sheet.getBoundingClientRect(),edge=document.elementFromPoint(innerWidth/2,innerHeight-1);
      const pane=sheet.querySelector('.sheet-scroll');
      pane.scrollTop=100;
      return {top:r.top,attached:sheet.contains(edge),overdraw:r.bottom-innerHeight,
        theme:document.querySelector('#themeColorMeta').content,
        expectedTheme:document.documentElement.dataset.ios==='true'?getComputedStyle(sheet).backgroundColor:document.documentElement.dataset.theme==='dark'?'#09090b':'#f5f5f7',
        locked:document.documentElement.dataset.overlayOpen==='true'&&document.querySelector('#outlet').inert,
        frozenSurface:getComputedStyle(document.querySelector('#appSurface')).position,
        body:getComputedStyle(document.body).position, canvas:getComputedStyle(document.documentElement).backgroundColor,
        sheetColor:getComputedStyle(sheet).backgroundColor, paneOffset:pane.scrollTop};
    });
    assert.equal(resting.attached,true);
    assert.ok(resting.overdraw>=80);
    assert.equal(resting.theme,resting.expectedTheme);
    assert.equal(resting.locked,true);
    assert.equal(resting.frozenSurface,'fixed');
    assert.notEqual(resting.body,'fixed');
    assert.equal(resting.paneOffset,0,'a short sheet has no scroll range');
    if(webKit)assert.equal(resting.canvas,resting.sheetColor,'iPhone system edge inherits the solid drawer color');
    const dragDrawer=(type,dy)=>grip.evaluate((handle,{type,dy})=>{
      if(type==='pointerdown')window._dragY=handle.getBoundingClientRect().top+12;
      handle.dispatchEvent(new PointerEvent(type,{pointerId:5,pointerType:'touch',isPrimary:true,button:0,bubbles:true,cancelable:true,clientX:120,clientY:window._dragY+dy}));
    },{type,dy});
    await dragDrawer('pointerdown',0);
    await dragDrawer('pointermove',32);
    const dragged=await appSettings.boundingBox();
    assert.ok(Math.abs(dragged.y-resting.top-32)<=1,'handle follows the finger');
    assert.equal(await page.locator('html').getAttribute('data-overlay-open'),'true');
    await page.waitForTimeout(120);
    await dragDrawer('pointerup',32);
    await page.waitForFunction(top=>Math.abs(document.querySelector('.sheet').getBoundingClientRect().top-top)<=1,resting.top);
    await dragDrawer('pointerdown',0);
    await dragDrawer('pointermove',150);
    await dragDrawer('pointerup',150);
    await appSettings.waitFor({state:'detached'});
    await page.waitForFunction(()=>!document.documentElement.dataset.overlayOpen && !document.querySelector('#outlet').inert && /^#/.test(document.querySelector('#themeColorMeta').content));
    const checkDrawerExit=async trigger=>{
      await opener.tap();
      await page.waitForFunction(()=>{const sheet=document.querySelector('.sheet[data-edge-painted]');return sheet&&!sheet.getAnimations().length;});
      const trace=await page.evaluate(trigger=>{
        const sheet=document.querySelector('.sheet'),top=sheet.getBoundingClientRect().top;
        if(trigger==='backdrop')document.querySelector('.sheet-backdrop').click();
        else sheet.querySelector('button[aria-label="Close"]').click();
        const animation=sheet.getAnimations()[0];
        if(!animation)return {animated:false};
        const last=animation.effect.getKeyframes().at(-1).transform;
        const distance=new DOMMatrixReadOnly(last).m42;
        animation.pause();animation.currentTime=animation.effect.getTiming().duration/2;
        const now=sheet.getBoundingClientRect().top;
        animation.play();
        return {animated:true,distance,expected:innerHeight-top,down:now>top&&now<innerHeight,locked:document.documentElement.dataset.overlayOpen==='true'};
      },trigger);
      assert.equal(trace.animated,true);
      assert.equal(trace.down,true,'drawer is still visible and moving down halfway through exit');
      assert.ok(Math.abs(trace.distance-trace.expected)<5,'exit excludes the offscreen foot');
      assert.equal(trace.locked,true);
      await appSettings.waitFor({state:'detached'});
    };
    await checkDrawerExit('backdrop');
    await checkDrawerExit('button');
    await page.emulateMedia({reducedMotion:'reduce'});
    await opener.tap();
    await appSettings.getByRole('button',{name:theme==='dark'?'Light':'Dark',exact:true}).tap();
    await appSettings.waitFor({state:'detached'});
    assert.equal(await page.locator('html').getAttribute('data-theme'),theme==='dark'?'light':'dark');
    await assertSkyBlue();
    await page.evaluate(()=>{
      window._tallSheet=__app.sheet('<h2>Keyboard check</h2>'+Array.from({length:65},(_,i)=>'<p>Drawer row '+i+'</p>').join('')+'<label>Last field <input id="lastField"></label>');
    });
    const tall=page.getByRole('dialog',{name:'Keyboard check'});
    const tallPane=tall.locator('.sheet-scroll');
    await tall.waitFor();
    assert.ok(await tallPane.evaluate(pane=>pane.scrollHeight>pane.clientHeight+1));
    assert.equal(await tallPane.evaluate(pane=>getComputedStyle(pane).overflowY),'auto');
    await tallPane.evaluate(pane=>{pane.scrollTop=100;});
    assert.ok(await tallPane.evaluate(pane=>pane.scrollTop)>0);
    assert.equal(await page.evaluate(()=>window.scrollY),0);
    const bottomBefore=(await tall.boundingBox());
    await page.evaluate(()=>{
      window._realVisualViewport=Object.getOwnPropertyDescriptor(window,'visualViewport');
      Object.defineProperty(window,'visualViewport',{configurable:true,value:{height:innerHeight-240,offsetTop:16,scale:1}});
      document.querySelector('#lastField').focus({preventScroll:true});
      dispatchEvent(new Event('resize'));
    });
    await page.waitForFunction(()=>document.documentElement.dataset.keyboardOpen==='true');
    const keyboard=await tall.evaluate(sheet=>({bottom:sheet.getBoundingClientRect().bottom,field:document.querySelector('#lastField').getBoundingClientRect().bottom,visible:visualViewport.height+visualViewport.offsetTop}));
    assert.ok(Math.abs(keyboard.bottom-(bottomBefore.y+bottomBefore.height))<2,'keyboard does not move drawer foot');
    await page.waitForFunction(()=>document.querySelector('#lastField').getBoundingClientRect().bottom<=visualViewport.height+visualViewport.offsetTop);
    await page.evaluate(()=>{
      document.querySelector('#lastField').blur();
      if(window._realVisualViewport)Object.defineProperty(window,'visualViewport',window._realVisualViewport);
      else delete window.visualViewport;
      dispatchEvent(new Event('resize'));
      window._tallSheet.close();
    });
    await tall.waitFor({state:'detached'});
    await page.evaluate(() => __app.router.go('/trip/bellora/day/3',{instant:true}));

    // An older itinerary with only names opens a real map. Unknown stops
    // remain unpinned until the person explicitly supplies a coordinate.
    await page.evaluate(() => __app.router.go('/trip/release-map-names/map/1',{instant:true}));
    await page.locator('#outlet .online-map-canvas[data-coverage="atlas"]').waitFor();
    assert.equal(await page.locator('#outlet .itinerary-map-marker').count(),2);
    assert.match(await page.locator('#mapStopLink').getAttribute('href'),/query=Geneva\+Airport(?:%2C\+Switzerland)?$/);
    assert.equal(await page.evaluate(()=>Object.hasOwn(JSON.parse(localStorage.trips_v1)['release-map-names'].days[0].timeline[0],'lat')),false);
    await page.locator('#outlet [data-day="1"]').tap();
    await page.getByRole('button',{name:'Add a pin'}).tap();
    const pinEditor=page.getByRole('dialog',{name:'Edit stop'});
    await pinEditor.getByLabel('Map coordinates').fill('46.2, 6.1');
    await pinEditor.getByRole('button',{name:'Save',exact:true}).tap();
    await page.locator('#outlet .online-map-canvas[data-coverage="atlas"]').waitFor();
    await pinEditor.waitFor({state:'hidden'});
    assert.equal(await page.locator('#outlet .itinerary-map-marker').count(),1);
    assert.match(await page.locator('#mapStopLink').getAttribute('href'),/query=46.2%2C6.1$/);
    await page.evaluate(() => __app.router.go('/trip/bellora/day/3',{instant:true}));
    // Offline and online map use the same stop order and grouped controls.
    await page.locator('#tabbar [data-tab="map"]').tap();
    await page.getByText('Day 3 of 7', {exact:true}).waitFor();
    await page.locator('.online-map-canvas[data-coverage="atlas"]').waitFor();
    const pinCentered=async()=>page.waitForFunction(()=>{
      const view=__app.router.current,map=view?._map,marker=view?._markerForSelected();
      if(!map||!marker||map.getZoom()!==16)return false;
      const pin=map.latLngToContainerPoint(marker.getLatLng()),center=map.getSize().divideBy(2);
      return pin.distanceTo(center)<=2;
    });
    await pinCentered();
    await page.getByText('Offline map', {exact:false}).first().waitFor();
    assert.ok(await page.locator('.atlas-land').count() > 0, 'offline map draws real land geometry');
    assert.equal(await page.locator('#mapRecenter').evaluate(button=>{
      const r=button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }),true,'recenter remains above the basemap panes');
    const frame=await page.locator('.map-plot').boundingBox();
    const bar=await page.locator('#tabbar').boundingBox();
    const card=await page.locator('.map-card').boundingBox();
    assert.ok(frame.height > page.viewportSize().height * .31 && frame.width >= page.viewportSize().width - 1 && card.y + card.height < bar.y, 'map fills the viewport above the compact card and original tab bar: '+JSON.stringify({frame,card,bar}));
    assert.ok(Math.abs(bar.y-card.y-card.height-10)<=2,'map card has a consistent ten-pixel gap above the tab bar');
    await page.emulateMedia({reducedMotion:'no-preference'});
    const swipeMapCard=async (dx,dy)=>{
      await page.evaluate(({dx,dy})=>{
        const card=document.querySelector('.map-card'),label=card.querySelector('#mapStopLink');
        const box=label.getBoundingClientRect(),x=box.x+box.width/2,y=box.y+box.height/2;
        const init={pointerId:27,pointerType:'touch',button:0,isPrimary:true,bubbles:true,cancelable:true};
        label.dispatchEvent(new PointerEvent('pointerdown',{...init,clientX:x,clientY:y}));
        card.dispatchEvent(new PointerEvent('pointermove',{...init,clientX:x+dx,clientY:y+dy}));
        // Touch starts with implicit capture on the inner link. Moving it
        // to the card emits a bubbling loss event from the old target.
        label.dispatchEvent(new PointerEvent('lostpointercapture',{...init,clientX:x+dx,clientY:y+dy}));
        card.dispatchEvent(new PointerEvent('pointerup',{...init,clientX:x+dx,clientY:y+dy}));
      },{dx,dy});
      await page.waitForFunction(()=>{
        const label=document.querySelector('#mapStopLink');
        return label.getAnimations().length===0&&!label.style.transform;
      });
    };
    await swipeMapCard(130,0);
    assert.equal(await page.locator('#mapNumber').textContent(),'1 / 4','no wrapping at the beginning');
    await swipeMapCard(-28,95);
    assert.equal(await page.locator('#mapNumber').textContent(),'1 / 4','vertical touches do not select stops');
    await swipeMapCard(-120,0);
    await page.locator('#mapStopLink').getByText('Bellora gardens').waitFor();
    await swipeMapCard(120,0);
    await page.locator('#mapStopLink').getByText('Morning market').waitFor();
    await page.emulateMedia({reducedMotion:'reduce'});
    const initialViewport=page.viewportSize();
    await page.setViewportSize({width:320,height:568});
    // The bar's ResizeObserver updates the reserved height after the labels wrap.
    await page.waitForFunction(()=>{
      const card=document.querySelector('.map-card').getBoundingClientRect();
      const bar=document.querySelector('#tabbar').getBoundingClientRect();
      return card.bottom<bar.top;
    },null,{timeout:4000});
    await pinCentered();
    await page.setViewportSize(initialViewport);
    await pinCentered();
    const group=page.locator('.itinerary-map-marker').filter({hasText:'1 · 2'});
    const recenter=page.getByRole('button', {name:'Recenter day route'});
    await recenter.tap();
    await group.tap();
    await pinCentered();
    await page.getByRole('link', {name:/Bellora gardens/}).filter({has:page.locator('strong')}).waitFor();
    assert.match(await page.locator('#mapStopLink').getAttribute('href'), /maps\/search\/\?api=1&query=45%2C12/);
    await swipeMapCard(-120,0);
    await page.locator('#mapStopLink').getByText('Lunch at the harbour').waitFor();
    await pinCentered();
    const camera=()=>page.evaluate(()=>{const m=__app.router.current._map;return [m.getCenter().lat,m.getCenter().lng,m.getZoom()];});
    const lastPinnedCamera=await camera();
    await swipeMapCard(-120,0);
    await page.locator('#mapStopLink').getByText('No saved pin').waitFor();
    assert.deepEqual(await camera(),lastPinnedCamera,'an unpinned stop keeps the previous camera');
    assert.equal(new URL(await page.locator('#mapStopLink').getAttribute('href')).hostname,'www.google.com');
    assert.equal(await page.locator('#mapNext,#mapPrev,#mapDirections').count(),0);
    await swipeMapCard(-120,0);
    assert.equal(await page.locator('#mapNumber').textContent(),'4 / 4','no wrapping at the end');
    await swipeMapCard(120,0);
    await page.locator('#mapStopLink').getByText('Lunch at the harbour').waitFor();
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'onLine', {configurable:true,get:()=>true});
      dispatchEvent(new Event('online'));
    });
    await page.getByRole('button',{name:'Retry map'}).waitFor();
    assert.equal(await page.locator('.online-map-canvas[data-coverage="atlas"]').isVisible(),true);
    await page.locator('#mapStopLink').getByText('Lunch at the harbour').waitFor();
    mapTilesWorking=true;
    await page.getByRole('button',{name:'Retry map'}).tap();
    await page.locator('.online-map-canvas[data-coverage="live"]').waitFor();
    assert.equal(await page.locator('.itinerary-map-marker').count(),2);
    await recenter.tap();
    await group.tap();
    await page.locator('#mapStopLink').getByText('Morning market').waitFor();
    await pinCentered();
    await page.evaluate(() => {
      __app.router.current._map.panBy([100,60],{animate:false});
    });
    await recenter.tap();
    await page.waitForFunction(() => {
      const view=__app.router.current,map=view._map;
      const points=view.groups.map(group=>map.project(group.point));
      const routeCenter=points[0].add(points[1]).divideBy(2);
      return map.project(map.getCenter()).distanceTo(routeCenter)<=2&&view.groups.every(group=>map.getBounds().contains(group.point));
    });
    const mapURL=await openGoogle(page.locator('.map-card'),{position:{x:12,y:6}});
    assert.equal(mapURL.searchParams.get('query'),'45,12');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.locator('#mapStopLink').focus();
    await page.keyboard.press('ArrowRight');
    await page.locator('#mapStopLink').getByText('Bellora gardens').waitFor();
    await page.keyboard.press('ArrowRight');
    await page.locator('#mapStopLink').getByText('Lunch at the harbour').waitFor();
    await pinCentered();
    assert.equal(await page.locator('#mapStopLink').evaluate(node=>node.getAnimations().length),0,'Map stop changes do not fade');
    await page.getByRole('navigation',{name:'Main navigation'}).waitFor();
    const mapMotion=await page.evaluate(()=>{
      const old=document.querySelector('#outlet .map-stage');
      document.querySelector('#outlet [data-day="1"]').click();
      const next=document.querySelector('#outlet .map-stage');
      const face=document.querySelector('#outlet .day-slider .selected .day-face');
      const scale=face.getAnimations()[0]?.effect.getKeyframes().map(frame=>Number(frame.scale));
      return {oldRemoved:!old.isConnected,animations:next.getAnimations().length,scale,
        layer:!!document.querySelector('[data-day-wipe],.motion-snapshot,.tab-motion-stage')};
    });
    assert.deepEqual(mapMotion,{oldRemoved:true,animations:0,scale:[.86,1],layer:false});
    await page.waitForURL('**/#/trip/bellora/map/2');
    await selectedDayIsCentered();
    await page.getByText('Day 2 of 7',{exact:true}).waitFor();
    await page.locator('[data-day="2"]').tap();
    await page.waitForURL('**/#/trip/bellora/map/3');
    await selectedDayIsCentered();
    await page.waitForFunction(()=>[...document.querySelectorAll('#outlet .day-face')].every(face=>!face.getAnimations().length));
    const assertEdgeToEdge=async()=>{
      const geometry=await page.locator('#outlet .day-slider').evaluate(rail=>{
        const box=rail.getBoundingClientRect();
        const inner=rail.querySelector('[aria-current="date"] .day-face');
        const shown=[...rail.children].filter(tile=>{
          const {left,right}=tile.firstElementChild.getBoundingClientRect();
          return left>box.left+16&&right<box.right-16;
        });
        return {left:box.left,right:box.right,viewport:innerWidth,shown:shown.length,
          mask:getComputedStyle(rail).maskImage,interiorOpacity:getComputedStyle(inner).opacity};
      });
      assert.ok(Math.abs(geometry.left)<1&&Math.abs(geometry.right-geometry.viewport)<1,'day row extends to the phone edges');
      assert.ok(geometry.shown>=5,'at least five middle dates are fully visible');
      assert.match(geometry.mask,/linear-gradient/,'only the edge of this full-width row is masked');
      assert.equal(geometry.interiorOpacity,'1');
    };
    assert.deepEqual(await sliderPose(),tripSliderPose,'Map and Trip use identical date slider dimensions and poses');
    await assertEdgeToEdge();

    await page.locator('#tabbar [data-tab="spend"]').tap();
    await page.waitForFunction(()=>!document.querySelector('.tab-motion-stage'));
    const spendDates=page.locator('.spending-view .day-selector');
    await spendDates.locator('[data-day="2"][aria-current="date"]').waitFor();
    await selectedDayIsCentered();
    assert.equal(await page.locator('.spend-description').textContent(),'Total Spent');
    assert.equal(await page.locator('.spend-category-glyph [data-spend-glyph="activities"]').count(),1);
    assert.ok(await page.locator('.spend-row-icon [data-spend-glyph="activities"]').count()>0);
    const spendPose=await sliderPose();
    assert.ok(spendPose.width<tripSliderPose.width,'Spending leaves room for the summary actions');
    assert.equal(spendPose.height,tripSliderPose.height);
    assert.ok(Math.abs(spendPose.tileWidth-tripSliderPose.tileWidth)<1,'all three tabs use matching date tile sizes');
    assert.deepEqual(spendPose.faces,tripSliderPose.faces,'all three tabs use flat tiles with the same scales');
    assert.ok(Math.abs(await phoneNarrowTileWidth()-tripNarrowWidth)<1,'Trip matches the narrower Spending tiles too');
    const spendingTileSizes=()=>spendDates.evaluate(rail=>{
      const selected=rail.querySelector('.day-choice.selected .day-face');
      const rest=[...rail.querySelectorAll('.day-choice:not(.selected) .day-face')];
      return rest.every(face=>Number(getComputedStyle(selected).scale)>Number(getComputedStyle(face).scale)&&face.parentElement.offsetHeight>=44);
    });
    assert.equal(await spendingTileSizes(),true);
    const spendingLabelPositions=()=>page.locator('.spending-view').evaluate(view=>{
      const centerY=selector=>{
        const box=view.querySelector(selector).getBoundingClientRect();
        return box.top+box.height/2+scrollY;
      };
      return {currency:centerY('#spendTotalCurrency [data-choice-value]'),total:centerY('#spendTotal'),
        caption:centerY('.spend-description'),amount:view.querySelector('#spendTotal').textContent};
    });
    const singleDayPositions=await spendingLabelPositions();
    const spendingGeometry=await page.locator('.spending-view').evaluate(view=>{
      const bounds=selector=>view.querySelector(selector).getBoundingClientRect();
      const rail=bounds('.spend-toolbar .day-selector'),all=bounds('.spend-toolbar [data-all-days]'),pdf=bounds('#spendPDF');
      const caption=bounds('.spend-trip-range'),ring=bounds('.spend-ring-frame'),total=bounds('#spendTotal');
      const currency=bounds('#spendTotalCurrency [data-choice-value]'),description=bounds('.spend-description');
      const mid=box=>box.top+box.height/2;
      return {toolbar:all.right<=rail.left&&rail.right<=pdf.left&&Math.abs(mid(rail)-mid(pdf))<2&&Math.abs(mid(rail)-mid(all))<2,
        centeredRail:Math.abs(rail.left+rail.width/2-document.documentElement.clientWidth/2)<1,
        below:caption.top>rail.bottom&&ring.top>caption.bottom,centered:Math.abs(mid(ring)-mid(total))<2,
        largeRing:ring.width>240,balanced:Math.abs((total.top-currency.bottom)-(description.top-total.bottom))<1.2};
    });
    assert.deepEqual(spendingGeometry,{toolbar:true,centeredRail:true,below:true,centered:true,largeRing:true,balanced:true});
    const floatAdd=page.locator('body > #spendFloatingAdd');
    await floatAdd.waitFor();
    const fixedLayout=await floatAdd.evaluate(button=>{
      const add=button.getBoundingClientRect(),bar=document.querySelector('#tabbar').getBoundingClientRect(),see=document.querySelector('#spendSeeAll').getBoundingClientRect();
      const heading=document.querySelector('.spend-recent .spend-section-heading');
      const sharedInset=parseFloat(getComputedStyle(document.querySelector('.spend-categories .spend-section-heading')).paddingInlineEnd);
      return {fixed:getComputedStyle(button).position==='fixed',gap:Math.round(bar.top-add.bottom),overlap:add.left<see.right&&see.left<add.right,rightAligned:Math.abs(heading.getBoundingClientRect().right-see.right-sharedInset)<1};
    });
    assert.deepEqual(fixedLayout,{fixed:true,gap:12,overlap:true,rightAligned:true});
    const fixedBefore=await floatAdd.boundingBox(),scrollBefore=await page.evaluate(()=>window.scrollY);
    await page.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
    await page.waitForFunction(before=>Math.abs(window.scrollY-before)>20,scrollBefore);
    assert.deepEqual(await floatAdd.boundingBox(),fixedBefore,'the add button stays pinned while the page scrolls');
    await page.evaluate(top=>scrollTo({top,behavior:'instant'}),scrollBefore);
    assert.ok(spendPose.faces.every(([,rotate,translate])=>rotate==='none'&&translate==='none'),'the Spending rail is flat too');
    await page.emulateMedia({reducedMotion:'no-preference'});
    const spendDayMotion=await page.evaluate(async()=>{
      const spending=document.querySelector('.spending-view'),old=spending.querySelector('.spend-day-content');
      const start=spending.querySelector('.day-slider').scrollLeft;
      spending.querySelector('[data-day="0"]').click();
      const current=spending.querySelector('.day-slider'),first=current.scrollLeft;
      const samples=[];
      const result={oldRemoved:!old.isConnected,animations:spending.querySelector('.spend-day-content').getAnimations().length,
        layer:!!document.querySelector('[data-day-wipe],.motion-snapshot')};
      const tileScales=[...spending.querySelectorAll('.day-face')].flatMap(face=>face.getAnimations()).map(animation=>animation.effect.getKeyframes());
      const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      while(current.getAnimations().length&&samples.length<90){await nextFrame();samples.push(current.scrollLeft);}
      const end=current.scrollLeft;
      return {...result,continuous:Math.abs(start-first)<=1&&new Set(samples.filter(x=>x>Math.min(start,end)+1&&x<Math.max(start,end)-1)).size>=3,
        tileScales:tileScales.length>0,
        noFade:tileScales.every(frames=>frames.every(frame=>!('opacity' in frame)))};
    });
    assert.deepEqual(spendDayMotion,{oldRemoved:true,animations:0,layer:false,continuous:true,tileScales:true,noFade:true});
    await page.waitForFunction(()=>[...document.querySelectorAll('.spending-view .day-face')].every(node=>!node.getAnimations().length));
    assert.equal(await spendingTileSizes(),true);
    await page.emulateMedia({reducedMotion:'reduce'});
    await spendDates.locator('[data-day="0"][aria-current="date"]').waitFor();
    await selectedDayIsCentered();
    assert.equal(await page.evaluate(()=>__app.lastDay('bellora')),0);
    const allDays=page.locator('.spend-toolbar [data-all-days]');
    const stepSpending=(dx,dy,selector='.spend-summary')=>swipeDay('#outlet .spending-view',dx,dy,selector);
    assert.equal(await spendDates.locator('[data-all-days]').count(),0);
    assert.equal(await allDays.textContent(),'All Days');
    await stepSpending(12,112,'.day-selector');
    await stepSpending(12,112);
    await spendDates.locator('[data-day="0"][aria-current="date"]').waitFor();
    assert.equal(await page.locator('.spending-view').evaluate(view=>getComputedStyle(view).touchAction),'pan-y pinch-zoom');
    await stepSpending(117,6);
    await spendDates.locator('[data-day="0"][aria-current="date"]').waitFor();
    await allDays.tap();
    await allDays.and(page.locator('[aria-pressed="true"]')).waitFor();
    const flat=await spendDates.locator('.day-face').evaluateAll(faces=>{
      const center=face=>{const box=face.getBoundingClientRect();return box.top+box.height/2;};
      return faces.every(face=>getComputedStyle(face).rotate==='none'&&Math.abs(center(face)-center(faces[0]))<1);
    });
    assert.equal(flat,true,'All Days keeps the date faces flat and aligned');
    assert.equal(await page.locator('.spend-description').textContent(),'Total Spent');
    assert.equal(await page.getByText('Original amounts',{exact:true}).count(),0);
    const fullTripPositions=await spendingLabelPositions();
    assert.notEqual(fullTripPositions.amount,singleDayPositions.amount,'compare differently sized totals');
    for(const label of ['currency','total','caption'])assert.ok(Math.abs(fullTripPositions[label]-singleDayPositions[label])<1,
      label+' must stay in place when switching between a day and All Days');
    await selectedDayIsCentered();
    assert.equal(await spendDates.locator('[aria-current="date"]').count(),0);
    assert.equal(await page.evaluate(()=>__app.lastDay('bellora')),0,'All Days does not change the remembered trip day');
    await stepSpending(-117,6);
    await spendDates.locator('[data-day="0"][aria-current="date"]').waitFor();
    await stepSpending(-117,6,'.spend-overview-top');
    await spendDates.locator('[data-day="1"][aria-current="date"]').waitFor();
    await selectedDayIsCentered();
    await spendDates.locator('[data-day="2"]').tap();
    await spendDates.locator('[data-day="2"][aria-current="date"]').waitFor();
    await selectedDayIsCentered();
    await spendDates.locator('[data-day="5"]').evaluate(tile=>tile.click());
    await selectedDayIsCentered();
    await stepSpending(-117,6);
    await spendDates.locator('[data-day="6"][aria-current="date"]').waitFor();
    await selectedDayIsCentered();
    await page.waitForFunction(()=>document.querySelector('.spend-toolbar .day-selector').dataset.railRight==='false');
    await spendDates.locator('[data-day="2"]').evaluate(tile=>tile.click());
    await selectedDayIsCentered();
    // Preview the dial without changing any page state before pointerup.
    const dragDial=async(dx,dy,nextDx,nextDy,finishType="pointerup",quickRelease=false,useTouch=false)=>{
      const prepared=await page.evaluate(({dx,dy,useTouch})=>{
        const current=()=>document.querySelector('#outlet .day-slider');
        const body=()=>document.querySelector('#outlet .spend-day-content,#outlet .companion-timeline,#outlet .map-stage');
        const originalBody=body();
        const read=()=>({day:current().querySelector('[aria-current="date"]')?.dataset.day,
          x:current().scrollLeft,y:current().scrollTop,history:history.length,path:location.hash,
          sameBody:body()===originalBody,committed:__app.lastDay('bellora')});
        const tile=current().querySelector('[aria-current="date"]'),box=tile.getBoundingClientRect();
        const x=box.left+box.width/2,y=box.top+box.height/2;
        const event=(name,mx,my,target=window)=>{
          if(useTouch){
            const type={pointerdown:'touchstart',pointermove:'touchmove',pointerup:'touchend',pointercancel:'touchcancel'}[name];
            // Safari exposes Touch but does not make its constructor callable.
            const point={identifier:43,target:tile,clientX:x+mx,clientY:y+my};
            const touches=type==='touchstart'||type==='touchmove'?[point]:[];
            const touchEvent=Object.assign(new Event(type,{bubbles:true,cancelable:true}),{touches,targetTouches:touches,changedTouches:[point]});
            const nativeAllowed=tile.dispatchEvent(touchEvent);
            // WebKit may cancel the PointerEvent stream mid-drag; that must
            // not cancel preview/commit in the separate TouchEvent stream.
            if(type==='touchmove')tile.dispatchEvent(new PointerEvent('pointercancel',{pointerId:43,pointerType:'touch',bubbles:true}));
            return nativeAllowed;
          }
          return target.dispatchEvent(new PointerEvent(name,{
            pointerId:43,pointerType:'touch',isPrimary:true,button:0,bubbles:true,cancelable:true,clientX:x+mx,clientY:y+my
          }));
        };
        const state=window.__smokeDrag={event,read,frame:0};
        const start=read();event('pointerdown',0,0,tile);const nativeAllowed=event('pointermove',dx,dy);
        requestAnimationFrame(()=>{state.frame=1;});
        return {start,pending:read(),nativeAllowed};
      },{dx,dy,useTouch});
      await page.waitForFunction(()=>window.__smokeDrag?.frame===1);
      const next=await page.evaluate(({nextDx,nextDy,finishType,quickRelease})=>{
        const state=window.__smokeDrag,{event,read}=state;
        const first=read();event('pointermove',nextDx,nextDy);
        if(quickRelease){
          const second=read();event(finishType,nextDx,nextDy);
          return {first,second,end:read()};
        }
        requestAnimationFrame(()=>{state.frame=2;});
        return {first};
      },{nextDx,nextDy,finishType,quickRelease});
      if(quickRelease)return {...prepared,...next};
      await page.waitForFunction(()=>window.__smokeDrag?.frame===2);
      const ending=await page.evaluate(({nextDx,nextDy,finishType})=>{
        const {event,read}=window.__smokeDrag,second=read();
        event(finishType,nextDx,nextDy);
        return {second,end:read()};
      },{nextDx,nextDy,finishType});
      return {...prepared,...next,...ending};
    };
    const vertical=await dragDial(-6,48,-85,54,'pointerup',false,true);
    assert.equal(vertical.nativeAllowed,true,'vertical touch remains available to page scrolling');
    assert.deepEqual(vertical.first,vertical.start,'vertical intent does not move or select the date rail');
    assert.deepEqual(vertical.second,vertical.start,'a vertical drag never switches axes');
    const horizontal=await dragDial(-40,2,-102,28,'pointerup',false,true);
    assert.equal(horizontal.nativeAllowed,false,'horizontal touch prevents native scrolling');
    assert.deepEqual(horizontal.pending,horizontal.start,'input waits for the browser frame instead of painting per event');
    assert.equal(horizontal.first.day,'3','the first centered date is selected on the next frame while the finger is down');
    assert.equal(horizontal.second.day,'4','selection follows the finger across more than one date');
    for(const state of [horizontal.first,horizontal.second]){
      assert.equal(state.sameBody,true,'Spending contents stay mounted while dragging');
      assert.equal(state.committed,horizontal.start.committed,'Spending does not persist an intermediate date');
    }
    assert.equal(horizontal.end.committed,4);
    assert.equal(horizontal.end.sameBody,false);
    assert.equal(horizontal.first.x-horizontal.start.x,40,'the first selection does not snap the finger-driven rail');
    assert.equal(horizontal.second.x-horizontal.start.x,102,'the rail stays under the finger across successive dates');
    assert.equal(horizontal.second.y,0,'the rail never moves vertically');
    await selectedDayIsCentered();
    await page.locator('#tabbar [data-tab="trip"]').tap();
    await page.waitForURL('**/#/trip/bellora/day/5');
    await selectedDayIsCentered();
    const tripDrag=await dragDial(40,2,102,20,'pointerup',false,true);
    assert.equal(tripDrag.first.day,'3');
    assert.equal(tripDrag.second.day,'2');
    for(const state of [tripDrag.first,tripDrag.second]){
      assert.equal(state.history,tripDrag.start.history,'no history entry before release');
      assert.equal(state.path,tripDrag.start.path);
      assert.equal(state.sameBody,true,'Trip timeline stays mounted while dragging');
    }
    assert.equal(tripDrag.end.history-tripDrag.start.history,1,'release creates only one history entry');
    await page.waitForURL('**/#/trip/bellora/day/3');
    await selectedDayIsCentered();
    await assertEdgeToEdge();
    await page.locator('#tabbar [data-tab="map"]').tap();
    await page.waitForURL('**/#/trip/bellora/map/3');
    await selectedDayIsCentered();
    const mapCancel=await dragDial(-40,2,-102,20,'pointercancel',false,true);
    assert.equal(mapCancel.second.day,'4');
    assert.equal(mapCancel.end.day,'2','cancelling restores the selected date');
    assert.equal(mapCancel.end.path,mapCancel.start.path);
    assert.equal(mapCancel.end.sameBody,true);
    await selectedDayIsCentered();
    const mapDrag=await dragDial(-40,2,-102,20,'pointerup',true,true);
    assert.equal(mapDrag.first.day,'3');
    assert.equal(mapDrag.second.day,'3','the last move is still queued when release arrives');
    assert.equal(mapDrag.end.day,'4','release applies the last position even between display frames');
    assert.equal(mapDrag.second.path,mapDrag.start.path);
    assert.equal(mapDrag.second.sameBody,true,'Map keeps displaying the original route during the drag');
    assert.equal(mapDrag.end.sameBody,false);
    await page.waitForURL('**/#/trip/bellora/map/5');
    await selectedDayIsCentered();
    await dragDial(40,2,102,20);
    await page.waitForURL('**/#/trip/bellora/map/3');
    await page.locator('#tabbar [data-tab="spend"]').tap();
    await spendDates.locator('[data-day="2"][aria-current="date"]').waitFor();
    await selectedDayIsCentered();
    const periodPicker=page.getByRole('dialog',{name:'Spending period'});
    const pickPeriod=async(trigger,choice)=>{
      await trigger.tap();
      await periodPicker.locator('.day-selector .day-choice').first().waitFor();
      assert.equal(await periodPicker.locator('select').count(),0);
      assert.equal(await periodPicker.locator('.day-selector [data-all-days]').count(),0);
      assert.equal(await periodPicker.locator('.spend-day-sheet > [data-all-days]').count(),1);
      await periodPicker.getByRole('button',{name:choice}).tap();
      await periodPicker.waitFor({state:'detached'});
    };
    const savedTripBeforeCurrency=await page.evaluate(()=>localStorage.getItem('trips_v1'));
    const budgetCurrency=await page.evaluate(()=>__app.router.current.trip.homeCurrency);
    const overviewCode=budgetCurrency==='CHF'?'AED':'CHF';
    await page.getByRole('button',{name:/^Total currency:/}).tap();
    const overviewCurrencies=page.getByRole('dialog',{name:'Total currency',exact:true});
    await overviewCurrencies.locator('.spend-day-choices').waitFor();
    await regionalCurrencies(overviewCurrencies);
    await overviewCurrencies.getByRole('button',{name:overviewCode,exact:true}).tap();
    await page.getByRole('button',{name:'Total currency: '+overviewCode}).waitFor();
    assert.equal(await page.evaluate(()=>localStorage.getItem('trips_v1')),savedTripBeforeCurrency,'viewing in another currency does not rewrite the trip or budget');
    const exporter=page.getByRole('button',{name:'Export spending report'});
    const exportAndReturn=async()=>{
      await exporter.waitFor();
      assert.equal(await exporter.evaluate(button=>button.previousElementSibling?.id??null),await page.locator('.expenses-header').count()?'addExpBtn':null);
      assert.equal(await page.getByRole('button',{name:'Spending options'}).count(),0);
      await page.evaluate(()=>{window.print=()=>{window._printed=true;};window._printed=false;});
      await exporter.tap();
      const report=page.getByRole('dialog',{name:'Spending report'});
      await report.getByRole('heading',{name:'All expenses'}).waitFor();
      await report.getByRole('columnheader',{name:budgetCurrency,exact:true}).waitFor();
      assert.ok(await report.locator('tbody tr').count()>1);
      assert.equal(await page.locator('.sheet').count(),0);
      await report.getByRole('button',{name:'Save as PDF'}).tap();
      assert.equal(await page.evaluate(()=>window._printed),true);
      await report.getByRole('button',{name:'Back',exact:true}).tap();
      await report.waitFor({state:'detached'});
      await page.waitForFunction(()=>document.activeElement?.id==='spendPDF');
    };
    await exportAndReturn();
    await page.getByRole('button',{name:'See all'}).tap();
    await page.getByRole('heading',{name:'Expenses',exact:true}).waitFor();
    const activityDate=page.getByRole('button',{name:/^Expense date:/});
    await pickPeriod(activityDate,'All Days');
    await page.getByRole('button',{name:'Expense date: All Days'}).waitFor();
    await page.getByRole('button',{name:/^Expense category:/}).tap();
    const categoryPicker=page.getByRole('dialog',{name:'Expense category'});
    await categoryPicker.getByRole('button',{name:'Food',exact:true}).tap();
    await page.getByRole('button',{name:'Expense category: Food'}).waitFor();
    await page.getByRole('searchbox',{name:'Search expenses'}).fill('nonsense');
    await page.getByText('No matching expenses',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Reset',exact:true}).tap();
    await page.getByRole('button',{name:/^Expense date: Day 3/}).waitFor();
    assert.match(await page.locator('#spendDateFilter').innerText(),/^Day 3 · \d+ \w{3}$/);
    await page.getByRole('button',{name:'Expense category: All categories'}).waitFor();
    const home=await page.evaluate(()=>__app.router.current.trip.homeCurrency);
    await page.getByRole('button',{name:/^Display currency:/}).tap();
    const currencies=page.getByRole('dialog',{name:'Display currency'});
    await currencies.locator('.spend-day-choices').waitFor();
    await regionalCurrencies(currencies);
    await currencies.getByRole('button',{name:'CHF',exact:true}).tap();
    await page.getByRole('button',{name:'Display currency: CHF'}).waitFor();
    assert.equal(await page.evaluate(()=>__app.router.current.trip.homeCurrency),home);
    assert.equal(await page.locator('.expenses-header #spendPDF').innerText(),'PDF');
    await floatAdd.waitFor({state:'hidden'});
    await page.setViewportSize({width:320,height:568});
    assert.equal(await page.locator('.expense-filter-bar').evaluate(el=>el.scrollWidth<=el.clientWidth),true);
    await page.setViewportSize(originalViewport);

    await exportAndReturn();
    await page.getByRole('button',{name:'Back to spending'}).tap();
    await floatAdd.tap();
    const dialog = page.getByRole('dialog', { name: 'Add expense' });
    await dialog.waitFor();
    await floatAdd.waitFor({state:'hidden'});
    await dialog.locator('#exCatIcon [data-spend-glyph="other"]').waitFor();
    await dialog.locator('#exAmt').fill('12.50');
    await dialog.locator('#exNote').fill('Draft note survives both pickers');
    const originalDate=await dialog.locator('#exDate').inputValue();
    await dialog.locator('#exCur').tap();
    const expenseCurrencies=page.getByRole('dialog',{name:'Currency',exact:true});
    await expenseCurrencies.locator('.spend-day-choices').waitFor();
    await regionalCurrencies(expenseCurrencies);
    assert.equal(await page.locator('.sheet-backdrop').count(),1,'a nested picker shares the expense backdrop');
    await expenseCurrencies.getByRole('button',{name:'JPY',exact:true}).tap();
    await expenseCurrencies.waitFor({state:'detached'});
    await dialog.getByRole('button',{name:'Currency: JPY'}).waitFor();
    await page.waitForFunction(()=>document.activeElement?.id==='exCur');
    await dialog.locator('#exCat').tap();
    const expenseCategories=page.getByRole('dialog',{name:'Category',exact:true});
    await expenseCategories.getByRole('button',{name:'Parking',exact:true}).locator('[data-spend-glyph="parking"]').waitFor();
    await expenseCategories.getByRole('button',{name:'Close category'}).tap();
    await expenseCategories.waitFor({state:'detached'});
    await dialog.getByRole('button',{name:'Category: Other'}).tap();
    await expenseCategories.getByRole('button',{name:'Parking',exact:true}).tap();
    await expenseCategories.waitFor({state:'detached'});
    await dialog.locator('#exCatIcon [data-spend-glyph="parking"]').waitFor();
    assert.equal(await dialog.locator('#exAmt').inputValue(),'12.50');
    assert.equal(await dialog.locator('#exNote').inputValue(),'Draft note survives both pickers');
    assert.equal(await dialog.locator('#exDate').inputValue(),originalDate);
    page.once('dialog',confirm=>confirm.accept());
    assert.equal(await page.getByRole('navigation', { name: 'Main navigation' }).count(), 0);
    await dialog.getByRole('button', { name: 'Cancel' }).tap();
    await dialog.waitFor({ state: 'detached' });
    await floatAdd.waitFor();
    await page.waitForFunction(()=>document.activeElement?.id==='spendFloatingAdd');
    await page.getByRole('navigation', { name: 'Main navigation' }).waitFor();
    const second = await context.newPage();
    second.on('pageerror', error => errors.push(error.message));
    await second.goto(base);
    await second.getByRole('heading', { name: 'Your Trips', exact: true }).waitFor();
    const addTrip = (window, id) => window.evaluate(async id => {const {AppData}=await import('./assets/storage-repository.js');return AppData.write(() => __app.importTripJSON({
      id, name: id, startDate:'2027-06-01', endDate:'2027-06-01', days:[]
    }));}, id);
    const imported = await Promise.all([addTrip(page, 'release-smoke-first'), addTrip(second, 'release-smoke-second')]);
    assert.deepEqual(imported,['release-smoke-first','release-smoke-second']);
    await page.waitForFunction(() => {
      const trips=JSON.parse(localStorage.getItem('trips_v1')||'{}');
      return ['release-smoke-first','release-smoke-second'].every(id => Object.hasOwn(trips,id));
    }, null, {timeout:5000});
    await page.evaluate(async () => {const {AppData}=await import('./assets/storage-repository.js');return AppData.write(() => __app.store.update('bellora', {
      ...__app.store.trips.bellora, name:'Bellora renamed in first window'
    }));});
    const conflict=await second.evaluate(async () => {
      try {
        const {AppData}=await import('./assets/storage-repository.js');
        await AppData.write(() => __app.store.update('bellora', {...__app.store.trips.bellora,name:'Stale overwrite'}));
        return false;
      } catch (error) { return error.message.includes('changed in another window'); }
    });
    assert.equal(conflict,true,'stale edits are rejected instead of overwriting a trip');
    const disposable='release-smoke-delete-me';
    await addTrip(second,disposable);
    await second.evaluate(id=>__app.router.go('/trip/'+id+'/overview',{instant:true}),disposable);
    await second.getByRole('button',{name:'Trip options'}).tap();
    await second.getByRole('dialog',{name:'Trip options'}).getByRole('button',{name:'Delete trip'}).tap();
    await second.getByRole('dialog',{name:'Delete '+disposable+'?'}).getByRole('button',{name:'Delete trip'}).tap();
    await second.getByRole('heading',{name:'Your Trips',exact:true}).waitFor();
    const remaining=await second.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('trips_v1'))));
    assert.ok(!remaining.includes(disposable)&&remaining.includes('bellora'),'confirmation deletes only the disposable trip');
    await second.close();
    if (!webKit) {
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
      await context.setOffline(true);
      await page.reload();
      await page.getByRole('navigation', { name: 'Main navigation' }).waitFor();
      await page.locator('#tabbar [data-tab="trip"]').tap();
      await page.getByText('Morning market', { exact: true }).first().waitFor();
      await page.locator('#tabbar [data-tab="map"]').tap();
      await page.locator('.online-map-canvas[data-coverage="atlas"] .atlas-land').first().waitFor();
    }
    // Raw CDP touch events can affect later Playwright touchscreen gestures.
    // Run this check after the normal tap and offline flows.
    if(!webKit){
      await page.evaluate(()=>__app.router.go('/trip/bellora/map/3',{instant:true}));
      await page.waitForURL('**/#/trip/bellora/map/3');
      // Real browser touch input exercises capture and the synthetic-click shield.
      await selectedDayIsCentered();
      await page.emulateMedia({reducedMotion:'no-preference'});
      const touch=await page.context().newCDPSession(page);
      const box=await page.locator('#outlet .day-slider [aria-current="date"]').boundingBox();
      const x=box.x+box.width/2,y=box.y+box.height/2;
      const send=(type,point)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]});
      await send('touchStart',{x,y});
      await send('touchMove',{x:x-18,y});
      await send('touchMove',{x:x-52,y});
      await page.locator('#outlet .day-slider [data-day="3"][aria-current="date"]').waitFor();
      assert.match(page.url(),/\/map\/3$/,'trusted touch does not replace the route before release');
      const previewMotion=await page.locator('#outlet .day-slider [data-day="3"] .day-face').evaluate(face=>{
        const tracks=face.getAnimations().map(animation=>({frames:animation.effect.getKeyframes(),duration:animation.effect.getTiming().duration}));
        return tracks.some(({frames,duration})=>duration===360&&Number(frames[0].scale)<Number(frames.at(-1).scale))&&
          tracks.some(({frames,duration})=>duration===160&&frames[0].backgroundColor!==frames.at(-1).backgroundColor);
      });
      assert.equal(previewMotion,true,'preview animates scale and color while still held');
      await send('touchEnd');
      await page.waitForURL('**/#/trip/bellora/map/4');
      await selectedDayIsCentered();
      await touch.detach();
      await page.emulateMedia({reducedMotion:'reduce'});
    }
    assert.deepEqual(errors, [], engine + ' unexpected page errors');
    console.log(engine + ': landing, saved day, downward day curtain, grouped map controls, four tabs, drawer, runtime checks' + (webKit ? '' : ', verified offline reload'));
  } catch (error) {
    await screenshotError(page, engine);
    throw error;
  } finally {
    await browser.close();
  }
}

(async () => {
  assert(fs.existsSync(path.join(root, 'service-worker.js')), 'Build the Pages artifact before running browser smoke');
  const server = http.createServer(serve);
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const base = 'http://127.0.0.1:' + server.address().port + prefix;
  try {
    for (const engine of (process.env.SMOKE_ENGINES || 'chromium,webkit').split(',')) await run(engine, base);
  } finally {
    server.closeAllConnections();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
