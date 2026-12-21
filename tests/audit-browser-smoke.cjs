'use strict';
// Production artifact, disposable contexts, fixture-only transport. Selectors
// deliberately exercise the exact user flows that failed the product audit.
const assert=require('node:assert/strict');
const {chromium,webkit,devices}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.env.PAGES_ARTIFACT||'dist'),prefix='/travel-itinerary/';
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
  const uri=new URL(req.url,'http://localhost').pathname;
  const file=path.resolve(root,uri.slice(prefix.length)||'index.html');
  if(!uri.startsWith(prefix)||!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'text/plain'});
  fs.createReadStream(file).pipe(res);
});
const sample={id:'spring',name:'Spring',startDate:'2027-04-05',endDate:'2027-04-07',
  homeCurrency:'AED',baseCurrency:'MAD',budget:500,days:[5,6,7].map(n=>({
    title:'Day '+n,date:'2027-04-0'+n,checklist:['Pack camera','Buy water'],
    timeline:[{label:'Museum',placeQuery:'Tokyo National Museum',lat:null,lon:null},{label:'Park',placeQuery:'Central Park',lat:' ',lon:''}]
  }))};
async function run(engine,base){
  const wk=engine==='webkit';
  const browser=await (wk?webkit:chromium).launch({executablePath:process.env[wk?'SMOKE_WEBKIT_EXECUTABLE':'SMOKE_CHROMIUM_EXECUTABLE']});
  async function scenario(name,fn,{seed={},hash='',route,init,width=390,height=844}={}){
    const context=await browser.newContext({...devices[wk?'iPhone 13':'Pixel 7'],deviceScaleFactor:1,viewport:{width,height},
      serviceWorkers:'block',reducedMotion:'reduce',colorScheme:'light',timezoneId:'Asia/Dubai',locale:'en-US'});
    try{
      await context.addInitScript(seed=>{
        if(!localStorage.getItem('fixture-loaded')){
          for(const [key,value] of Object.entries(seed))localStorage.setItem(key,value);
          localStorage.setItem('fixture-loaded','1');
        }
      },seed);
      if(init)await init(context);
      await context.route('**/*',r=>r.request().url().startsWith(base)?r.continue():route?route(r):r.abort());
      const p=await context.newPage(),errors=[];
      p.setDefaultTimeout(8000);
      p.on('pageerror',err=>errors.push(err.message));
      const loc=selector=>p.locator(selector);
      const click=async selector=>{await loc(selector).click();await p.evaluate(()=>window.__app.router.whenTransitionEnds());};
      const saved=key=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
      const importFile=async data=>{
        await click('#libraryImport');
        await loc('#initialFile').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
        await loc('#dayTools').waitFor();
      };
      await p.goto(base+hash);
      await fn({p,context,loc,click,saved,importFile});
      assert.deepEqual(errors,[]);
      console.log(engine+' PASS '+name);
    }finally{await context.close();}
  }
  try{
    const seed={trips_v1:JSON.stringify({spring:sample})},hash='#/trip/spring/day/1';
    const longTrip={...sample,endDate:'2027-07-03',days:Array.from({length:90},(_,i)=>({
      title:'Day '+(i+1),date:new Date(Date.UTC(2027,3,5+i)).toISOString().slice(0,10),timeline:sample.days[0].timeline
    }))};
    await scenario('swipes track the finger before release and settle on just one date',async({p,loc,click})=>{
      await loc('#dayTools').waitFor();
      const swipe=finish=>p.evaluate(async finish=>{
        const view=document.querySelector('#outlet .view'),strip=view.querySelector('.day-slider');
        const start=strip.scrollLeft,route=location.hash,selected=strip.querySelector('.selected').dataset.day;
        const send=(type,x)=>view.dispatchEvent(new PointerEvent(type,{pointerType:'touch',
          pointerId:28,isPrimary:true,button:0,bubbles:true,cancelable:true,clientX:x,clientY:340}));
        send('pointerdown',210);send('pointermove',180);
        const first=strip.scrollLeft-start;
        send('pointermove',105);
        const last=strip.scrollLeft-start;
        const pending=location.hash===route&&strip.querySelector('.selected').dataset.day===selected;
        send(finish,105);
        await window.__app.router.whenTransitionEnds();
        const rail=document.querySelector('#outlet .day-slider');
        await Promise.all(rail.getAnimations().map(a=>a.finished.catch(()=>{})));
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const tile=rail.querySelector('.selected'),r=rail.getBoundingClientRect(),t=tile.getBoundingClientRect();
        return {pending,moving:first>0&&last>first,still:first===0&&last===0,
          centered:Math.abs(r.left+r.width/2-t.left-t.width/2)<1.5,day:tile.dataset.day};
      },finish);
      const tracked={pending:true,moving:true,still:false,centered:true,day:'4'};
      await p.emulateMedia({reducedMotion:'no-preference'});
      assert.deepEqual(await swipe('pointercancel'),tracked);
      assert.deepEqual(await swipe('pointerup'),{...tracked,day:'5'});
      await click('#tabbar [data-tab="spend"]');
      await loc('#outlet [data-day="5"]').click();
      await p.waitForFunction(()=>!document.querySelector('#outlet .day-slider').getAnimations().length);
      assert.deepEqual(await swipe('pointercancel'),{...tracked,day:'5'});
      assert.deepEqual(await swipe('pointerup'),{...tracked,day:'6'});
      await p.emulateMedia({reducedMotion:'reduce'});
      assert.deepEqual(await swipe('pointerup'),{...tracked,moving:false,still:true,day:'7'});
    },{seed:{trips_v1:JSON.stringify({spring:longTrip})},hash:'#/trip/spring/day/5'});
    await scenario('one highlight slides across the dates and only the nearest label grows',async({p,loc,click})=>{
      await loc('#dayTools').waitFor();
      await p.emulateMedia({reducedMotion:'no-preference'});
      for(const tab of ['trip','map','spend']){
        if(tab!=='trip')await click('#tabbar [data-tab="'+tab+'"]');
        const samples=await p.evaluate(async()=>{
          const rail=()=>document.querySelector('#outlet .day-slider');
          const selected=rail().querySelector('.selected'),index=Number(selected.dataset.day);
          const blue=getComputedStyle(selected.firstElementChild).backgroundColor;
          rail().children[index+1].click();
          const strip=rail(),clock=strip.getAnimations()[0],marker=strip.querySelector('.day-highlight');
          const center=el=>{const r=el.getBoundingClientRect();return r.left+r.width/2;};
          const frame=()=>new Promise(requestAnimationFrame),results=[];
          clock.pause();
          for(const ms of [0,40,90,160]){
            clock.currentTime=ms;await frame();await frame();
            const faces=[...strip.querySelectorAll('.day-face')],x=center(marker);
            const start=center(strip.children[index]),step=center(strip.children[index+1])-start;
            const scales=faces.map(face=>Number(getComputedStyle(face).scale));
            results.push({position:(x-start)/step,screenX:x,scales:scales.slice(index,index+2),
              oneBlue:strip.querySelectorAll('.day-highlight').length===1&&marker.getAttribute('aria-hidden')==='true'&&
                getComputedStyle(marker).backgroundColor===blue&&faces.every(face=>getComputedStyle(face).backgroundColor!==blue),
              enlarged:scales.filter(scale=>scale>.86).length});
          }
          clock.finish();await frame();await frame();
          return {results,settled:!marker.isConnected&&Number(getComputedStyle(strip.querySelector('.selected .day-face')).scale)===1};
        });
        const [start,leaving,arriving,end]=samples.results;
        assert.ok(samples.settled&&samples.results.every(s=>s.oneBlue&&s.enlarged<=1),tab+' paints one moving selection');
        assert.ok(Math.abs(start.position)<.01&&leaving.position>0&&leaving.position<.5&&
          arriving.position>.5&&arriving.position<end.position&&end.position>.95,tab+' moves through the gap');
        assert.ok(arriving.screenX>start.screenX+2,tab+' highlight visibly leads the scrolling strip');
        assert.ok(leaving.scales[0]>.86&&leaving.scales[0]<1&&leaving.scales[1]===.86);
        assert.ok(arriving.scales[0]===.86&&arriving.scales[1]>.86&&arriving.scales[1]<1);
      }
    },{seed:{trips_v1:JSON.stringify({spring:longTrip})},hash:'#/trip/spring/day/5'});
    await scenario('canceling a drag after a resize restores the original highlight',async({p,loc})=>{
      const rail=loc('#outlet .day-slider');
      await rail.locator('.selected').waitFor();
      await p.emulateMedia({reducedMotion:'no-preference'});
      const original=await rail.locator('.selected').getAttribute('data-day');
      const pointer=(type,x)=>rail.evaluate((el,{type,x})=>{
        el.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'touch',
          pointerId:18,isPrimary:true,button:0,clientX:x,clientY:160}));
      },{type,x});
      await pointer('pointerdown',180);await pointer('pointermove',140);
      await rail.locator('.day-highlight').waitFor();
      await p.setViewportSize({width:320,height:740});
      await rail.locator('.day-highlight').waitFor({state:'detached'});
      await pointer('pointermove',97);
      await p.evaluate(()=>new Promise(requestAnimationFrame));
      await pointer('pointercancel',97);
      await rail.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{}))));
      assert.equal(await rail.locator('.day-highlight').count(),0);
      assert.equal(await rail.locator('.selected').getAttribute('data-day'),original);
      assert.equal(await rail.locator('.selected .day-face').evaluate(el=>Number(getComputedStyle(el).scale)),1);
    },{seed:{trips_v1:JSON.stringify({spring:longTrip}),lastday_spring:'4'},hash:'#/trip/spring/spend'});
    await scenario('rapid day changes preserve the rail, tab buttons and final selection',async({p,loc})=>{
      await loc('#spendTotal').waitFor();
      await p.emulateMedia({reducedMotion:'no-preference'});
      const result=await p.evaluate(async()=>{
        const q=selector=>document.querySelector(selector);
        const rail=q('#outlet .day-selector'),tab=q('#tabbar [data-tab="trip"]');
        const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
        const day=i=>q('#outlet [data-day="'+i+'"]');
        const styles=window.getComputedStyle;
        let samples=0;
        try{
          window.getComputedStyle=function(node,...args){
            if(node.classList.contains('day-face'))samples++;
            return styles.call(this,node,...args);
          };
          day(7).click();
        }finally{window.getComputedStyle=styles;}
        const all=q('#outlet [data-all-days]');
        const marker=()=>rail.querySelector('.day-highlight');
        const x=()=>marker().getBoundingClientRect().left;
        let continuous=true;
        for(const i of [3,18,8,24]){
          await frame();
          const before=x();day(i).click();
          continuous&&=rail.querySelectorAll('.day-highlight').length===1&&Math.abs(x()-before)<1;
        }
        all.click();
        const cleared=!marker()&&all.getAttribute('aria-pressed')==='true';
        const last=day(14);last.focus({preventScroll:true});last.click();
        await Promise.all(rail.getAnimations({subtree:true}).map(m=>m.finished.catch(()=>{})));
        await frame();await frame();
        const centered=strip=>{
          const r=strip.getBoundingClientRect(),s=strip.querySelector('.selected').getBoundingClientRect();
          return Math.abs(s.left+s.width/2-r.left-r.width/2)<1.5;
        };
        const check={continuous,cleared,same:q('#outlet .day-selector')===rail,focus:document.activeElement===last,
          bounded:samples<=6,centered:centered(rail),day:rail.querySelector('[aria-current="date"]').dataset.day,
          caption:q('.spend-trip-range').textContent,count:rail.querySelectorAll('.selected').length};
        const left=rail.scrollLeft;tab.click();
        const outgoing=q('.tab-motion-stage .motion-snapshot .day-selector');
        check.scrollPreserved=!!outgoing&&Math.abs(outgoing.scrollLeft-left)<1;
        await window.__app.router.whenTransitionEnds();
        check.sameTab=q('#tabbar [data-tab="trip"]')===tab&&tab.getAttribute('aria-current')==='page';
        check.clean=!q('.tab-motion-stage,.motion-snapshot,[data-day-wipe]');
        return check;
      });
      assert.deepEqual(result,{continuous:true,cleared:true,same:true,focus:true,bounded:true,centered:true,day:'14',caption:'19 Apr 2027',
        count:1,scrollPreserved:true,sameTab:true,clean:true});
      await p.emulateMedia({reducedMotion:'reduce'});
      await loc('#outlet [data-day="15"]').evaluate(el=>el.click());
      assert.equal(await loc('#outlet [data-day="15"]').getAttribute('aria-current'),'date');
      assert.equal(await loc('#outlet .day-slider').evaluate(el=>el.getAnimations({subtree:true}).length),0);
      assert.equal(await loc('#outlet .day-highlight').count(),0);
      assert.equal(await p.evaluate(()=>document.querySelectorAll('[data-day-wipe],.motion-snapshot,.tab-motion-stage').length),0);
    },{seed:{trips_v1:JSON.stringify({spring:longTrip}),lastday_spring:'1'},hash:'#/trip/spring/spend'});
    const swiss={trips_v1:JSON.stringify({spring:{...sample,name:'Switzerland',days:[{title:'Arrivals',
      timeline:[{label:'Geneva Airport'},{label:'Chillon Castle'}]}]}})};
    await scenario('only a Swiss itinerary loads the offline place index',async({p,click,loc,saved})=>{
      const requests=()=>p.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.endsWith('/swiss-places-data.js')).length);
      await loc('#libraryImport').waitFor();assert.equal(await requests(),0);
      await click('#libraryImport');await click('#openJapanExample');await loc('#dayTools').waitFor();
      await click('[data-tab="map"]');await loc('.map-card').waitFor();
      // Finish Japan's atlas request before a reload can abort it in WebKit.
      await loc('.online-map-canvas[data-coverage=atlas]').waitFor();assert.equal(await requests(),0);
      await p.goto(base+'#/trip/spring/map/1');
      await loc('#outlet .trip-switch').filter({hasText:'Switzerland'}).waitFor();
      await p.reload();
      await loc('.online-map-canvas[data-coverage=atlas]').waitFor();
      assert.equal(await loc('#outlet .itinerary-map-marker').count(),2);
      assert.equal(await requests(),1);
      assert.equal((await saved('trips_v1')).spring.days[0].timeline[0].lat,undefined);
      const atlas=await p.evaluate(()=>{
        const map=window.__app.router.current._map;
        const outlines=(point,zoom)=>{
          map.setView(point,zoom,{animate:false});
          let count=0;
          map.eachLayer(layer=>{
            if(layer.options?.className==='atlas-land'&&layer.getLatLngs)count+=layer.getLatLngs().length;
          });
          return count;
        };
        const near=outlines([46.2,6.1],12),wide=outlines([18,2],2);
        outlines([-17.67,179.97],5);
        const wrapped=document.querySelectorAll('#outlet .atlas-land').length;
        const back=outlines([46.2,6.1],12);
        return {near,wide,wrapped,back};
      });
      assert.ok(atlas.near>0&&atlas.wide>atlas.near,'street zoom skips distant outlines');
      assert.equal(atlas.wrapped,2,'both sides of the date line render');
      assert.equal(atlas.back,atlas.near,'zooming back in releases the wider geometry');
    },{seed:swiss});
    await scenario('an interrupted place index download recovers on the next view',async({p,click,loc})=>{
      let interrupted=false;
      await p.route('**/swiss-places-data.js',r=>{interrupted=true;return r.abort();},{times:1});
      await click('.library-trip');await loc('#dayTools').waitFor();assert.ok(interrupted);
      await click('[data-tab="map"]');await loc('.online-map-canvas[data-coverage=atlas]').waitFor();
      assert.equal(await loc('#outlet .itinerary-map-marker').count(),2);
    },{seed:swiss});
    await scenario('preparation and summary are discoverable and retain the selected day',async({p,click,loc,importFile})=>{
      const japan=JSON.parse(fs.readFileSync(path.join(root,'assets/examples/japan-example.json'),'utf8'));
      await importFile(japan);await click('[data-day="2"]');await click('#tripMenuTrigger');
      assert.match(await loc('#tmPrep').innerText(),/3 left/);await click('#tmPrep');
      await loc('[data-trip-prep]').first().check();
      assert.equal(await loc('#tripPrepProgress').innerText(),'1 of 3 checked');
      await click('#utilityClose');await p.reload();
      await loc('[data-day="2"][aria-current="date"]').waitFor();await click('#tripMenuTrigger');
      assert.match(await loc('#tmPrep').innerText(),/2 left/);
      await click('#tmSummary');await loc('.hero-card').waitFor();
      assert.ok(await loc('.hero-card h1').innerText());
    });
    await scenario('first stop is keyboard reachable and cancel leaves no placeholder',async({p,click,loc,saved,importFile})=>{
      await importFile({...sample,days:[{title:'First day',timeline:[]}]});
      await click('#tripMenuTrigger');assert.equal(await loc('#tmPrep').count(),0);
      await click('#tmCancel');await loc('#tmCancel').waitFor({state:'detached'});
      await p.getByRole('button',{name:'Add your first stop'}).press('Enter');await click('#teCancel');
      assert.deepEqual((await saved('trips_v1')).spring.days[0].timeline,[]);
      await click('#startDayPlan');await loc('#sfLabel').fill('Harbour');await click('#teSave');
      await loc('[data-visit]').waitFor();await p.reload();
      assert.equal(await loc('.stop-name').innerText(),'Harbour');assert.equal(await loc('#startDayPlan').count(),0);
    });
    await scenario('draft copy/export, dirty Cancel, Escape and JSON labels',async({p,loc,click,saved})=>{
      await click('#tripMenuTrigger');await click('#tmJson');
      const entry=p.getByRole('textbox',{name:'Trip JSON'});
      await entry.fill('{');await click('#jeSave');await loc('#jeError').waitFor();
      assert.equal(await entry.getAttribute('aria-invalid'),'true');
      await entry.fill(JSON.stringify([sample,sample]));await click('#jeSave');
      await loc('#jeError').filter({hasText:'one trip'}).waitFor();
      const draft=JSON.stringify({...sample,name:'Edited locally'},null,2);
      await entry.fill(draft);
      await p.evaluate(()=>{__app.copyText=async text=>window.copiedDraft=text;});
      await click('#jeCopy');assert.equal(await p.evaluate(()=>window.copiedDraft),draft);
      const download=p.waitForEvent('download');await click('#jeExport');
      assert.equal(fs.readFileSync(await (await download).path(),'utf8'),draft);
      assert.equal((await saved('trips_v1')).spring.name,sample.name);
      p.once('dialog',d=>d.dismiss());await click('#jeCancel');assert.equal(await entry.inputValue(),draft);
      p.once('dialog',d=>d.accept());await click('#jeCancel');await click('#tmEdit');
      await loc('#tfName').fill('Trip draft');p.once('dialog',d=>d.dismiss());await click('#tfCancel');
      assert.equal(await loc('#tfName').inputValue(),'Trip draft');
      p.once('dialog',d=>d.accept());await p.keyboard.press('Escape');
      await loc('#tfName').waitFor({state:'detached'});await click('#dayTools');await click('#editDayJSON');
      const day=p.getByRole('textbox',{name:'Day JSON'});await day.fill('{');
      await click('#djSave');await loc('#djError').waitFor();
      p.once('dialog',d=>d.dismiss());await click('#djCancel');assert.equal(await day.inputValue(),'{');
    },{seed,hash});
    await scenario('landscape map, rotation, native pinch and spending hit targets',async({p,loc,click})=>{
      await p.getByRole('group',{name:'Choose day',exact:true}).waitFor();
      const dimensions=[[667,375],[844,390],[932,430],[390,844],[844,390]];
      for(const [width,height] of dimensions){
        await p.setViewportSize({width,height});
        await p.waitForFunction(()=>{
          const rect=s=>document.querySelector(s)?.getBoundingClientRect();
          return rect('#tripSwitch svg')?.left>=0&&rect('.map-card')?.bottom<=rect('#tabbar')?.top+1;
        });
        assert.equal(await loc('[data-day][aria-current="date"]').getAttribute('data-day'),'1');
      }
      await p.setViewportSize({width:390,height:844});await click('[data-tab="trip"]');
      const pinch=await p.evaluate(()=>{
        const root=document.querySelector('.trip-view'),target=root.querySelector('.companion-stop');
        const evt=(type,id,x,primary)=>target.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'touch',pointerId:id,clientX:x,clientY:250,isPrimary:primary}));
        evt('pointerdown',1,280,true);evt('pointerdown',2,80,false);evt('pointermove',1,100,true);
        evt('pointerup',1,100,true);evt('pointerup',2,80,false);
        return target.dispatchEvent(new Event('gesturestart',{bubbles:true,cancelable:true}));
      });
      assert.equal(pinch,true);
      assert.equal(await loc('[data-day][aria-current="date"]').getAttribute('data-day'),'1');
      await click('[data-tab="spend"]');await click('[data-all-days]');
      for(const [width,height] of [[320,568],[375,667],[375,812],[384,780],[390,844],[430,932],[1366,900]]){
        await p.setViewportSize({width,height});
        const hit=await p.evaluate(async()=>{
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          const add=document.querySelector('body > #spendFloatingAdd'),r=add.getBoundingClientRect();
          const tab=document.querySelector('#tabbar').getBoundingClientRect();
          const rail=document.querySelector('.spend-toolbar .day-selector').getBoundingClientRect();
          const reachable=el=>{
            const box=el.getBoundingClientRect();
            return document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)?.closest('button')===el.closest('button');
          };
          const targets=[...document.querySelectorAll('#spendSeeAll,.spend-row-amount,.spend-category-amount')];
          const ok=getComputedStyle(add).position==='fixed'&&r.width===52&&r.right<=innerWidth&&reachable(add)
            &&Math.abs(tab.top-r.bottom-12)<1&&Math.abs(rail.x+rail.width/2-document.documentElement.clientWidth/2)<1
            &&!!document.querySelector('.spend-period-actions #spendPDF:only-child')
            &&targets.length>=3&&targets.every(t=>{
              t.scrollIntoView({block:'center',behavior:'instant'});
              return reachable(t)&&reachable(add);
            });
          scrollTo({top:0,behavior:'instant'});
          return ok;
        });
        assert.equal(hit,true,'spending at '+width);
      }
      await p.setViewportSize({width:320,height:568});
      const enlarged=await p.evaluate(()=>{
        document.documentElement.style.fontSize='200%';
        const fits=s=>{
          const el=document.querySelector(s),range=document.createRange();
          // A wide system font can wrap the currency code. The number must
          // stay readable as a unit, even when the code has its own line.
          const text=el.firstChild;
          range.setStart(text,text.data.lastIndexOf(' ')+1);range.setEnd(text,text.length);
          return range.getClientRects().length===1&&el.scrollWidth<=el.clientWidth+1;
        };
        return fits('.spend-category-amount')&&fits('[data-converted-id]')&&fits('[data-all-days] strong');
      });
      assert.equal(enlarged,true,'enlarged values stay together');
      await loc('#spendSeeAll').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      await click('#spendSeeAll');await loc('#spendSearch').waitFor();
    },{seed:{...seed,expenses_spring:JSON.stringify([{id:'meal',cur:'AED',amt:1234567.89,cat:'food'}])},hash:'#/trip/spring/map/2',width:844,height:390});
    await scenario('converter groups both editable amounts without changing the conversion',async({p,loc,click})=>{
      const from=loc('#converterAmount'),to=loc('#converterResult');
      const key=key=>loc('[data-converter-key="'+key+'"]').tap();
      await key('clear');
      for(const digit of '100000000')await key(digit);
      assert.equal(await from.inputValue(),'100,000,000');
      assert.equal(await to.inputValue(),'273,396.59');
      assert.ok(await from.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await key('.');await key('5');await key('0');
      assert.equal(await from.inputValue(),'100,000,000.50');
      await p.evaluate(()=>{document.documentElement.style.fontSize='150%';});
      for(const field of [from,to]){
        assert.ok(await field.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'grouped amount fits with enlarged text');
      }
      await p.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
      await key('backspace');await key('backspace');
      assert.equal(await from.inputValue(),'100,000,000.');
      await key('backspace');await key('backspace');
      assert.equal(await from.inputValue(),'10,000,000');
      await click('[data-tab="trip"]');await click('[data-tab="convert"]');
      assert.equal(await from.inputValue(),'10,000,000');
      await from.fill('001234');
      assert.equal(await from.inputValue(),'1,234');
      await from.selectText();
      await p.keyboard.insertText('1,234.50');
      assert.equal(await from.inputValue(),'1,234.50');
      assert.equal(await to.inputValue(),'3.38');
      for(const code of ['CHF','KRW']){
        await click('#converterFrom');
        const drawer=p.getByRole('dialog',{name:'From currency'});
        await drawer.getByRole('button',{name:code,exact:true}).tap();
        await drawer.waitFor({state:'detached'});
        assert.equal(await from.inputValue(),'1,234.50');
        assert.equal(await to.inputValue(),code==='CHF'?'5,555.25':'3.38');
      }
      await from.fill('');await from.pressSequentially('12345.60');
      assert.equal(await from.inputValue(),'12,345.60');
      await from.evaluate(el=>el.setSelectionRange(3,3));
      await from.press('Backspace');
      assert.equal(await from.inputValue(),'1,345.60');
      await from.press('9');
      assert.equal(await from.inputValue(),'19,345.60');
      await from.evaluate(el=>el.setSelectionRange(2,2));
      await from.press('Delete');
      assert.equal(await from.inputValue(),'1,945.60');
      await to.fill('273396.59');
      assert.equal(await to.inputValue(),'273,396.59');
      assert.equal(await from.inputValue(),'100,000,000');
      await key('clear');await key('1');await key('0');await key('0');await key('0');
      assert.equal(await to.inputValue(),'1,000');
      await key('backspace');
      assert.equal(await to.inputValue(),'100');
      assert.ok(await loc('#converterError').isHidden());
    },{width:320,height:568,seed:{...seed,conv_from_spring:'KRW',conv_to_spring:'AED',
      fx_cache:JSON.stringify({at:Date.now(),rates:{CHF:1,AED:4.5,KRW:4.5*100000000/273396.59}})},hash:'#/trip/spring/currency'});
    let rateCalls=0;
    await scenario('fresh rate reuse, saved status offline and reconnect without losing input',async({p,loc,click,context})=>{
      for(let i=0;i<3;i++){await click('[data-tab="spend"]');await click('[data-tab="convert"]');await loc('#converterRate').filter({hasText:'Live rate'}).waitFor();}
      assert.equal(rateCalls,1);
      await loc('#converterAmount').fill('25');await context.setOffline(true);
      await loc('#converterRate').filter({hasText:'Saved rate'}).waitFor();
      await context.setOffline(false);
      await loc('#converterRate').filter({hasText:'Live rate'}).waitFor();
      await p.waitForFunction(()=>!__app.fx._refreshing);
      assert.equal(await loc('#converterAmount').inputValue(),'25');assert.equal(rateCalls,2);
    },{seed:{trips_v1:JSON.stringify({spring:{...sample,baseCurrency:'JPY'}})},hash,
      route:r=>{
        if(!r.request().url().startsWith('https://open.er-api.com/'))return r.abort();
        rateCalls++;
        return r.fulfill({headers:{'access-control-allow-origin':'*'},json:{rates:{AED:4,JPY:160},time_last_update_unix:Math.floor(Date.now()/1000)}});
      }});
    await scenario('checklist windows merge changes and reject a moved day',async({p,context,click,saved,loc})=>{
      const other=await context.newPage();await other.goto(p.url());
      await click('#dayTools');await other.locator('#dayTools').click();
      const current=(page,indices)=>page.waitForFunction(indices=>
        JSON.stringify([...document.querySelectorAll('[data-check]:checked')].map(x=>Number(x.dataset.check)))===JSON.stringify(indices),indices);
      await Promise.all([loc('[data-check="0"]').click(),other.locator('[data-check="1"]').click()]);
      await Promise.all([current(p,[0,1]),current(other,[0,1])]);
      assert.deepEqual(await saved('chk_spring_0'),[0,1]);
      await loc('[data-check="0"]').uncheck();await current(other,[1]);
      await click('#closeDayInfo');await click('#tripMenuTrigger');await click('#tmJson');
      const next=JSON.parse(await loc('#jeText').inputValue());
      next.days[0].checklist.reverse();next.days.reverse();
      await loc('#jeText').fill(JSON.stringify(next));await click('#jeSave');
      await other.waitForFunction(()=>document.querySelector('[data-check]')?.disabled);
      assert.equal(await saved('chk_spring_0'),null);assert.deepEqual(await saved('chk_spring_2'),[0]);
      await p.reload();await click('[data-day="2"]');await click('#dayTools');await current(p,[0]);
    },{seed,hash});
    await scenario('duplicate stop repair, durable visits and a single-key write',async({p,click,loc,saved,importFile})=>{
      const trip=structuredClone(sample);
      trip.days.forEach(day=>day.timeline.forEach(stop=>stop._visitId='copied'));
      await importFile(trip);
      const ids=(await saved('trips_v1')).spring.days.flatMap(day=>day.timeline.map(s=>s._visitId));
      assert.equal(new Set(ids).size,6);
      await p.evaluate(()=>{
        const set=Storage.prototype.setItem;window.tripWrites=0;
        Storage.prototype.setItem=function(key,...args){if(key==='trips_v1')window.tripWrites++;return set.call(this,key,...args);};
      });
      await click('[data-visit="0"]');await loc('[data-visit="0"][aria-pressed="true"]').waitFor();
      assert.equal(await loc('[data-visit="1"]').getAttribute('aria-pressed'),'false');
      assert.equal(await p.evaluate(()=>window.tripWrites),0);
      await click('#editItinerary');await loc('#addItineraryStop').waitFor();await p.reload();
      await loc('[data-visit="0"][aria-pressed="true"]').waitFor();
      assert.equal(await loc('[data-visit="1"]').getAttribute('aria-pressed'),'false');
      await click('#tripMenuTrigger');await click('#tmJson');
      const draft=JSON.parse(await loc('#jeText').inputValue());
      draft.days[0].timeline.unshift({...draft.days[0].timeline[0],label:'Copy above original'});
      await loc('#jeText').fill(JSON.stringify(draft));await click('#jeSave');
      await loc('#jeSave').waitFor({state:'detached'});
      await loc('[data-visit="1"][aria-pressed="true"]').waitFor();
      await p.reload();await loc('[data-visit="0"][aria-pressed="false"]').waitFor();
      assert.equal((await saved('trips_v1')).spring.days[0].timeline[1]._visitId,'copied');
    });
    await scenario('undated notes and deliberately adding a date',async({loc,click,saved})=>{
      await click('[data-all-days]');await click('[data-expense-id="pending"]');
      assert.equal(await loc('#exDate').inputValue(),'');
      await loc('#exNote').fill('Updated');await click('#exSave');await loc('#exSave').waitFor({state:'detached'});
      assert.equal((await saved('expenses_spring'))[0].date,undefined);
      await click('[data-expense-id="pending"]');await loc('#exDate').fill('2027-04-06');await click('#exSave');
      await loc('#exSave').waitFor({state:'detached'});
      const rows=await saved('expenses_spring');assert.equal(rows.length,1);assert.equal(rows[0].date,'2027-04-06');
    },{seed:{...seed,expenses_spring:JSON.stringify([{id:'pending',amt:12,cur:'AED',cat:'food'}])},hash:'#/trip/spring/spend'});
    await scenario('restore resets the active search and filters before rendering',async({p,click,loc})=>{
      for(const id of ['spring','another']){
        await click('[data-all-days]');await click('#spendSeeAll');
        await click('#spendCategoryFilter');await click('[data-spend-choice]:not([data-spend-choice="all"])');
        await loc('#spendSearch').fill('no match');
        await loc('#spendResultCount').filter({hasText:'0 expenses'}).waitFor();
        await click('[data-tab="trip"]');await click('#tripSwitch');
        await click('#libraryImport');await click('#restoreBackup');
        const storage={trips_v1:JSON.stringify({[id]:{...sample,id}}),last_route:'/trip/'+id+'/spend',
          ['expenses_'+id]:JSON.stringify([{id:'saved-'+id,amt:70,cur:'AED',cat:'transport',date:'2027-04-05',note:'Airport'}])};
        await loc('#restoreFile').setInputFiles({name:'restore.json',mimeType:'application/json',
          buffer:Buffer.from(JSON.stringify({format:'travel-itinerary-backup',version:1,storage}))});
        await click('#restoreGo');await loc('#restoreGo').waitFor({state:'detached'});
        const receipt=loc('[data-expense-id="saved-'+id+'"]');
        await receipt.waitFor();assert.match(await receipt.innerText(),/Airport/);
        await p.reload();await receipt.waitFor();assert.equal(await receipt.count(),1);
      }
    },{seed:{...seed,expenses_spring:JSON.stringify([{id:'old',amt:12,cur:'AED',cat:'food'}])},hash:'#/trip/spring/spend'});
    const inject=context=>context.addInitScript(()=>{
      const open=indexedDB.open.bind(indexedDB),transaction=IDBDatabase.prototype.transaction;
      indexedDB.open=function(name,...args){
        if(name==='travel-itinerary-write-lock'){
          if(window.fault==='open')throw Error('Storage unavailable');
          if(window.fault==='blocked'){
            const req={};queueMicrotask(()=>req.onblocked());return req;
          }
        }
        return open(name,...args);
      };
      IDBDatabase.prototype.transaction=function(...args){
        const tx=transaction.apply(this,args);
        if(this.name==='travel-itinerary-write-lock'&&window.fault==='abort')queueMicrotask(()=>tx.abort());
        return tx;
      };
    });
    await scenario('open, blocked and aborted storage errors preserve drafts for retry',async({p,loc,click,saved})=>{
      const set=fault=>p.evaluate(value=>window.fault=value,fault);
      await set('open');await click('#tripMenuTrigger');await click('#tmEdit');
      await loc('#tfName').fill('Retry trip');await click('#tfSave');
      await loc('.trip-detail-error').waitFor();assert.match(await loc('.trip-detail-error').innerText(),/unavailable/);
      assert.equal((await saved('trips_v1')).spring.name,'Spring');
      await set('blocked');await click('#tfSave');await loc('.trip-detail-error').filter({hasText:'Close other'}).waitFor();
      await set(null);await click('#tfSave');await loc('#tfSave').waitFor({state:'detached'});
      assert.equal((await saved('trips_v1')).spring.name,'Retry trip');
      await set('abort');await click('[data-visit="0"]');await loc('.toast').filter({hasText:/try again/i}).waitFor();
      assert.equal(await saved('visited_spring'),null);
      await set(null);await click('[data-visit="0"]');await loc('[data-visit="0"][aria-pressed="true"]').waitFor();
      await click('[data-tab="spend"]');await click('#spendFloatingAdd');await loc('#exAmt').fill('90');
      await set('abort');await click('#exSave');await loc('#exError').waitFor();
      assert.equal(await loc('#exAmt').inputValue(),'90');assert.equal(await saved('expenses_spring'),null);
      await set(null);await click('#exSave');await loc('#exSave').waitFor({state:'detached'});
      assert.equal((await saved('expenses_spring')).length,1);
    },{seed,hash,init:inject});
    await scenario('import, maps, sharing and cold library recovery',async({p,loc,click,saved,importFile})=>{
      await importFile({...sample,dayCount:3,start:'user field',dayDate:'user field'});
      assert.match(await loc('[data-stop-title="0"]').getAttribute('href'),/Tokyo\+National\+Museum/);
      await click('#dayTools');await click('#shareDay');
      assert.equal(await loc('.day-share-preview a').count(),0);
      await p.goto(base+'#/trips');await p.reload();await loc('#backupAll').waitFor();
      assert.equal(await loc('.library-trip').count(),2);
      assert.equal((await saved('trips_v1')).spring.dayCount,3);
    },{seed:{trips_v1:JSON.stringify({other:{...sample,id:'other',name:'Another trip'}})}});
    await scenario('date edits, monetary input and confirmation before trimming',async({p,loc,click,saved})=>{
      await click('#libraryNew');await loc('#tfName').fill('City break');
      await loc('#tfStart').fill(sample.startDate);await loc('#tfEnd').fill(sample.endDate);
      await loc('#tfBudget').fill('12,50');await click('#tfSave');await loc('#dayTools').waitFor();
      assert.equal((await saved('trips_v1'))['city-break'].budget,12.5);
      await click('#tripMenuTrigger');await click('#tmEdit');
      await loc('#tfStart').fill('2027-05-10');await loc('#tfEnd').fill('2027-05-14');
      await click('#tfSave');await loc('#tfSave').waitFor({state:'detached'});
      assert.equal(await loc('[data-day]').count(),5);
      assert.match(await loc('#dayTools').getAttribute('aria-label'),/May 10/);
      await click('[data-tab="spend"]');await click('#spendFloatingAdd');
      assert.equal(await loc('#exDate').inputValue(),'2027-05-10');
      await loc('#exAmt').fill('12,50');await click('#exSave');await loc('#exSave').waitFor({state:'detached'});
      assert.equal((await saved('expenses_city-break'))[0].amt,12.5);
      await click('[data-tab="trip"]');await click('#tripMenuTrigger');await click('#tmEdit');
      await loc('#tfEnd').fill('2027-05-11');await click('#tfSave');
      await loc('.trip-detail-error').waitFor();
      assert.equal((await saved('trips_v1'))['city-break'].days.length,5);
      await loc('#tfTrim').check();await click('#tfSave');await loc('#tfSave').waitFor({state:'detached'});
      assert.equal((await saved('trips_v1'))['city-break'].days.length,2);
      assert.equal((await saved('expenses_city-break'))[0].date,'2027-05-10');
    });
    await scenario('custom dates are selectable before leaving the end date field',async({p,loc,click,saved})=>{
      await click('#tripMenuTrigger');await click('#tmEdit');
      await loc('#tfStart').fill('2027-05-10');await loc('#tfEnd').fill('2027-05-14');
      await loc('#tfKeepDates').waitFor();
      await loc('#tfKeepDates').check();await click('#tfSave');await loc('#tfSave').waitFor({state:'detached'});
      assert.deepEqual((await saved('trips_v1')).spring.days.map(d=>d.date),['2027-04-05','2027-04-10','2027-04-15']);
      await click('#dayTools');await click('#shareDay');
      assert.match(await loc('.day-share-preview').innerText(),/2027-04-10/);
      await click('#dayShareClose');await loc('#dayShareClose').waitFor({state:'detached'});
      if(await loc('#closeDayInfo').count())await click('#closeDayInfo');
      await click('[data-tab=map]');
      assert.match(await loc('[data-day][aria-current=date]').getAttribute('aria-label'),/April 10/);
      await click('[data-tab=spend]');await click('#spendFloatingAdd');
      assert.equal(await loc('#exDate').inputValue(),'2027-04-10');
      assert.equal((await saved('expenses_spring'))[0].date,'2027-04-06');
    },{hash:'#/trip/spring/day/2',seed:{
      trips_v1:JSON.stringify({spring:{...sample,endDate:'2027-04-15',
        days:sample.days.map((d,i)=>({...d,date:['2027-04-05','2027-04-10','2027-04-15'][i]}))}}),
      expenses_spring:JSON.stringify([{id:'old',amt:90,date:'2027-04-06',cur:'AED'}])
    }});
    await scenario('unknown conversion stays unknown in report',async({loc,click,importFile})=>{
      await importFile(sample);await click('[data-tab="spend"]');await click('#spendFloatingAdd');
      await loc('#exAmt').fill('100');await click('#exSave');await click('[data-all-days]');await click('#spendPDF');
      assert.equal(await loc('.pdf-doc .tot').innerText(),'—');
      const report=await loc('.pdf-doc').innerText();
      assert.match(report,/Known total/);assert.match(report,/MAD 100\.00/);assert.doesNotMatch(report,/AED 0|remaining/);
    });
  }finally{await browser.close();}
}
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    for(const engine of (process.env.SMOKE_ENGINES||'chromium,webkit').split(',')){
      await run(engine,'http://127.0.0.1:'+server.address().port+prefix);
    }
  }finally{server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
