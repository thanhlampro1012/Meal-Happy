import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const html=readFileSync('docs/index.html','utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(script);
const end=script.lastIndexOf('fetch("./catalog.json").then(');
assert.ok(end>0);
const code=script.slice(0,end),places=JSON.parse(readFileSync('docs/catalog.json','utf8')).places;

function app(){
 const dom=new Map(),events=new Map(),timers=[],memory=new Map();
 let lastBlob=null,lastFilename='',reduced=false;
 const element=key=>{
  if(!dom.has(key))dom.set(key,{innerHTML:'',textContent:'',style:{},value:'',scrollLeft:0,focus(){},setAttribute(){},contains(){return false},querySelector(){return null},isConnected:true,addEventListener(){},getClientRects(){return [1]},querySelectorAll(){return []},classList:{toggle(){}},click(){}});
  return dom.get(key);
 };
 const document={querySelector:element,activeElement:element('body'),documentElement:{classList:{toggle(){}},style:{}},querySelectorAll:()=>[],
  addEventListener:(kind,handler)=>{if(!events.has(kind))events.set(kind,[]);events.get(kind).push(handler)},
  createElement:()=>({click(){},set href(x){this.hrefValue=x},set download(x){lastFilename=x}})};
 const ctx=vm.createContext({console,document,window:{addEventListener(){}},navigator:{onLine:true},Date,Blob,TextEncoder,TextDecoder,btoa,atob,
  localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,String(v))},
  crypto:{getRandomValues:a=>{a[0]=1;return a},randomUUID:()=>String(Date.now())},
  URL:{createObjectURL:b=>{lastBlob=b;return 'blob:test'},revokeObjectURL(){}},
  setTimeout:(fn,ms)=>{timers.push({fn,ms});return timers.length},clearTimeout(){},
  matchMedia:()=>({matches:reduced,addEventListener(){}}),confirm:()=>true,__PLACES:places});
 vm.runInContext(code,ctx);
 vm.runInContext('catalog=__PLACES;',ctx);
 const run=x=>vm.runInContext(x,ctx);
 return {ctx,run,element,timers,places,events,blob:()=>lastBlob,filename:()=>lastFilename,
  reduced:x=>{reduced=x},
  click:x=>{const btn={id:'',dataset:{},disabled:false,closest(){return this},...x};for(const fn of events.get('click')||[])fn({target:btn})}
 };
}

test('five-district discovery has distinct dessert and drink cuisine filters',()=>{
 const a=app();
 a.run('data.customPlaces=[{id:"outside",name:"Outside",area:"Quận 7",kind:"food",dishes:[],tags:[],cuisineTags:["com"],budgetMin:1000,budgetMax:2000}]');
 assert.ok(!a.run('explore(false)').includes('Outside'));
 a.run('filters.kind="dessert"');const sweets=a.run('explore(false)');
 assert.ok(sweets.includes('data-cuisine="banh-flan"'));
 assert.ok(!sweets.includes('data-cuisine="com-tam"'));
 a.run('filters.kind="drinks"');const drinks=a.run('explore(false)');
 assert.ok(drinks.includes('data-cuisine="tra-sua"'));
 assert.ok(!drinks.includes('data-cuisine="banh-flan"'));
});

test('comparison shows selected venues and linked plan action',()=>{
 const a=app();a.run('compareIds.add(catalog[0].id);compareIds.add(catalog[1].id)');
 assert.ok(a.run('compareBar()').includes('2/3 quán'));
 a.run('comparison()');
 const m=a.element('#modalHost').innerHTML;
 assert.ok(m.includes(places[0].name));
 assert.ok(m.includes(places[1].name));
 assert.ok(m.includes('Tạo lịch hẹn'));
});

test('place menus pre-fill the favorite dish form',()=>{
 const a=app();
 a.run('favoriteForm(null,{title:"Bánh flan",placeId:catalog[0].id,category:"Tráng miệng"})');
 const m=a.element('#modalHost').innerHTML;
 assert.ok(m.includes('value="Bánh flan"'));
 assert.ok(m.includes('selected'));
});

test('wheel remains safe on tab switch before spin completes',()=>{
 const a=app();a.run('data.favorites=[{id:"a",title:"Phở",enabled:true},{id:"b",title:"Chè",enabled:true}];tab="wheel"');
 const board=a.run('wheel()');
 assert.equal(board.match(/<path d="M200 200/g).length,2);
 assert.ok(board.includes('Phở')&&board.includes('Chè'));
 assert.equal(a.run('randomIndex(2)'),1);
 a.reduced(false);a.click({id:'spin'});
 a.run('tab="favorites"');
 const finish=a.timers.find(t=>t.ms>2000);
 assert.ok(finish);finish.fn();
 assert.equal(a.run('isSpinning'),false);
 assert.equal(a.run('data.lastWinner'),'b');
});

test('photo thumbnail and backup include locally provided image',async()=>{
 const a=app();
 a.run('personalPhotos[catalog[0].id]="data:image/jpeg;base64,AAAA"');
 assert.ok(a.run('placeCard(catalog[0])').includes('Ảnh bạn thêm'));
 a.run('exportBackup()');
 const backup=JSON.parse(await a.blob().text());
 assert.equal(backup.images[places[0].id],'data:image/jpeg;base64,AAAA');
 assert.match(a.filename(),/^happy-meal-backup-/);
});

test('older backups without photos continue to load',async()=>{
 const a=app();
 const book={customPlaces:[],saved:['saved-1'],favorites:[],plans:[],notes:{},theme:'dark'};
 const backup=JSON.stringify({schema:'meal-happy-pages-v1',data:book});
 a.ctx.__FILE={size:backup.length,text:()=>Promise.resolve(backup)};
 a.run('importBackup(__FILE)');
 await new Promise(resolve=>setImmediate(resolve));
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(a.run('data.saved[0]'),'saved-1');
});

test('unsafe imported venue links cannot be used as script URLs',()=>{
 const a=app();
 a.run('data.customPlaces=[{id:"unsafe",name:"Tự thêm",address:"1 Đường Test",area:"Quận 1",kind:"food",dishes:[],tags:[],cuisineTags:["com"],mapUrl:"javascript:alert(1)",sources:[{url:"javascript:alert(2)",label:"bad"}],budgetMin:1,budgetMax:2}]');
 const safe=a.run('mapUrl(data.customPlaces[0])');
 assert.ok(safe.startsWith('https://www.google.com/maps/search/'));
 assert.ok(!a.run('placeCard(data.customPlaces[0])').includes('href="javascript:'));
 a.run('detail("unsafe")');
 assert.ok(!a.element('#modalHost').innerHTML.includes('href="javascript:'));
});

test('backup refuses malformed nested data before it can replace the notebook',async()=>{
 const a=app();
 a.run("data.saved=['keep-me']");
 const invalid={...a.run('empty()'),customPlaces:[{id:'p',name:'Quán',address:'1',dishes:[],cuisineTags:[],sources:'invalid'}]};
 const input=JSON.stringify({schema:'meal-happy-pages-v1',data:invalid});
 a.ctx.file={text:async()=>input};
 await a.run('importBackup(file)');
 assert.equal(a.run('data.saved[0]'),'keep-me');
 assert.match(a.element('#toastHost').innerHTML,/không phải bản sao/);
});

test('failed local write preserves the notebook and stops remote acknowledgement',()=>{
 const a=app();a.run("data.saved=['original']");
 a.ctx.localStorage.setItem=()=>{throw Error('quota')};
 assert.equal(a.run('persist()'),false);
 assert.equal(a.element('#storageWarning').hidden,false);
 assert.throws(()=>a.run("window.HappyMealHost.applyRemote({...empty(),saved:['other']})"),/bộ nhớ/);
 assert.equal(a.run('data.saved[0]'),'original');
});

test('the wheel stops on the dish that was drawn, whichever way it is pushed',()=>{
 for(const push of [undefined,.4,2.6,-1.8])for(const pickIndex of [0,1,2,4]){
  const a=app();a.ctx.crypto.getRandomValues=x=>{x[0]=pickIndex;return x};
  a.run('data.favorites=["Phở","Chè","Ốc","Lẩu","Kem"].map((title,i)=>({id:"f"+i,title,enabled:true}));tab="wheel";spins=1234.5');
  a.run('spin('+push+')');
  const sector=360/5,angle=(360-a.run('spins')%360+360)%360;
  assert.equal(Math.floor(angle/sector),pickIndex,'push '+push);
  const edge=angle%sector;assert.ok(edge>5&&edge<sector-5,'never stops on a nail');
  a.timers.find(t=>t.ms>2000).fn();assert.equal(a.run('data.lastWinner'),'f'+pickIndex);
 }
});

test('a new visitor can spin before saving any favourite',()=>{
 const a=app();let n=0;a.ctx.crypto.getRandomValues=x=>{x[0]=n++;return x};
 const items=a.run('wheelItems()');
 assert.equal(items.length,10);
 assert.equal(new Set(items.map(x=>x.id)).size,10);
 for(const item of items)assert.ok(places.filter(p=>p.cuisineTags.includes(item.id)).length>=3,item.title);
});

test('two people only see the dishes both of them crave',()=>{
 const a=app();let n=0;a.ctx.crypto.getRandomValues=x=>{x[0]=n++;return x};a.reduced(true);
 a.run('tab="wheel";wheelView="duel";duelPage();duelStep("play")');
 const deck=a.run('duel.deck');
 deck.forEach((_,i)=>a.run('duelStep("'+(i<3?'yes':'no')+'")'));
 assert.equal(a.run('duel.stage'),'pass');
 assert.ok(!a.element('#app').innerHTML.includes(a.run('CUISINES[duel.deck[0]]')),'the first answers stay hidden');
 a.run('duelStep("play")');
 deck.forEach((_,i)=>a.run('duelStep("'+(i===2||i===5?'yes':'no')+'")'));
 const html=a.element('#app').innerHTML;
 assert.ok(html.includes('data-cuisine="'+deck[2]+'"'));
 assert.ok(!html.includes('data-cuisine="'+deck[0]+'"')&&!html.includes('data-cuisine="'+deck[5]+'"'));
});

test('an invitation link carries the whole plan and rejects tampering',()=>{
 const a=app();
 a.run('data.customPlaces=[{id:"local-1",name:"Bún riêu <cô Ba>",address:"12 Hẻm 3",area:"Quận 3",kind:"food",dishes:[],tags:[],cuisineTags:["bun"],budgetMin:30000,budgetMax:45000}]');
 a.run('__plan={id:"p",title:"Tối thứ Bảy",date:"2027-01-09",time:"18:00",people:2,stops:[{placeId:catalog[0].id,time:"18:00"},{placeId:"local-1",time:"19:15"}]}');
 const token=a.run('packInvite(__plan,"Mèo","Bữa nay tui bao")');
 assert.match(token,/^[\w-]+$/);assert.ok(token.length<900);
 const b=app(),got=b.run('openInvite("'+token+'")');
 assert.equal(got.from,'Mèo');assert.equal(got.words,'Bữa nay tui bao');
 assert.equal(got.plan.date,'2027-01-09');assert.equal(got.plan.stops.length,2);
 assert.equal(got.guests[0].name,'Bún riêu <cô Ba>');
 b.run('showInvite("'+token+'")');
 const sheet=b.element('#modalHost').innerHTML;
 assert.ok(sheet.includes('Bún riêu &lt;cô Ba&gt;')&&!sheet.includes('<cô Ba>'));
 assert.equal(b.run('openInvite("'+token.slice(0,-20)+'")'),null);
 assert.equal(b.run('openInvite("<script>")'),null);
 const forged=Buffer.from(JSON.stringify({t:'x',s:[['evil','18:00','A','B','Quận 1'],['local-x','99:99','Quán','Đường','Quận 9']]})).toString('base64url');
 assert.equal(b.run('openInvite("'+forged+'")'),null);
});

test('every shop sign fits: no line is wider than the board',()=>{
 const a=app();
 for(const p of places){
  const m=a.run('sign(catalog.find(p=>p.id==='+JSON.stringify(p.id)+'))').match(/--fs:([\d.]+)">(.*?)<\/span>/);
  assert.ok(m,p.name);assert.ok(Number(m[1])>=6,p.name+' too small: '+m[1]);
  for(const line of m[2].split('<br>'))assert.ok(line.replace(/&#?\w+;/g,'x').length*Number(m[1])*.4<92,p.name);
 }
});

test('place notes are written one by one, never from a template',()=>{
 const seen=places.map(p=>p.description).filter(Boolean);
 assert.ok(seen.length>50);assert.equal(new Set(seen.map(t=>t.split('. ')[0])).size,seen.length);
 assert.ok(seen.every(t=>t.length<=170&&!/hai bạn có thể|phù hợp tham khảo|lựa chọn/i.test(t)));
});
