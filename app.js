const $=i=>document.getElementById(i),sleep=t=>new Promise(r=>setTimeout(r,t));
const X0=15,Y0=6,ZT=1.5,FD=4000,FT=5000,FZ=2000,RX=120;
let port=null,zeroed=false,busy=false,stopping=false,page=0,L=null;
let q=[],fl=[],fin=null,total=0,acked=0,errs=0,boot=null,status=null;

/* ---------- хранилище: рисунки и почерки ---------- */
const DB={db:null,open(){return new Promise(r=>{try{const q=indexedDB.open('plotter',1);q.onupgradeneeded=()=>q.result.createObjectStore('kv');q.onsuccess=()=>{this.db=q.result;r()};q.onerror=()=>r()}catch(e){r()}})},
  get(k){return new Promise(r=>{if(!this.db)return r();const q=this.db.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>r(q.result);q.onerror=()=>r()})},
  set(k,v){if(!this.db)return;try{const t=this.db.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.onerror=t.onabort=()=>msg('Не хватает памяти телефона, последнее изменение не сохранилось.',1)}catch(e){log(String(e))}}};
let figs=[],hands=[],handId='';
const saveFigs=()=>DB.set('figs',figs),saveHands=()=>DB.set('hands',hands);

/* ---------- буквы ---------- */
const LOOK={};[...'aceopxyABCEHKMOPTXіІ'].forEach((l,i)=>{const c=[...'асеорхуАВСЕНКМОРТХiI'][i];LOOK[l]=c;LOOK[c]=l});
const hand=()=>hands.find(h=>h.id==handId);
function glyph(c,i){ // [ширина, штрихи]; i выбирает вариант, чтобы одинаковые буквы отличались
  const h=hand();if(h){const v=(h.g[c]?.length&&h.g[c])||(h.g[LOOK[c]]?.length&&h.g[LOOK[c]]);if(v)return v[(i*7+(i>>2))%v.length]}return FONT[c]||FONT[LOOK[c]]}
const ALT={'„':'"','“':'"','”':'"','’':"'",'‘':"'",'`':"'",'–':'-','−':'-','…':'...','\u00a0':' ','\t':'    '};
const norm=s=>[...s].map(c=>ALT[c]||c).join('');
function textAt(s,x,y,size,al){const k=size/7.5,sp=1.2*k;let w=0;const g=[...norm(s)].map((c,i)=>c==' '?null:glyph(c,i));for(const a of g)w+=(a?a[0]*k:3*k)+sp;w-=sp;
  if(al=='c')x-=w/2;if(al=='r')x-=w;const o=[];for(const a of g){if(!a){x+=3*k+sp;continue}for(const st of a[1])o.push(st.map((v,i)=>i%2?y-v*k:x+v*k));x+=a[0]*k+sp}return o}

/* ---------- раскладка ---------- */
const MARK=/\[рис\s*(\d+)\]/i,V=n=>+$(n).value;
function layout(){
  const k=V('size')/5,gap=V('gap'),top=V('top'),R=V('right'),B=V('bot'),sp=V('sp')*k,space=4*k,unk=new Set(),lost=new Set();
  const w=s=>{let x=0,i=0;for(const c of s){if(c==' ')x+=space;else{const g=glyph(c,i);if(g)x+=g[0]*k+sp;else unk.add(c)}i++}return x};
  const items=[];
  const para=par=>{let cur=(par.match(/^ */)||[''])[0],empty=true;
    for(let word of par.trim().split(/ +/)){
      if(!word)continue;
      if(!empty&&X0+w(cur+' '+word)>R){items.push(cur);cur='';empty=true}
      while(X0+w(cur+word)>R&&[...word].length>1){
        let a=[...word],n=a.length-1;while(n>1&&X0+w(cur+a.slice(0,n).join(''))>R)n--;
        items.push(cur+a.slice(0,n).join(''));cur='';word=a.slice(n).join('')}
      cur+=(empty?'':' ')+word;empty=false}
    items.push(cur)};
  for(const par of norm($('txt').value).split('\n')){
    const p=par.split(/(\[рис\s*\d+\])/i);if(p.length==1){para(par);continue}
    for(const s of p){const m=s.match(MARK);if(m){const f=figs.find(f=>f.id==+m[1]);if(f)items.push(f);else lost.add(m[1])}else if(s.trim())para(s.trim())}}
  while(items.length&&typeof items.at(-1)=='string'&&!items.at(-1).trim())items.pop();
  const cap=1.9*V('size'),first=Math.max(top+cap*.98,$('warm').checked?Y0+4+cap:0),pages=[[]];let y=first;
  const next=()=>{pages.push([]);y=first};
  for(const s of items){let p=pages.at(-1);
    if(typeof s!='string'){
      const t0=y-1.6*V('size'),room=B-(first-1.6*V('size'));let W=Math.min(s.mm,R-X0),H=W*s.h/s.w;
      if(H>room){W*=room/H;H=room}
      let t=t0;if(t+H>B+.01&&p.length){next();p=pages.at(-1);t=y-1.6*V('size')}
      const x=s.al=='l'?X0:s.al=='r'?R-W:X0+(R-X0-W)/2,m=W/s.w;
      for(const q of s.s){const a=[];for(let i=0;i<q.length;i+=2)a.push([x+q[i]*m,t+q[i+1]*m]);if(a.length>1)p.push(a)}
      y=first+Math.max(0,Math.ceil((t+H+2+1.6*V('size')-first)/gap-1e-6))*gap;continue}
    if(y+V('size')*.6>B&&p.length){if(!s.trim())continue;next();p=pages.at(-1)}
    let x=X0,i=0;
    for(const c of s){const n=i++;if(c==' '){x+=space;continue}const g=glyph(c,n);if(!g)continue;
      for(const st of g[1]){const a=[];for(let j=0;j<st.length;j+=2)a.push([Math.max(0,x+st[j]*k),y-st[j+1]*k]);p.push(a)}
      x+=g[0]*k+sp}
    y+=gap}
  if($('warm').checked)for(const p of pages)if(p.length)p.unshift([0,1,2,3,4,5,6,7].map(i=>[X0+i*1.5,Y0+(i%2?2:0)]));
  return{pages,unk,lost,bad:first+V('size')*.6>B,R,B}}
const f=n=>n.toFixed(2);
function gcode(strokes){
  const o=['G21','G90',`G1 Z0 F${FZ}`],z=+$('press').value;
  for(const s of strokes){
    o.push(`G1 X${f(Math.max(0,s[0][0]))} Y${f(Math.max(0,s[0][1]))} F${FT}`,`G1 Z${z} F${FZ}`);
    for(const[a,b]of s.slice(1))o.push(`G1 X${f(Math.max(0,a))} Y${f(Math.max(0,b))} F${FD}`);
    o.push(`G1 Z0 F${FZ}`)}
  o.push(`G1 X${X0} Y${Y0} F${FT}`);return o}
function secs(st){let t=0,p=[X0,Y0];for(const s of st){t+=Math.hypot(s[0][0]-p[0],s[0][1]-p[1])/83+.35;
  for(let i=1;i<s.length;i++)t+=Math.hypot(s[i][0]-s[i-1][0],s[i][1]-s[i-1][1])/50+.004;p=s[s.length-1]}return t}
function draw(){
  L=layout();page=Math.min(page,L.pages.length-1);
  for(const i of['press','size','sp','gap','top','right','bot'])$('o_'+i).textContent=$(i).value.replace('.',',');
  const c=$('cv').getContext('2d'),s=4;c.setTransform(1,0,0,1,0,0);c.fillStyle='#fff';c.fillRect(0,0,840,1188);
  c.strokeStyle='#e0a030';c.setLineDash([10,8]);c.lineWidth=2;c.strokeRect(X0*s,Y0*s,(L.R-X0)*s,(L.B-Y0)*s);c.setLineDash([]);
  c.strokeStyle='#1c3fae';c.lineWidth=2;c.lineJoin=c.lineCap='round';
  for(const p of L.pages[page]){c.beginPath();p.forEach(([a,b],i)=>i?c.lineTo(a*s,b*s):c.moveTo(a*s,b*s));c.stroke()}
  const n=L.pages.length,t=secs(L.pages[page]);
  $('info').textContent=L.bad?'Текст не помещается: подними начало текста или опусти нижнюю границу.':`Лист ${page+1} из ${n}. Примерно ${t<60?Math.ceil(t)+' с':Math.ceil(t/60)+' мин'}.`;
  $('pages').style.display=n>1?'':'none';
  $('unk').innerHTML='';if(L.unk.size){const e=document.createElement('p');e.style.color='var(--bad)';e.textContent='Не умею писать и пропущу: '+[...L.unk].join(' ');$('unk').append(e)}
  if(L.lost.size){const e=document.createElement('p');e.className='warn';e.textContent='Нет рисунка с номером: '+[...L.lost].join(', ');$('unk').append(e)}
  try{localStorage.plot=JSON.stringify(Object.fromEntries(['txt','press','size','sp','gap','top','right','bot','hand'].map(i=>[i,$(i).value])))}catch(e){}
  ui()}

/* ---------- связь ---------- */
function log(s){const l=$('log');l.textContent=(l.textContent+s+'\n').slice(-6000);l.scrollTop=1e6}
function msg(s,e){$('msg').textContent=s||'';$('msg').className=e?'e':'';if(s)scrollTo({top:0,behavior:'smooth'})}
const enc=new TextEncoder,dec=new TextDecoder;let buf='';
function feed(b){buf+=dec.decode(b);let i;while((i=buf.indexOf('\n'))>=0){const s=buf.slice(0,i).trim();buf=buf.slice(i+1);if(s)line(s)}}
function line(s){
  if(s[0]=='<'){if(status){status(s);status=null}return}
  if(!/^ok$/.test(s))log('← '+s);
  if(/Grbl \d/.test(s)){if(boot){boot();return}lost('Плата перезапустилась, ноль сбился. Отключи питание, поставь каретку в угол и начни с шага 1.');return}
  if(/^ALARM/.test(s)){lost('Плоттер остановился ('+s+'). Отключи питание и начни с шага 1.');return}
  if(/^ok$/.test(s)||/^error/.test(s)){if(!fl.length)return;const a=fl.shift();acked++;if(s!='ok'){errs++;log('   ошибка в: '+a.t)}
    $('pr').value=total?acked/total:0;pump()}}
function lost(m){const was=zeroed||busy;zeroed=false;q=[];fl=[];if(fin){const r=fin;fin=null;r(false)}if(was)msg(m,1);ui()}
let chain=Promise.resolve();
function raw(b){chain=chain.then(()=>port&&port.write(b)).catch(e=>gone(e));return chain}
function pump(){
  if(stopping&&q.length&&q[0].safe){q=[];}
  while(q.length){
    if(stopping&&q[0].safe){q=[];break}
    const n=fl.reduce((s,a)=>s+a.t.length+1,0);if(n+q[0].t.length+1>RX)break;
    const a=q.shift();fl.push(a);raw(enc.encode(a.t+'\n'))}
  if(!q.length&&!fl.length&&fin){const r=fin;fin=null;r(true)}}
function send(lines){return new Promise(r=>{total=lines.length;acked=errs=0;$('pr').value=0;
  q=lines.map((t,i)=>({t,safe:/^G1 X/.test(t)&&i>0&&/^G1 Z0/.test(lines[i-1])}));fin=r;pump()})}
async function idle(){for(let i=0;i<1200&&port;i++){
  const s=await new Promise(r=>{status=r;raw(enc.encode('?'));setTimeout(()=>r(''),700)});if(/^<Idle/.test(s))return true;await sleep(150)}return false}
async function job(lines){if(busy||!port)return false;busy=true;stopping=false;ui();let lock;
  try{lock=await navigator.wakeLock?.request('screen')}catch(e){}
  let ok=await send(lines);if(ok)ok=await idle();
  const st=stopping;stopping=false;
  if(ok&&st){await send(['G90',`G1 Z0 F${FZ}`,`G1 X${X0} Y${Y0} F${FT}`]);await idle()}
  busy=false;try{lock?.release()}catch(e){}ui();return ok&&!st}
function gone(e){if(!port)return;log('связь потеряна '+(e?.message||''));port=null;lost('Кабель отключился. Проверь его, поставь каретку в угол и начни с шага 1.');busy=false;ui()}

/* CH340 через WebUSB (Android) */
async function openUSB(){
  const d=await navigator.usb.requestDevice({filters:[{vendorId:0x1a86}]});
  await d.open();if(!d.configuration)await d.selectConfiguration(1);await d.claimInterface(0);
  const ep=d.configuration.interfaces[0].alternate.endpoints,I=ep.find(e=>e.direction=='in'&&e.type=='bulk'),Oe=ep.find(e=>e.direction=='out'&&e.type=='bulk');
  const o=async(r,v,i)=>{const x=await d.controlTransferOut({requestType:'vendor',recipient:'device',request:r,value:v,index:i});if(x.status!='ok')throw Error('USB '+r.toString(16))};
  const g=(r,v)=>d.controlTransferIn({requestType:'vendor',recipient:'device',request:r,value:v,index:0},2);
  const baud=async b=>{let k=Math.floor(1532620800/b),dv=3;while(k>0xfff0&&dv>0){k>>=3;dv--}k=0x10000-k;dv|=0x80;
    await o(0x9a,0x1312,(k&0xff00)|dv);await o(0x9a,0x0f2c,k&0xff)};
  await g(0x5f,0);await o(0xa1,0,0);await baud(115200);await g(0x95,0x2518);await o(0x9a,0x2518,0xc3);await g(0x95,0x0706);
  await o(0xa1,0x501f,0xd90a);await baud(115200);
  await o(0xa4,0xffff,0);await sleep(60);await o(0xa4,(~0x60)&0xffff,0);
  const p={async write(b){for(let i=0;i<b.length;i+=32){const r=await d.transferOut(Oe.endpointNumber,b.slice(i,i+32));if(r.status!='ok')throw Error('USB '+r.status)}},
    close:()=>d.close()};
  (async()=>{for(;;){try{const r=await d.transferIn(I.endpointNumber,I.packetSize||32);if(r.status=='stall')await d.clearHalt('in',I.endpointNumber);if(r.data?.byteLength)feed(new Uint8Array(r.data.buffer,r.data.byteOffset,r.data.byteLength))}catch(e){if(port==p)gone(e);return}}})();
  return p}
/* Web Serial (компьютер) */
async function openSerial(){
  const d=await navigator.serial.requestPort();await d.open({baudRate:115200});
  try{await d.setSignals({dataTerminalReady:false,requestToSend:false});await sleep(60);await d.setSignals({dataTerminalReady:true,requestToSend:true})}catch(e){}
  const w=d.writable.getWriter(),r=d.readable.getReader(),p={write:b=>w.write(b),async close(){await r.cancel();w.releaseLock();await d.close()}};
  (async()=>{try{for(;;){const{value,done}=await r.read();if(done)break;feed(value)}}catch(e){}if(port==p)gone();r.releaseLock()})();
  return p}
$('con').onclick=async()=>{
  if(port){if(!busy){const p=port;port=null;zeroed=false;ui();try{await p.close()}catch(e){}}return}
  msg('');const android=/Android/i.test(navigator.userAgent);
  if(!(android?navigator.usb:(navigator.serial||navigator.usb))){msg('Этот браузер не умеет работать с USB. Открой страницу в Chrome на Android или на компьютере. На айфоне не получится.',1);return}
  try{
    buf='';let got;const wait=new Promise(r=>{got=r});let seen=false;boot=()=>{seen=true;got()};
    port=await(android||!navigator.serial?openUSB():openSerial());ui();
    await Promise.race([wait,sleep(3500)]);
    if(!seen){await raw(new Uint8Array([0x18]));await Promise.race([wait,sleep(2000)])}
    await sleep(500);boot=null;
    if(!seen){const p=port;port=null;try{await p.close()}catch(e){}msg('Кабель виден, но плоттер не отвечает. Проверь, включено ли питание, и попробуй ещё раз.',1)}
    else msg('Связь есть. Теперь задай ноль, шаг 2.')
  }catch(e){boot=null;port=null;log(String(e));
    if(e.name=='NotFoundError')msg('Плоттер не выбран. Если список был пуст: телефон не видит кабель. Нужен кабель с передачей данных или переходник OTG.',1);
    else msg('Не удалось подключиться: '+e.message+'\nВынь кабель, вставь снова и закрой другие программы, которые работают с плоттером.',1)}
  ui()};

/* ---------- кнопки ---------- */
const start=`G1 X${X0} Y${Y0} F1500`;
$('z1').onclick=async()=>{if(await job(['G21','G90','G92 X0 Y0 Z0','G1 Z2 F300','G92 Z0',start])){zeroed=true;msg('Ноль задан, ручка в точке старта.')}ui()};
$('z2').onclick=async()=>{if(await job(['G21','G90','G92 X0 Y0 Z0',start])){zeroed=true;msg('Ноль задан, ручка в точке старта.')}ui()};
$('pd').onclick=()=>job(['G90','G1 Z0 F300','G1 X18 Y17 F1500',`G1 Z${ZT} F300`]);
$('pu').onclick=()=>job(['G90','G1 Z0 F300',start]);
$('frame').onclick=()=>job(['G90','G1 Z0 F300',start,`G1 X${L.R} F1500`,`G1 Y${L.B}`,`G1 X${X0}`,start]);
$('park').onclick=async()=>{if(await job(['G90','G1 Z0 F300','G1 X0 Y0 F1500']))msg('Каретка в углу. Можно отключать питание.')};
$('go').onclick=async()=>{const n=page;if(!L.pages[n].length)return;msg('');
  if(await job(gcode(L.pages[n]))){if(n+1<L.pages.length){page=n+1;draw();msg(`Лист ${n+1} готов. Положи чистый лист и нажми «Писать» для листа ${n+2}.`)}else msg('Готово. Ручка вернулась в точку старта.'+(errs?`\nПлоттер не понял команд: ${errs}. Подробности в журнале.`:''))}else if(port&&zeroed)msg('Остановлено. Ручка в точке старта.')};
$('stop').onclick=()=>{stopping=true;pump();msg('Останавливаюсь: допишу начатую линию и вернусь в точку старта.')};
$('em').onclick=()=>{raw(new Uint8Array([0x18]));boot=()=>{};setTimeout(()=>boot=null,1500);zeroed=true;lost('Аварийный стоп. Отключи питание, поставь каретку в угол и начни с шага 1.')};
$('cs').onclick=()=>{const c=$('cmd').value.trim();if(!c)return;log('→ '+c);$('cmd').value='';if(c=='?'){status=s=>log('← '+s);raw(enc.encode('?'))}else job([c])};
$('pp').onclick=()=>{page=Math.max(0,page-1);draw()};$('pn').onclick=()=>{page++;draw()};
function ui(){
  $('st').textContent=!port?'Не подключён':busy?'Работает':zeroed?'Готов':'Подключён, нужен ноль';
  $('con').textContent=port?'Отключить':'Подключить плоттер';$('con').disabled=busy;
  $('z1').disabled=$('z2').disabled=!port||busy||zeroed;$('zok').textContent=zeroed?'задан':'';
  for(const i of['pd','pu','frame','park'])$(i).disabled=!zeroed||busy;
  $('go').disabled=!zeroed||busy||!L||L.bad||!L.pages[page].length;$('stop').disabled=!busy||!zeroed;$('em').disabled=!port;$('cs').disabled=!port||busy;
  $('press').disabled=busy;$('doc').inert=busy;$('doc').style.opacity=busy?.6:''}
/* ---------- окна ---------- */
document.querySelectorAll('dialog').forEach(d=>{d.querySelector('[data-x]').onclick=()=>d.close()});
const seg=(id,attr,val,fn)=>{const b=[...$(id).children],set=v=>b.forEach(x=>x.setAttribute('aria-pressed',x.dataset[attr]==v));b.forEach(x=>x.onclick=()=>{set(x.dataset[attr]);fn(x.dataset[attr])});set(val);return set};
function showStrokes(cv,F,o={}){ // вписать рисунок в холст
  const c=cv.getContext('2d'),m=o.m??6,k=Math.min((cv.width-2*m)/F.w,(cv.height-2*m)/F.h),x=(cv.width-F.w*k)/2,y=(cv.height-F.h*k)/2;
  c.fillStyle='#fff';c.fillRect(0,0,cv.width,cv.height);c.strokeStyle='#1c3fae';c.lineWidth=o.lw||1.5;c.lineJoin=c.lineCap='round';c.beginPath();
  for(const s of F.s)for(let i=0;i<s.length;i+=2)(i?c.lineTo(x+s[i]*k,y+s[i+1]*k):c.moveTo(x+s[i]*k,y+s[i+1]*k));c.stroke()}
/* рисование пальцем или стилусом: один указатель, ладонь не мешает */
function pad(cv,ev){let id=null,pen=false;const pt=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/r.width*cv.width,(e.clientY-r.top)/r.height*cv.height]};
  cv.onpointerdown=e=>{if(e.pointerType=='pen')pen=true;else if(pen&&e.pointerType=='touch')return;if(id!==null||e.button>0)return;id=e.pointerId;try{cv.setPointerCapture(id)}catch(_){}e.preventDefault();ev.down(pt(e))};
  cv.onpointermove=e=>{if(e.pointerId!==id)return;const l=e.getCoalescedEvents?.();for(const q of l?.length?l:[e])ev.move(pt(q));ev.paint?.()};
  const up=e=>{if(e.pointerId!==id)return;id=null;ev.up()};cv.onpointerup=cv.onpointercancel=up}

/* ---------- рисунки в конспекте ---------- */
let caret=null,editId=null;$('txt').addEventListener('blur',()=>caret=$('txt').selectionStart);
const mark=id=>`[рис ${id}]`,used=id=>[...$('txt').value.matchAll(/\[рис\s*(\d+)\]/gi)].some(m=>+m[1]==id);
function insertMark(id){const t=$('txt'),v=t.value,p=caret==null?v.length:Math.min(caret,v.length),a=v.slice(0,p),b=v.slice(p);
  const s=(a&&!a.endsWith('\n')?'\n':'')+mark(id)+(b.startsWith('\n')?'':'\n');t.value=a+s+b;caret=p+s.length}
function addFig(F,o){ // o: kind,src,mm
  if(editId){const f=figs.find(f=>f.id==editId);Object.assign(f,{w:F.w,h:F.h,s:F.s,src:o.src})}
  else{const id=Math.max(0,...figs.map(f=>f.id))+1;figs.push({id,al:'c',mm:o.mm,kind:o.kind,w:F.w,h:F.h,s:F.s,src:o.src});insertMark(id)}
  editId=null;saveFigs();listFigs();draw()}
const FS=f=>{const R=V('right')-X0,W=Math.min(f.mm,R);return `${Math.round(W)} × ${Math.round(W*f.h/f.w)} мм`};
function listFigs(){const box=$('figs');box.textContent='';
  for(const f of figs){const d=document.createElement('div');d.className='fig';
    d.innerHTML=`<canvas width="192" height="192"></canvas><div><b>Рисунок ${f.id}</b><span class="note sz"></span><label>Ширина<input type="range" min="15" max="190" step="1"></label>
      <div class="seg"><button data-al="l">Слева</button><button data-al="c">Центр</button><button data-al="r">Справа</button></div><div class="seg"><button class="e">Изменить</button><button class="i">Вставить</button><button class="d">Удалить</button></div></div>`;
    showStrokes(d.querySelector('canvas'),f,{m:12,lw:2});const r=d.querySelector('input'),sz=d.querySelector('.sz');r.value=f.mm;r.setAttribute('aria-label','Ширина рисунка '+f.id);sz.textContent=FS(f);
    let tm;r.oninput=()=>{f.mm=+r.value;sz.textContent=FS(f);clearTimeout(tm);tm=setTimeout(()=>{saveFigs();draw()},60)};
    d.querySelectorAll('[data-al]').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.al==f.al);b.onclick=()=>{f.al=b.dataset.al;saveFigs();listFigs();draw()}});
    const e=d.querySelector('.e');if(f.kind=='img')e.hidden=true;e.onclick=()=>{editId=f.id;f.kind=='graph'?openGraph(f.src):openDraw(f.src)};
    const i=d.querySelector('.i');i.hidden=used(f.id);i.onclick=()=>{insertMark(f.id);listFigs();draw()};
    d.querySelector('.d').onclick=()=>{if(!confirm('Удалить рисунок '+f.id+'?'))return;figs=figs.filter(x=>x!=f);$('txt').value=$('txt').value.replace(new RegExp('\\n?\\[рис\\s*'+f.id+'\\]','gi'),'');saveFigs();listFigs();draw()};
    box.append(d)}}

/* ---------- картинка ---------- */
let I=null;const HELP={lines:'Для графиков, схем, чертежей и рисунков ручкой, в том числе с фото учебника или тетради.',edges:'Для картинок с заливкой, логотипов и фото: обводит границы.',hatch:'Для портретов и фото: контур и тени штрихами. Рисует дольше всего.'};
$('a_img').onclick=()=>{$('file').value='';$('file').click()};
$('file').onchange=async()=>{const f=$('file').files[0];if(!f)return;let b;
  try{const u=URL.createObjectURL(f);b=new Image;b.src=u;await b.decode();if(!b.naturalWidth)b.width=b.height=800;URL.revokeObjectURL(u)}catch(e){msg('Не получилось открыть эту картинку. Сохрани её как JPG или PNG и попробуй снова.',1);return}
  const W=b.naturalWidth||800,H=b.naturalHeight||800,k=Math.min(1,2000/Math.max(W,H)),c=document.createElement('canvas');c.width=Math.max(1,W*k);c.height=Math.max(1,H*k);
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);
  editId=null;I={src:c,crop:null,mode:'lines',inv:false,out:null};setMode('lines');$('i_inv').setAttribute('aria-pressed',false);$('d_img').showModal();vect()};
const setMode=seg('i_mode','m','lines',m=>{I.mode=m;vect()});
function vect(){$('i_help').textContent=HELP[I.mode];$('o_i_sens').textContent=$('i_sens').value;$('o_i_det').textContent=$('i_det').value;$('i_info').className='';$('i_info').textContent='Обрабатываю...';$('i_ok').disabled=true;clearTimeout(I.t);I.t=setTimeout(vect2,60)}
function vect2(){const s=I.src,r=I.crop||[0,0,s.width,s.height],k=Math.min(2,900/Math.max(r[2],r[3])),w=Math.max(8,Math.round(r[2]*k)),h=Math.max(8,Math.round(r[3]*k)),c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(s,r[0],r[1],r[2],r[3],0,0,w,h);
  I.work=c;I.rect=r;I.out=IMG.run(x.getImageData(0,0,w,h).data,w,h,{mode:I.mode,sens:V('i_sens'),detail:V('i_det'),invert:I.inv});paintI();
  const F=I.out,n=F.s.length,mm=Math.min(120,V('right')-X0);
  if(!n){$('i_info').className='warn';$('i_info').textContent='Линий не нашлось. Прибавь чувствительность или выбери другой способ.';return}
  const t=secs(F.s.map(q=>{const a=[];for(let i=0;i<q.length;i+=2)a.push([q[i]*mm/F.w,q[i+1]*mm/F.w]);return a}));
  $('i_info').textContent=`Штрихов: ${n}. При ширине ${Math.round(mm)} мм рисовать примерно ${t<60?Math.ceil(t)+' с':Math.ceil(t/60)+' мин'}.`;$('i_ok').disabled=false}
function paintI(sel){const c=$('i_cv'),w=I.work;c.width=w.width;c.height=w.height;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.globalAlpha=.22;x.drawImage(w,0,0);x.globalAlpha=1;
  if(I.out){x.strokeStyle='#1c3fae';x.lineWidth=Math.max(1.5,c.width/450);x.lineJoin=x.lineCap='round';x.beginPath();for(const s of I.out.s)for(let i=0;i<s.length;i+=2)(i?x.lineTo(I.out.ox+s[i],I.out.oy+s[i+1]):x.moveTo(I.out.ox+s[i],I.out.oy+s[i+1]));x.stroke()}
  if(sel){x.strokeStyle='#e0a030';x.lineWidth=c.width/150;x.strokeRect(...sel)}}
{let a=null,b=null;const R=()=>[Math.max(0,Math.min(a[0],b[0])),Math.max(0,Math.min(a[1],b[1])),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])];
pad($('i_cv'),{down(p){a=b=p},move(p){const c=$('i_cv');b=[Math.max(0,Math.min(c.width,p[0])),Math.max(0,Math.min(c.height,p[1]))]},paint(){paintI(R())},
  up(){const s=R(),k=I.rect[2]/I.work.width;if(s[2]<I.work.width*.06||s[3]<I.work.height*.04){paintI();return}I.crop=[I.rect[0]+s[0]*k,I.rect[1]+s[1]*k,s[2]*k,s[3]*k];vect()}})}
$('i_all').onclick=()=>{I.crop=null;vect()};
$('i_rot').onclick=()=>{const s=I.src,c=document.createElement('canvas');c.width=s.height;c.height=s.width;const x=c.getContext('2d');x.translate(c.width,0);x.rotate(Math.PI/2);x.drawImage(s,0,0);I.src=c;I.crop=null;vect()};
$('i_inv').onclick=()=>{I.inv=!I.inv;$('i_inv').setAttribute('aria-pressed',I.inv);vect()};
$('i_sens').oninput=$('i_det').oninput=vect;
$('i_ok').onclick=()=>{const{w,h,s}=I.out;addFig({w,h,s},{kind:'img',mm:Math.round(Math.min(120,V('right')-X0))});$('d_img').close();I=null};

/* ---------- график ---------- */
const GF={f:'g_f',pts:'g_p',x0:'g_x0',x1:'g_x1',y0:'g_y0',y1:'g_y1',nx:'g_nx',ny:'g_ny',h:'g_h'},G0={f:'sin(x)',pts:'',x0:'-5',x1:'5',y0:'',y1:'',nx:'x',ny:'y',h:'65',grid:false,joinp:true};let GO=null;
function openGraph(s){s={...G0,...s};for(const k in GF)$(GF[k]).value=s[k];$('g_grid').checked=s.grid;$('g_join').checked=s.joinp;$('g_ok').textContent=editId?'Сохранить':'Вставить в конспект';$('d_graph').showModal();plot()}
$('a_graph').onclick=()=>{editId=null;openGraph()};
function plot(){const s={};for(const k in GF)s[k]=$(GF[k]).value.trim();s.grid=$('g_grid').checked;s.joinp=$('g_join').checked;$('o_g_h').textContent=s.h;const i=$('g_info');
  try{if(!s.f&&s.pts){if(s.x0=='-5'&&s.x1=='5')s.x0=s.x1=''}const F=GRAPH.build(s,textAt);GO={F,s};const c=$('g_cv');c.width=900;c.height=Math.round(900*F.h/F.w);showStrokes(c,F,{m:14,lw:3});i.textContent='';$('g_ok').disabled=false}
  catch(e){GO=null;i.className='warn';i.textContent=e.message;$('g_ok').disabled=true}}
for(const k of[...Object.values(GF),'g_grid','g_join'])$(k).oninput=plot;
$('g_ok').onclick=()=>{addFig(GO.F,{kind:'graph',src:GO.s,mm:Math.round(Math.min(GO.F.w,V('right')-X0))});$('d_graph').close()};

/* ---------- рисунок от руки ---------- */
let W={s:[],t:'pen',c:null};const setTool=seg('w_tool','t','pen',t=>W.t=t);
const shape=(t,a,b)=>{if(t=='line')return[[a,b]];if(t=='rect')return[[a,[b[0],a[1]],b,[a[0],b[1]],a]];
  if(t=='arrow'){const g=Math.atan2(b[1]-a[1],b[0]-a[0]),r=q=>[b[0]-32*Math.cos(g+q),b[1]-32*Math.sin(g+q)];return[[a,b],[r(.45),b,r(-.45)]]}
  const cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;return[Array.from({length:49},(_,i)=>[cx+(b[0]-a[0])/2*Math.cos(i/24*Math.PI),cy+(b[1]-a[1])/2*Math.sin(i/24*Math.PI)])]};
function paintW(){const c=$('w_cv').getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,1000,1000);c.strokeStyle='#dfe7ee';c.lineWidth=1.5;c.beginPath();for(let i=50;i<1000;i+=50){c.moveTo(i,0);c.lineTo(i,1000);c.moveTo(0,i);c.lineTo(1000,i)}c.stroke();
  c.strokeStyle='#1c3fae';c.lineWidth=5;c.lineJoin=c.lineCap='round';c.beginPath();for(const g of[...W.s,...(W.c?[W.t=='pen'?[W.c]:shape(W.t,W.c[0],W.c.at(-1))]:[])])for(const p of g)p.forEach((q,i)=>i?c.lineTo(...q):c.moveTo(...q));c.stroke();
  $('w_undo').disabled=$('w_clear').disabled=$('w_ok').disabled=!W.s.length}
const cl=p=>p.map(v=>Math.max(0,Math.min(1000,v)));
pad($('w_cv'),{down(p){W.c=[cl(p)];paintW()},move(p){W.c.push(cl(p))},paint:paintW,up(){const p=W.c;W.c=null;if(W.t=='pen'){if(p.length<2)p.push([p[0][0]+4,p[0][1]+1]);W.s.push([IMG.rdp(IMG.smooth(p,2),1.2)])}else if(Math.hypot(p.at(-1)[0]-p[0][0],p.at(-1)[1]-p[0][1])>12)W.s.push(shape(W.t,p[0],p.at(-1)));paintW()}});
function openDraw(s){W={s:s?structuredClone(s):[],t:'pen',c:null};setTool('pen');$('w_ok').textContent=editId?'Сохранить':'Вставить в конспект';$('d_draw').showModal();paintW()}
$('a_draw').onclick=()=>{editId=null;openDraw()};$('w_undo').onclick=()=>{W.s.pop();paintW()};$('w_clear').onclick=()=>{if(confirm('Стереть весь рисунок?')){W.s=[];paintW()}};
$('w_ok').onclick=()=>{const F=IMG.pack(W.s.flat(),1,1);addFig(F,{kind:'draw',src:W.s,mm:Math.max(15,Math.round(F.w/1000*120))});$('d_draw').close()};

/* ---------- почерк ---------- */
const TABS={'Маленькие':'абвгдеёжзийклмнопрстуфхцчшщъыьэюя','Заглавные':'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ','Цифры и знаки':'0123456789.,:;!?-—()"«»+=*/%№<>[]\'°','Қазақша':'әғқңөұүһіӘҒҚҢӨҰҮҺІ','Латиница':'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'};
const U=900/15,BL=10.2; // клеток на холсте 15, строка на 10.2 сверху
let H={tab:'Маленькие',c:'а',v:0,s:[],cur:null,dirty:false};
function fillHands(){const s=$('hand');s.textContent='';for(const h of[{id:'',name:'Печатный (встроенный)'},...hands]){const o=document.createElement('option');o.value=h.id;o.textContent=h.name||'Без названия';s.append(o)}s.value=handId;handId=s.value;$('hedit').disabled=!handId}
$('hand').onchange=()=>{handId=$('hand').value;$('hedit').disabled=!handId;draw()};
$('hnew').onclick=()=>{const id='h'+Date.now();hands.push({id,name:'Мой почерк'+(hands.length?' '+(hands.length+1):''),g:{}});handId=id;saveHands();fillHands();openHand()};
$('hedit').onclick=openHand;
function openHand(){H.tab='Маленькие';H.c='а';H.v=0;$('h_name').value=hand().name;const t=$('h_tabs');t.textContent='';for(const n in TABS){const b=document.createElement('button');b.textContent=n;b.dataset.n=n;t.append(b)}
  seg('h_tabs','n',H.tab,n=>{keep();H.tab=n;pick([...TABS[n]][0]);grid()});$('d_hand').showModal();pick('а');grid()}
$('h_name').oninput=()=>{hand().name=$('h_name').value.trim()||'Без названия';saveHands();fillHands()};
$('d_hand').addEventListener('close',()=>{keep();draw()});
function toGlyph(s){let a=1e9,b=-1e9;const p=s.map(q=>q.map(([x,y])=>[x/U,BL-y/U]));for(const q of p)for(const[x]of q){a=Math.min(a,x);b=Math.max(b,x)}return[+(b-a).toFixed(2),p.map(q=>q.flatMap(([x,y])=>[+(x-a).toFixed(2),+y.toFixed(2)])),+a.toFixed(2)]}
const fromGlyph=g=>g[1].map(s=>{const r=[];for(let i=0;i<s.length;i+=2)r.push([(s[i]+(g[2]??4))*U,(BL-s[i+1])*U]);return r});
function keep(){if(!H.dirty)return;const g=hand()?.g;H.dirty=false;if(!g)return;const a=g[H.c]||[];if(H.s.length)a[Math.min(H.v,a.length)]=toGlyph(H.s);else if(a[H.v]){a.splice(H.v,1);H.v=a.length}if(a.length)g[H.c]=a;else delete g[H.c];saveHands();cell(H.c);prog()}
const touch=()=>{H.dirty=true;keep();paintH();vars()}; // сохраняем сразу после каждой черты
function pick(c,v=0){keep();H.c=c;H.v=v;const g=hand().g[c]?.[v];H.s=g?fromGlyph(g):[];H.cur=null;paintH();vars();document.querySelectorAll('#grid button').forEach(b=>b.setAttribute('aria-current',b.dataset.c==c));
  $('h_cur').innerHTML='Напиши: <b style="font-size:22px;color:var(--ink)"></b>';$('h_cur').querySelector('b').textContent=c}
function vars(){const b=$('h_vars'),n=(hand().g[H.c]||[]).length;b.textContent='';for(let i=0;i<Math.min(3,Math.max(1,n+1,H.v+1));i++){const e=document.createElement('button');e.textContent=i<n||i==H.v?'Вариант '+(i+1):'+ Вариант';e.setAttribute('aria-pressed',i==H.v);e.onclick=()=>{const c=H.c;keep();pick(c,Math.min(i,(hand().g[c]||[]).length))};b.append(e)}}
function paintH(){const c=$('h_cv').getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,900,900);
  for(const[h,s,d]of[[0,'#c0392b',[]],[5,'#7fa7c9',[]],[7.5,'#7fa7c9',[14,12]],[-2.8,'#c9d3d6',[14,12]]]){c.strokeStyle=s;c.setLineDash(d);c.lineWidth=h?2:3;c.beginPath();c.moveTo(0,(BL-h)*U);c.lineTo(900,(BL-h)*U);c.stroke()}c.setLineDash([]);
  c.lineJoin=c.lineCap='round';const D=(S,col,w)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();for(const p of S)p.forEach((q,i)=>i?c.lineTo(...q):c.moveTo(...q));c.stroke()};
  const f=FONT[H.c]||FONT[LOOK[H.c]];if(f&&!H.s.length&&!H.cur)D(fromGlyph([f[0],f[1],(15-f[0])/2]),'#dde4e6',10);
  D([...H.s,...(H.cur?[H.cur]:[])],'#1c3fae',9);$('h_undo').disabled=$('h_clear').disabled=!H.s.length}
const ch=p=>p.map(v=>Math.max(4,Math.min(896,v)));
pad($('h_cv'),{down(p){H.cur=[ch(p)];paintH()},move(p){H.cur.push(ch(p))},paint:paintH,up(){let p=H.cur;H.cur=null;if(IMG.len(p)<6)p=[p[0],[p[0][0]+14,p[0][1]+3]];H.s.push(IMG.rdp(IMG.smooth(p,2),1.6));touch()}});
$('h_undo').onclick=()=>{H.s.pop();touch()};$('h_clear').onclick=()=>{H.s=[];touch()};
$('h_next').onclick=()=>{const a=[...TABS[H.tab]],i=a.indexOf(H.c);keep();if(i+1<a.length)pick(a[i+1]);else{const t=Object.keys(TABS),j=t.indexOf(H.tab);if(j+1<t.length)[...$('h_tabs').children][j+1].click();else $('d_hand').close()}};
function mini(b,c){const g=hand().g[c]?.[0];b.className=g?'has':'';b.textContent='';if(!g){b.textContent=c;return}
  const v=document.createElement('canvas');v.width=v.height=116;const x=v.getContext('2d'),k=Math.min(8,100/Math.max(g[0],1));x.strokeStyle='#1c3fae';x.lineWidth=4;x.lineJoin=x.lineCap='round';x.beginPath();
  for(const s of g[1])for(let i=0;i<s.length;i+=2){const p=[58+(s[i]-g[0]/2)*k,78-s[i+1]*k];i?x.lineTo(...p):x.moveTo(...p)}x.stroke();b.append(v);const n=hand().g[c].length;if(n>1){const e=document.createElement('i');e.textContent=n;b.append(e)}}
function grid(){const g=$('grid');g.textContent='';for(const c of TABS[H.tab]){const b=document.createElement('button');b.dataset.c=c;b.setAttribute('aria-label','Символ '+c);mini(b,c);b.setAttribute('aria-current',c==H.c);b.onclick=()=>{pick(c);$('h_tabs').scrollIntoView({behavior:'smooth'})};g.append(b)}prog()}
function cell(c){const b=[...document.querySelectorAll('#grid button')].find(b=>b.dataset.c==c);if(b)mini(b,c)}
function prog(){const h=hand();if(!h)return;const a=[...TABS[H.tab]],n=a.filter(c=>h.g[c]?.length).length;$('h_prog').textContent=`${H.tab}: готово ${n} из ${a.length}. Чего нет, напишется печатным шрифтом.`}
$('h_exp').onclick=async()=>{keep();const h=hand(),name=(h.name.replace(/[^\p{L}\p{N} _-]/gu,'').trim()||'pocherk')+'.json',f=new File([JSON.stringify({plotterHand:1,name:h.name,g:h.g})],name,{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
$('h_imp').onclick=()=>{$('h_file').value='';$('h_file').click()};
$('h_file').onchange=async()=>{try{const j=JSON.parse(await $('h_file').files[0].text());if(!j.plotterHand||typeof j.g!='object')throw 0;const g={},ok=v=>Number.isFinite(v)&&Math.abs(v)<=20;
    for(const c in j.g){const a=(Array.isArray(j.g[c])?j.g[c]:[]).slice(0,3).filter(x=>ok(x?.[0])&&Array.isArray(x[1])&&x[1].length&&x[1].every(s=>Array.isArray(s)&&s.length>=4&&s.length%2==0&&s.every(ok)));if(a.length)g[c]=a}
    if(!Object.keys(g).length)throw 0;keep();const id='h'+Date.now();hands.push({id,name:String(j.name||'Почерк').slice(0,40),g});handId=id;saveHands();fillHands();H.dirty=false;$('d_hand').close();msg('Почерк загружен и выбран.')}
  catch(e){alert('Это не файл почерка.')}};
$('h_del').onclick=()=>{if(!confirm('Удалить почерк «'+hand().name+'»? Вернуть его можно будет только из файла.'))return;H.dirty=false;hands=hands.filter(h=>h.id!=handId);handId='';saveHands();fillHands();$('d_hand').close()};

/* ---------- запуск ---------- */
let saved={};try{saved=JSON.parse(localStorage.plot||'{}');for(const i in saved)if($(i)&&i!='hand')$(i).value=saved[i]}catch(e){}
for(const i of['press','size','sp','gap','top','bot','warm'])$(i).oninput=draw;
$('right').oninput=()=>{draw();listFigs()};
let tt;$('txt').oninput=()=>{caret=$('txt').selectionStart;clearTimeout(tt);tt=setTimeout(()=>{draw();document.querySelectorAll('.fig .i').forEach((b,i)=>b.hidden=used(figs[i].id))},120)};
addEventListener('beforeunload',e=>{if(busy)e.preventDefault()});
(async()=>{await DB.open();figs=await DB.get('figs')||[];hands=await DB.get('hands')||[];handId=saved.hand||'';fillHands();listFigs();draw();navigator.storage?.persist?.()})();
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
