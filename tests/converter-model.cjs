const {fixtureSource}=require('./helpers/source.cjs');
'use strict';
// Calculator behavior with synthetic rates and isolated storage; no network.
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const memory = new Map();
let failKey = null;
const listeners = new Map();
const context = {
  console, Date, Map, Set, Number, String, JSON, Math, Promise, Intl,
  document:{}, navigator:{onLine:true},
  window:{addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name);}},
  localStorage:{get length(){return memory.size;},key:i=>[...memory.keys()][i],getItem:k=>memory.get(k)||null,setItem:(k,v)=>{if(k===failKey){failKey=null;throw Error('quota');}memory.set(k,String(v));},removeItem:k=>memory.delete(k)},
  fetch:async()=>{throw Error('No network in converter model tests');},
  cIcon:()=>'<svg></svg>', tripPath:(id,tail)=>'/trip/'+encodeURIComponent(id)+'/'+tail,
  setTimeout, clearTimeout
};
vm.createContext(context);
for (const file of ['legacy.js','data.js','spending-model.js','spending.js','currency-converter.js']) vm.runInContext(fixtureSource(file),context);
const run = code => vm.runInContext(code, context);
run(`
const converterTrip={id:'fictional',baseCurrency:'CHF',homeCurrency:'AED',days:[]};
const converterApp={store:{get:id=>id==='fictional'?converterTrip:null},router:{current:null,go(path){this.path=path;}},currencyOptions:App.prototype.currencyOptions,notFound:()=>'<p>Not found</p>',fx:new FX()};
converterApp.fx.rates={CHF:1,EUR:.9,AED:4,ZZZ:undefined};
converterApp.fx.rateSources={CHF:'live',EUR:'live',AED:'live'};
const testConverter=new CompactConverterView(converterApp,{id:'fictional'});
let converterToasts=[];toast=message=>converterToasts.push(message);
`);
let passed = 0;
function test(name, fn) { fn(); passed++; console.log('PASS '+name); }
(async()=>{
  test('defaults use trip currency to AED with companion tab semantics',()=>assert.deepEqual(JSON.parse(run("JSON.stringify([testConverter.from,testConverter.to,testConverter.tab,testConverter.companion,testConverter.showBack])")),['CHF','AED','convert',true,false]));
  test('CHF and EUR use the existing pivot rate table',()=>{assert.equal(run("ConverterModel.calculate(converterApp,'10','CHF','AED').result"),40);assert.equal(run("ConverterModel.calculate(converterApp,'9','EUR','AED').result"),40);});
  test('decimal point and comma produce the same amount',()=>{assert.equal(run("ConverterModel.calculate(converterApp,'1.25','CHF','AED').result"),5);assert.equal(run("ConverterModel.calculate(converterApp,'1,25','CHF','AED').result"),5);});
  test('zero, same currency and empty entry remain distinct',()=>{assert.equal(run("ConverterModel.calculate(converterApp,'0','CHF','AED').result"),0);assert.equal(run("ConverterModel.calculate(converterApp,'2.5','ZZZ','ZZZ').result"),2.5);assert.equal(run("ConverterModel.calculate(converterApp,'','CHF','AED').result"),null);assert.equal(run("ConverterModel.amount('').valid"),true);});
  test('partial and invalid amounts are not silently parsed',()=>{for(const text of ['1,2.3','12x','Infinity','-2','1e4'])assert.equal(run(`ConverterModel.amount(${JSON.stringify(text)}).valid`),false);assert.equal(run("ConverterModel.amount('.').valid"),false);assert.equal(run("ConverterModel.amount('12.').value"),12);});
  test('missing conversion is explicit instead of zero',()=>{assert.equal(run("ConverterModel.calculate(converterApp,'9','ZZZ','AED').result"),null);assert.equal(run("ConverterModel.rate(converterApp,'ZZZ','AED',false)"),'No rate available for ZZZ → AED.');});
  test('live and offline saved estimates are distinguished',()=>{assert.match(run("ConverterModel.rate(converterApp,'CHF','AED',true)"),/Live rate estimate$/);assert.match(run("ConverterModel.rate(converterApp,'CHF','AED',false)"),/Saved rate estimate$/);});
  test('saved and fallback provenance override live state',()=>{run("converterApp.fx.rateSources.EUR='saved'");assert.match(run("ConverterModel.rate(converterApp,'EUR','AED',true)"),/Saved rate estimate$/);run("converterApp.fx.rateSources.AED='fallback'");assert.match(run("ConverterModel.rate(converterApp,'EUR','AED',true)"),/Estimated rate$/);run("converterApp.fx.rateSources.EUR='live';converterApp.fx.rateSources.AED='live'");});
  test('remembered unknown currency survives both native pickers',()=>{memory.set('conv_from_fictional','ZZZ');memory.set('conv_to_fictional','EUR');const html=run("new CompactConverterView(converterApp,{id:'fictional'}).render()");assert.equal((html.match(/value="ZZZ"/g)||[]).length,2);assert.match(html,/aria-label="From currency"/);assert.match(html,/aria-label="To currency"/);});
  test('restored pair is read fresh while entered amount survives tab visits',()=>{run("testConverter.state.amount='123,45'");assert.equal(run("new CompactConverterView(converterApp,{id:'fictional'}).state.amount"),'123,45');assert.equal(run("new CompactConverterView(converterApp,{id:'fictional'}).from"),'ZZZ');});
  test('reference converter has two selectors, one result and a phone-order bare keypad',()=>{
    const html=run('testConverter.render()');
    assert.equal((html.match(/inputmode="none"/g)||[]).length,2);assert.doesNotMatch(html,/aria-label="Swap currencies"/);
    assert.match(html,/aria-live="polite"/);assert.match(html,/data-currency-name>Swiss franc/);
    assert.equal((html.match(/id="converterResult"/g)||[]).length,1);
    assert.deepEqual([...html.matchAll(/data-converter-key="([^"]+)"/g)].map(match=>match[1]),['clear','1','2','3','4','5','6','7','8','9','.','0','backspace']);
    assert.doesNotMatch(html,/converterClose|autofocus|converterEquation|data-converter-amount/);
  });
  test('keypad decimal and backspace preserve a single decimal separator',()=>{assert.equal(run("ConverterModel.key('', '.')"),'0.');assert.equal(run("ConverterModel.key('1,25','.')"),'1,25');assert.equal(run("ConverterModel.key('1.25','backspace')"),'1.2');assert.equal(run("ConverterModel.key('0','7')"),'7');assert.equal(run("ConverterModel.key('100','clear')"),'');assert.equal(run("ConverterModel.key('12','3')"),'123');});
  test('fetched timestamp is labelled retrieval time and invalid times are omitted',()=>{run("converterApp.fx.fetchedAt=Date.UTC(2026,0,2,10,30)");assert.match(run('ConverterModel.fetchedAt(converterApp)'),/^Table fetched /);run("converterApp.fx.fetchedAt='unknown'");assert.equal(run('ConverterModel.fetchedAt(converterApp)'),'');run('converterApp.fx.fetchedAt=Date.now()+86400000');assert.equal(run('ConverterModel.fetchedAt(converterApp)'),'');run('converterApp.fx.fetchedAt=null');});
  test('fallback and missing pairs do not borrow a live table retrieval timestamp',()=>{run('converterApp.fx.fetchedAt=Date.UTC(2026,0,2)');run("converterApp.fx.rateSources.EUR='fallback'");assert.equal(run("ConverterModel.fetchedAt(converterApp,'EUR','AED')"),'');assert.equal(run("ConverterModel.fetchedAt(converterApp,'ZZZ','AED')"),'');run("converterApp.fx.rateSources.EUR='live';converterApp.fx.fetchedAt=null");});
  test('currency choices store only converter preferences without expense writes',()=>{memory.set('expenses_fictional','[{"amt":9,"cur":"CHF"}]');run("testConverter.fromEl={value:'CHF'};testConverter.toEl={value:'AED'};testConverter.choose('AED','CHF')");assert.equal(memory.get('conv_from_fictional'),'AED');assert.equal(memory.get('conv_to_fictional'),'CHF');assert.equal(memory.get('expenses_fictional'),'[{"amt":9,"cur":"CHF"}]');});
  test('failed preference write rolls back both pickers and storage',()=>{failKey='conv_to_fictional';run("testConverter.choose('EUR','AED')");assert.equal(memory.get('conv_from_fictional'),'AED');assert.equal(memory.get('conv_to_fictional'),'CHF');assert.equal(run('testConverter.fromEl.value'),'AED');assert.equal(run('testConverter.toEl.value'),'CHF');assert.equal(run('converterToasts.length'),1);});
  test('legacy entry routes to the canonical converter without writing expenses',()=>{run("App.prototype.openCurrencyConverter.call(converterApp,converterTrip,'AED')");assert.equal(run('converterApp.router.path'),'/trip/fictional/currency');assert.equal(memory.get('expenses_fictional'),'[{"amt":9,"cur":"CHF"}]');});
  test('unknown trip renders the normal not-found state',()=>assert.equal(run("new CompactConverterView(converterApp,{id:'absent'}).render()"),'<p>Not found</p>'));
  run("let refreshCount=0;let releaseRefresh;converterApp.fx.refresh=()=>{refreshCount++;return new Promise(resolve=>releaseRefresh=resolve);};testConverter._mounted=true;testConverter.el={isConnected:true,querySelector:()=>{throw Error('stale DOM touched');}};converterApp.router.current=testConverter;navigator.onLine=false;testConverter.refreshRates();");
  test('offline entry does not attempt a rate request',()=>assert.equal(run('refreshCount'),0));
  run("navigator.onLine=true;testConverter.refreshRates();testConverter.refreshRates();testConverter.unmount();releaseRefresh(true);");
  await new Promise(resolve=>setTimeout(resolve,0));
  test('rate refresh is deduplicated and never updates an unmounted view',()=>{assert.equal(run('refreshCount'),1);assert.equal(run('testConverter._refreshing'),false);});
  run("const rateProbe=new FX();rateProbe.rates={CHF:1,AED:4};rateProbe.rateSources={CHF:'live',AED:'live'};rateProbe.live=true;rateProbe.status='live';rateProbe.fetchedAt=1234;fetch=async()=>{throw Error('offline transport')};");
  await run('rateProbe.refresh()');
  test('failed refresh preserves exact rates and original retrieval time, marking them saved',()=>{assert.equal(run('rateProbe.rates.AED'),4);assert.equal(run('rateProbe.fetchedAt'),1234);assert.equal(run('rateProbe.rateSources.AED'),'saved');assert.equal(run('rateProbe.live'),false);});
  run("fetch=async()=>({ok:true,headers:{get:()=> 'saved'},json:async()=>({rates:{CHF:1,AED:999}})});");
  await run('rateProbe.refresh()');
  test('service-worker cached response cannot overwrite newer rates or appear freshly live',()=>{assert.equal(run('rateProbe.rates.AED'),4);assert.equal(run('rateProbe.fetchedAt'),1234);assert.equal(run('rateProbe.status'),'saved');});
  run("fetch=async()=>({ok:true,headers:{get:()=>null},json:async()=>({time_last_update_unix:Math.floor(Date.now()/1000),rates:{CHF:1,AED:5}})});");
  await run('rateProbe.refresh()');
  test('successful existing-provider response replaces rates and records live provenance',()=>{assert.equal(run('rateProbe.rates.AED'),5);assert.equal(run('rateProbe.status'),'live');assert.equal(run('rateProbe.rateSources.AED'),'live');assert(run('rateProbe.fetchedAt')>1234);});
  console.log(`${passed} converter checks passed.`);
})().catch(error=>{console.error(error);process.exitCode=1;});
