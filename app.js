/* Glumo studio board. cloud.js signs people in, loads the board and then starts this file. */
document.body.classList.remove("entry");document.querySelector("#entry")?.remove();
const C=window.GLUMO,ROLE=C.me.role==="admin"?"owner":"team";
const G=['World','Tags','Layers','Sorting'],ST=['Not started','In progress','On hold','Review','Blocked','Done'],T=['Home','Today','Nodes','Table','Requirements','Artists','Status','Charts','Board','Reviews','Profile'],$=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
let D={tags:{World:['Glumo world','Cave world','Tribe world','Mystery world','Desert world','Final world'],Tags:['Concept art','Enemy','Environmental obstacle','World building','Cinematic','Boss fight'],Layers:[],Sorting:[]},nodes:[],refs:[]};
/* ---------- shared data: Firestore documents <-> the board object D ---------- */
const TEAM=ROLE==='team',LISTS=['nodes','notes','refs','reqs','trash'],MAPS=['meta','reviews'],PRIV='private/'+C.uid;
const sorted=(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(i=>[i,x[i]])):x;
const J=v=>JSON.stringify(v,sorted),clone=o=>JSON.parse(JSON.stringify(o)),enc=encodeURIComponent;
const fields=x=>{const r={};for(const k in x)if(k!=='id'&&x[k]!==undefined)r[k]=J(x[k]);return r},open_=f=>Object.fromEntries(Object.entries(f).map(([k,j])=>[k,JSON.parse(j)]));
// Everything on the board as {"nodes/abc": {field: json}}
function docs(d){const o={};LISTS.forEach(c=>(d[c]||[]).forEach(x=>o[c+'/'+x.id]=fields(x)));MAPS.forEach(c=>Object.entries(d[c]||{}).forEach(([k,v])=>o[c+'/'+k]=fields(v)));
Object.entries(d.off||{}).forEach(([k,v])=>o['off/'+enc(k)]=fields({k,x:+v[0],y:+v[1]}));Object.entries(d.tf||{}).forEach(([k,v])=>o['tf/'+enc(k)]=fields({...v,k}));
(d.arrows||[]).forEach(a=>o['arrows/'+enc(a[0]+'~'+a[1])]=fields({a:a[0],b:a[1],s:a[2]||'straight',c:a[3]||''}));
o['config/board']=fields({tags:d.tags,artists:d.artists||[]});if(d.memo!==undefined)o[PRIV]=fields({memo:d.memo});return o}
// Write one document into D (f=null removes it). Lists are changed in place so an open drag keeps working.
function putDoc(d,p,f){const i=p.indexOf('/'),c=p.slice(0,i),id=p.slice(i+1),v=f&&open_(f);
if(p===PRIV)d.memo=v?v.memo:'';
else if(c==='config'){if(v){d.tags=v.tags;d.artists=v.artists||[]}}
else if(c==='off'||c==='tf'){const k=v?v.k:decodeURIComponent(id),m=d[c]=d[c]||{};if(!v)delete m[k];else if(c==='off')m[k]=[v.x,v.y];else{const{k:_,...t}=v;m[k]=t}}
else if(c==='arrows'){const L=d.arrows=d.arrows||[],n=L.findIndex(a=>enc(a[0]+'~'+a[1])===id);if(!v){if(n>=0)L.splice(n,1)}else L.splice(n<0?L.length:n,1,[v.a,v.b,v.s,v.c||undefined])}
else if(MAPS.includes(c)){const m=d[c]=d[c]||{};if(v)m[id]=v;else delete m[id]}
else{const L=d[c]=d[c]||[],n=L.findIndex(x=>x.id===id);if(!v){if(n>=0)L.splice(n,1)}else if(n<0)L.push({id,...v});else{const o=L[n];for(const k in o)if(k!=='id'&&!(k in v))delete o[k];Object.assign(o,v)}}}
/* Other people's data is never trusted: ids, numbers and colours go into the page as they are. */
const okId=s=>typeof s==='string'&&/^\w+$/.test(s),num=v=>Number.isFinite(+v)?+v:0,str=v=>typeof v==='string'?v:'',hex=(v,d)=>/^#[0-9a-f]{6}$/i.test(v)?v:d,isO=v=>!!v&&typeof v==='object'&&!Array.isArray(v),idl=a=>(Array.isArray(a)?a:[]).filter(okId);
const cleanFb=o=>{if(!isO(o))return undefined;const r={...o};['by','note','status','replyNote'].forEach(k=>{if(k in r)r[k]=str(r[k])});['at','round'].forEach(k=>{if(k in r)r[k]=num(r[k])});['imgs','replyImgs'].forEach(k=>{if(k in r)r[k]=idl(r[k])});if('checklist'in r)r.checklist=(Array.isArray(r.checklist)?r.checklist:[]).map(c=>({text:str(isO(c)?c.text:c)}));return r};
const cleanTags=t=>Object.fromEntries(G.map(g=>[g,(isO(t)&&Array.isArray(t[g])?t[g]:[]).filter(x=>typeof x==='string')]));
function clean(c,id,x){if(!isO(x))return null;const v={...x};delete v.id;if(!['off','tf','arrows','config','private'].includes(c)&&!okId(id))return null;
const S=(...k)=>k.forEach(i=>{if(i in v)v[i]=str(v[i])}),N=(...k)=>k.forEach(i=>{if(i in v)v[i]=num(v[i])}),I=(...k)=>k.forEach(i=>{if(i in v)v[i]=idl(v[i])});
if(c==='nodes'||c==='trash'||c==='meta'){S('name','notes','artist','req','deletedBy');v.status=ST.includes(v.status)?v.status:ST[0];v.due=/^\d{4}-\d\d-\d\d$/.test(v.due)?v.due:'';if('cat'in v)v.cat=str(v.cat);if('color'in v)v.color=Math.trunc(num(v.color));
if(c!=='meta'){v.x=num(v.x);v.y=num(v.y);v.tags=cleanTags(v.tags);v.name=str(v.name);v.notes=str(v.notes);I('imgs','links','also','reqs');N('deletedAt');if('parent'in v&&!okId(v.parent))delete v.parent;
['revFeedback','revReply'].forEach(k=>{if(k in v){v[k]=cleanFb(v[k]);if(!v[k])delete v[k]}});if('revHistory'in v)v.revHistory=(Array.isArray(v.revHistory)?v.revHistory:[]).map(cleanFb).filter(Boolean);
if('delReq'in v){if(isO(v.delReq))v.delReq={by:str(v.delReq.by),at:num(v.delReq.at)};else delete v.delReq}delete v.posRev;delete v.ghost}}
else if(c==='refs'){v.w=str(v.w);v.c=str(v.c);N('x','y','width','ax','ay')}
else if(c==='notes'){v.t=v.t==='f'?'f':'n';v.w=str(v.w);v.text=str(v.text);v.x=num(v.x);v.y=num(v.y);v.wd=num(v.wd)||200;v.h=num(v.h)||200;v.col=hex(v.col,'#fff2a8')}
else if(c==='reqs'){S('name','text');v.imgs=idl(v.imgs)}
else if(c==='reviews'){S('by','from');v.at=num(v.at);v.seen=!!v.seen}
else if(c==='off')return typeof v.k==='string'?{k:v.k,x:num(v.x),y:num(v.y)}:null;
else if(c==='tf'){if(typeof v.k!=='string')return null;N('s','r','z');['fx','fy','g','l'].forEach(k=>{if(k in v)v[k]=!!v[k]})}
else if(c==='arrows')return typeof v.a==='string'&&typeof v.b==='string'?{a:v.a,b:v.b,s:['straight','elbow','curved'].includes(v.s)?v.s:'straight',c:hex(v.c,'')}:null;
else if(c==='config'){v.tags=cleanTags(v.tags);v.artists=(Array.isArray(v.artists)?v.artists:[]).filter(a=>typeof a==='string')}
else if(c==='private')return {memo:str(v.memo)};
return v}
const cleanDoc=(p,x)=>{const i=p.indexOf('/'),v=clean(p.slice(0,i),p.slice(i+1),x);return v&&fields(v)};
// Clean a whole board, for imports and backups
function cleanBoard(j){const d={tags:cleanTags(j.tags),artists:[],nodes:[],refs:[],notes:[],reqs:[],trash:[],arrows:[],meta:{},off:{},tf:{},memo:str(j.memo)};
const src={config:[['board',{tags:j.tags,artists:j.artists}]],off:Object.entries(isO(j.off)?j.off:{}).map(([k,v])=>[enc(k),{k,x:v?.[0],y:v?.[1]}]),tf:Object.entries(isO(j.tf)?j.tf:{}).map(([k,v])=>[enc(k),{...v,k}]),meta:Object.entries(isO(j.meta)?j.meta:{}),arrows:(j.arrows||[]).map(a=>[enc(a[0]+'~'+a[1]),{a:a[0],b:a[1],s:a[2],c:a[3]}])};
LISTS.forEach(c=>src[c]=(j[c]||[]).map(x=>[x.id,x]));
Object.entries(src).forEach(([c,L])=>L.forEach(([id,x])=>{const v=clean(c,id,x);if(v)putDoc(d,c+'/'+id,fields(v))}));return d}

/* ---------- saving, undo, live updates ---------- */
let base={},pushT=0,firstAt=0,undo=[],redo=[],last=null,lastAt=0,showF=false,afterRemote=()=>{},beforePush=()=>{};
const snap=()=>{const o=docs(D);delete o[PRIV];Object.keys(o).forEach(k=>{if(k.startsWith('reviews/'))delete o[k]});return o};
const same=(a,b)=>J(a)===J(b);
const delta=(a,b)=>{const p={};new Set([...Object.keys(a),...Object.keys(b)]).forEach(k=>{if(!same(a[k]||null,b[k]||null))p[k]=[a[k]||null,b[k]||null]});return Object.keys(p).length?p:null};
const sync=t=>$('#sync').textContent=t,keep=()=>queue();
const save=()=>{if(last){const now=snap(),p=delta(last,now);if(p){const top=undo[undo.length-1];if(top&&Date.now()-lastAt<800)for(const k in p)top[k]=[top[k]?top[k][0]:p[k][0],p[k][1]];else{undo.push(p);if(undo.length>60)undo.shift()}redo=[];last=now;lastAt=Date.now()}}queue()};
function queue(){if(!last)return;const now=Date.now();if(!firstAt)firstAt=now;sync(navigator.onLine?'Saving…':'Offline, will save later');clearTimeout(pushT);pushT=setTimeout(push,Math.max(0,Math.min(1200,8000-(now-firstAt))))}
// Send only the fields that changed, so two people can work on the same node
let failT=0;const denied=e=>{if(e&&e.code==='not-found')return;clearTimeout(failT);failT=setTimeout(()=>say(e&&e.code==='permission-denied'?'That change is not allowed for you and was undone.':'A change could not be saved: '+(e&&e.message||e)),60)};
let waiting=0;
function push(){clearTimeout(pushT);firstAt=0;beforePush();const cur=docs(D),jobs=[];
new Set([...Object.keys(base),...Object.keys(cur)]).forEach(p=>{const b=base[p],c=cur[p];
if(!b)jobs.push(['set',p,open_(c)]);else if(!c)jobs.push(['delete',p]);
else{const ch={},gone=[];new Set([...Object.keys(b),...Object.keys(c)]).forEach(k=>{if(b[k]!==c[k]){if(c[k]===undefined)gone.push(k);else ch[k]=JSON.parse(c[k])}});if(gone.length||Object.keys(ch).length)jobs.push(['update',p,ch,gone])}});
base=cur;if(!jobs.length){if(!waiting)sync('Saved online');return}
jobs.forEach(j=>{waiting++;C.write(...j).catch(denied).finally(()=>{if(!--waiting)sync(navigator.onLine?'Saved online':'Offline, will save later')})})}
const tick=push;
// Changes from other people. A field you changed and have not sent yet keeps your version.
function ingest(list){const cur=docs(D),real=[];list.forEach(({p,x})=>{const f=x&&cleanDoc(p,x),b=base[p],c=cur[p];if(same(b||null,f||null))return;
if(!f){delete base[p];if(c)putDoc(D,p,null);real.push({p,was:b,now:null});return}
base[p]=f;if(b&&!c)return;const m={...f};if(c)new Set([...Object.keys(c),...Object.keys(b||{})]).forEach(k=>{if(c[k]!==(b||{})[k]){if(c[k]===undefined)delete m[k];else m[k]=c[k]}});
putDoc(D,p,m);real.push({p,was:b||null,now:f})});
if(!real.length)return;last=snap();lastAt=0;afterRemote(real);loadImages();redrawSoon()}
let drawT=0;function redrawSoon(){clearTimeout(drawT);drawT=setTimeout(()=>{const a=document.activeElement;if(drag||gs||bd||bh||pressed||(a&&a.matches('input:not([type=checkbox]),textarea,select')&&!a.matches('#q')))return redrawSoon();all()},120)}
let pressed=false;addEventListener('pointerdown',()=>pressed=true,true);['pointerup','pointercancel','blur'].forEach(t=>addEventListener(t,()=>pressed=false,true));
// Undo takes back your own change only. What others did in the meantime stays.
function step(from,to){if(!from.length)return;const p=from.pop(),before=snap();
for(const k in p){const[old,now]=p[k],c=before[k];if(!old){if(c)putDoc(D,k,null)}else if(!now){if(!c)putDoc(D,k,old)}else if(c){const m={...c};new Set([...Object.keys(old),...Object.keys(now)]).forEach(f=>{if(old[f]!==now[f]&&c[f]===now[f]){if(old[f]===undefined)delete m[f];else m[f]=old[f]}});putDoc(D,k,m)}}
last=snap();lastAt=0;const d=delta(before,last);if(d)to.push(d);sel=link=null;G.forEach(g=>F[g]=F[g].filter(t=>D.tags[g].includes(t)));queue();load()}
addEventListener('beforeunload',e=>{const cur=docs(D);if(waiting||!same(base,cur)){push();if(waiting&&!navigator.onLine)e.preventDefault()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)push()});
{const first=C.first();Object.entries(first).forEach(([p,x])=>{const f=cleanDoc(p,x);if(f){base[p]=f;putDoc(D,p,f)}});if(TEAM&&!base['config/board'])base['config/board']=docs(D)['config/board']}
D.refs=D.refs||[];
const isAll=t=>/^all( ?worlds?)?$/i.test(t.trim());
D.tags.World=D.tags.World.filter(t=>!isAll(t));D.nodes.forEach(n=>n.tags.World=n.tags.World.filter(t=>!isAll(t)));D.refs.forEach(r=>{if(isAll(r.w))r.w=''});
const refs=()=>D.refs.filter(r=>r.c===bc&&(bw==='*'||r.w===bw));
let bf='*',win=null,F={},tab='Home',sel=null,link=null,editTags=false,bw=null,bc=null,rsel=null,cam={x:0,y:0,z:1},drag=null;const img={};
G.forEach(g=>F[g]=[]);
const say=t=>$('#msg').textContent=t;
function home(){const N=D.nodes,open=N.filter(n=>n.status!=='Done'),now=new Date().toLocaleDateString('en-CA');
const pct=a=>a.length?Math.round(a.filter(n=>n.status==='Done').length/a.length*100):0;
const w=D.tags.World.map(t=>[t,N.filter(n=>eff(n,'World').includes(t))]),used=w.filter(x=>x[1].length).sort((a,b)=>pct(a[1])-pct(b[1])),empty=w.filter(x=>!x[1].length).map(x=>x[0]);
const late=open.filter(n=>n.due&&n.due<now).length,blocked=open.filter(n=>n.status==='Blocked').length,nodate=open.filter(n=>!n.due).length,nowhy=open.filter(n=>!n.notes).length;
const pts=[late&&late+' overdue: reschedule or finish these first.',blocked&&blocked+' blocked: note what each is waiting on.',nodate&&nodate+' open with no deadline.',nowhy&&nowhy+' open with no reason written.',used.length&&used[0][0]+' is furthest behind at '+pct(used[0][1])+'% done.',empty.length&&'Nothing planned yet for '+empty.join(', ')+'.'].filter(Boolean);
const sec=(n,k,h,body)=>`<section><div class="lab">${n} / ${k}</div><h2>${h}</h2>${body}</section>`,tick=D.tags.World.map(t=>`<span>${esc(t)}</span><i>✦</i>`).join('');
return `<div class="land"><div class="hero"><div class="lab">Production studio</div><h1>GLUMO</h1></div>
<div class="strip">${[['Worlds',D.tags.World.length],['Nodes',N.length],['Open',open.length],['Overdue',late],['Blocked',blocked],['Done',pct(N)+'%']].map(([a,b])=>`<div><small>${a}</small><b>${b}</b></div>`).join('')}</div>
<div class="tick" aria-hidden="true"><div>${tick.repeat(4)}</div></div>
${sec('01','Progress','World by <em>world.</em>',`<ol>${w.map(([t,a],k)=>`<li><u>${String(k+1).padStart(2,'0')}</u><span>${esc(t)}</span><progress max="100" value="${pct(a)}"></progress><small>${pct(a)}% of ${a.length}</small></li>`).join('')}</ol>`)}
${sec('02','Analysis','What needs <em>attention.</em>',`<ol>${(pts.length?pts:['All clear.']).map((t,k)=>`<li><u>${String(k+1).padStart(2,'0')}</u><span>${esc(t)}</span></li>`).join('')}</ol>`)}
${sec('03','Notes','Keep it <em>written.</em>',`<textarea data-note rows="8" placeholder="Decisions, ideas, next steps" aria-label="My notes">${esc(D.memo)}</textarea>`)}</div>`}
function today(){const d=new Date(),now=d.toLocaleDateString('en-CA'),wk=new Date(+d+6048e5).toLocaleDateString('en-CA'),o=D.nodes.filter(n=>n.status!=='Done');
const pic=n=>pics(n)[0],due=n=>n.due?'due '+esc(n.due):'no deadline',all=D.nodes.filter(n=>!kids(n.id).length);
const top=[['Overdue',n=>n.due&&n.due<now],['Due in 7 days',n=>n.due>=now&&n.due<=wk],['In progress',n=>n.status==='In progress'],['Blocked',n=>n.status==='Blocked']].map(([t,f])=>{const a=o.filter(f);return `<div><h3>${t} (${a.length})</h3>${a.map(n=>`<button class="tc" data-item="${n.id}" style="--c:${catCol(cat(n))}">${pic(n)?`<img data-i="${pic(n)}" src="${img[pic(n)]||''}" alt="">`:''}<span>${esc(n.name||'Untitled')}<br><small>${esc(cat(n)||'Uncategorised')}, ${due(n)}</small></span></button>`).join('')||'<small>Nothing here.</small>'}</div>`}).join('');
const groups=[...D.tags.Tags,''].map(c=>[c,all.filter(n=>cat(n)===c)]).filter(g=>g[1].length).map(([c,g])=>`<section class="td-sec" style="--c:${catCol(c)}"><h3>${esc(c||'Uncategorised')}<small>${g.filter(n=>n.status==='Done').length} of ${g.length} done</small></h3><div class="td-grid">${g.map(n=>`<button class="as" data-item="${n.id}"><span class="im">${pic(n)?`<img data-i="${pic(n)}" src="${img[pic(n)]||''}" alt="">`:esc([...(n.name||'?')][0].toUpperCase())}</span><span class="nm">${esc(n.name||'Untitled')}</span><span class="st" data-st="${esc(n.status)}"><b>${esc(n.status)}</b><br>${due(n)}</span></button>`).join('')}</div></section>`).join('');
return `<div class="kb">${top}</div><div class="td">${groups||'<div class="pad">No assets yet. Add them in the Table tab.</div>'}</div>`}
function chrome(){const is=(...a)=>a.includes(tab),q=(e,v)=>$(e).hidden=!v;
q('#add',is('Nodes','Status'));q('#q',is('Nodes','Table','Status','Charts','Reviews'));q('#fbtn',is('Nodes','Status','Charts'));$('#count').textContent=D.nodes.length+' nodes';
q('#tool',!is('Home','Today','Profile'))}
document.addEventListener('click',e=>{const x=e.target.closest('button')?.dataset.x;if(x==='undo')step(undo,redo);if(x==='redo')step(redo,undo);if(x==='filters'){showF=!showF;side()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('#lb').hidden=true;sel=link=null;view();editor();return}
if(e.target.closest&&e.target.closest('input,textarea,select'))return;const k=e.key.toLowerCase();
if(e.ctrlKey||e.metaKey){if(k==='z'){e.preventDefault();e.shiftKey?step(redo,undo):step(undo,redo)}if(k==='y'){e.preventDefault();step(redo,undo)}}
else if(k==='n'&&!$('#add').hidden){e.preventDefault();$('#add').click()}else if(k==='f'&&$('#view').classList.contains('cv'))fit()});
const db=new Promise((res,rej)=>{const r=indexedDB.open('glumoOnlineImg',1);r.onupgradeneeded=()=>r.result.createObjectStore('i');r.onsuccess=()=>res(r.result);r.onerror=rej});
db.catch(()=>{});
const idb=(m,fn)=>db.then(d=>new Promise((res,rej)=>{const t=d.transaction('i',m),q=fn(t.objectStore('i'));t.oncomplete=()=>res(q.result);t.onerror=t.onabort=rej}));
const node=()=>D.nodes.find(n=>n.id===sel);
const shown=()=>D.nodes.filter(n=>!n.delReq&&G.every(g=>!F[g].length||F[g].some(t=>eff(n,g).includes(t)))&&(n.name+n.notes).toLowerCase().includes($('#q').value.toLowerCase()));
const opts=v=>ST.map(s=>`<option ${s===v?'selected':''}>${s}</option>`).join('');
const chips=n=>G.flatMap(g=>eff(n,g).map(t=>`<span class="chip ${n.tags[g].includes(t)?'':'inh'}">${esc(t)}</span>`)).join('');
function side(){$('#side').hidden=!showF||!['Nodes','Status','Charts'].includes(tab);
$('#side').innerHTML=`<button data-x="edit" class="${editTags?'on':''}">${editTags?'Finish editing':'Edit tags'}</button> <button data-x="clear">Clear filters</button>`+G.map((g,k)=>`<h3>${g}</h3><div class="tags">${!k&&!editTags?`<button data-x="allw" class="${F.World.length?'':'on'}">All worlds</button>`:''}${D.tags[g].map((t,i)=>editTags?`<div class="row"><input data-ren="${k}:${i}" value="${esc(t)}" aria-label="Rename tag"><button data-rm="${k}:${i}">Delete</button></div>`:`<button data-f="${k}:${i}" class="${F[g].includes(t)?'on':''}">${esc(t)}</button>`).join('')}</div><div class="row"><input id="n${k}" placeholder="New tag"><button data-new="${k}">Add</button></div>`).join('')}
function view(){const v=$('#view'),a=shown(),canvas=tab==='Nodes'||(tab==='Board'&&bw!==null);v.classList.toggle('cv',canvas);$('#add').hidden=tab==='Board';$('#q').hidden=tab==='Board';
const zoom='<button data-z="1.25">Zoom in</button><button data-z="0.8">Zoom out</button><button data-x="home">Recentre</button>';
let tool=`${a.length} of ${D.nodes.length} nodes`,h='';
if(tab==='Nodes'){tool+=zoom+'<button data-x="deoverlap" title="Push apart overlapping nodes">Fix overlaps</button>'+(link?' Select another node to connect or disconnect.':'');
const hidden=new Set();for(let m=true;m;){m=false;D.nodes.forEach(n=>{const q=pa(n);if(q.length&&!hidden.has(n.id)&&q.every(i=>hidden.has(i)||D.nodes.find(p=>p.id===i)?.fold)){hidden.add(n.id);m=true}})}const b=a.filter(n=>!hidden.has(n.id));const lines=b.flatMap(n=>[...(n.links||[]),...pa(n)].map(id=>{const m=a.find(x=>x.id===id);return m?`<line data-from="${n.id}" data-to="${m.id}" x1="${n.x+90}" y1="${n.y+35}" x2="${m.x+90}" y2="${m.y+35}" stroke="#8fb0d8" stroke-width="2"/>`:''})).join('');
h=`<svg width="1" height="1" style="overflow:visible;position:absolute">${lines}</svg>`+b.map(n=>`<div class="node ${n.id===sel||multi.has(n.id)?'on':''} ${COL[n.color]?'col':''}" data-n="${n.id}" style="--nc:${COL[n.color]||'transparent'};left:${n.x}px;top:${n.y}px"><b>${esc(n.name||'Untitled')}</b><div>${(n.imgs||[]).map(i=>`<img data-i="${i}" src="${img[i]||''}" alt="">`).join('')}</div><div>${esc(n.status)}${n.due?', due '+esc(n.due):''}</div>${roll(n)}${chips(n)}</div>`).join('')}
if(tab==='Home')h=home();
if(tab==='Today')h=today();
if(tab==='Status')h=`<div class="kb">${ST.map(s=>`<div data-s="${s}" data-st="${s}"><h3>${s} (${a.filter(n=>n.status===s).length})</h3>${a.filter(n=>n.status===s).map(n=>`<button class="tc" draggable="true" data-open="${n.id}" style="--c:${catCol(cat(n))}"><span>${esc(n.name||'Untitled')}<br><small>${esc([cat(n)||'Uncategorised',D.nodes.find(p=>p.id===n.parent)?.name,n.due].filter(Boolean).join(', '))}</small></span></button>`).join('')}</div>`).join('')}</div>`;
if(tab==='Table'){const t=cxView();tool=t.tool;h=t.h}
if(tab==='Requirements'){const t=reqView();tool=t.tool;h=t.h}
if(tab==='Artists'){const pc=Object.values(D.access||{}).filter(v=>v&&v.pid&&v.mode==='pending').length;tool=`<span>${artists().length} team member${artists().length===1?'':'s'}${pc?` · ${pc} pending approval`:''}</span>`;h=artView()}
if(tab==='Charts'||tab==='Focus'){const now=new Date().toLocaleDateString('en-CA');tool+=`, ${a.filter(n=>n.status==='Done').length} done, ${a.filter(n=>n.due&&n.due<now&&n.status!=='Done').length} overdue`;
h='<div class="charts">'+chart('Status',ST,ST.map(x=>a.filter(n=>n.status===x).length),'pie')+G.map((g,k)=>chart(g,D.tags[g],D.tags[g].map(x=>a.filter(n=>eff(n,g).includes(x)).length),['radar','bar','bar','pie'][k])).join('')+'</div>'}
if(tab==='Board'){
if(bw===null){tool='Choose a world';h=`<div class="pad tiles"><button data-x="allb" class="on">All worlds</button>${D.tags.World.map((t,i)=>`<button data-bw="${i}">${esc(t)}</button>`).join('')}</div>`}
else{if(!D.tags.Tags.includes(bc))bc=D.tags.Tags[0]||null;
const L=boardItems(),cs=[...D.tags.Tags,...(L.some(i=>i.c==='Uncategorised')?['Uncategorised']:[])];if(bf!=='*'&&!cs.includes(bf))bf='*';if(D.tags.Tags.includes(bf))bc=bf;
tool=`<button data-x="worlds">Worlds</button><b>${esc(bw==='*'?'All worlds':bw)}</b><button class="fchip ${bf==='*'?'on':''}" data-bf="*" aria-pressed="${bf==='*'}">All <small>${L.length}</small></button>${cs.map(c=>`<button class="fchip ${bf===c?'on':''}" data-bf="${esc(c)}" aria-pressed="${bf===c}" style="--c:${catCol(c)}">${esc(c)} <small>${L.filter(i=>i.c===c).length}</small></button>`).join('')}${D.tags.Tags.includes(bf)?'<button data-x="img" class="on">Add images</button>':`<details><summary>Add images ▾</summary><div>${D.tags.Tags.map((t,i)=>`<button data-addto="${i}">to ${esc(t)}</button>`).join('')}</div></details>`}<button data-x="arrange">Tidy</button>${bsel?'<button data-x="bopen">Details</button><button data-x="breset">Reset size and angle</button>':''}`+zoom;h=board()}}
chrome();$('#tool').innerHTML=tool;v.innerHTML=canvas?`<div id="world">${h}</div>`:h;pan();winView()}
function pan(){const w=$('#world');if(w)w.style.transform=`translate(${cam.x}px,${cam.y}px) scale(${cam.z})`}
const ratio={};let rt;
const off=k=>(D.off=D.off||{})[k]||[0,0];
function boardItems(){const list=[];D.refs.forEach(r=>{if(bw==='*'||r.w===bw)list.push({id:r.id,c:r.c,s:''})});
D.nodes.forEach(n=>{if(bw==='*'||eff(n,'World').includes(bw))(n.imgs||[]).forEach(id=>(eff(n,'Tags').length?eff(n,'Tags'):['Uncategorised']).forEach(c=>list.push({id,c,s:n.tags.Layers[0]||eff(n,'Layers')[0]||''})))});return list}
function board(){const list=boardItems();let x=0,y=0,row=0,h='';const W=90;
[...D.tags.Tags,'Uncategorised'].forEach(c=>{if(bf!=='*'&&bf!==c)return;const g=list.filter(i=>i.c===c);if(!g.length)return;
const parts=[...new Set(g.map(i=>i.s))].map(s=>{const a=g.filter(i=>i.s===s),n=Math.ceil(Math.sqrt(a.length*1.5)),col=Array(n).fill(0),at=a.map(i=>{const k=col.indexOf(Math.min(...col)),t=W*(ratio[i.id]||1),r=[k*(W+2),col[k],i.id,t];col[k]+=t+2;return r});return{s,at,w:Math.max(n*(W+2),s?120:0),h:Math.max(...col)}});
const gw=Math.max(220,parts.reduce((t,q)=>t+q.w+20,0)),gh=Math.max(...parts.map(q=>q.h))+80;
if(x&&x+gw>1200){x=0;y+=row+70;row=0}
const gk=bw+'|'+c,o=off(gk),X=x+ +o[0],Y=y+ +o[1],gc=esc(c);let px=0;
h+=`<div class="gt" data-g="${gc}" data-head data-b="${esc(gk)}" style="--c:${catCol(c)};left:${X}px;top:${Y}px">${gc}</div>`;
parts.forEach(q=>{if(q.s)h+=`<div class="gs" data-g="${gc}" style="left:${X+px}px;top:${Y+44}px">${esc(q.s)}</div>`;
q.at.forEach(([a,b,id,t])=>{const k=gk+'|'+id,d=off(k),tf=(D.tf||{})[k]||{},s=+tf.s||1,r=+tf.r||0,on=k===bsel;h+=`<div class="ref ${on?'sel':''}" data-g="${gc}" data-b="${esc(k)}" data-id="${id}" style="left:${X+px+a+ +d[0]}px;top:${Y+70+b+ +d[1]}px;width:${W*s}px;height:${t*s}px;rotate:${r}deg"><img data-i="${id}" src="${img[id]||''}" alt="Reference">${on?[0,1,2,3].map(i=>`<span class="rot c${i}"></span><span class="rz c${i}"></span>`).join(''):''}</div>`});px+=q.w+20});
x+=gw+60;row=Math.max(row,gh)});
return h||`<div style="width:320px">${bf==='*'?'No images yet. Add them here or on a node.':'No images in '+esc(bf)+' yet.'}</div>`}
function fit(){const e=[...document.querySelectorAll('#world>div')];if(!e.length)return;const l=Math.min(...e.map(n=>n.offsetLeft)),t=Math.min(...e.map(n=>n.offsetTop)),w=Math.max(...e.map(n=>n.offsetLeft+n.offsetWidth))-l,h=Math.max(...e.map(n=>n.offsetTop+n.offsetHeight))-t,z=Math.max(.15,Math.min(bf==='*'||tab!=='Board'?1.5:3,($('#view').clientWidth-40)/w,($('#view').clientHeight-40)/h));cam={x:20-l*z,y:20-t*z,z};pan()}
function editor(){const n=node();$('#ed').hidden=!n||['Home','Board','Charts','Table','Requirements','Artists','Reviews','Profile'].includes(tab)||(tab==='Today'&&!!win);if(!n)return;
$('#ed').innerHTML=`<div class="wh"><b>${esc(n.name||'Untitled')}</b><button data-x="link">Connect</button><button data-x="dock">Dock / float</button><button data-x="close" aria-label="Close">✕</button></div>${swatches(n.color)}<label>Name<input data-k="name" value="${esc(n.name)}"></label><label>Artist${artSel(n.artist)}</label><label>Requirements<textarea data-k="req" rows="3">${esc(n.req)}</textarea></label>${family(n)}<p><button data-x="nimg" class="on">Add images</button></p><div class="ig">${(n.imgs||[]).map((i,k)=>`<button data-img="${i}"><img data-i="${i}" src="${img[i]||''}" alt=""><br>${esc(mt(i).name||'Image '+(k+1))}<br><small>${esc(mt(i).status)}</small></button>`).join('')}</div><label>Status<select data-k="status">${opts(n.status)}</select></label><label>Deadline<input type="date" data-k="due" value="${esc(n.due)}"></label><label>Notes and reason<textarea data-k="notes" rows="4">${esc(n.notes)}</textarea></label>`+G.map((g,k)=>`<h3>${g}</h3><div class="tags">${D.tags[g].map((t,i)=>`<button data-a="${k}:${i}" class="${n.tags[g].includes(t)?'on':eff(n,g).includes(t)?'inh':''}">${esc(t)}</button>`).join('')}</div>`).join('')+'<p><button data-x="del">Delete node</button></p>'}
const all=()=>{side();view();editor()};
const flip=(a,t)=>a.includes(t)?a.filter(x=>x!==t):[...a,t];
function retag(k,i,to){const g=G[k],old=D.tags[g][i],key=g==='World'?'w':g==='Tags'?'c':null;
if(to===null&&key&&D.refs.some(r=>r[key]===old))return say('Delete its board images first.');
if(to!==null&&(!to||D.tags[g].includes(to)||(!k&&isAll(to))))return;
const map=a=>a.flatMap(t=>t!==old?[t]:to===null?[]:[to]);
if(g==='Tags'){D.nodes.forEach(n=>{if(n.cat===old)n.cat=to===null?'':to});if(cxCat===old)cxCat=to===null?'*':to}D.tags[g]=map(D.tags[g]);F[g]=map(F[g]);D.nodes.forEach(n=>n.tags[g]=map(n.tags[g]));
if(key)D.refs.forEach(r=>{if(r[key]===old)r[key]=to});
if(g==='Tags'&&bf===old)bf=to===null?'*':to;if(bw===old||bc===old){bw=bc=null}save()}
const arm=(b)=>{if(b.dataset.armed)return true;b.dataset.armed=1;b.textContent='Select again';return false};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset,x=d.x,at=s=>s.split(':').map(Number);
if(d.t){V.classList.add('still');const go=leave(d.t);tab=d.t;cam={x:0,y:0,z:1};link=rsel=null;tabs();all();if(win)closeWin();if(go)enter(go)}
else if(d.f){const[k,i]=at(d.f);F[G[k]]=flip(F[G[k]],D.tags[G[k]][i]);all()}
else if(d.a){const[k,i]=at(d.a),n=node();if(G[k]==='Tags'&&n.cat!==undefined){n.tags.Tags=eff(n,'Tags');delete n.cat}n.tags[G[k]]=flip(n.tags[G[k]],D.tags[G[k]][i]);save();view();editor()}
else if(d.rm){if(arm(b)){retag(...at(d.rm),null);all()}}
else if(d.new){const g=G[d.new],v=$('#n'+d.new).value.trim();if(v&&!D.tags[g].includes(v)&&!(g==='World'&&isAll(v))){D.tags[g].push(v);save();all()}}
else if(d.open){sel=d.open;view();editor()}
else if(d.bw){bw=D.tags.World[d.bw];bf='*';view();fit();enter()}
else if(d.bf!==undefined){bf=d.bf;bsel=rsel=null;view();fit();enter()}
else if(d.addto!==undefined){bc=D.tags.Tags[d.addto];target=null;$('#file').click()}
else if(d.z){cam.z=Math.min(4,Math.max(.15,cam.z*d.z));pan()}
else if(x==='edit'){editTags=!editTags;side()}
else if(x==='clear'){G.forEach(g=>F[g]=[]);$('#q').value='';all()}
else if(x==='home'&&tab==='Board')fit();
else if(x==='home'){const a=tab==='Board'&&bw==='*',f=tab==='Nodes'?shown()[0]:refs()[0];cam={x:f?30-(a?f.ax:f.x):0,y:f?30-(a?f.ay:f.y):0,z:1};pan()}
else if(x==='allw'){F.World=[];all()}
else if(x==='allb'){bw='*';bf='*';view();fit();enter()}
else if(x==='kid'){const p=node(),c=kid(p,{});p.fold=false;sel=c.id;save();view();editor()}
else if(x==='steps'){const p=node();['Concept','Art','Animation','Code','Sound'].forEach(s=>{if(!kids(p.id).some(c=>c.name===s))kid(p,{name:s})});p.fold=false;save();view();editor()}
else if(x==='fold'){const p=node();p.fold=!p.fold;save();view();editor()}
else if(d.img)openImg(d.img);
else if(x==='lbclose'){$('#lb').hidden=true;view();editor()}
else if(x==='split'){const id=$('#lb').dataset.id,o=D.nodes.find(n=>(n.imgs||[]).includes(id)),q=mt(id),n={id:uid(),name:q.name,status:q.status,due:q.due,notes:q.notes,artist:q.artist,req:q.req,tags:JSON.parse(JSON.stringify(o.tags)),imgs:[id],links:[o.id],x:o.x+220,y:o.y+40};o.imgs=o.imgs.filter(i=>i!==id);if(D.meta)delete D.meta[id];D.nodes.push(n);sel=n.id;save();$('#lb').hidden=true;view();editor()}
else if(x==='lbdel'){if(arm(b)){const id=$('#lb').dataset.id;D.refs=D.refs.filter(r=>r.id!==id);D.nodes.forEach(n=>n.imgs=(n.imgs||[]).filter(i=>i!==id));drop(id);save();$('#lb').hidden=true;view();editor()}}
else if(x==='arrange'){const p=bw+'|'+bf,mine=k=>bf==='*'?k.startsWith(bw+'|'):k===p||k.startsWith(p+'|');[D.tf||{},D.off||{}].forEach(o=>Object.keys(o).forEach(k=>{if(mine(k))delete o[k]}));bsel=null;save();view();fit()}
else if(x==='worlds'){bw=bc=rsel=null;bf='*';view();enter()}
else if(x==='cats'){bc=rsel=null;view()}
else if(x==='img'){target=null;$('#file').click()}
else if(x==='nimg'){target=sel;$('#file').click()}
else if(d.ri!==undefined){const n=node();n.imgs.splice(+d.ri,1).forEach(drop);save();view();editor()}
else if(x==='delimg'){const id=rsel;D.refs=D.refs.filter(r=>r.id!==id);rsel=null;delete img[id];idb('readwrite',s=>s.delete(id)).catch(()=>{});save();view()}
else if(x==='close'){sel=link=null;view();editor()}
else if(x==='link'){link=sel;if(tab!=='Nodes'){tab='Nodes';tabs()}view()}
else if(x==='del'){if(arm(b)){trashNodes([sel]);sel=link=null;save();all()}}});
const tabs=()=>{const el=$('#tabs'),was=el.querySelector('.on'),p=was&&[was.offsetLeft,was.offsetWidth];el.innerHTML=T.map(t=>`<button data-t="${t}" class="${t===tab?'on':''}">${t}</button>`).join('')+(zc?`<button data-cz="@open" class="${tab==='Focus'?'on':''}">${zc} chart</button><button data-cz="@close" aria-label="Close chart tab">✕</button>`:'')+'<i class="ink"></i>';
const on=el.querySelector('.on'),k=el.lastChild;if(!on)return;const q=[on.offsetLeft,on.offsetWidth];k.style.left=q[0]+'px';k.style.width=q[1]+'px';const c=CC[Math.max(0,T.indexOf(tab==='Focus'?'Charts':tab))%CC.length];k.style.setProperty('--c',c);
if(!p||p[0]===q[0]||calm())return;if(on.offsetLeft<el.scrollLeft||on.offsetLeft+on.offsetWidth>el.scrollLeft+el.clientWidth)el.scrollTo({left:on.offsetLeft-40,behavior:'smooth'});
k.animate([{left:p[0]+'px',width:p[1]+'px'},{left:q[0]+'px',width:q[1]+'px'}],{duration:240,easing:'cubic-bezier(.3,0,.2,1)'})};
$('#add').onclick=()=>{const tg={};G.forEach(g=>tg[g]=[...F[g]]);const i=D.nodes.length,n={id:uid(),name:'',status:ST[0],due:'',notes:'',tags:tg,x:(30-cam.x)/cam.z+(i%3)*200,y:(30-cam.y)/cam.z+(Math.floor(i/3)%4)*120};$('#q').value='';D.nodes.push(n);sel=n.id;save();view();editor();$('#ed [data-k=name]').focus()};
$('#ed').oninput=e=>{const k=e.target.dataset.k;if(k){node()[k]=e.target.value;save();view()}};
document.addEventListener('change',e=>{const d=e.target.dataset,r=e.target.closest('[data-row]');if(d.ren){retag(...d.ren.split(':').map(Number),e.target.value.trim());all()}else if(r&&d.k){const n=D.nodes.find(n=>n.id===r.dataset.row),v=e.target.value;if(d.k==='cat'){n.cat=v;n.tags.Tags=v?[v]:[];save();view()}else if(d.k==='status'){n.status=v;save();view()}else{n[d.k]=v;save()}}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&/^n\d$/.test(e.target.id))$(`[data-new="${e.target.id[1]}"]`).click()});
const V=$('#view');
V.onpointerdown=e=>{if(!V.classList.contains('cv')||e.target.closest('button'))return;e.preventDefault();document.activeElement.blur();
const bi=e.target.closest('[data-b]');if(bi){const els=bi.hasAttribute('data-head')?[...document.querySelectorAll('#world>div')].filter(n=>n.dataset.g===bi.dataset.g):[bi];drag={bi,els:els.map(n=>[n,n.offsetLeft,n.offsetTop]),x:e.clientX,y:e.clientY,moved:false};V.setPointerCapture(e.pointerId);return}
const el=e.target.closest('[data-n],[data-r]'),o=el&&(el.dataset.n?D.nodes.find(n=>n.id===el.dataset.n):D.refs.find(r=>r.id===el.dataset.r)),size=!!e.target.closest('.rz');
const all_=el&&el.dataset.r&&bw==='*',X=all_?'ax':'x',Y=all_?'ay':'y';
const isNodeDrag=!!(el&&el.dataset.n&&o);
const dKids=isNodeDrag?desc(o.id).map(c=>({n:c,el:document.querySelector(`.node[data-n="${c.id}"]`),ox:c.x,oy:c.y})):[];
let dLines=[],dBoxes=[],dNodeEls=[];
if(isNodeDrag){const moveIds=new Set([o.id,...dKids.map(k=>k.n.id)]);const nodeMap=new Map();D.nodes.forEach(n=>nodeMap.set(n.id,n));
const svg=$('#world>svg');if(svg)svg.querySelectorAll('line[data-from][data-to]').forEach(ln=>{if(moveIds.has(ln.dataset.from)||moveIds.has(ln.dataset.to)){const a=nodeMap.get(ln.dataset.from),b=nodeMap.get(ln.dataset.to);if(a&&b)dLines.push([ln,a,b])}});
document.querySelectorAll('.node[data-n]').forEach(ne=>{const id=ne.dataset.n;if(!moveIds.has(id)){const nd=nodeMap.get(id);if(nd)dBoxes.push({id,el:ne,x:nd.x,y:nd.y,w:ne.offsetWidth||180,h:ne.offsetHeight||90})}dNodeEls.push(ne)})}
drag={o,el,size,X,Y,x:e.clientX,y:e.clientY,ox:o?o[X]:cam.x,oy:o?o[Y]:cam.y,w:o&&o.width,kids:dKids,lines:dLines,boxes:dBoxes,lastDrop:null,moved:false,raf:0,lx:e.clientX,ly:e.clientY};V.setPointerCapture(e.pointerId)};
let lineRaf=0;
function updateNodeLines(){lineRaf=0;const svg=$('#world>svg');if(!svg)return;const map=new Map();D.nodes.forEach(n=>map.set(n.id,n));
svg.querySelectorAll('line[data-from][data-to]').forEach(ln=>{const a=map.get(ln.dataset.from),b=map.get(ln.dataset.to);if(!a||!b)return;ln.setAttribute('x1',a.x+90);ln.setAttribute('y1',a.y+35);ln.setAttribute('x2',b.x+90);ln.setAttribute('y2',b.y+35)});
document.querySelectorAll('#world line[data-mfrom]').forEach(ln=>{const a=map.get(ln.dataset.mfrom);if(!a)return;ln.setAttribute('x1',a.x+90);ln.setAttribute('y1',a.y+35)})}
const scheduleLines=()=>{if(!lineRaf)lineRaf=requestAnimationFrame(updateNodeLines)};
function applyDragFrame(){if(!drag)return;drag.raf=0;const dx=drag.lx-drag.x,dy=drag.ly-drag.y,o=drag.o;
if(drag.bi){drag.dx=dx/cam.z;drag.dy=dy/cam.z;drag.els.forEach(([n,l,t])=>{n.style.left=l+drag.dx+'px';n.style.top=t+drag.dy+'px'});return}
if(!o){cam.x=drag.ox+dx;cam.y=drag.oy+dy;return pan()}
if(drag.size){o.width=Math.max(60,drag.w+dx/cam.z);drag.el.style.width=o.width+'px';return}
const mdx=dx/cam.z,mdy=dy/cam.z;o[drag.X]=drag.ox+mdx;o[drag.Y]=drag.oy+mdy;
if(drag.el.dataset.n){drag.el.classList.add('dragging');drag.el.style.transform=`translate3d(${mdx}px,${mdy}px,0)`;
drag.kids.forEach(k=>{k.n.x=k.ox+mdx;k.n.y=k.oy+mdy;if(k.el){k.el.classList.add('dragging');k.el.style.transform=`translate3d(${mdx}px,${mdy}px,0)`}});
drag.lines.forEach(([ln,a,b])=>{ln.setAttribute('x1',a.x+90);ln.setAttribute('y1',a.y+35);ln.setAttribute('x2',b.x+90);ln.setAttribute('y2',b.y+35)});
const r=V.getBoundingClientRect(),wx=(drag.lx-r.left-cam.x)/cam.z,wy=(drag.ly-r.top-cam.y)/cam.z;
const hit=drag.boxes.find(bx=>wx>=bx.x&&wx<=bx.x+bx.w&&wy>=bx.y&&wy<=bx.y+bx.h)||null;
const hitId=hit?hit.id:null;
if(hitId!==drag.lastDrop){if(drag.lastDrop){const prev=drag.boxes.find(b=>b.id===drag.lastDrop);prev?.el.classList.remove('drop')}if(hit)hit.el.classList.add('drop');drag.lastDrop=hitId}}
else{drag.el.style.left=o[drag.X]+'px';drag.el.style.top=o[drag.Y]+'px'}}
V.onpointermove=e=>{if(!drag)return;drag.lx=e.clientX;drag.ly=e.clientY;if(!drag.moved&&Math.abs(e.clientX-drag.x)+Math.abs(e.clientY-drag.y)>4)drag.moved=true;if(!drag.moved)return;if(!drag.raf)drag.raf=requestAnimationFrame(applyDragFrame)};
V.onpointerup=e=>{if(!drag)return;if(drag.raf){cancelAnimationFrame(drag.raf);applyDragFrame()}
if(drag.bi){const{bi,moved,dx,dy}=drag;drag=null;const k=bi.dataset.b;if(moved){const o=off(k);D.off[k]=[+o[0]+dx,+o[1]+dy];save()}else if(bi.dataset.id){{const now=Date.now();if(bsel===k&&now-bt<450)openImg(bi.dataset.id);else{bsel=k;view()}bt=now}}return}
const{o,el,moved,ox,oy,kids:dk,lastDrop}=drag;drag=null;
if(el&&el.dataset.n){el.style.transform='';el.style.left=o.x+'px';el.style.top=o.y+'px'}
if(dk)dk.forEach(k=>{if(k.el){k.el.style.transform='';k.el.style.left=k.n.x+'px';k.el.style.top=k.n.y+'px'}});
document.querySelectorAll('.node.dragging,.node.drop').forEach(x=>x.classList.remove('dragging','drop'));
if(moved){if(o){if(el&&el.dataset.n){const t=lastDrop||over(e,o.id),p=t&&D.nodes.find(n=>n.id===t);if(p&&!pa(o).includes(t)&&!(typeof ROLE!=='undefined'&&ROLE==='team'&&o.lock)){save();view();askParent(o,p,e.shiftKey,ox,oy,dk);return}}save();view()}return}
if(el&&el.dataset.r){rsel=o.id;view()}
else if(el){if(link&&link!==o.id){const a=D.nodes.find(n=>n.id===link);a.links=flip(a.links||[],o.id);link=null;save()}sel=o.id;view();editor()}
else if(rsel||bsel){rsel=bsel=null;view()}};
V.onpointercancel=()=>drag=null;
V.addEventListener('wheel',e=>{if(!V.classList.contains('cv'))return;e.preventDefault();const r=V.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top,z=Math.min(4,Math.max(.15,cam.z*(e.deltaY<0?1.1:.9)));cam.x=mx-(mx-cam.x)*z/cam.z;cam.y=my-(my-cam.y)*z/cam.z;cam.z=z;pan()},{passive:false});
let target=null;
const owner=i=>D.nodes.find(n=>(n.imgs||[]).includes(i)),kids=id=>D.nodes.filter(n=>pa(n).includes(id));
const mt=i=>{const o=owner(i);return own1(o)?o:{name:'',status:ST[0],due:'',notes:'',...(D.meta||{})[i]}};
function kid(p,o){const i=kids(p.id).length,n={id:uid(),name:'',status:ST[0],due:'',notes:'',imgs:[],...o,parent:p.id,tags:{World:[],Tags:[],Layers:[],Sorting:[]},x:p.x+(i%3)*200,y:p.y+200+Math.floor(i/3)*180};D.nodes.push(n);return n}
let bsel=null,bt=0,bh=null;
const multi=new Set(),COL=['#6f93b8','#5c9e98','#83a27b','#bb9c63','#b57d64','#a9708a','#8a7cb5'],swatches=c=>`<div class="sw">${COL.map((h,i)=>`<button data-col="${i}" style="--nc:${h}" class="${c===i?'pick':''}" aria-label="Node color ${i+1}"></button>`).join('')}<button data-col="-1">No color</button></div>`;
document.addEventListener('click',e=>{const id=e.target.closest('button')?.dataset.unp;if(id===undefined)return;const n=node();setPa(n,pa(n).filter(i=>i!==id));save();view();editor()});
document.addEventListener('change',e=>{const how=e.target.dataset.par,v=e.target.value;if(!how||!v)return;const n=node();setPa(n,how==='move'?[v]:[...pa(n),v]);save();view();editor()});
function over(e,id){const no=new Set([id,...desc(id).map(c=>c.id)]);return document.elementsFromPoint(e.clientX,e.clientY).map(x=>x.closest('.node')?.dataset.n).find(t=>t&&!no.has(t))}
const parM=document.body.appendChild(document.createElement('div'));parM.id='parm';parM.hidden=true;
let parCtx=null;
function askParent(o,p,add,ox,oy,dk){parCtx={o,p,add,ox,oy,dk};const cName=esc(o.name||'Untitled'),pName=esc(p.name||'Untitled');
parM.innerHTML=`<div class="kick-card" role="dialog" aria-modal="true" aria-label="Confirm parent node" style="border-color:color-mix(in srgb,var(--ac) 55%,var(--ln))"><div class="kick-head"><div><h3>${add?'Add parent node?':'Make child node?'}</h3><small>Confirm to prevent accidental nesting</small></div></div><p style="margin:0;font-size:13.5px;line-height:1.45">${add?`Link <b>${cName}</b> as a child of <b>${pName}</b> (keeping its existing parents)?`:`Move <b>${cName}</b> under <b>${pName}</b> as a child node?`}</p><div class="kick-foot"><button data-prx="no">Just move here</button><button data-prx="yes" class="on">Yes, make child</button></div></div>`;parM.hidden=false}
parM.onclick=e=>{if(e.target===parM||e.target.closest('[data-prx=no]')){parM.hidden=true;parCtx=null;return}
if(!e.target.closest('[data-prx=yes]')||!parCtx)return;const{o,p,add,ox,oy,dk}=parCtx;parM.hidden=true;parCtx=null;
setPa(o,add?[...new Set([...pa(o),p.id])]:[p.id]);p.fold=false;const i=kids(p.id).indexOf(o);o.x=p.x+(i%3)*200;o.y=p.y+200+Math.floor(i/3)*180;
if(dk)dk.forEach(k=>{k.n.x=k.ox+(o.x-ox);k.n.y=k.oy+(o.y-oy)});save();view();editor();say(`Moved "${o.name||'Untitled'}" under "${p.name||'Untitled'}".`)};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!parM.hidden){parM.hidden=true;parCtx=null;e.stopImmediatePropagation()}},true);
function crosses(a,b,c,d){const s=(p,q,r)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]));return s(a,b,c)!==s(a,b,d)&&s(c,d,a)!==s(c,d,b)}
let knife=null;
$('#mid').addEventListener('contextmenu',e=>{if(tab==='Nodes'&&e.target.closest('#view'))e.preventDefault()});
$('#mid').addEventListener('pointerdown',e=>{if(tab!=='Nodes'||!e.ctrlKey||e.button!==2||!e.target.closest('#view'))return;e.stopPropagation();e.preventDefault();const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('class','cut');s.innerHTML='<polyline/>';document.body.append(s);knife={s,pts:[[e.clientX,e.clientY]]}},true);
document.addEventListener('pointermove',e=>{if(!knife)return;knife.pts.push([e.clientX,e.clientY]);knife.s.firstChild.setAttribute('points',knife.pts.join(' '))});
document.addEventListener('pointerup',()=>{if(!knife)return;const k=knife;knife=null;k.s.remove();const r=$('#view').getBoundingClientRect(),w=k.pts.map(([x,y])=>[(x-r.left-cam.x)/cam.z,(y-r.top-cam.y)/cam.z]),mid=n=>[n.x+90,n.y+35];
const hit=(n,id)=>{const m=D.nodes.find(x=>x.id===id);return !!m&&w.some((q,i)=>i&&crosses(w[i-1],q,mid(n),mid(m)))};let changed=false;
D.nodes.forEach(n=>{const p=pa(n),keep=p.filter(i=>!hit(n,i)),l=n.links||[],kl=l.filter(i=>!hit(n,i));if(keep.length<p.length){setPa(n,keep);changed=true}if(kl.length<l.length){n.links=kl;changed=true}});if(changed){save();view();editor()}});
let zc=null;
document.addEventListener('click',e=>{const el=e.target.closest('[data-cz]');if(!el)return;const v=el.dataset.cz;if(el.tagName==='SECTION'&&(e.target.closest('button')||tab==='Focus'))return;const go=leave(v==='@close'?(tab==='Focus'?'Charts':tab):'Focus');if(v==='@close'){zc=null;if(tab==='Focus')tab='Charts'}else{if(v!=='@open')zc=v;tab='Focus'}tabs();all();if(go)enter(go)});
let ct={};try{ct=JSON.parse(localStorage.getItem('glumoCharts'))||{}}catch(e){}
document.addEventListener('click',e=>{const v=e.target.closest('button')?.dataset.ct;if(v){const[k,t]=v.split(':');ct[k]=t;try{localStorage.setItem('glumoCharts',JSON.stringify(ct))}catch(x){}view()}});
function chart(title,list,c,best){const type=ct[title]||best,col=i=>title==='Status'?`var(--s${i})`:CC[i%CC.length],sum=c.reduce((x,y)=>x+y,0),m=Math.max(1,...c);
const legend=()=>`<ul>${list.map((x,i)=>`<li><i style="background:${col(i)}"></i><span>${esc(x)}</span><b>${c[i]}</b></li>`).join('')}</ul>`;let body;
if(!list.length)body='<p>No tags in this group yet.</p>';
else if(type==='pie'){let at=0;const stops=c.map((v,i)=>{const from=at;at+=sum?v/sum*100:0;return `${col(i)} ${from}% ${at}%`}).join(',');body=`<div class="pie"><div class="donut" style="background:${sum?`conic-gradient(${stops})`:'var(--ln)'}"><span><b>${sum}</b>total</span></div>${legend()}</div>`}
else if(type==='radar'&&list.length>2){const P=(i,r)=>{const t=i/list.length*2*Math.PI-Math.PI/2;return [Math.cos(t)*r,Math.sin(t)*r]},poly=f=>list.map((x,i)=>P(i,f(i)).join(',')).join(' ');
body=`<svg class="radar" viewBox="-190 -125 380 250" role="img" aria-label="${esc(title)} spider chart">${[.25,.5,.75,1].map(k=>`<polygon points="${poly(()=>90*k)}" fill="none" stroke="var(--ln)"/>`).join('')}${list.map((x,i)=>`<path d="M0 0L${P(i,90).join(' ')}" stroke="var(--ln)"/>`).join('')}<polygon class="shape" points="${poly(i=>90*c[i]/m)}" fill="${title==='Status'?'var(--ac)':col(0)}" fill-opacity=".28" stroke="${title==='Status'?'var(--ac)':col(0)}" stroke-width="2"/>${list.map((x,i)=>{const[px,py]=P(i,90*c[i]/m),[lx,ly]=P(i,104);return `<circle cx="${px}" cy="${py}" r="4" fill="${col(i)}"/><text x="${lx}" y="${ly+4}" text-anchor="${Math.abs(lx)<20?'middle':lx>0?'start':'end'}">${esc(x.length>16?x.slice(0,15)+'…':x)} ${c[i]}</text>`}).join('')}</svg>`}
else body=list.map((x,i)=>`<div class="br"><span>${esc(x)}</span><em><i style="width:${c[i]/m*100}%;background:${col(i)};box-shadow:0 0 10px color-mix(in srgb,${col(i)} 50%,transparent)"></i></em><b>${c[i]}</b></div>`).join('')+(type==='radar'?'<p>A spider chart needs at least three tags.</p>':'');
return `<section data-cz="${title}" title="${tab==='Focus'?'':'Click to open in its own tab'}" class="${tab==='Focus'?(zc===title?'big':'gone'):''}"><header class="chh"><h3>${title}</h3>${[['bar','Bar'],['pie','Donut'],['radar','Spider']].map(([t,l])=>`<button data-ct="${title}:${t}" class="${type===t?'on':''}">${l}${t===best?' ★':''}</button>`).join('')}</header>${body}</section>`}
function pa(n){return [n.parent,...(n.also||[])].filter(Boolean)}
function setPa(n,l){n.parent=l[0];n.also=l.slice(1);if(!l.length)n.solo=true}
function doomed(ids){const s=new Set(ids);for(let m=true;m;){m=false;D.nodes.forEach(n=>{const q=pa(n);if(q.length&&!s.has(n.id)&&q.every(i=>s.has(i))){s.add(n.id);m=true}})}return [...s]}
function parents(n){const q=pa(n),no=new Set([n.id,...q,...desc(n.id).map(c=>c.id)]),o=D.nodes.filter(p=>!no.has(p.id)).map(p=>`<option value="${p.id}">${esc(p.name||'Untitled')}</option>`).join('');return `<h3>Parent nodes</h3>${q.map(i=>{const p=D.nodes.find(x=>x.id===i);return `<div class="row"><button data-open="${esc(i)}" style="flex:1">${esc(p?.name||'Untitled')}</button><button data-unp="${esc(i)}">Disconnect</button></div>`}).join('')||'<p>No parent.</p>'}<select data-par="add" aria-label="Also link to a parent"><option value="">Also link to…</option>${o}</select><select data-par="move" aria-label="Move to a parent"><option value="">Move to…</option>${o}</select>`}
function eff(n,g){if(g==='Tags'&&n.cat!==undefined)return n.cat?[n.cat]:[];return [...new Set([...pa(n).flatMap(i=>{const p=D.nodes.find(x=>x.id===i);return p?eff(p,g):[]}),...n.tags[g]])]}
function desc(id){return [...new Set(kids(id).flatMap(c=>[c,...desc(c.id)]))]}
function roll(n){const k=kids(n.id);if(k.length){const d=k.filter(c=>c.status==='Done').length;return `<div>${k.flatMap(c=>c.imgs||[]).slice(0,6).map(i=>`<img data-i="${i}" src="${img[i]||''}" alt="">`).join('')}</div><div>${d} of ${k.length} children done</div><progress max="${k.length}" value="${d}"></progress>`}return !n.parent&&n.imgs&&n.imgs.length?`<div>${n.imgs.filter(i=>mt(i).status==='Done').length} of ${n.imgs.length} images done</div>`:''}
function family(n){return parents(n)+`<h3>Child nodes</h3>${roll(n)}<div class="tags">${kids(n.id).map(c=>`<button data-open="${c.id}">${esc(c.name||'Untitled')} (${esc(c.status)})</button>`).join('')}</div><p><button data-x="kid">Add child</button> <button data-x="steps">Add pipeline steps</button> <button data-x="fold">${n.fold?'Show':'Hide'} children</button></p>`}
function openImg(id){const q=mt(id),f=$('#lbf');$('#lb').dataset.id=id;$('#lbi').src=img[id]||'';f.dataset.mid=id;f.innerHTML=`<label>Name<input data-m="name" value="${esc(q.name)}"></label><label>Status<select data-m="status">${opts(q.status)}</select></label><label>Deadline<input type="date" data-m="due" value="${esc(q.due)}"></label><label>Artist${artSel(q.artist)}</label><label>Requirements<textarea data-m="req" rows="3">${esc(q.req)}</textarea></label><label>Notes<textarea data-m="notes" rows="3">${esc(q.notes)}</textarea></label>`;const r=$('[data-x=lbdel]');r.textContent='Remove image';delete r.dataset.armed;const o=owner(id);$('[data-x=split]').hidden=!o||own1(o);$('#lb').hidden=false}
document.addEventListener('input',e=>{const h=e.target.closest('[data-mid]'),k=e.target.dataset.m;if(h&&k){const i=h.dataset.mid,o=owner(i);if(own1(o))o[k]=e.target.value;else (D.meta=D.meta||{})[i]={...mt(i),[k]:e.target.value};save()}});
const drop=id=>{if(D.meta)delete D.meta[id]};
async function store(f){const b=await createImageBitmap(f),s=Math.min(1,1600/Math.max(b.width,b.height)),cv=document.createElement('canvas');cv.width=b.width*s;cv.height=b.height*s;cv.getContext('2d').drawImage(b,0,0,cv.width,cv.height);const id=uid(),url=cv.toDataURL('image/webp',.85);ratio[id]=cv.height/cv.width;await keepImg(id,url);return id}
async function nodeImages(nid,files){const n=D.nodes.find(x=>x.id===nid);if(!n)return;const many=files.length>1||kids(n.id).length;for(const f of files){if(!f.type.startsWith('image/'))continue;try{const id=await store(f);many?kid(n,{name:f.name.replace(/\.[^.]*$/,''),imgs:[id]}):(n.imgs=n.imgs||[]).push(id);save()}catch(e){say('An image could not be saved.')}}view();editor()}
async function addImages(files){if(tab!=='Board'||bw===null||!bc)return;const w=bw==='*'?'':bw,c=bc,a=bw==='*';let i=refs().length;
for(const f of files){if(!f.type.startsWith('image/'))continue;try{const id=await store(f);D.refs.push({id,w,c,x:(30-cam.x)/cam.z+(i%4)*260,y:(30-cam.y)/cam.z+Math.floor(i/4)*260,width:240,...(a?{ax:(30-cam.x)/cam.z+(i%4)*260,ay:(30-cam.y)/cam.z+Math.floor(i/4)*260}:{})});i++;save();say('Added to '+c+'.')}catch(e){say('An image could not be saved.')}}if(bf!=='*'&&bf!==c)bf='*';view()}
$('#file').onchange=e=>{const f=[...e.target.files];target?nodeImages(target,f):addImages(f);e.target.value=''};
V.ondragover=e=>e.preventDefault();document.addEventListener('dragstart',e=>{const id=e.target.dataset&&e.target.dataset.open;if(id)e.dataTransfer.setData('text',id)});
V.ondrop=e=>{e.preventDefault();if(tab==='Status'){const s=e.target.closest('[data-s]'),n=D.nodes.find(x=>x.id===e.dataTransfer.getData('text'));if(s&&n){n.status=s.dataset.s;save();view();editor()}return}if(tab==='Requirements'){const c=e.target.closest('[data-req]');if(c)upload('req',c.dataset.req,[...e.dataTransfer.files]);return}const row=tab==='Table'&&e.target.closest('[data-row]');if(tab==='Table'){if(row)cxImage(row.dataset.row,e.dataTransfer.files);return}const el=e.target.closest('[data-n]'),f=[...e.dataTransfer.files];const g=e.target.closest('[data-g]');if(g&&D.tags.Tags.includes(g.dataset.g))bc=g.dataset.g;el?nodeImages(el.dataset.n,f):addImages(f)};
document.addEventListener('paste',e=>{const f=[...e.clipboardData.files];if(tab==='Reviews'&&f.length){const card=document.activeElement?.closest?.('[data-rvc]')||document.querySelector('.rv-card:hover');if(card){e.preventDefault();addQcFiles(card.dataset.rvc,f);return}}if(win)return void(f.length&&upload('item',win,f));if(tab==='Table'||tab==='Requirements'||tab==='Artists'){const c=document.activeElement.closest('[data-req]');if(c&&f.length)upload('req',c.dataset.req,f);return}tab!=='Board'&&sel?nodeImages(sel,f):addImages(f)});
$('#q').oninput=view;
$('#bk').onclick=()=>{$('#bp').hidden=!$('#bp').hidden;$('#ta').value=JSON.stringify(D)};
$('#rs').onclick=()=>{try{const j=JSON.parse($('#ta').value),id=s=>/^\w+$/.test(s);if(!G.every(g=>Array.isArray(j.tags[g]))||!j.nodes.every(n=>id(n.id)&&(n.imgs||[]).every(id)&&G.every(g=>Array.isArray(n.tags[g]))&&isFinite(n.x)&&isFinite(n.y))||!(j.reqs=j.reqs||[]).every(r=>id(r.id)&&(r.imgs||[]).every(id))||!j.nodes.every(n=>(n.reqs||[]).every(id))||!(j.artists=j.artists||[]).every(a=>typeof a==='string')||!(j.refs=j.refs||[]).every(r=>id(r.id)&&isFinite(r.x)&&isFinite(r.y)&&isFinite(r.width)))throw 0;if(TEAM)return;if(D.nodes.length&&!confirm(`Replace the online board (${D.nodes.length} nodes) with this backup (${j.nodes.length} nodes)? Everyone will see the change. You can undo it until you close this page.`))return;{const{access,pics,owner,presence}=D;D={...cleanBoard(j),access,pics,owner,presence}}sel=null;save();load();say('Restored.')}catch(e){say('That text is not a board backup.')}};
const qcImgIds=()=>[...D.nodes,...(D.trash||[])].flatMap(n=>[...(n.revFeedback?.imgs||[]),...(n.revReply?.imgs||[]),...(Array.isArray(n.revHistory)?n.revHistory.flatMap(h=>[...(h.imgs||[]),...(h.replyImgs||[])]):[])]);
function load(){all();loadImages()}
/* ---------- images: this browser first, then Google Drive ---------- */
const goodImg=u=>typeof u==='string'&&/^data:image\/(webp|png|jpeg|gif);base64,[A-Za-z0-9+\/=]+$/.test(u);
const asked=new Set(),tries={};let wantQ=[],wantT=0,busyGet=0,upBusy=false,upMore=false,driveMsg='';
const driveState=t=>{driveMsg=t;$('#drive').textContent=t};
function gotImg(k,u){img[k]=u;const im=new Image();im.onload=()=>{ratio[k]=im.height/im.width;if(tab==='Board'&&bw!==null&&!drag){clearTimeout(rt);rt=setTimeout(view,150)}};im.src=u;document.querySelectorAll(`[data-i="${k}"]`).forEach(el=>el.src=u)}
const imageIds=()=>[...new Set([...D.refs.map(r=>r.id),...D.nodes.flatMap(n=>n.imgs||[]),...(D.trash||[]).flatMap(n=>n.imgs||[]),...(D.reqs||[]).flatMap(r=>r.imgs||[]),...qcImgIds()])];
function loadImages(){imageIds().forEach(k=>{if(img[k]||asked.has(k))return;asked.add(k);idb('readonly',s=>s.get(k)).catch(()=>null).then(u=>{if(u)gotImg(k,u);else{wantQ.push(k);clearTimeout(wantT);wantT=setTimeout(fetchImgs,60)}})})}
async function fetchImgs(){if(!C.hasDrive||busyGet>=3||!wantQ.length)return;const ids=wantQ.splice(0,6);busyGet++;fetchImgs();let files={};
try{files=(await C.drive('get',{ids})).files||{};if(driveMsg.startsWith('Images'))driveState('')}catch(e){driveState('Images could not be loaded: '+e.message)}
busyGet--;ids.forEach(k=>{const u=files[k];if(goodImg(u)){gotImg(k,u);idb('readwrite',s=>s.put(u,k)).catch(()=>{})}else if((tries[k]=(tries[k]||0)+1)<6)setTimeout(()=>{wantQ.push(k);fetchImgs()},8000*tries[k])});fetchImgs()}
// New images wait in this browser until Drive has them, even after a reload
async function sendImgs(){if(!C.hasDrive)return;if(upBusy){upMore=true;return}upBusy=true;upMore=false;try{const all=(await idb('readonly',s=>s.getAllKeys())).filter(k=>String(k).startsWith('up:'));let left=all.length;
for(const k of all){driveState(`Uploading ${left} image${left===1?'':'s'}…`);const id=k.slice(3),data=await idb('readonly',s=>s.get(id));if(data)await C.drive('put',{id,data});await idb('readwrite',s=>s.delete(k));left--}if(all.length)driveState('')}catch(e){driveState('Images wait for upload: '+e.message);upMore=false}upBusy=false;if(upMore)sendImgs()}
const keepImg=async(id,url)=>{img[id]=url;await idb('readwrite',s=>{s.put('1','up:'+id);return s.put(url,id)});sendImgs()};
setInterval(sendImgs,30000);addEventListener('online',sendImgs);
function out(filename,data){const u=URL.createObjectURL(new Blob([data],{type:filename.endsWith('.csv')?'text/csv':'application/json'})),l=document.createElement('a');l.href=u;l.download=filename;l.click();setTimeout(()=>URL.revokeObjectURL(u),2000);say('Exported.')}
const shared=()=>{const{access,pics,owner,presence,reviews,...b}=D;return b};
$('#xj').onclick=()=>{const images={};imageIds().forEach(k=>{if(img[k])images[k]=img[k]});out('glumo-backup.json',JSON.stringify({...shared(),images}))};
$('#xc').onclick=()=>{const c=v=>{v=String(v??'');if(/^[=+\-@]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
const rows=[['Name','Category','Artist','Requirements','Status','Deadline',...G.filter(g=>g!=='Tags'),'Notes','Images'],...shown().flatMap(n=>[[n.name,cat(n),n.artist,reqText(n),n.status,n.due,...G.filter(g=>g!=='Tags').map(g=>eff(n,g).join('; ')),n.notes,(n.imgs||[]).length],...(n.parent?[]:n.imgs||[]).map((i,k)=>{const q=mt(i);return [n.name+' / '+(q.name||'Image '+(k+1)),cat(n),q.artist,q.req,q.status,q.due,...G.filter(g=>g!=='Tags').map(g=>eff(n,g).join('; ')),q.notes,1]})])];
out('glumo-table.csv','\ufeff'+rows.map(r=>r.map(c).join(',')).join('\r\n'))};
$('#imp').onclick=()=>$('#jf').click();
$('#jf').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const j=JSON.parse(await f.text());for(const[k,u] of Object.entries(j.images||{}))if(/^\w+$/.test(k)&&/^data:image\/[\w+]+;base64,[A-Za-z0-9+\/=]+$/.test(u))await keepImg(k,u);delete j.images;$('#ta').value=JSON.stringify(j);$('#rs').click()}catch(x){say('That file could not be imported.')}};
if(!TEAM){
D.nodes.forEach(n=>{const i=(n.imgs||[])[0],m=(D.meta||{})[i];if(n.imgs&&n.imgs.length===1&&m){['name','due','notes','artist','req'].forEach(k=>{if(!n[k]&&m[k])n[k]=m[k]});if(n.status===ST[0]&&m.status)n.status=m.status;delete D.meta[i];save()}});
D.nodes.filter(n=>!n.parent&&(n.imgs||[]).length>1).forEach(n=>{n.imgs.forEach(i=>{const q=mt(i);kid(n,{name:q.name,status:q.status,due:q.due,notes:q.notes,artist:q.artist,req:q.req,imgs:[i]});if(D.meta)delete D.meta[i]});n.imgs=[];save()});
}
document.addEventListener('pointermove',e=>{if(e.buttons||drag||gs||!e.target.closest)return;const c=e.target.closest('.ref,.tiles button,.kb button,.ig button,.as');if(!c)return;const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;c.style.setProperty('--mx',x*100+'%');c.style.setProperty('--my',y*100+'%');c.style.setProperty('--rx',(.5-y)*10+'deg');c.style.setProperty('--ry',(x-.5)*10+'deg')},{passive:true});
document.addEventListener('input',e=>{if(e.target.dataset.note!==undefined){D.memo=e.target.value;save()}});
document.addEventListener('click',e=>document.querySelectorAll('details[open]').forEach(d=>{if(!d.contains(e.target)||e.target.closest('button'))d.open=false}));
const E=$('#ed');E.classList.add('float');let wd=null;
E.addEventListener('pointerdown',e=>{const h=e.target.closest('.wh');if(!h||e.target.closest('button')||!E.classList.contains('float'))return;const r=E.getBoundingClientRect();wd={x:e.clientX-r.left,y:e.clientY-r.top};E.setPointerCapture(e.pointerId);e.preventDefault()});
E.addEventListener('pointermove',e=>{if(!wd)return;E.style.left=Math.max(0,Math.min(innerWidth-80,e.clientX-wd.x))+'px';E.style.top=Math.max(0,Math.min(innerHeight-40,e.clientY-wd.y))+'px';E.style.right='auto'});
E.addEventListener('pointerup',()=>wd=null);E.addEventListener('pointercancel',()=>wd=null);
document.addEventListener('click',e=>{if(e.target.closest('button')?.dataset.x==='dock'){E.classList.toggle('float');E.style.cssText=''}});
const root=document.documentElement,theme=t=>{root.dataset.th=t;try{localStorage.setItem('glumoTheme',t)}catch(e){}};
try{theme(localStorage.getItem('glumoTheme')||'grey')}catch(e){theme('grey')}
document.addEventListener('click',e=>{const t=e.target.closest('button')?.dataset.th;if(t)theme(t)});
const splitter=(panel,place,dir)=>{const d=document.createElement('div');d.className='split';d.title='Drag to resize, double-click to reset';panel[place](d);let on=false;d.onpointerdown=e=>{on=true;d.setPointerCapture(e.pointerId);e.preventDefault()};d.onpointermove=e=>{if(!on)return;const r=panel.getBoundingClientRect(),w=dir>0?e.clientX-r.left:r.right-e.clientX;panel.style.width=Math.max(160,Math.min(innerWidth*.6,w))+'px'};d.onpointerup=d.onpointercancel=()=>on=false;d.ondblclick=()=>panel.style.width=''};
splitter($('#side'),'after',1);splitter(E,'before',-1);
const SB=document.createElement('div');SB.id='selbar';SB.hidden=true;$('#mid').append(SB);
function selbar(){SB.hidden=tab!=='Nodes'||multi.size<2;if(!SB.hidden)SB.innerHTML=`<b>${multi.size} selected</b>${swatches()}<select aria-label="Set status"><option value="">Set status</option>${opts()}</select>${G.map((g,k)=>`<select data-bulk="${k}" aria-label="${g}"><option value="">${g}</option>${D.tags[g].map((t,i)=>`<option value="${i}">${D.nodes.filter(n=>multi.has(n.id)).every(n=>eff(n,g).includes(t))?"✓ ":""}${esc(t)}</option>`).join("")}</select>`).join("")}<button data-g="del">Delete</button><button data-g="clear">Clear</button>`}
const redraw=()=>{view();editor();selbar()};
SB.onchange=e=>{const k=e.target.dataset.bulk;if(k!==undefined){if(!e.target.value)return;const g=G[k],t=D.tags[g][e.target.value],L=D.nodes.filter(n=>multi.has(n.id)),off=L.every(n=>n.tags[g].includes(t));
L.forEach(n=>{if(g==='Tags'&&n.cat!==undefined){n.tags[g]=n.cat?[n.cat]:[];delete n.cat}n.tags[g]=off?n.tags[g].filter(x=>x!==t):[...new Set([...n.tags[g],t])]});save();redraw();return}if(e.target.value){D.nodes.forEach(n=>{if(multi.has(n.id))n.status=e.target.value});save();redraw()}};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
if(d.col!==undefined){D.nodes.forEach(n=>{if(multi.size>1?multi.has(n.id):n.id===sel)n.color=+d.col});save();redraw()}
if(d.g==='clear'){multi.clear();sel=null;redraw()}
if(d.g==='del'&&arm(b)){trashNodes([...multi]);multi.clear();sel=null;save();redraw()}
if(d.t||d.x==='undo'||d.x==='redo'){multi.clear();selbar()}});
let space=false,gs=null;
document.addEventListener('keydown',e=>{if(e.target.closest&&e.target.closest('input,textarea,select'))return;if(e.code==='Space'){space=true;if(tab==='Nodes')e.preventDefault()}if(e.key==='Escape'){multi.clear();selbar()}if(e.key==='Delete'&&multi.size>1)SB.querySelector('[data-g=del]')?.click()},true);
document.addEventListener('keyup',e=>{if(e.code==='Space')space=false});
$('#mid').addEventListener('pointerdown',e=>{if(tab!=='Nodes'||link||space||e.button!==0||e.pointerType==='touch'||!e.target.closest('#view')||e.target.closest('button'))return;
const el=e.target.closest('[data-n]'),id=el&&el.dataset.n,add=e.shiftKey||e.ctrlKey||e.metaKey;
if(el&&!add&&!(multi.size>1&&multi.has(id))){multi.clear();selbar();return}
e.stopPropagation();e.preventDefault();document.activeElement.blur();
if(el&&add){if(!multi.size&&sel)multi.add(sel);multi.has(id)?multi.delete(id):multi.add(id);sel=multi.size===1?[...multi][0]:null;redraw();return}
if(el){const ids=new Set([...multi].flatMap(i=>[i,...desc(i).map(c=>c.id)]));gs={x:e.clientX,y:e.clientY,set:D.nodes.filter(n=>ids.has(n.id)).map(n=>[n,n.x,n.y,document.querySelector(`.node[data-n="${n.id}"]`)])};return}
const box=document.createElement('div');box.className='marq';document.body.append(box);gs={x:e.clientX,y:e.clientY,box,add}},true);
document.addEventListener('pointermove',e=>{if(!gs)return;const dx=e.clientX-gs.x,dy=e.clientY-gs.y;if(gs.box){Object.assign(gs.box.style,{left:Math.min(gs.x,e.clientX)+'px',top:Math.min(gs.y,e.clientY)+'px',width:Math.abs(dx)+'px',height:Math.abs(dy)+'px'})}else if(gs.moved||Math.abs(dx)+Math.abs(dy)>4){gs.moved=true;gs.dx=dx/cam.z;gs.dy=dy/cam.z;if(!gs.raf)gs.raf=requestAnimationFrame(()=>{if(!gs)return;gs.raf=0;gs.set.forEach(([n,x,y,el])=>{n.x=x+gs.dx;n.y=y+gs.dy;if(el){el.classList.add('dragging');el.style.transform=`translate3d(${gs.dx}px,${gs.dy}px,0)`}});updateNodeLines()})}});
document.addEventListener('pointerup',()=>{if(!gs)return;const g=gs;gs=null;if(g.raf)cancelAnimationFrame(g.raf);if(!g.box){g.set.forEach(([n,,,el])=>{if(el){el.classList.remove('dragging');el.style.transform='';el.style.left=n.x+'px';el.style.top=n.y+'px'}});if(g.moved){save();updateNodeLines()}return}
const r=g.box.getBoundingClientRect();g.box.remove();if(!g.add)multi.clear();if(r.width+r.height>6)document.querySelectorAll('.node').forEach(n=>{const q=n.getBoundingClientRect();if(q.left<r.right&&q.right>r.left&&q.top<r.bottom&&q.bottom>r.top)multi.add(n.dataset.n)});sel=multi.size===1?[...multi][0]:null;redraw()});
document.addEventListener('click',e=>{const x=e.target.closest('button')?.dataset.x;if(x==='worlds'){bsel=null;view()}if(x==='bopen'&&bsel)openImg(bsel.split('|').pop());if(x==='breset'&&bsel){if(D.tf)delete D.tf[bsel];save();view()}});
$('#mid').addEventListener('pointerdown',e=>{const h=e.target.closest('.ref.sel .rz,.ref.sel .rot')||(e.ctrlKey&&e.target.closest('.ref'));if(!h||e.button!==0)return;e.stopPropagation();e.preventDefault();const el=h.classList.contains('ref')?h:h.parentNode,r=el.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,t=(D.tf||{})[el.dataset.b]||{};
bh={el,cx,cy,rot:!h.classList.contains('rz'),s0:+t.s||1,r0:+t.r||0,s:+t.s||1,r:+t.r||0,d0:Math.hypot(e.clientX-cx,e.clientY-cy)||1,a0:Math.atan2(e.clientY-cy,e.clientX-cx),w:el.offsetWidth,h:el.offsetHeight,l:el.offsetLeft,t:el.offsetTop,dx:0,dy:0}},true);
document.addEventListener('pointermove',e=>{if(!bh)return;const b=bh;if(b.rot){b.r=b.r0+(Math.atan2(e.clientY-b.cy,e.clientX-b.cx)-b.a0)*180/Math.PI;if(e.shiftKey)b.r=Math.round(b.r/15)*15;b.el.style.rotate=b.r+'deg'}else{b.s=Math.max(.3,Math.min(12,b.s0*Math.hypot(e.clientX-b.cx,e.clientY-b.cy)/b.d0));const k=b.s/b.s0;b.dx=(b.w-b.w*k)/2;b.dy=(b.h-b.h*k)/2;Object.assign(b.el.style,{width:b.w*k+'px',height:b.h*k+'px',left:b.l+b.dx+'px',top:b.t+b.dy+'px'})}});
document.addEventListener('pointerup',()=>{if(!bh)return;const b=bh,k=b.el.dataset.b,o=off(k);bh=null;(D.tf=D.tf||{})[k]={s:b.s,r:b.r};D.off[k]=[+o[0]+b.dx,+o[1]+b.dy];save();view()});
/* ---------- category table ---------- */
const CC=['#c9a96a','#4fa58a','#6c8fd6','#9a7fc7','#c2707c','#b9855a','#4f9bb0','#98a86a'];
const catCol=c=>{const i=D.tags.Tags.indexOf(c);return i<0?'#8a919c':CC[i%CC.length]};
let cxCat='*',cxArt='*';
const cat=n=>{const c=n.cat!==undefined?n.cat:eff(n,'Tags')[0];return D.tags.Tags.includes(c)?c:''};
const own1=o=>!!o&&!!(o.parent||o.solo||(o.imgs||[]).length===1);
const pics=n=>(n.imgs&&n.imgs.length)?n.imgs:kids(n.id).flatMap(k=>k.imgs||[]);
const reqs=()=>D.reqs=D.reqs||[];
const reqOf=n=>(n.reqs||[]).map(i=>reqs().find(r=>r.id===i)).filter(Boolean);
const reqText=n=>[...reqOf(n).map(r=>(r.name||'Requirement')+(r.text?': '+r.text:'')),n.req].filter(Boolean).join('\n');
const thumbs=(ids,del)=>ids.map(i=>`<span class="rq-th"><button data-zoom="${i}" aria-label="Enlarge image"><img data-i="${i}" src="${img[i]||''}" alt=""></button>${del?`<button class="rq-x" data-unimg="${del}|${i}" aria-label="Remove image">✕</button>`:''}</span>`).join('');
const reqBlock=(n,big)=>reqOf(n).map(r=>`<div class="rq-chip"><div class="rq-top"><b>${esc(r.name||'Untitled requirement')}</b><button class="rq-x" data-unreq="${n.id}|${r.id}" aria-label="Remove requirement">✕</button></div>${r.text?`<p>${esc(r.text)}</p>`:''}<div class="rq-imgs ${big?'rq-big':''}">${thumbs(r.imgs||[])}</div></div>`).join('')+(reqs().length?`<select data-addreq="${n.id}" aria-label="Add a saved requirement"><option value="">+ Add saved requirement</option>${reqs().filter(r=>!(n.reqs||[]).includes(r.id)).map(r=>`<option value="${r.id}">${esc(r.name||'Untitled requirement')}</option>`).join('')}</select>`:`<p><button data-t="Requirements">Create a saved requirement</button></p>`);
function cxRow(n){const im=pics(n),name=esc(n.name||'Untitled');
return `<div class="cx-row" data-row="${n.id}">
<button class="cx-pic ${im.length?'has':''}" ${im.length?`data-item="${n.id}"`:`data-pic="${n.id}"`} aria-label="${im.length?'Open':'Add image to'} ${name}">${im.length?`<img data-i="${im[0]}" src="${img[im[0]]||''}" alt="">${im.length>1?`<i>+${im.length-1}</i>`:''}`:'+ Image'}</button>
<div class="cx-name"><button class="cx-title" data-item="${n.id}">${name}</button><select data-k="cat" aria-label="Category"><option value="">Uncategorised</option>${D.tags.Tags.map(t=>`<option ${t===cat(n)?'selected':''}>${esc(t)}</option>`).join('')}</select></div>
<label class="cx-artist"><span>Artist</span>${artSel(n.artist)}</label>
<div class="cx-req">${reqBlock(n)}<textarea data-k="req" rows="2" aria-label="Extra requirements" placeholder="Extra notes for this item">${esc(n.req)}</textarea></div>
<label class="cx-stat"><span>Status</span><select data-k="status" data-st="${esc(n.status)}">${opts(n.status)}</select></label>
<label class="cx-due"><span>Deadline</span><input type="date" data-k="due" value="${esc(n.due)}"></label>
<button class="cx-del" data-kill="${n.id}" aria-label="Delete ${name}">✕</button></div>`}
function cxView(){const s=$('#q').value.toLowerCase();
const names=artists();
if(cxArt!=='*'&&!names.includes(cxArt))cxArt='*';
if(cxCat!=='*'&&cxCat!==''&&!D.tags.Tags.includes(cxCat))cxCat='*';
const list=D.nodes.filter(n=>!kids(n.id).length&&(cxArt==='*'||(n.artist||'').trim()===cxArt)&&[n.name,n.artist,reqText(n),n.notes].join(' ').toLowerCase().includes(s));
const cats=[...D.tags.Tags,''].filter(c=>(cxCat==='*'||c===cxCat)&&(c||list.some(n=>!cat(n))));
const tool=`<select data-cxf="cat" aria-label="Show category"><option value="*">All categories</option>${D.tags.Tags.map(t=>`<option ${t===cxCat?'selected':''}>${esc(t)}</option>`).join('')}</select><select data-cxf="art" aria-label="Show artist"><option value="*">All artists</option>${names.map(t=>`<option ${t===cxArt?'selected':''}>${esc(t)}</option>`).join('')}</select><span>${list.filter(n=>cxCat==='*'||cat(n)===cxCat).length} shown</span>`;
const body=cats.map(c=>{const g=list.filter(n=>cat(n)===c),i=D.tags.Tags.indexOf(c),col=c?CC[i%CC.length]:'#8a919c';
return `<section class="cx-sec" style="--c:${col}"><div class="cx-head">${c?`<input data-ren="1:${i}" value="${esc(c)}" aria-label="Category name">`:'<b class="nm">Uncategorised</b>'}<small>${g.filter(n=>n.status==='Done').length} of ${g.length} done</small><button data-cxadd="${i}">+ Add item</button></div>${g.length?`<div class="cx-cols"><span>Image</span><span>Name</span><span>Artist</span><span>Requirements</span><span>Status</span><span>Deadline</span><span></span></div>${g.map(cxRow).join('')}`:'<div class="cx-empty">No items yet.</div>'}</section>`}).join('');
return {tool,h:`<div class="cx">${body}<div class="cx-new"><input id="cxnew" placeholder="New category" aria-label="New category"><button data-cxcat>Add category</button></div></div>`}}
function cxImage(id,files){const n=D.nodes.find(x=>x.id===id),f=[...files].find(f=>f.type.startsWith('image/'));if(!n||!f)return;
store(f).then(k=>{(n.imgs=n.imgs||[]).push(k);if(D.meta)delete D.meta[k];save();view()}).catch(()=>say('An image could not be saved.'))}
let cxTarget=null;
const cxFile=document.createElement('input');cxFile.type='file';cxFile.accept='image/*';cxFile.hidden=true;document.body.append(cxFile);
cxFile.onchange=()=>{cxImage(cxTarget,cxFile.files);cxFile.value=''};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
if(d.pic){cxTarget=d.pic;cxFile.click()}
else if(d.cxadd!==undefined){const c=D.tags.Tags[+d.cxadd]||'',tg={};G.forEach(g=>tg[g]=[]);if(c)tg.Tags=[c];const i=D.nodes.length,n={id:uid(),name:'',status:ST[0],due:'',notes:'',artist:cxArt==='*'?'':cxArt,req:'',cat:c,solo:true,tags:tg,x:30+(i%3)*200,y:30+(Math.floor(i/3)%4)*120};$('#q').value='';D.nodes.push(n);save();openItem(n.id,b);W?.querySelector('[data-k=name]')?.focus({preventScroll:true})}
else if(d.kill){if(!b.dataset.armed){b.dataset.armed=1;b.textContent=kids(d.kill).length?'Delete with its parts?':'Delete?';return}
trashNodes([d.kill]);if(sel&&!D.nodes.some(n=>n.id===sel))sel=null;save();view()}
else if(d.cxcat!==undefined){const v=$('#cxnew').value.trim();if(v&&!D.tags.Tags.includes(v)){D.tags.Tags.push(v);cxCat='*';save();view()}}});
document.addEventListener('input',e=>{const r=e.target.closest('[data-row]'),k=e.target.dataset.k;if(!r||!['name','artist','req'].includes(k))return;const n=D.nodes.find(x=>x.id===r.dataset.row);if(n){n[k]=e.target.value;save()}});
document.addEventListener('change',e=>{const f=e.target.dataset.cxf;if(f){if(f==='cat')cxCat=e.target.value;else cxArt=e.target.value;view()}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='cxnew')$('[data-cxcat]').click()});
/* ---------- requirements tab + item tabs ---------- */
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches,ease=v=>getComputedStyle(root).getPropertyValue(v).trim();
// page change: the new page appears in a circle that grows from its tab, over the old page
let going=null;
function leave(to){if(to===tab||calm())return false;going?.();const M=$('#mid'),A=$('#main'),b=M.getBoundingClientRect(),m=A.getBoundingClientRect(),y=V.scrollTop;
const g=document.createElement('div'),bar=$('#tool').cloneNode(true),pg=document.createElement('div');g.className='leave';g.inert=true;g.style.cssText=`left:${b.left-m.left}px;top:${b.top-m.top}px;width:${b.width}px;height:${b.height}px`;pg.style.background=getComputedStyle(V).background;pg.className=V.className;
const w=$('#world');if(w){w.style.position='absolute';w.style.transformOrigin='0 0'}pg.append(...V.childNodes);g.append(bar,pg);g.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));A.append(g);pg.scrollTop=y;V.scrollTop=0;A.classList.add('moving');return true}
function enter(paged){if(calm())return;if(!paged){V.animate([{transform:'scale(.95)',opacity:.3},{transform:'none',opacity:1}],{duration:260,easing:'cubic-bezier(.2,.9,.25,1)'});return}
const M=$('#mid'),A=$('#main'),o=A.querySelector('.leave');if(!o)return;const b=M.getBoundingClientRect(),t=$('#tabs .on').getBoundingClientRect(),x=t.left+t.width/2-b.left,R=Math.hypot(Math.max(x,b.width-x),b.height);
const a=M.animate([{clipPath:`circle(0px at ${x}px 0px)`},{clipPath:`circle(${R}px at ${x}px 0px)`}],{duration:520,easing:'cubic-bezier(.45,0,.25,1)',fill:'both'}),end=going=()=>{clearTimeout(k);if(going===end)going=null;a.cancel();o.remove();A.classList.remove('moving')},k=setTimeout(end,520)}
let W=null;
const behind=on=>{document.querySelectorAll('body>header,#tabs,#bp,#main,body>footer').forEach(e=>e.inert=on);document.body.classList.toggle('focus',on)};
const spot=id=>{const e=V.querySelector(`[data-row="${id}"] .cx-pic,.as[data-item="${id}"],.ar-it[data-item="${id}"],.tc[data-item="${id}"]`);if(!e)return null;const r=e.getBoundingClientRect(),v=V.getBoundingClientRect();return r.bottom>v.top&&r.top<v.bottom?e:null};
const squash=(w,r)=>{const b=w.getBoundingClientRect();return `translate(${r.left-b.left}px,${r.top-b.top}px) scale(${r.width/b.width},${r.height/b.height})`};
function openItem(id,el){if(win)return;const from=(el?.closest('.cx-row')?.querySelector('.cx-pic')||el||V).getBoundingClientRect(),n=D.nodes.find(x=>x.id===id);if(!n)return;
win=id;sel=link=null;const wrap=document.createElement('div'),src=img[pics(n)[0]];wrap.className='wrap';
wrap.innerHTML=`<div class="win fresh" role="dialog" aria-modal="true" aria-labelledby="wtitle" tabindex="-1"><div class="wt"><span class="lights"><button class="x" data-wx="close" aria-label="Close" title="Close (Esc)">✕</button><i></i><button class="m" data-wx="max" aria-label="Fill the screen or restore" title="Fill the screen">＋</button></span><b id="wtitle"></b><span></span></div><div class="wb"></div>${src?`<img class="ghost" src="${src}" alt="">`:'<div class="ghost"></div>'}</div>`;
document.body.append(wrap);W=wrap.firstChild;view();editor();behind(true);
const w=W,g=w.querySelector('.ghost');let mv=null;
if(!calm()){wrap.animate([{opacity:0},{opacity:1}],{duration:120});w.animate([{transform:squash(w,from)},{transform:'none'}],{duration:640,easing:ease('--glide')});g.animate([{opacity:1},{opacity:1,offset:.2},{opacity:0}],{duration:360,easing:'ease-out'});setTimeout(()=>w.classList.remove('fresh'),1000)}else w.classList.remove('fresh');
wrap.onpointerdown=e=>{if(e.target===wrap&&!calm())w.animate([{scale:1},{scale:1.018},{scale:.995},{scale:1}],{duration:320,easing:'ease-out'});
if(e.target.closest('.wt')&&!e.target.closest('button')&&!w.classList.contains('max')){const[a,b]=(w.style.translate||'0px 0px').split(' ').map(parseFloat);mv={x:e.clientX-(a||0),y:e.clientY-(b||0)};w.querySelector('.wt').setPointerCapture(e.pointerId);e.preventDefault()}};
wrap.onpointermove=e=>{if(!mv)return;const mx=innerWidth/2-40,my=innerHeight/2-40,c=(v,m)=>Math.max(-m,Math.min(m,v)),up=(innerHeight-w.offsetHeight)/2;w.style.translate=c(e.clientX-mv.x,mx)+'px '+Math.max(-up,c(e.clientY-mv.y,my))+'px'};
wrap.onpointerup=wrap.onpointercancel=()=>mv=null;
wrap.ondragover=e=>e.preventDefault();wrap.ondrop=e=>{e.preventDefault();if(win)upload('item',win,[...e.dataTransfer.files])};
wrap.onclick=e=>{const x=e.target.closest('[data-wx]')?.dataset.wx;if(x==='close')closeWin();if(x==='max'){const a=w.getBoundingClientRect();w.classList.toggle('max');if(!calm())w.animate([{transform:squash(w,a)},{transform:'none'}],{duration:480,easing:ease('--glide')})}};
w.focus({preventScroll:true})}
function closeWin(){if(!win)return;const id=win,w=W,wrap=w.parentNode;win=W=null;w.querySelector('#wtitle').removeAttribute('id');behind(false);view();editor();
const to=spot(id),end=()=>{wrap.remove();if(to?.isConnected&&!calm()&&to.matches('.cx-pic')){to.classList.add('landed');setTimeout(()=>to.classList.remove('landed'),520)}};
(V.querySelector(`[data-row="${id}"] .cx-title`)||to)?.focus({preventScroll:true});
if(calm())return end();wrap.style.pointerEvents='none';w.getAnimations().forEach(a=>a.finish());
const o={duration:to?320:200,easing:'cubic-bezier(.5,0,.2,1)',fill:'forwards'};
wrap.animate([{opacity:1},{opacity:1,offset:.7},{opacity:0}],o);if(to)w.querySelector('.ghost').animate([{opacity:0},{opacity:1,offset:.6},{opacity:1}],o);
w.animate([{transform:'none'},{transform:to?squash(w,to.getBoundingClientRect()):'translate(5%,5%) scale(.9)'}],o);setTimeout(end,o.duration)}
function winView(){if(!win||!W)return;const n=D.nodes.find(x=>x.id===win);if(!n)return closeWin();const b=W.querySelector('.wb'),y=b.scrollTop,a=document.activeElement,k=b.contains(a)&&a.dataset.k;
W.style.setProperty('--c',catCol(cat(n)));W.querySelector('#wtitle').textContent=n.name||'Untitled';b.innerHTML=itemView(n);b.scrollTop=y;if(k)b.querySelector(`[data-k="${k}"]`)?.focus({preventScroll:true})}
addEventListener('keydown',e=>{if(e.key!=='Escape'||!win||e.target.cancel)return;e.preventDefault();e.stopImmediatePropagation();const z=$('#zoom');z?z.remove():closeWin()},true);
document.addEventListener('change',e=>{if(e.target.dataset.k!=='status'&&e.target.dataset.m!=='status'||e.target.value!=='Done'||calm())return;const r=e.target.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
for(let i=0;i<18;i++){const p=document.createElement('i'),a=i/18*6.283,d=50+Math.random()*50;p.className='spark';p.style.cssText=`left:${x}px;top:${y}px;background:${CC[i%CC.length]}`;document.body.append(p);p.animate([{transform:'none',opacity:1},{transform:`translate(${Math.cos(a)*d*1.4}px,${Math.sin(a)*d}px) scale(.2)`,opacity:0}],{duration:650+Math.random()*250,easing:'cubic-bezier(.1,.8,.3,1)'}).onfinish=()=>p.remove()}},true);
function itemView(n){const c=cat(n),col=catCol(c);
return `<div class="it" data-row="${n.id}" style="--c:${col}">
<section><label>Name<input data-k="name" value="${esc(n.name)}" placeholder="Untitled"></label><label>Category<select data-k="cat"><option value="">Uncategorised</option>${D.tags.Tags.map(t=>`<option ${t===c?'selected':''}>${esc(t)}</option>`).join('')}</select></label><label>Artist${artSel(n.artist)}</label></section>
<section><label>Status<select data-k="status" data-st="${esc(n.status)}">${opts(n.status)}</select></label><label>Deadline<input type="date" data-k="due" value="${esc(n.due)}"></label></section>
<section class="wide"><h3>Images</h3><div class="rq-imgs big">${thumbs(pics(n),n.id)}</div><button data-up="item|${n.id}">+ Add images</button></section>
<section class="wide"><h3>Requirements</h3>${reqBlock(n,1)}<label>Extra notes for this item<textarea data-k="req" rows="4">${esc(n.req)}</textarea></label></section>
<section class="wide"><label>Notes<textarea data-k="notes" rows="4">${esc(n.notes)}</textarea></label></section></div>`}
function reqView(){return {tool:`<button data-rqnew class="on">+ New requirement</button><span>${reqs().length} saved</span>`,h:reqs().length?`<div class="rq-grid">${reqs().map(r=>{const used=D.nodes.filter(n=>(n.reqs||[]).includes(r.id)).length;return `<section class="rq-card" data-req="${r.id}"><input data-rq="name" value="${esc(r.name)}" placeholder="Requirement name, e.g. Enemy sprite" aria-label="Requirement name"><textarea data-rq="text" rows="5" placeholder="Size, style, frames, delivery format…" aria-label="Requirement details">${esc(r.text)}</textarea><div class="rq-imgs rq-big">${thumbs(r.imgs||[],r.id)}</div><button data-up="req|${r.id}">+ Add images</button><div class="rq-top"><small style="flex:1">Used by ${used} item${used===1?'':'s'}</small><button class="rq-x" data-rqdel="${r.id}">Delete</button></div></section>`}).join('')}</div>`:'<div class="pad">No saved requirements yet. Create one here, then pick it on any item in the Table tab.</div>'}}
async function upload(kind,id,files){const t=kind==='req'?reqs().find(r=>r.id===id):D.nodes.find(n=>n.id===id);if(!t)return;
for(const f of files){if(!f.type.startsWith('image/'))continue;try{const k=await store(f);(t.imgs=t.imgs||[]).push(k);save()}catch(e){say('An image could not be saved.')}}view()}
let upTo=null;
const upFile=document.createElement('input');upFile.type='file';upFile.accept='image/*';upFile.multiple=true;upFile.hidden=true;upFile.id='upfile';document.body.append(upFile);
upFile.onchange=()=>{upload(...upTo,[...upFile.files]);upFile.value=''};
function zoom(id){const z=document.createElement('button');z.id='zoom';z.setAttribute('aria-label','Close image');z.innerHTML=`<img src="${img[id]||''}" alt="">`;z.onclick=()=>z.remove();document.body.append(z);z.focus()}
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('#zoom')?.remove()});
document.addEventListener('click',e=>{const b=e.target.closest('button'),d=b?b.dataset:{};
if(!b){const r=e.target.closest('.cx-row');if(r&&tab==='Table'&&!e.target.closest('input,select,textarea,label,.rq-chip'))openItem(r.dataset.row,r);return}
if(d.item)openItem(d.item,b);
else if(d.zoom)zoom(d.zoom);
else if(d.up){upTo=d.up.split('|');upFile.click()}
else if(d.unimg){if(!arm2(b))return;const[o,k]=d.unimg.split('|'),r=reqs().find(x=>x.id===o);if(r)r.imgs=r.imgs.filter(i=>i!==k);else{const n=D.nodes.find(x=>x.id===o);n.imgs=(n.imgs||[]).filter(i=>i!==k);drop(k)}save();view()}
else if(d.unreq){const[i,r]=d.unreq.split('|'),n=D.nodes.find(x=>x.id===i);n.reqs=n.reqs.filter(x=>x!==r);save();view()}
else if(d.rqnew!==undefined){const r={id:uid(),name:'',text:'',imgs:[]};reqs().push(r);save();view();$(`[data-req="${r.id}"] input`).focus()}
else if(d.rqdel){if(!arm2(b))return;D.reqs=reqs().filter(r=>r.id!==d.rqdel);D.nodes.forEach(n=>{if(n.reqs)n.reqs=n.reqs.filter(i=>i!==d.rqdel)});save();view()}});
function arm2(b){if(b.dataset.armed)return true;b.dataset.armed=1;b.textContent='Sure?';return false}
document.addEventListener('change',e=>{const id=e.target.dataset.addreq,v=e.target.value;if(!id||!v)return;const n=D.nodes.find(x=>x.id===id);n.reqs=[...(n.reqs||[]),v];save();view()});
document.addEventListener('input',e=>{const c=e.target.closest('[data-req]'),k=e.target.dataset.rq;if(c&&k){const r=reqs().find(x=>x.id===c.dataset.req);r[k]=e.target.value;save()}
if(win&&e.target.dataset.k==='name')$('#wtitle').textContent=e.target.value||'Untitled'});
document.addEventListener('change',e=>{const r=e.target.closest('.it[data-row]'),k=e.target.dataset.k;if(r&&k==='notes'){D.nodes.find(n=>n.id===r.dataset.row).notes=e.target.value;save()}});
document.addEventListener('input',e=>{const r=e.target.closest('.it[data-row]');if(r&&e.target.dataset.k==='notes'){D.nodes.find(n=>n.id===r.dataset.row).notes=e.target.value;save()}});
/* ---------- artists: team profiles + owner ---------- */
const isKicked=a=>D.access?.[a]?.mode==='removed';
const isPending=a=>D.access?.[a]?.mode==='pending';
const artists=()=>{const raw=[...(D.owner?[D.owner]:[]),...Object.entries(D.access||{}).filter(([,v])=>v&&(v.mode==='edit'||v.mode==='view')).map(([k])=>k),...(D.artists||[]),...D.nodes.map(n=>n.artist),...Object.values(D.meta||{}).map(m=>m.artist)].map(a=>(a||'').trim()).filter(a=>a&&!isKicked(a)&&!isPending(a));const list=[...new Set(raw)].sort((a,b)=>a.localeCompare(b));if(D.owner){const i=list.indexOf(D.owner);if(i>0){list.splice(i,1);list.unshift(D.owner)}}return list};
const artSel=v=>{v=(v||'').trim();const L=artists();const extra=v&&!L.includes(v)?`<option value="${esc(v)}" selected>${esc(v)}</option>`:'';return `<select data-artist aria-label="Artist"><option value="">Unassigned</option>${L.map(a=>`<option value="${esc(a)}" ${a===v?'selected':''}>${esc(a)}${a===D.owner?' (Admin)':''}</option>`).join('')}${extra}</select>`};
const addArtists=t=>{const have=D.artists||[],add=[...new Set(t.split(/[,\n]/).map(a=>a.trim()).filter(Boolean))].filter(a=>!have.some(h=>h.toLowerCase()===a.toLowerCase()));D.artists=[...have,...add];return add};
const renameArtist=(a,b)=>{D.artists=[...new Set((D.artists||[]).map(x=>x===a?b:x).filter(Boolean))];[...D.nodes,...Object.values(D.meta||{})].forEach(o=>{if((o.artist||'').trim()===a)o.artist=b});if(cxArt===a)cxArt=b||'*'};
const dueText=n=>{if(!n.due)return 'No deadline';const day=d=>new Date(d+'T00:00'),left=Math.round((day(n.due)-day(new Date().toLocaleDateString('en-CA')))/864e5),d=day(n.due).toLocaleDateString([],{day:'numeric',month:'short',...(day(n.due).getFullYear()===new Date().getFullYear()?{}:{year:'numeric'})}),x=Math.abs(left);
if(n.status==='Done')return esc(d);return left<0?`<span class="late">${esc(d)}, ${x} day${x===1?'':'s'} late</span>`:esc(d)+(left===0?', today':left===1?', tomorrow':left<15?`, in ${left} days`:'')};
function artCard(a,i,m){const open=m.filter(n=>n.status!=='Done'),fin=m.length-open.length,now=new Date().toLocaleDateString('en-CA'),late=open.filter(n=>n.due&&n.due<now).length,next=open.filter(n=>n.due>=now).sort((x,y)=>x.due.localeCompare(y.due))[0];
const rank=n=>(n.status==='Done'?'2':n.due?'0':'1')+(n.due||''),count=ST.slice(1,4).map(s=>[s,m.filter(n=>n.status===s).length]).filter(x=>x[1]).map(x=>x[1]+' '+x[0].toLowerCase());
const avHtml=a?face(a,true):'<span class="av" title="Unassigned">?</span>';
const badge=a?artBadge(a):'';
const isOwn=!!a&&(a===D.owner);
const acts=a?`<div class="ar-acts">${badge}<button class="ar-act-btn" data-act="${esc(a)}">Activity</button>${!isOwn?`<button class="ar-kick-btn" data-kick="${esc(a)}">Kick</button>`:''}</div>`:'<span></span>';
const idleInfo=(!a||isOwn)?null:idleStateOf(a,m);
const idleBanner=idleInfo?`<div class="ar-idle ${idleInfo.state}"><span>${idleInfo.state==='none'?'<b>No tasks assigned</b> — artist is completely free.':'<b>Nothing in progress</b> — has '+idleInfo.open+' open task'+(idleInfo.open===1?'':'s')+' not started yet.'}</span><button data-assign="${esc(a)}">Assign task</button></div>`:'';
return `<section class="ar-card" style="--c:${a?CC[i%CC.length]:'#8a919c'}"><div class="ar-top">${avHtml}${a?`<b>${esc(a)}</b>`:'<b>Unassigned</b>'}${acts}<div class="ar-meta"><small>${m.length?[open.length+' open',...count,fin+' done'].join(', '):'Nothing assigned'}${late?`, <span class="late">${late} overdue</span>`:''}${next?`<br>Next deadline: ${dueText(next)}`:''}</small></div>${m.length?`<progress max="${m.length}" value="${fin}" aria-label="Done"></progress>`:''}</div>${idleBanner}
${[...m].sort((x,y)=>rank(x).localeCompare(rank(y))).map(n=>{const p=pics(n)[0];return `<button class="ar-it ${n.status==='Done'?'fin':''}" data-item="${n.id}" style="--c:${catCol(cat(n))}"><span class="im">${p?`<img data-i="${p}" src="${img[p]||''}" alt="">`:esc([...(n.name||'?')][0].toUpperCase())}</span><span class="nm">${esc(n.name||'Untitled')}<small>${esc(cat(n)||'Uncategorised')}</small></span><span class="en" data-st="${esc(n.status)}"><b>${esc(n.status)}</b>${dueText(n)}</span></button>`}).join('')||'<p class="ar-none">Assign a task to this member and it shows up here.</p>'}</section>`}
function artView(){const L=artists(),leaf=D.nodes.filter(n=>!kids(n.id).length),of=a=>leaf.filter(n=>(n.artist||'').trim()===a),free=of('');
const accVals=Object.values(D.access||{}),pend=accVals.filter(v=>v&&v.pid&&v.mode==='pending').length,rj=accVals.filter(v=>v&&v.mode==='removed'&&v.rejoinReq).length,rem=accVals.filter(v=>v&&v.mode==='removed').length;
const notes=[];
if(rj)notes.push(`<b>${rj} rejoin request${rj===1?'':'s'} waiting</b>`);
if(pend)notes.push(`<b>${pend} new member request${pend===1?'':'s'} waiting</b>`);
if(rem&&!rj)notes.push(`${rem} removed member${rem===1?'':'s'} (can be restored in Team panel)`);
const hint=`<p class="ar-hint" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span>${notes.length?notes.join(' · '):'Team members appear here automatically once they create a profile and you approve them in the <b>Team</b> panel.'}</span>${(rj||pend||rem)?'<button data-openteam class="ar-act-btn">Open Team panel</button>':''}</p>`;
return `<div class="ar">${hint}<div class="ar-grid">${L.map((a,i)=>artCard(a,i,of(a))).join('')}${free.length?artCard('',0,free):''}</div></div>`}
const setArtist=(el,v)=>{const row=el.closest('[data-row]'),mid=el.closest('[data-mid]');if(mid){const i=mid.dataset.mid,o=owner(i);if(own1(o))o.artist=v;else (D.meta=D.meta||{})[i]={...mt(i),artist:v}}else{const n=row?D.nodes.find(x=>x.id===row.dataset.row):node();if(n)n.artist=v}save()};
addEventListener('input',e=>{if(e.target.dataset?.artist!==undefined)e.stopImmediatePropagation()},true);
addEventListener('change',e=>{const el=e.target;if(el.dataset?.artist===undefined)return;e.stopImmediatePropagation();if(el.tagName!=='SELECT')return;setArtist(el,el.value)},true);
last=snap();tabs();load();enter();
V.addEventListener('dblclick',e=>{if(tab==='Nodes'&&!e.target.closest('[data-n],.ghost-box,button')){const r=V.getBoundingClientRect();createNodeAt((e.clientX-r.left-cam.x)/cam.z-90,(e.clientY-r.top-cam.y)/cam.z-35)}});

/* Hover HUD: sci-fi callout on the Nodes view */
const HUD_DELAY=350,hud=document.body.appendChild(document.createElement('div'));hud.id='hud';hud.hidden=true;
let hudEl=null,hudT=0;
const hudHide=()=>{clearTimeout(hudT);hudEl=null;hud.hidden=true};
const clip=(t,m)=>t.length>m?t.slice(0,m)+'…':t;
function hudShow(el){const n=D.nodes.find(x=>x.id===el.dataset.n);if(!n||!el.isConnected)return;
const k=kids(n.id),done=k.filter(c=>c.status==='Done').length;
let due=n.due||'';if(due&&n.status!=='Done'){const d=Math.round((new Date(due)-new Date(new Date().toLocaleDateString('en-CA')))/864e5);due+=d<0?` (${-d} days overdue)`:d?` (${d} days left)`:' (today)'}
const rows=[['Status',n.status],['Deadline',due],['Artist',n.artist],...G.map(g=>[g,eff(n,g).join(', ')]),
['Parent',pa(n).map(i=>D.nodes.find(p=>p.id===i)?.name||'Untitled').join(', ')],
['Children',k.length?`${done} of ${k.length} done\n`+k.slice(0,6).map(c=>`${c.name||'Untitled'}: ${c.status}`).join('\n')+(k.length>6?`\n+${k.length-6} more`:''):''],
['Notes',clip(n.notes||'',160)]].filter(r=>r[1]);
const ids=[...new Set([...(n.imgs||[]),...k.flatMap(c=>c.imgs||[])])].slice(0,4);
hud.innerHTML=`<svg></svg><div id="hudp"><h4>${esc(n.name||'Untitled')}</h4><dl>${rows.map(([a,b])=>`<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl><div class="foot">${ids.length?`<div class="pics ${ids.length>1&&!n.req?'row':''}">${ids.map(i=>`<img src="${img[i]||''}" alt="">`).join('')}</div>`:''}${n.req?`<p class="req"><span>Requires</span>${esc(clip(n.req,220))}</p>`:''}</div></div>`;
hud.style.setProperty('--hc',COL[n.color]||'#8fb0d8');hud.hidden=false;
const r=el.getBoundingClientRect(),p=$('#hudp'),W=innerWidth,H=innerHeight,right=r.right+390<W||W-r.right>r.left;
const x=Math.max(8,Math.min(W-308,right?r.right+90:r.left-390)),y=Math.max(8,Math.min(H-p.offsetHeight-8,r.top-60));
p.style.left=x+'px';p.style.top=y+'px';
const ax=right?r.right:r.left,ay=r.top+Math.min(14,r.height/2),ex=right?x:x+300,bx=ex+(right?-34:34);
hud.firstChild.innerHTML=`<path pathLength="1" d="M${ax} ${ay}L${bx} ${y}L${ex} ${y}"/><circle cx="${ax}" cy="${ay}" r="3.5"/><circle class="ring" cx="${ax}" cy="${ay}" r="9"/>`}
document.addEventListener('pointerover',e=>{if(e.pointerType==='touch')return;const el=e.target.closest('.node[data-n]');if(el===hudEl)return;hudHide();if(el&&!e.buttons){hudEl=el;hudT=setTimeout(()=>hudShow(el),HUD_DELAY)}});
for(const ev of['pointerdown','wheel','keydown','resize','blur'])addEventListener(ev,hudHide,true);
document.documentElement.addEventListener('pointerleave',hudHide);
new MutationObserver(()=>{if(hudEl&&!hudEl.isConnected)hudHide()}).observe(V,{childList:true,subtree:true});

/* Board tools: notes, frames, arrows, group select, drop at cursor */
const bb=document.body.appendChild(document.createElement('div'));bb.id='bb';
const NC=['#fff2a8','#ffc7a1','#ffb3c7','#c9f0a6','#a8e6e0','#b9d4ff','#d9c2ff'],ink=c=>{const v=parseInt(c.slice(1),16);return(v>>16)*.3+(v>>8&255)*.6+(v&255)*.1>140?'#1d1d1f':'#fff'},tfm=k=>(D.tf||{})[k]||{},pick=new Set(),onBoard=()=>tab==='Board'&&bw!==null;
const items=()=>[...document.querySelectorAll('#world>.ref,#world>.nt')],key=el=>el.dataset.nt||el.dataset.b,byKey=k=>items().find(el=>key(el)===k),note=id=>(D.notes||[]).find(n=>n.id===id);
const baseBoard=board;board=function(){return baseBoard()+(D.notes||[]).filter(n=>bw==='*'||n.w===bw).map(n=>`<div class="nt ${n.t}" data-nt="${n.id}" style="--c:${n.col};--tc:${ink(n.col)};left:${n.x}px;top:${n.y}px;width:${n.wd}px;height:${n.h}px${n.t==='f'?'':';z-index:3'}">${n.t==='f'?'<div class="hd" title="Drag to move frame"></div>':''}<textarea placeholder="${n.t==='f'?'Frame title':'Comment'}">${esc(n.text)}</textarea><span class="sz"></span><span class="lk" title="Drag to another item to connect"></span></div>`).join('')};
function links(){const w=$('#world');if(!w||!onBoard())return;$('#arrows')?.remove();
const mid=el=>[el.offsetLeft+el.offsetWidth/2,el.offsetTop+el.offsetHeight/2],edge=(el,[tx,ty])=>{const[x,y]=mid(el),dx=tx-x,dy=ty-y,k=Math.min(1,el.offsetWidth/2/Math.abs(dx||1),el.offsetHeight/2/Math.abs(dy||1));return[x+dx*k,y+dy*k]};
const h=(D.arrows||[]).map((l,i)=>{const a=byKey(l[0]),b=byKey(l[1]);if(!a||!b)return'';const A=mid(a),B=mid(b),hz=Math.abs(B[0]-A[0])>Math.abs(B[1]-A[1]),st=l[2]||'straight';let d;
if(st==='straight'){d=`M${edge(a,B)}L${edge(b,A)}`}else{const sg=Math.sign(hz?B[0]-A[0]:B[1]-A[1])||1,P=hz?[A[0]+sg*a.offsetWidth/2,A[1]]:[A[0],A[1]+sg*a.offsetHeight/2],Q=hz?[B[0]-sg*b.offsetWidth/2,B[1]]:[B[0],B[1]-sg*b.offsetHeight/2],m=hz?(P[0]+Q[0])/2:(P[1]+Q[1])/2,c1=hz?[m,P[1]]:[P[0],m],c2=hz?[m,Q[1]]:[Q[0],m];d=`M${P}${st==='curved'?'C':'L'}${c1} ${c2} ${Q}`}
return`<path d="${d}" stroke="${l[3]||'#cfe0ff'}" stroke-width="${ai===i?4:2}" style="stroke-width:${ai===i?4:2}px" marker-end="url(#ah)"/><path class="hit" data-ar="${i}" d="${d}"/>`}).join('');
w.insertAdjacentHTML('beforeend',`<svg id="arrows"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z"/></marker></defs>${h}</svg>`)}
let ai=null,ast='straight',at=[0,0];
const cm=document.body.appendChild(document.createElement('div'));cm.id='cm';cm.hidden=true;
const styleSel=()=>`<select data-st aria-label="Arrow style">${['straight','elbow','curved'].map(v=>`<option value="${v}" ${(ai===null?ast:D.arrows[ai]?.[2]||'straight')===v?'selected':''}>${v[0].toUpperCase()+v.slice(1)} arrow</option>`).join('')}</select>`;
function paint(){items().forEach(el=>{const k=key(el),f=tfm(k),im=el.querySelector('img');el.classList.toggle('picked',pick.has(k));if(im){im.style.transform=`scale(${f.fx?-1:1},${f.fy?-1:1})`;im.style.filter=f.g?'grayscale(1)':''}if(f.z!==undefined&&!el.matches('.f'))el.style.zIndex=f.z});
bb.hidden=!onBoard();if(!onBoard()){cm.hidden=true;return}
bb.innerHTML=`<button data-b2="n">Note</button><button data-b2="f">Frame</button><button data-b2="c" ${pick.size<2?'disabled':''}>Connect</button>${styleSel()}${NC.map(c=>`<i style="--c:${c}" data-c="${c}"></i>`).join('')}<input type="color" data-any value="#ffd966" title="Any color">`}
new MutationObserver(()=>{if(!onBoard()){bb.hidden=cm.hidden=true}}).observe(V,{childList:true});
function setColor(c){[...pick].map(note).filter(Boolean).forEach(n=>n.col=c);if(ai!==null&&D.arrows[ai])D.arrows[ai][3]=c;save();view()}
const place=(el,x,y)=>{const n=note(el.dataset.nt);if(n){n.x=x;n.y=y}else{const k=el.dataset.b,o=off(k);(D.off=D.off||{})[k]=[+o[0]+x-el.offsetLeft,+o[1]+y-el.offsetTop]}};
const chosen=()=>items().filter(el=>pick.has(key(el)));
const flag=(p,v)=>{D.tf=D.tf||{};chosen().forEach(el=>{const k=key(el);D.tf[k]={...tfm(k),[p]:v===undefined?!tfm(k)[p]:v}})};
function zoomTo(L){if(!L.length)return;const l=Math.min(...L.map(e=>e.offsetLeft)),t=Math.min(...L.map(e=>e.offsetTop))-24,w=Math.max(...L.map(e=>e.offsetLeft+e.offsetWidth))-l,h=Math.max(...L.map(e=>e.offsetTop+e.offsetHeight))-t,W=V.clientWidth,H=V.clientHeight,z=Math.max(.15,Math.min(3,(W-80)/w,(H-120)/h));cam={x:(W-w*z)/2-l*z,y:(H-h*z)/2-t*z,z};pan()}
function add(t,x,y){const L=chosen().filter(el=>!el.matches('.f'));let wd=t==='n'?200:360,h=t==='n'?200:260;
if(t==='f'&&L.length){x=Math.min(...L.map(e=>e.offsetLeft))-16;y=Math.min(...L.map(e=>e.offsetTop))-16;wd=Math.max(...L.map(e=>e.offsetLeft+e.offsetWidth))-x+16;h=Math.max(...L.map(e=>e.offsetTop+e.offsetHeight))-y+16}
if(t==='f'&&pick.size&&!L.length&&chosen().length)return say('Already framed.');
const old=t==='f'&&(D.notes||[]).find(n=>n.t==='f'&&(L.length?n.x<=x+17&&n.y<=y+17&&n.x+n.wd>=x+wd-17&&n.y+n.h>=y+h-17&&n.wd<=wd+60&&n.h<=h+60:Math.abs(n.x-x)<20&&Math.abs(n.y-y)<20)&&(bw==='*'||n.w===bw));
if(old){pick.clear();pick.add(old.id);paint();return say('Already framed.')}
const n={id:uid(),t,w:bw==='*'?'':bw,x,y,wd,h,text:'',col:t==='n'?NC[0]:'#8fb0d8'};(D.notes=D.notes||[]).push(n);pick.clear();pick.add(n.id);ai=null;save();view();if(t==='n')byKey(n.id)?.querySelector('textarea').focus({preventScroll:true})}
const centre=()=>{const r=V.getBoundingClientRect(),[x,y]=toWorld(r.left+r.width/2,r.top+r.height/2);return[x-100,y-100]};
function act(a){const L=chosen();
if(a==='n'||a==='f')return add(a,...(cm.hidden?centre():at));
if(a==='img')return $('#file').click();
if(a==='all'){items().forEach(el=>pick.add(key(el)));return paint()}
if(a==='fit')return zoomTo(items());if(a==='focus')return zoomTo(L);
if(a==='c')L.map(key).slice(1).forEach((k,i)=>join(L.map(key)[i],k));
if(a==='grid'&&L.length){const n=Math.ceil(Math.sqrt(L.length)),x0=Math.min(...L.map(e=>e.offsetLeft)),cw=Math.max(...L.map(e=>e.offsetWidth))+12;let y=Math.min(...L.map(e=>e.offsetTop));for(let i=0;i<L.length;i+=n){const row=L.slice(i,i+n);row.forEach((el,j)=>place(el,x0+j*cw,y));y+=Math.max(...row.map(e=>e.offsetHeight))+12}}
if(a==='left'){const x=Math.min(...L.map(e=>e.offsetLeft));L.forEach(el=>place(el,x,el.offsetTop))}
if(a==='top'){const y=Math.min(...L.map(e=>e.offsetTop));L.forEach(el=>place(el,el.offsetLeft,y))}
if(a==='fx'||a==='fy'||a==='g'||a==='l')flag(a);
if(a==='front')flag('z',9);if(a==='back')flag('z',0);
if(a==='dup')L.map(el=>note(el.dataset.nt)).filter(Boolean).forEach(n=>D.notes.push({...n,id:uid(),x:n.x+24,y:n.y+24}));
if(a==='d'){if(ai!==null){D.arrows.splice(ai,1);ai=null}else{D.notes=(D.notes||[]).filter(n=>!pick.has(n.id));L.filter(el=>el.dataset.b).forEach(el=>{const[,c]=el.dataset.b.split('|');D.refs=D.refs.filter(r=>!(r.id===el.dataset.id&&r.c===c))});D.arrows=(D.arrows||[]).filter(l=>!pick.has(l[0])&&!pick.has(l[1]));pick.clear()}}
save();view()}
bb.onclick=e=>{const c=e.target.dataset.c,a=e.target.dataset.b2;cm.hidden=true;if(c)setColor(c);else if(a)act(a)};
const onStyle=e=>{if(e.target.matches('[data-any]'))setColor(e.target.value);if(e.target.matches('[data-st]')){ast=e.target.value;if(ai!==null&&D.arrows[ai])D.arrows[ai][2]=ast;save();view()}};
bb.onchange=onStyle;cm.onchange=e=>{onStyle(e);cm.hidden=true};
cm.onclick=e=>{const a=e.target.dataset.m;if(a){act(a);cm.hidden=true}};
$('#mid').addEventListener('contextmenu',e=>{if(!onBoard()||!e.target.closest('#view'))return;e.preventDefault();
const el=e.target.closest('.ref,.nt'),arr=e.target.closest('[data-ar]');ai=arr?+arr.dataset.ar:null;if(el&&!pick.has(key(el))){pick.clear();pick.add(key(el))}at=toWorld(e.clientX,e.clientY);view();
const B=(a,t)=>`<button data-m="${a}">${t}</button>`,color='<label>Color <input type="color" data-any value="#ffd966"></label>';
cm.innerHTML=arr?styleSel()+color+B('d','Delete arrow'):B('n','Add sticky note')+B('f',pick.size?'Frame selection':'Add frame')+B('img','Add images')+'<hr>'+B('all','Select all')+B('fit','Fit whole board')+(pick.size?'<hr>'+B('focus','Zoom to selection')+B('grid','Arrange in grid')+B('left','Align left')+B('top','Align top')+B('front','Bring to front')+B('back','Send to back')+B('fx','Flip horizontal')+B('fy','Flip vertical')+B('g','Grayscale on/off')+B('l','Lock / unlock')+(pick.size>1?B('c','Connect'):'')+B('dup','Duplicate notes')+color+B('d','Delete'):'');
cm.hidden=false;cm.style.left=Math.min(e.clientX,innerWidth-cm.offsetWidth-8)+'px';cm.style.top=Math.max(8,Math.min(e.clientY,innerHeight-cm.offsetHeight-8))+'px'});
addEventListener('pointerdown',e=>{if(!cm.contains(e.target))cm.hidden=true},true);
const baseView=view;view=function(){baseView();links();paint()};
const join=(a,b)=>{D.arrows=D.arrows||[];if(a!==b&&!D.arrows.some(l=>l[0]===a&&l[1]===b))D.arrows.push([a,b,ast])};
const toWorld=(x,y)=>{const r=V.getBoundingClientRect();return[(x-r.left-cam.x)/cam.z,(y-r.top-cam.y)/cam.z]};
let bd=null;
$('#mid').addEventListener('pointerdown',e=>{if(!onBoard())return;const ar=e.target.closest('[data-ar]');if(e.button===0&&e.target.closest('#view')){const n=ar?+ar.dataset.ar:null;if(n!==ai){ai=n;links();paint()}if(ar){e.stopPropagation();pick.clear();paint();return}}if(space||e.button!==0||!e.target.closest('#view')||e.target.closest('button,.gt,.rz,.rot,[data-ar]'))return;
let el=e.target.closest('.ref,.nt');if(el&&el.matches('.f')&&e.target===el)el=null;const k=el&&key(el),add=e.shiftKey;
if(el&&tfm(k).l){e.stopPropagation();e.preventDefault();pick.clear();pick.add(k);paint();return}if(el&&e.ctrlKey)return;
if(e.target.matches('textarea')){e.stopPropagation();return}
if(el&&el.dataset.b&&!add&&!e.altKey&&!(pick.size>1&&pick.has(k))){pick.clear();paint();return}
e.stopPropagation();e.preventDefault();document.activeElement.blur();
if(el&&(e.altKey||e.target.matches('.lk'))){bd={from:k,x:e.clientX,y:e.clientY};return}
if(el&&add){pick.has(k)?pick.delete(k):pick.add(k);paint();return}
if(e.target.matches('.sz')){const n=note(k);bd={size:n,el,x:e.clientX,y:e.clientY,wd:n.wd,h:n.h};return}
if(el){if(!pick.has(k)){pick.clear();pick.add(k);paint()}const set=new Set(items().filter(i=>pick.has(key(i))));
items().filter(f=>set.has(f)&&f.matches('.f')).forEach(f=>items().forEach(i=>{const cx=i.offsetLeft+i.offsetWidth/2,cy=i.offsetTop+i.offsetHeight/2;if(cx>f.offsetLeft&&cx<f.offsetLeft+f.offsetWidth&&cy>f.offsetTop&&cy<f.offsetTop+f.offsetHeight)set.add(i)}));
bd={set:[...set].filter(i=>!tfm(key(i)).l).map(i=>[i,i.offsetLeft,i.offsetTop]),x:e.clientX,y:e.clientY};return}
const box=document.createElement('div');box.className='marq';document.body.append(box);if(!add)pick.clear();bd={box,x:e.clientX,y:e.clientY}},true);
document.addEventListener('pointermove',e=>{if(!bd)return;const dx=e.clientX-bd.x,dy=e.clientY-bd.y;
if(bd.box)Object.assign(bd.box.style,{left:Math.min(bd.x,e.clientX)+'px',top:Math.min(bd.y,e.clientY)+'px',width:Math.abs(dx)+'px',height:Math.abs(dy)+'px'});
else if(bd.size){bd.size.wd=Math.max(120,bd.wd+dx/cam.z);bd.size.h=Math.max(70,bd.h+dy/cam.z);bd.el.style.width=bd.size.wd+'px';bd.el.style.height=bd.size.h+'px';links()}
else if(bd.set&&(bd.moved||Math.abs(dx)+Math.abs(dy)>4)){bd.moved=true;bd.dx=dx/cam.z;bd.dy=dy/cam.z;bd.set.forEach(([i,l,t])=>{i.style.left=l+bd.dx+'px';i.style.top=t+bd.dy+'px'});links()}});
document.addEventListener('pointerup',e=>{if(!bd)return;const g=bd;bd=null;
if(g.box){const r=g.box.getBoundingClientRect();g.box.remove();if(r.width+r.height>6)items().forEach(i=>{const q=i.getBoundingClientRect();if(q.left<r.right&&q.right>r.left&&q.top<r.bottom&&q.bottom>r.top&&!(i.matches('.f')&&(q.left<r.left||q.right>r.right)))pick.add(key(i))});paint();return}
if(g.from){const t=document.elementsFromPoint(e.clientX,e.clientY).map(x=>x.closest('.ref,.nt')).find(x=>x&&key(x)!==g.from);if(t){join(g.from,key(t));save();view()}return}
if(g.moved){g.set.forEach(([i])=>{const n=note(i.dataset.nt);if(n){n.x=i.offsetLeft;n.y=i.offsetTop}else{const o=off(i.dataset.b);D.off[i.dataset.b]=[+o[0]+g.dx,+o[1]+g.dy]}});save();view()}else if(g.size){save()}});
document.addEventListener('input',e=>{const el=e.target.closest('.nt');if(el){note(el.dataset.nt).text=e.target.value;save()}});
V.addEventListener('dblclick',e=>{const n=e.target.closest('.nt.n')||document.elementsFromPoint(e.clientX,e.clientY).find(x=>x.matches('.nt.n'));if(n)n.querySelector('textarea').focus({preventScroll:true})});
addEventListener('keydown',e=>{if(e.key==='Delete'&&onBoard()&&!e.target.matches('input,textarea,select')&&(ai!==null||pick.size))act('d')});
document.addEventListener('drop',async e=>{if(!onBoard()||!e.target.closest('#view'))return;const files=[...e.dataTransfer.files].filter(f=>f.type.startsWith('image/'));e.preventDefault();e.stopPropagation();if(!files.length)return say('Drop image files from your computer.');
const[x,y]=toWorld(e.clientX,e.clientY),c=e.target.closest('[data-g]')?.dataset.g||(bf!=='*'?bf:bc||D.tags.Tags[0]||'Uncategorised'),w=bw==='*'?'':bw;let i=0;
for(const f of files){try{const id=await store(f);D.refs.push({id,w,c,x,y,width:240});view();const k=bw+'|'+c+'|'+id,el=byKey(k);if(el){const o=off(k);(D.off=D.off||{})[k]=[+o[0]+x+i*100-el.offsetLeft,+o[1]+y-el.offsetTop];i++}save();view()}catch(err){say('An image could not be saved.')}}},true);
view();
let face=()=>'',artBadge=()=>'',idleStateOf=()=>null,trashNodes=()=>{},createNodeAt=()=>{};
{
/* ---------- people: profiles, access and who is online ---------- */
let me=C.me.name,pic=C.me.pic||'',mode=C.me.mode,refresh=()=>{},emails={};
const seenAt={},liveBy={},okPic=p=>typeof p==='string'&&/^data:image\/[a-z]+;base64,[A-Za-z0-9+\/=]+$/.test(p)?p:'';
const rights=n=>({mode:'pending',add:true,board:true,...(D.access||{})[n]});
const setAccess=(n,patch)=>{const a=(D.access||{})[n];if(!a)return Promise.resolve();Object.assign(a,patch);return C.member(a.uid,patch).catch(denied)};
function setMembers(list){const acc={},pics={};D.owner=undefined;list.forEach(m=>{const n=str(m.name);if(!n||n.startsWith('__'))return;if(okPic(m.pic))pics[n]=m.pic;if(m.role==='admin')D.owner=n;else acc[n]={uid:m.uid,pid:m.uid,mode:str(m.mode),add:m.add===true,board:m.board===true,...(m.rejoinReq?{rejoinReq:num(m.rejoinReq)}:{}),...(m.rejoinDismissed?{rejoinDismissed:num(m.rejoinDismissed)}:{})}});
D.access=acc;D.pics=pics;
// Somebody changed their name: move their tasks along
if(!TEAM)list.forEach(m=>{if(m.mode!=='edit'&&m.mode!=='view')return;const old=(Array.isArray(m.oldNames)?m.oldNames:[]).filter(o=>typeof o==='string'&&o!==m.name);if(!old.length)return;old.forEach(o=>renameArtist(o,m.name));save();C.member(m.uid,{oldNames:[]}).catch(denied)});
refresh();redrawSoon()}
function setPresence(list){const P={};list.forEach(p=>{const n=str(p.name);if(!n||n.startsWith('__'))return;const q={tab:str(p.tab),selId:okId(p.selId)?p.selId:'',sel:str(p.sel),bw:str(p.bw),at:num(p.at)};P[n]=liveBy[n]=q;seenAt[n]=q.at});D.presence=P;renderPresence()}
const fmtAgo=ts=>{const d=typeof ts==='string'?Date.parse(ts):+ts;if(!d||!isFinite(d))return '';const s=Math.max(0,Math.round((Date.now()-d)/1000));if(s<10)return 'just now';if(s<60)return s+'s ago';const m=Math.round(s/60);if(m<60)return m+'m ago';const h=Math.round(m/60);if(h<24)return h+'h ago';return new Date(d).toLocaleDateString([],{day:'numeric',month:'short'})};
const LIVE=240000,isOnline=n=>Date.now()-(seenAt[n]||0)<LIVE;
artBadge=function(a){if(TEAM)return '';const ac=(D.access||{})[a];if(a===D.owner||a===me)return '<span class="ar-badge on">Admin</span>';if(isOnline(a))return '<span class="ar-badge on">Online</span>';if(!ac)return '';if(ac.mode==='pending')return '<span class="ar-badge pend">Pending</span>';if(ac.mode==='removed')return '<span class="ar-badge bad">Removed</span>';if(ac.mode==='view')return '<span class="ar-badge">View only</span>';return seenAt[a]?`<span class="ar-badge">${esc(fmtAgo(seenAt[a]))}</span>`:''};
async function cropAvatar(file){const im=await createImageBitmap(file),c=document.createElement('canvas'),s=Math.min(im.width,im.height);c.width=c.height=160;c.getContext('2d').drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,160,160);if(im.close)im.close();return c.toDataURL('image/webp',.85)}
const liveInfo=()=>{const sn=sel?D.nodes.find(x=>x.id===sel):null;return {name:me,tab,selId:sel||'',sel:sn?(sn.name||'Untitled').slice(0,80):'',bw:tab==='Board'&&bw!==null?bw:''}};
// Sent rarely on purpose: every update is a read for each colleague, and the free plan counts reads
let liveWas='',liveSent=0;function sendLive(){if(document.hidden)return;const i=liveInfo(),k=J(i),age=Date.now()-liveSent;if(age>150000||(k!==liveWas&&age>90000)){liveWas=k;liveSent=Date.now();C.live({...i,at:liveSent}).catch(()=>{})}}
setInterval(()=>{sendLive();renderPresence()},10000);setTimeout(sendLive,1500);
const peerColor=name=>{let h=0;for(const ch of String(name||''))h=(h*31+ch.charCodeAt(0))>>>0;return CC[h%CC.length]};
const presStack=document.createElement('div');presStack.id='presStack';
const hdrRef=$('#q')||$('#fbtn');if(hdrRef)hdrRef.before(presStack);else $('header').append(presStack);
function activePeers(){const src=D.presence||{},nowT=Date.now();return Object.entries(src).filter(([n,p])=>n&&n!==me&&p&&typeof p==='object'&&nowT-(+p.at||0)<LIVE)}
function renderPresence(){const peers=activePeers();
presStack.innerHTML=peers.map(([n,p])=>{const c=peerColor(n),sub=p.tab==='Board'&&p.bw?`Board (${p.bw==='*'?'All worlds':p.bw})`:p.tab==='Nodes'&&p.sel?`Nodes (${p.sel})`:p.tab||'Online';const attr=!TEAM?`data-act="${esc(n)}"`:`data-pjump="${esc(n)}"`;return`<button ${attr} style="--pc:${c}" title="${esc(n)} · on ${esc(sub)}">${face(n)}<i class="dot"></i></button>`}).join('');
document.querySelectorAll('.node.peer-sel').forEach(el=>{el.classList.remove('peer-sel');el.style.removeProperty('--peer-c')});
const w=$('#world');if(!w||(tab!=='Nodes'&&!(tab==='Board'&&bw!==null))){document.querySelectorAll('.pres-pin').forEach(x=>x.remove());return}
const show=peers.filter(([,p])=>{if(p.tab!==tab)return false;if(tab==='Board')return p.bw===bw||p.bw==='*'||bw==='*';return true});
const keepIds=new Set();
show.forEach(([n,p])=>{keepIds.add(n);const c=peerColor(n);let x=null,y=null;
if(tab==='Nodes'&&p.selId){const nd=D.nodes.find(z=>z.id===p.selId);if(nd){const el=document.querySelector(`.node[data-n="${nd.id}"]`);if(el){el.classList.add('peer-sel');el.style.setProperty('--peer-c',c)}x=nd.x+8;y=nd.y-18}}
if(x===null)return;
let pin=w.querySelector(`.pres-pin[data-peer="${CSS.escape(n)}"]`);
if(!pin){pin=document.createElement('div');pin.className='pres-pin';pin.dataset.peer=n;pin.style.setProperty('--pc',c);
pin.innerHTML=`<svg viewBox="0 0 16 16"><path d="M2 1L14 7L8.5 8.5L6.5 14Z" fill="${c}" stroke="#111" stroke-width="1.2"/></svg><span class="pp-pill">${face(n)}${esc(n)}</span>`;w.append(pin)}
pin.style.transform=`translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`});
w.querySelectorAll('.pres-pin').forEach(el=>{if(!keepIds.has(el.dataset.peer))el.remove()})}
presStack.onclick=e=>{if(!TEAM)return;const n=e.target.closest('[data-pjump]')?.dataset.pjump;if(!n)return;const p=(D.presence||{})[n];if(!p)return;
if(p.tab==='Nodes'&&p.selId){const nd=D.nodes.find(x=>x.id===p.selId);if(nd){tab='Nodes';sel=nd.id;cam={x:V.clientWidth/2-nd.x-90,y:V.clientHeight/2-nd.y-40,z:1};tabs();all()}}
else if(p.tab==='Board'){tab='Board';if(p.bw)bw=p.bw;tabs();all()}};
const fbHtml=n=>{const fb=n&&n.revFeedback;if(!fb||typeof fb!=='object')return '';const lbl={approved:'Approved',changes:'Changes requested',blocked:'Blocked'}[fb.status]||'Reviewed';const ck=Array.isArray(fb.checklist)&&fb.checklist.length?`<ul>${fb.checklist.map(c=>`<li>${esc(c.text||c)}</li>`).join('')}</ul>`:'';const im=Array.isArray(fb.imgs)&&fb.imgs.length?`<div class="qc-imgs">${fb.imgs.map(i=>`<span class="qc-th"><button data-zoom="${i}" aria-label="Zoom feedback image"><img data-i="${i}" src="${img[i]||''}" alt=""></button></span>`).join('')}</div>`:'';return `<div class="rev-fb ${esc(fb.status||'')}"><b>${esc(lbl)}${fb.round?' · Round '+fb.round:''} · ${esc(fb.by||'Admin')}${fb.at?' · '+esc(fmtAgo(fb.at)):''}</b>${fb.note?`<span>${esc(fb.note)}</span>`:fb.status==='approved'?'<span>Approved and ready to finalize.</span>':''}${ck}${im}</div>`};
if(TEAM){document.body.classList.add('team');T.splice(0,T.length,'Home','Assigned','Reviews','Nodes','Board','Status','Charts','Profile');
const mine=()=>D.nodes.filter(n=>!n.delReq&&(n.artist||'').trim()===me&&me);
const assigned=()=>{const L=mine(),open=L.filter(n=>n.status!=='Done').sort((a,b)=>(a.due||'9').localeCompare(b.due||'9')),done=L.filter(n=>n.status==='Done');
return`<div class="mine"><div class="me">${me?face(me):''}<b>${esc(me)}</b></div><p>${me?`${open.length} open, ${done.length} done`:''}</p>${[...open,...done].map(n=>`<div class="task"><button data-go="${n.id}"><b>${esc(n.name||'Untitled')}</b><small>${esc(n.due?'Due '+n.due:'No deadline')}</small><small>${esc(n.req||n.notes||'')}</small></button><select data-task="${n.id}">${opts(n.status)}</select>${fbHtml(n)}</div>`).join('')}</div>`};
const v0=view;view=function(){v0();document.body.classList.toggle('ro',tab==='Status'||tab==='Charts');if(tab==='Assigned'){V.innerHTML=assigned();$('#tool').innerHTML='<b>Assigned tasks</b>';$('#ed').hidden=true}};
const e0=editor;editor=function(){e0();if(['Status','Charts','Assigned','Reviews','Profile'].includes(tab))$('#ed').hidden=true};
document.addEventListener('change',e=>{const id=e.target.dataset.task;if(id){D.nodes.find(n=>n.id===id).status=e.target.value;save();view();e.target.blur()}});
document.addEventListener('click',e=>{const id=e.target.closest('[data-go]')?.dataset.go;if(!id)return;const n=D.nodes.find(x=>x.id===id);tab='Nodes';sel=id;cam={x:V.clientWidth/3-n.x,y:V.clientHeight/3-n.y,z:1};all();tabs()});
all();tabs()}

/* Access controls, Profile tab, Artist activity & Node alignment */
face=(n,clk)=>{const name=String(n||'');const p=name&&name===me?(pic||(D.pics||{})[name]):(D.pics||{})[name];const inner=p&&p.startsWith('data:image/')?`<img src="${esc(p)}" alt="${esc(name)}">`:esc(name?[...name][0].toUpperCase():'?');const attr=(!TEAM&&clk&&name)?` data-act="${esc(name)}" role="button" tabindex="0" title="View ${esc(name)}'s activity"`:` title="${esc(name)}"`;return`<span class="av${!TEAM&&clk&&name?' act-open':''}"${attr}>${inner}</span>`};
document.body.appendChild(document.createElement('div')).id='gate';
const lockAll=ids=>{const L=D.nodes.filter(n=>ids.includes(n.id)),on=!L.every(n=>n.lock);L.forEach(n=>n.lock=on);save();redraw();tick()};
const v1=view;view=function(){v1();if(tab==='Profile'){V.innerHTML=profileView();$('#ed').hidden=true;return}document.querySelectorAll('.node').forEach(el=>{const a=D.nodes.find(n=>n.id===el.dataset.n)?.artist;if(a&&!el.querySelector(':scope>.av'))el.insertAdjacentHTML('beforeend',face(a,true))});document.querySelectorAll('.node').forEach(el=>el.classList.toggle('locked',!!D.nodes.find(n=>n.id===el.dataset.n)?.lock))};
const e1=editor;editor=function(){e1();const n=node();if(!n||$('#ed').hidden)return;const fb=fbHtml(n);if(fb)$('#ed .wh').insertAdjacentHTML('afterend',fb);if(TEAM){if(n.lock){$('#ed').querySelectorAll('input,textarea,select,button:not([data-x=close])').forEach(x=>x.disabled=true);$('#ed .wh b').textContent+=' (locked)'}}else $('#ed .wh').insertAdjacentHTML('afterend',`<p><button data-lock="${n.id}">${n.lock?'Unlock node':'Lock node for team'}</button></p>`)};

/* Profile tab (both owner & team) */
let pDraft=null;
const curDraft=()=>{if(!pDraft)pDraft={name:me,pic:pic};return pDraft};
function profileView(){const d=curDraft(),nm=(d.name||'').trim()||'?',av=d.pic&&d.pic.startsWith('data:image/')?`<img src="${esc(d.pic)}" alt="${esc(nm)}">`:esc([...nm][0].toUpperCase());
const roleLabel=TEAM?'Member':'Admin';
const statusNote=TEAM?`<small style="color:var(--mu)">Changing your name keeps your approval and your assigned tasks.</small>`:`<small style="color:var(--mu)">Your profile photo and name show on nodes, in the Artists tab, and in the Team assignable list.</small>`;
const myTasks=D.nodes.filter(n=>me&&(n.artist||'').trim()===me),myOpen=myTasks.filter(n=>n.status!=='Done'),nowD=new Date().toLocaleDateString('en-CA');
const myInP=myOpen.filter(n=>n.status==='In progress').length,myRev=myOpen.filter(n=>n.status==='Review').length,myBlk=myOpen.filter(n=>n.status==='Blocked').length,myLate=myOpen.filter(n=>n.due&&n.due<nowD).length,myDone=myTasks.length-myOpen.length;
const ord={'In progress':0,'Review':1,'Blocked':2,'On hold':3,'Not started':4,'Done':5};
const sorted=[...myTasks].sort((a,b)=>(ord[a.status]??9)-(ord[b.status]??9)||(a.due||'9').localeCompare(b.due||'9'));
return`<div class="prof-pg"><div class="prof-card"><h3>Profile</h3><div class="prof-head"><div class="prof-big" id="pBig">${av}</div><div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b style="font-size:20px" id="pNmPrev">${esc(d.name||'Your name')}</b><span class="ar-badge ${TEAM?'':'on'}">${roleLabel}</span></div><div class="prof-btns"><button data-pf="pick" class="on">Change photo</button><button data-pf="clear"${d.pic?'':' disabled'}>Remove photo</button><input id="pfIn" type="file" accept="image/*" hidden></div></div></div>
<label>Display name<input id="pName" type="text" maxlength="30" value="${esc(d.name)}" placeholder="Your name" aria-label="Display name"></label>
${statusNote}
<div class="prof-foot"><button data-pf="save" class="on">Save profile</button><button data-pf="reset">Reset changes</button><button data-pf="out">Sign out</button><span id="pMsg" role="status" style="color:var(--mu)"></span></div></div>
<div class="prof-side"><div class="prof-card"><h3>Node corner preview</h3><div class="prof-prev"><b>Sample node</b><span>In progress</span><span class="av" id="pNodePrev">${av}</span></div></div>
<div class="prof-card"><h3>Your work</h3><div class="prof-stats">${[['Open',myOpen.length],['In progress',myInP],['Review',myRev],['Blocked',myBlk],['Overdue',myLate],['Done',myDone]].map(([k,v])=>`<div><b>${v}</b><small>${k}</small></div>`).join('')}</div>
<div class="act-list">${sorted.length?sorted.slice(0,12).map(n=>`<button class="act-task" data-pgo="${n.id}" style="--c:${catCol(cat(n))}" data-st="${esc(n.status)}"><span class="nm"><b>${esc(n.name||'Untitled')}</b><small>${esc(cat(n)||'Uncategorised')}${n.due?' · due '+esc(n.due):''}</small></span><span class="st">${esc(n.status)}</span></button>`).join(''):'<small style="color:var(--mu)">No tasks assigned to you yet.</small>'}</div></div></div></div>`}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
if(b.dataset.pgo){const n=D.nodes.find(x=>x.id===b.dataset.pgo);if(!n)return;if(!TEAM){openItem(n.id)}else{tab='Nodes';sel=n.id;cam={x:V.clientWidth/2-n.x-90,y:V.clientHeight/2-n.y-40,z:1};tabs();all()}return}
if(b.dataset.t==='Profile')pDraft={name:me,pic:pic};
const pf=b.dataset.pf;if(!pf)return;
if(pf==='pick')$('#pfIn')?.click();
else if(pf==='clear'){curDraft().pic='';view()}
else if(pf==='reset'){pDraft={name:me,pic:pic};view()}
else if(pf==='out'){push();idb('readonly',s=>s.getAllKeys()).catch(()=>[]).then(k=>{const n=k.filter(x=>String(x).startsWith('up:')).length;if((n||(waiting&&!navigator.onLine))&&!confirm(n?`${n} image${n===1?' is':'s are'} not in Google Drive yet and will be lost. Sign out anyway?`:'Your last changes are not saved online yet and will be lost. Sign out anyway?'))return;C.signOut()})}
else if(pf==='save'){const f=$('#pName'),n=(f?f.value:curDraft().name).trim(),newPic=curDraft().pic||'',old=me;if(!C.okName(n)){say('Use 1 to 30 characters, without a slash.');f?.focus();return}
b.disabled=true;C.saveProfile(n,newPic).then(()=>{me=n;pic=newPic;if(old!==n){D.nodes.forEach(x=>{if((x.artist||'').trim()===old&&(!TEAM||!x.lock))x.artist=n});D.artists=(D.artists||[]).map(a=>a===old&&!TEAM?n:a);save()}pDraft={name:me,pic};view();const pm=$('#pMsg');if(pm)pm.textContent='Profile saved.';liveWas=''}).catch(e=>{b.disabled=false;const pm=$('#pMsg');if(pm)pm.textContent=e&&e.code==='permission-denied'?'Somebody already uses that name.':'Could not save: '+(e&&e.message||e)})}});
document.addEventListener('input',e=>{if(e.target.id!=='pName')return;const d=curDraft();d.name=e.target.value;const nm=d.name.trim()||'?';const np=$('#pNmPrev');if(np)np.textContent=d.name||'Your name';if(!d.pic){const ch=esc([...nm][0].toUpperCase());const pb=$('#pBig'),pv=$('#pNodePrev');if(pb)pb.textContent=ch;if(pv)pv.textContent=ch}});
document.addEventListener('change',async e=>{if(e.target.id!=='pfIn')return;const file=e.target.files[0];e.target.value='';if(!file)return;try{curDraft().pic=await cropAvatar(file);view()}catch(err){say('Could not load that image.')}});

/* Owner: Artist activity modal */
const actM=document.body.appendChild(document.createElement('div'));actM.id='actm';actM.hidden=true;
let actWho=null;
function openActivity(name){if(TEAM||!name)return;actWho=name;const tp=$('#teamp');if(tp)tp.hidden=true;
const list=D.nodes.filter(n=>(n.artist||'').trim()===name),open=list.filter(n=>n.status!=='Done'),nowD=new Date().toLocaleDateString('en-CA');
const inP=open.filter(n=>n.status==='In progress').length,rev=open.filter(n=>n.status==='Review').length,blk=open.filter(n=>n.status==='Blocked').length,late=open.filter(n=>n.due&&n.due<nowD).length,done=list.length-open.length;
const ac=(D.access||{})[name],ls=seenAt[name],online=isOnline(name),lv=liveBy[name];
const modeLbl=name===me?'Admin':ac?({pending:'Not approved',edit:'Can edit',view:'View only',removed:'Removed'}[ac.mode]||ac.mode):'Unlinked profile';
const ord={'In progress':0,'Review':1,'Blocked':2,'On hold':3,'Not started':4,'Done':5};
const tasks=[...list].sort((a,b)=>(ord[a.status]??9)-(ord[b.status]??9)||(a.due||'9').localeCompare(b.due||'9'));
const liveHtml=lv?`<div class="act-live"><i></i><span>${online?'<b>Active now</b>':'Last active'} on <b>${esc(lv.tab||'Board')}</b>${lv.sel?` · Viewing <b>${esc(lv.sel)}</b>`:''}${lv.at?` · ${esc(fmtAgo(lv.at))}`:''}</span></div>`:'';
actM.innerHTML=`<div class="act-card" role="dialog" aria-modal="true" aria-label="${esc(name)} activity"><div class="act-head">${face(name)}<div class="act-head-info"><h3>${esc(name)}</h3><div class="act-head-sub"><span class="ar-badge ${online||name===me?'on':ac?.mode==='pending'?'pend':ac?.mode==='removed'?'bad':''}">${online?'Online · ':''}${esc(modeLbl)}</span>${ls?`<span>Last seen ${esc(fmtAgo(ls))} (${esc(new Date(ls).toLocaleString())})</span>`:'<span>Not seen yet</span>'}</div></div><button data-actx="close" aria-label="Close">✕</button></div>
<div class="act-body">${liveHtml}
<div class="act-stats">${[['Open',open.length],['In progress',inP],['Review',rev],['Blocked',blk],['Overdue',late],['Done',done]].map(([k,v])=>`<div><b>${v}</b><small>${k}</small></div>`).join('')}</div>
<div><h3>Assigned work (${list.length})</h3><div class="act-list">${tasks.length?tasks.map(n=>`<button class="act-task" data-actgo="${n.id}" style="--c:${catCol(cat(n))}" data-st="${esc(n.status)}"><span class="nm"><b>${esc(n.name||'Untitled')}</b><small>${esc(cat(n)||'Uncategorised')}${n.due?' · due '+esc(n.due):''}</small></span><span class="st">${esc(n.status)}</span></button>`).join(''):'<small style="color:var(--mu)">No tasks assigned yet.</small>'}</div></div></div></div>`;
actM.hidden=false}
actM.onclick=e=>{if(e.target===actM||e.target.closest('[data-actx=close]')){actM.hidden=true;return}
const go=e.target.closest('[data-actgo]')?.dataset.actgo;if(!go)return;const n=D.nodes.find(x=>x.id===go);actM.hidden=true;if(!n)return;
if(['Table','Artists','Today'].includes(tab))openItem(n.id);else{tab='Nodes';sel=n.id;cam={x:V.clientWidth/2-n.x-90,y:V.clientHeight/2-n.y-40,z:1};tabs();all()}};
if(!TEAM){
document.addEventListener('pointerdown',e=>{if(e.target.closest('.node>.av[data-act],.ar-top .av[data-act]'))e.stopPropagation()},true);
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el)return;e.preventDefault();e.stopPropagation();openActivity(el.dataset.act)},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!actM.hidden){actM.hidden=true;e.stopImmediatePropagation();return}if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('.av[data-act]')){e.preventDefault();openActivity(e.target.dataset.act)}},true)}

/* Neat Node Auto-Alignment & Overlap Resolution */
function nodeBoxes(list){const m=new Map();list.forEach(n=>{const el=document.querySelector(`.node[data-n="${n.id}"]`);const w=el?el.offsetWidth||180:180;const h=el?Math.max(el.offsetHeight,80):(110+(n.imgs?.length?60:0)+(kids(n.id).length?70:0));m.set(n.id,{w,h})});return m}
function resolveOverlaps(list,locked,pad=28){const bx=nodeBoxes(list);let moved=0;
for(let it=0;it<60;it++){let any=false;
for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const a=list[i],b=list[j],la=locked.has(a.id),lb=locked.has(b.id);if(la&&lb)continue;
const ba=bx.get(a.id),bb=bx.get(b.id),cxA=a.x+ba.w/2,cyA=a.y+ba.h/2,cxB=b.x+bb.w/2,cyB=b.y+bb.h/2;
const ox=(ba.w+bb.w)/2+pad-Math.abs(cxB-cxA),oy=(ba.h+bb.h)/2+pad-Math.abs(cyB-cyA);
if(ox>0&&oy>0){any=true;moved++;const horiz=ox<=oy,dir=(horiz?(cxB>=cxA?1:-1):(cyB>=cyA?1:-1)),amt=(horiz?ox:oy)+1;
if(la){horiz?b.x+=dir*amt:b.y+=dir*amt}else if(lb){horiz?a.x-=dir*amt:a.y-=dir*amt}else{const h=amt/2;horiz?(a.x-=dir*h,b.x+=dir*h):(a.y-=dir*h,b.y+=dir*h)}}}
if(!any)break}
list.forEach(n=>{if(!locked.has(n.id)){n.x=Math.round(n.x);n.y=Math.round(n.y)}});return moved}
function hiddenNodes(){const hidden=new Set();for(let m=true;m;){m=false;D.nodes.forEach(n=>{const q=pa(n);if(q.length&&!hidden.has(n.id)&&q.every(i=>hidden.has(i)||D.nodes.find(p=>p.id===i)?.fold)){hidden.add(n.id);m=true}})}return hidden}
function tidyNodes(subsetIds=null){const hidden=hiddenNodes();
const vis=shown().filter(n=>!hidden.has(n.id)),locked=new Set(TEAM?D.nodes.filter(n=>n.lock).map(n=>n.id):[]);
const pool=subsetIds?vis.filter(n=>subsetIds.has(n.id)&&!locked.has(n.id)):vis.filter(n=>!locked.has(n.id));
if(!pool.length)return say(TEAM?'No unlocked nodes to align.':'No nodes to align.');
last=snap();lastAt=0;
const bx=nodeBoxes(vis),GX=40,GY=58,inPool=new Set(pool.map(n=>n.id));
const originX=subsetIds?Math.min(...pool.map(n=>n.x)):40,originY=subsetIds?Math.min(...pool.map(n=>n.y)):40;
const kidsIn=new Map(),parIn=new Map();pool.forEach(n=>kidsIn.set(n.id,[]));
pool.forEach(n=>{const p=pa(n).find(id=>inPool.has(id));if(p){parIn.set(n.id,p);kidsIn.get(p).push(n)}});
const hasCycle=(id,seen=new Set())=>{if(seen.has(id))return true;seen.add(id);const p=parIn.get(id);return p?hasCycle(p,seen):false};
pool.forEach(n=>{if(parIn.has(n.id)&&hasCycle(n.id)){const p=parIn.get(n.id);kidsIn.set(p,kidsIn.get(p).filter(c=>c.id!==n.id));parIn.delete(n.id)}});
const roots=pool.filter(n=>!parIn.has(n.id)),trees=roots.filter(n=>kidsIn.get(n.id).length),solo=roots.filter(n=>!kidsIn.get(n.id).length);
const swMap=new Map(),depthH=new Map();
const calcW=n=>{const ch=kidsIn.get(n.id).sort((a,b)=>a.x-b.x||a.y-b.y),w=bx.get(n.id).w;if(!ch.length){swMap.set(n.id,w);return w}const cw=ch.reduce((s,c)=>s+calcW(c),0)+GX*(ch.length-1);const t=Math.max(w,cw);swMap.set(n.id,t);return t};
trees.forEach(calcW);
const place=(n,x,y)=>{const w=bx.get(n.id).w,sw=swMap.get(n.id),ch=kidsIn.get(n.id);n.x=Math.round(x+(sw-w)/2);n.y=Math.round(y);const ny=y+bx.get(n.id).h+GY;let cx=x;if(ch.length){const cw=ch.reduce((s,c)=>s+swMap.get(c.id),0)+GX*(ch.length-1);cx=x+(sw-cw)/2;ch.forEach(c=>{place(c,cx,ny);cx+=swMap.get(c.id)+GX})}};
const maxShelf=Math.max(1200,...trees.map(t=>swMap.get(t.id)));let tx=originX,ty=originY,shelfH=0;
const treeBottom=n=>{const ch=kidsIn.get(n.id);return Math.max(n.y+bx.get(n.id).h,...ch.map(treeBottom))};
trees.forEach(t=>{const tw=swMap.get(t.id);if(tx>originX&&tx+tw>originX+maxShelf){tx=originX;ty+=shelfH+GY*1.5;shelfH=0}place(t,tx,ty);const bh=treeBottom(t)-ty;shelfH=Math.max(shelfH,bh);tx+=tw+GX*2});
if(solo.length){const sy=trees.length?ty+shelfH+GY*1.5:originY,cols=Math.max(2,Math.min(5,Math.ceil(Math.sqrt(solo.length*1.5))));
const sorted=[...solo].sort((a,b)=>a.y-b.y||a.x-b.x);let gy=sy;
for(let i=0;i<sorted.length;i+=cols){const row=sorted.slice(i,i+cols);let gx=originX,rh=0;row.forEach(n=>{const b=bx.get(n.id);n.x=Math.round(gx);n.y=Math.round(gy);gx+=b.w+GX;rh=Math.max(rh,b.h)});gy+=rh+GY}}
resolveOverlaps(vis,locked,24);save();redraw();if(!subsetIds)fit();say(`Aligned ${pool.length} node${pool.length===1?'':'s'}.`)}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
if(b.dataset.x==='tidy')tidyNodes();
else if(b.dataset.x==='deoverlap'){const hidden=hiddenNodes(),vis=shown().filter(n=>!hidden.has(n.id)),locked=new Set(TEAM?D.nodes.filter(n=>n.lock).map(n=>n.id):[]);last=snap();lastAt=0;const mv=resolveOverlaps(vis,locked,26);if(mv){save();redraw();say(`Resolved ${mv} overlap${mv===1?'':'s'}.`)}else{say('No overlaps found.')}}
else if(b.dataset.g==='tidy'&&multi.size>1)tidyNodes(new Set(multi))});

/* Owner: 3-step Kick member modal */
const kickM=document.body.appendChild(document.createElement('div'));kickM.id='kickm';kickM.hidden=true;
let kickSt={who:'',step:1,to:''};
function openKick(name){if(TEAM||!name||name===D.owner||name===me)return;const tp=$('#teamp');if(tp)tp.hidden=true;kickSt={who:name,step:1,to:''};renderKick()}
function renderKick(){const {who,step,to}=kickSt;const open=D.nodes.filter(x=>(x.artist||'').trim()===who&&x.status!=='Done').length;
const others=artists().filter(x=>x!==who);
const dots=`<div class="kick-steps">${[1,2,3].map(i=>`<i class="${step>=i?'on':''}"></i>`).join('')}</div>`;
let body='';
if(step===1){body=`<div class="kick-warn">This will remove <b>${esc(who)}</b> from your team and revoke their access to the synced board. You have <b>3 confirmation steps</b> before anything changes.</div>
<label>Reassign ${open} open task${open===1?'':'s'} to<select id="kickTo"><option value="">Leave unassigned</option>${others.map(x=>`<option value="${esc(x)}" ${x===to?'selected':''}>${esc(x)}${x===D.owner?' (Admin)':''}</option>`).join('')}</select></label>
<div class="kick-foot"><button data-kx="cancel">Cancel</button><button data-kx="s2" class="kick-danger">Continue (Step 2 of 3)</button></div>`}
else if(step===2){body=`<div class="kick-warn">To prevent accidental kicks, type <b>${esc(who)}</b> below to continue.</div>
<label>Confirm member name<input id="kickIn" type="text" placeholder="${esc(who)}" autocomplete="off" aria-label="Type member name to confirm"></label>
<div class="kick-foot"><button data-kx="back">Back</button><button data-kx="cancel">Cancel</button><button id="kickNext" data-kx="s3" class="kick-danger" disabled>Continue (Step 3 of 3)</button></div>`}
else{body=`<div class="kick-warn"><b>Final confirmation:</b> Kick <b>${esc(who)}</b> now? Their access will be set to <b>Removed</b> and ${open?`${open} open task${open===1?'':'s'} will be moved to <b>${esc(to||'Unassigned')}</b>.`:'they have no open tasks.'}</div>
<div class="kick-foot"><button data-kx="back">Back</button><button data-kx="cancel">Cancel</button><button data-kx="do" class="kick-danger">Yes, kick ${esc(who)}</button></div>`}
kickM.innerHTML=`<div class="kick-card" role="dialog" aria-modal="true" aria-label="Kick ${esc(who)}">${dots}<div class="kick-head">${face(who)}<div><h3>Kick ${esc(who)}?</h3><small>Step ${step} of 3</small></div></div>${body}</div>`;kickM.hidden=false;
if(step===2){const inp=$('#kickIn'),btn=$('#kickNext');inp.focus();inp.oninput=()=>{btn.disabled=inp.value.trim()!==who}}}
kickM.onclick=e=>{if(e.target===kickM||e.target.closest('[data-kx=cancel]')){kickM.hidden=true;return}
const act=e.target.closest('[data-kx]')?.dataset.kx;if(!act)return;
if(act==='s2'){const s=$('#kickTo');kickSt.to=s?s.value:'';kickSt.step=2;renderKick()}
else if(act==='back'){kickSt.step=Math.max(1,kickSt.step-1);renderKick()}
else if(act==='s3'){kickSt.step=3;renderKick()}
else if(act==='do'){const {who,to}=kickSt;setAccess(who,{mode:'removed',add:false,board:false});
D.artists=(D.artists||[]).filter(a=>a!==who);
D.nodes.forEach(x=>{if((x.artist||'').trim()===who&&x.status!=='Done')x.artist=to});


kickM.hidden=true;save();all();refresh();tick();say(`Kicked ${who} from the team.`)}};
if(!TEAM){
document.addEventListener('click',e=>{const k=e.target.closest('[data-kick]')?.dataset.kick;if(k){e.preventDefault();e.stopPropagation();openKick(k)}},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!kickM.hidden){kickM.hidden=true;e.stopImmediatePropagation()}},true)}

/* Detailed Reviews Workspace + Notifications (Owner & Team) */
let notifyReview=()=>{},updateRevUI=()=>{},checkTeamFb=()=>{};
const toasts=document.body.appendChild(document.createElement('div'));toasts.id='toasts';
let rvFilter=TEAM?'changes':'pending',rvArtist='*',rvDraft={},rvSound=localStorage.getItem('glumoRevSound')!=='0',rvDesk=localStorage.getItem('glumoRevDesk')==='1';
const rvDraftOf=id=>(rvDraft[id]=rvDraft[id]||{note:'',item:'',list:[],imgs:[],reply:'',replyImgs:[]});
const qcThumbs=(ids,opts={})=>{if(!ids||!ids.length)return '';return`<div class="qc-imgs">${ids.map((id,idx)=>`<span class="qc-th"><button data-zoom="${id}" aria-label="Zoom QC image"><img data-i="${id}" src="${img[id]||''}" alt=""></button>${opts.mk?`<button class="qc-mk" data-rvmk="${esc(opts.nid)}|${id}">Mark up</button>`:''}${opts.del?`<button class="qc-x" data-rvimd="${esc(opts.del)}|${esc(opts.nid)}|${idx}" aria-label="Remove image">✕</button>`:''}</span>`).join('')}</div>`};
const rvFile=document.createElement('input');rvFile.type='file';rvFile.accept='image/*';rvFile.multiple=true;rvFile.hidden=true;document.body.append(rvFile);
let rvFileTarget=null;
async function addQcFiles(nid,files,kind){const n=D.nodes.find(x=>x.id===nid);if(!n)return;const imgs=[...files].filter(f=>f.type&&f.type.startsWith('image/'));if(!imgs.length)return;
const mode=kind||(TEAM?'rep':'fb');let added=0;
for(const f of imgs){try{const id=await store(f);if(mode==='fb'){rvDraftOf(nid).imgs.push(id)}else if(TEAM&&n.status==='Review'){n.revReply={by:me,note:n.revReply?.note||'',imgs:[...(n.revReply?.imgs||[]),id],at:Date.now(),round:n.revReply?.round||(n.revHistory?.length||0)+1};save()}else{rvDraftOf(nid).replyImgs.push(id)}added++}catch(err){say('An image could not be saved.')}}
if(added){if(TEAM&&n.status==='Review')tick();view();say(`Attached ${added} QC image${added===1?'':'s'}.`)}}
rvFile.onchange=()=>{if(rvFileTarget)addQcFiles(rvFileTarget.id,rvFile.files,rvFileTarget.kind);rvFile.value=''};

/* Built-in QC Markup Canvas (drawover/annotations) */
const mkEl=document.body.appendChild(document.createElement('div'));mkEl.id='mkup';mkEl.hidden=true;
const mkColors=['#ff4d5a','#ffd447','#4fd8ff','#56d39a','#ffffff'];
let mkSt=null;
function openMarkup(nid,imgId){const src=img[imgId];if(!src)return say('Image is still loading — try again in a moment.');
const im=new Image();im.onload=()=>{const maxW=1400,maxH=900,sc=Math.min(1,maxW/im.width,maxH/im.height);const cw=Math.round(im.width*sc),ch=Math.round(im.height*sc);
mkEl.innerHTML=`<div class="mk-bar"><b>QC Markup</b><button data-mkt="pen" class="on">Pen</button><button data-mkt="arrow">Arrow</button><button data-mkt="circle" title="Drag a numbered circle (1, 2, 3…) or click to drop a pin">Circle #</button><button data-mkt="box">Box</button><small id="mkNext" style="color:var(--mu)"></small>${mkColors.map((c,i)=>`<button class="mk-col ${i===0?'on':''}" data-mkc="${c}" style="background:${c};color:${c}" aria-label="Color ${c}"></button>`).join('')}<select id="mkSize" aria-label="Brush size"><option value="3">Thin</option><option value="6" selected>Medium</option><option value="10">Thick</option></select><span class="sp"></span><button data-mk="undo">Undo</button><button data-mk="clear">Clear</button><button data-mk="cancel">Cancel</button><button data-mk="save" class="on">Attach markup</button></div><div class="mk-stage"><canvas id="mkCv" width="${cw}" height="${ch}"></canvas></div>`;
mkEl.hidden=false;const cv=$('#mkCv'),ctx=cv.getContext('2d');
mkSt={nid,im,cv,ctx,tool:'pen',col:mkColors[0],sz:6,strokes:[],cur:null};mkDraw();
const pt=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]};
const nextNum=()=>mkSt.strokes.filter(s=>s.t==='circle').length+1;
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);const p=pt(e);mkSt.cur={t:mkSt.tool,c:mkSt.col,s:mkSt.sz,pts:[p,p],...(mkSt.tool==='circle'?{num:nextNum()}:{})};mkDraw()};
cv.onpointermove=e=>{if(!mkSt?.cur)return;const p=pt(e);if(mkSt.cur.t==='pen')mkSt.cur.pts.push(p);else mkSt.cur.pts[1]=p;mkDraw()};
cv.onpointerup=cv.onpointercancel=()=>{if(!mkSt?.cur)return;const st=mkSt.cur;if(st.t==='circle'){const a=st.pts[0],b=st.pts[1];if(Math.hypot(b[0]-a[0],b[1]-a[1])<8){const r=Math.max(18,st.s*3.5);st.pts=[[a[0]-r,a[1]-r],[a[0]+r,a[1]+r]];st.pin=true}}mkSt.strokes.push(st);mkSt.cur=null;mkDraw()}};im.src=src}
function mkDraw(){if(!mkSt)return;const{ctx,cv,im,strokes,cur}=mkSt;ctx.clearRect(0,0,cv.width,cv.height);ctx.drawImage(im,0,0,cv.width,cv.height);
const numInk=c=>c==='#ff4d5a'?'#fff':'#111';
const drawBadge=(x,y,num,c,br)=>{const r=Math.max(13,Math.min(26,br));const bx=Math.max(r+2,Math.min(cv.width-r-2,x)),by=Math.max(r+2,Math.min(cv.height-r-2,y));ctx.save();ctx.shadowColor='#000a';ctx.shadowBlur=6;ctx.fillStyle=c;ctx.strokeStyle='#111c';ctx.lineWidth=2;ctx.beginPath();ctx.arc(bx,by,r,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.shadowBlur=0;ctx.fillStyle=numInk(c);ctx.font=`700 ${Math.round(r*1.15)}px system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(num),bx,by+.5);ctx.restore()};
const drawOne=st=>{ctx.save();ctx.strokeStyle=st.c;ctx.fillStyle=st.c;ctx.lineWidth=st.s;ctx.lineCap='round';ctx.lineJoin='round';const a=st.pts[0],b=st.pts[st.pts.length-1];
if(st.t==='pen'){ctx.beginPath();st.pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.stroke()}
else if(st.t==='arrow'){ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();const ang=Math.atan2(b[1]-a[1],b[0]-a[0]),hl=st.s*3.2+6;ctx.beginPath();ctx.moveTo(b[0],b[1]);ctx.lineTo(b[0]-hl*Math.cos(ang-.45),b[1]-hl*Math.sin(ang-.45));ctx.lineTo(b[0]-hl*Math.cos(ang+.45),b[1]-hl*Math.sin(ang+.45));ctx.closePath();ctx.fill()}
else if(st.t==='circle'){const rx=Math.abs(b[0]-a[0])/2,ry=Math.abs(b[1]-a[1])/2,cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;if(st.pin){drawBadge(cx,cy,st.num||1,st.c,Math.max(rx,16))}else{ctx.beginPath();ctx.ellipse(cx,cy,Math.max(1,rx),Math.max(1,ry),0,0,Math.PI*2);ctx.stroke();if(st.num){const ang=-Math.PI*.75;drawBadge(cx+Math.cos(ang)*rx,cy+Math.sin(ang)*ry,st.num,st.c,st.s*1.9+7)}}}
else if(st.t==='box'){ctx.strokeRect(a[0],a[1],b[0]-a[0],b[1]-a[1])}ctx.restore()};
strokes.forEach(drawOne);if(cur)drawOne(cur);
const nx=$('#mkNext');if(nx)nx.textContent=mkSt.tool==='circle'?`Next: #${strokes.filter(s=>s.t==='circle').length+1}`:''}
mkEl.onclick=async e=>{const b=e.target.closest('button');if(!b||!mkSt)return;const d=b.dataset;
if(d.mkt){mkSt.tool=d.mkt;mkEl.querySelectorAll('[data-mkt]').forEach(x=>x.classList.toggle('on',x===b));mkDraw();return}
if(d.mkc){mkSt.col=d.mkc;mkEl.querySelectorAll('[data-mkc]').forEach(x=>x.classList.toggle('on',x===b));return}
if(d.mk==='undo'){mkSt.strokes.pop();mkDraw();return}
if(d.mk==='clear'){mkSt.strokes=[];mkDraw();return}
if(d.mk==='cancel'){mkEl.hidden=true;mkSt=null;return}
if(d.mk==='save'){const id=uid(),url=mkSt.cv.toDataURL('image/webp',.88),nid=mkSt.nid,h=mkSt.cv.height,w=mkSt.cv.width;img[id]=url;ratio[id]=h/w;rvDraftOf(nid).imgs.push(id);mkEl.hidden=true;mkSt=null;view();say('Marked-up image attached to QC feedback.');keepImg(id,url).catch(()=>say('Could not persist markup image locally.'))}};
mkEl.onchange=e=>{if(e.target.id==='mkSize'&&mkSt)mkSt.sz=+e.target.value};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!mkEl.hidden){mkEl.hidden=true;mkSt=null;e.stopImmediatePropagation()}},true);
const rvSeenFb={};let rvInit=false;
const rvMeta={approved:{lbl:'Approved',sc:'var(--s4)'},changes:{lbl:'Changes requested',sc:'var(--s1)'},blocked:{lbl:'Blocked',sc:'var(--s3)'},pending:{lbl:'Awaiting review',sc:'var(--s2)'}};
function playChime(){if(!rvSound)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;const ctx=new AC(),o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.setValueAtTime(660,ctx.currentTime);o.frequency.setValueAtTime(880,ctx.currentTime+.09);g.gain.setValueAtTime(.08,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.35);o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+.36);setTimeout(()=>ctx.close(),500)}catch(e){}}
function pushToast(title,who,body,sc,btnLbl,onAct){const t=document.createElement('div');t.className='toast';t.style.setProperty('--sc',sc||'var(--s2)');
t.innerHTML=`<div class="toast-top"><b>${esc(title)}</b><small>${esc(who||'')}</small></div><p>${body}</p><div class="toast-btns"><button class="on" data-tgo>${esc(btnLbl||'Open Reviews')}</button><button data-tdismiss>Dismiss</button></div>`;
toasts.prepend(t);const kill=()=>t.remove();t.onclick=e=>{if(e.target.closest('[data-tdismiss]'))kill();else if(e.target.closest('[data-tgo]')){kill();onAct&&onAct()}};setTimeout(()=>{if(t.isConnected)kill()},12000)}
const fmtDt=ts=>ts?new Date(ts).toLocaleString([],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
const rvBucket=n=>{if(n.status==='Review')return 'pending';const fb=n.revFeedback;if(fb&&fb.status==='approved'&&n.status==='Done')return 'approved';if(fb&&fb.status==='blocked'&&n.status==='Blocked')return 'blocked';if(fb&&fb.status==='changes')return 'changes';if(n.status==='Done'&&n.revHistory?.length)return 'approved';if(fb)return fb.status;return ''};
const rvScope=()=>{const s=($('#q')?.value||'').toLowerCase();return D.nodes.filter(n=>{if(TEAM&&(n.artist||'').trim()!==me)return false;const bk=rvBucket(n);if(!bk)return false;if(!TEAM&&rvArtist!=='*'&&(n.artist||'').trim()!==rvArtist)return false;if(s&&![n.name,n.artist,n.req,n.notes,n.revFeedback?.note,n.revReply?.note].join(' ').toLowerCase().includes(s))return false;return true})};
function reviewsView(){const all=rvScope(),by=k=>all.filter(n=>rvBucket(n)===k);
const pending=by('pending'),changes=by('changes'),approved=by('approved'),blocked=by('blocked');
const unread=pending.filter(n=>!TEAM&&D.reviews?.[n.id]&&!D.reviews[n.id].seen).length;
const listMap={pending,changes,approved,blocked,all};
const cur=(listMap[rvFilter]||pending).sort((a,b)=>{const ta=D.reviews?.[a.id]?.at||a.revFeedback?.at||0,tb=D.reviews?.[b.id]?.at||b.revFeedback?.at||0;const ua=!TEAM&&D.reviews?.[a.id]&&!D.reviews[a.id].seen?1:0,ub=!TEAM&&D.reviews?.[b.id]&&!D.reviews[b.id].seen?1:0;return ub-ua||tb-ta});
const stats=[['pending','Needs review',pending.length,'var(--s2)'],['changes','Changes requested',changes.length,'var(--s1)'],['approved','Approved',approved.length,'var(--s4)'],['blocked','Blocked',blocked.length,'var(--s3)'],['all','All reviewed',all.length,'var(--ac)']];
const tool=(!TEAM?`<select data-rvart aria-label="Filter by artist"><option value="*">All artists</option>${artists().map(a=>`<option value="${esc(a)}" ${rvArtist===a?'selected':''}>${esc(a)}</option>`).join('')}</select>`:'')+(unread?`<button data-rvmark>Mark all read (${unread})</button>`:'')+`<label style="display:inline-flex;align-items:center;gap:4px;margin:0;color:var(--mu)"><input type="checkbox" id="rvSnd" ${rvSound?'checked':''}> Sound</label><label style="display:inline-flex;align-items:center;gap:4px;margin:0;color:var(--mu)"><input type="checkbox" id="rvDsk" ${rvDesk?'checked':''}> Desktop</label>`;
const cards=cur.length?cur.map(n=>{const bk=rvBucket(n),meta=rvMeta[bk]||rvMeta.pending,nodePics=pics(n),p=nodePics[0],col=catCol(cat(n)),fb=n.revFeedback,hist=Array.isArray(n.revHistory)?n.revHistory:[],rec=!TEAM&&D.reviews?.[n.id],isUnread=!!(rec&&!rec.seen),d=rvDraftOf(n.id),nextRound=(hist.length||0)+1,who=n.artist||rec?.by||'Unassigned';
const fbStamp=fb?`<div class="rv-stamp" style="--sc:${rvMeta[fb.status]?.sc||'var(--ln)'}"><div class="rv-stamp-head"><span class="rv-pill">${esc(rvMeta[fb.status]?.lbl||'Reviewed')}</span><small>${fb.round?'Round #'+fb.round+' · ':''}by <b>${esc(fb.by||'Admin')}</b>${fb.at?' · '+esc(fmtDt(fb.at)):''}</small></div>${fb.note?`<p class="rv-note-txt">${esc(fb.note)}</p>`:`<p class="rv-note-txt" style="color:var(--mu)">${fb.status==='approved'?'Approved — no extra changes needed.':'No detailed note added.'}</p>`}${Array.isArray(fb.checklist)&&fb.checklist.length?`<ul class="rv-ck">${fb.checklist.map(c=>`<li>${esc(c.text||c)}</li>`).join('')}</ul>`:''}${fb.imgs?.length?`<span class="qc-lbl" style="margin-top:4px">QC feedback / marked images</span>${qcThumbs(fb.imgs,{mk:!TEAM,nid:n.id})}`:''}</div>`:'';
const repImgs=n.revReply?.imgs||[];
const replyHtml=n.revReply&&(n.revReply.note||repImgs.length)?`<div class="rv-reply"><small>Artist submission · ${esc(n.revReply.by||who)}${n.revReply.at?' · '+esc(fmtDt(n.revReply.at)):''}</small>${n.revReply.note?`<p>${esc(n.revReply.note)}</p>`:''}${repImgs.length?qcThumbs(repImgs,{mk:!TEAM,nid:n.id}):''}</div>`:'';
const artStrip=nodePics.length?`<div><span class="qc-lbl">Node artwork (${nodePics.length})</span>${qcThumbs(nodePics,{mk:!TEAM&&bk==='pending',nid:n.id})}</div>`:'';
let right='';
if(!TEAM){
if(bk==='pending'){right=`<div class="rv-stamp" style="--sc:var(--s2)"><div class="rv-stamp-head"><span class="rv-pill">Awaiting review</span><small>Round #${nextRound}${rec?.from?' · from '+esc(rec.from):''}${rec?.at?' · '+esc(fmtAgo(rec.at)):''}</small></div></div>${fb?`<span class="qc-lbl">Previous feedback</span>${fbStamp}`:''}${replyHtml}<div class="rv-form"><textarea data-rvnote="${n.id}" placeholder="Write detailed QC feedback for the artist (drop or paste marked images right on this card)…"></textarea><div class="qc-bar"><button data-rvimg="fb|${n.id}">+ Attach marked image</button>${p?`<button data-rvmk="${n.id}|${p}">✎ Mark up artwork</button>`:''}<small style="color:var(--mu)">Drag &amp; drop or Ctrl+V image</small></div>${d.imgs.length?`<div><span class="qc-lbl">Attached feedback images (${d.imgs.length})</span>${qcThumbs(d.imgs,{del:'fb',nid:n.id})}</div>`:''}<div class="rv-ck-add"><input data-rvcki="${n.id}" value="${esc(d.item)}" placeholder="Add checklist item (e.g. Fix horn size)" aria-label="Add feedback checklist item"><button data-rvcka="${n.id}">+ Add item</button></div>${d.list.length?`<div class="rv-ck-edit">${d.list.map((t,i)=>`<div class="rv-ck-row"><span>• ${esc(t)}</span><button data-rvckd="${n.id}|${i}" aria-label="Remove item">✕</button></div>`).join('')}</div>`:''}<div class="rv-acts"><button class="rv-ok" data-rvdo="approved|${n.id}">✓ Approve</button><button class="rv-ch" data-rvdo="changes|${n.id}">Request changes</button><button class="rv-bk" data-rvdo="blocked|${n.id}">Block</button></div></div>`}
else{right=`${fbStamp}${replyHtml}<div class="rv-acts">${bk!=='approved'?`<button class="rv-ok" data-rvdo="approved|${n.id}">Approve now</button>`:''}${bk==='blocked'?`<button class="rv-ch" data-rvreopen="In progress|${n.id}">Unblock → In progress</button>`:''}<button data-rvreopen="Review|${n.id}">${bk==='approved'?'Reopen review':'Re-review / edit feedback'}</button></div>`}}
else{
if(bk==='pending'){right=`<div class="rv-stamp" style="--sc:var(--s2)"><div class="rv-stamp-head"><span class="rv-pill">Awaiting admin review</span><small>Round #${nextRound} · waiting for QC feedback</small></div><p class="rv-note-txt" style="color:var(--mu)">Your submission is in the admin's review queue. You can still attach more review images below.</p></div>${fb?fbStamp:''}${replyHtml}<div class="qc-bar"><button data-rvimg="rep|${n.id}">+ Attach review image</button><small style="color:var(--mu)">Drag &amp; drop or Ctrl+V image</small></div>`}
else if(bk==='changes'||bk==='blocked'){right=`${fbStamp}${replyHtml}<div class="rv-reply-form"><textarea data-rvrep="${n.id}" placeholder="Optional reply explaining what you updated…">${esc(d.reply)}</textarea><div class="qc-bar" style="margin:6px 0"><button data-rvimg="rep|${n.id}">+ Attach review image</button><small style="color:var(--mu)">Drag &amp; drop or Ctrl+V image</small></div>${d.replyImgs.length?`<div><span class="qc-lbl">Images to attach (${d.replyImgs.length})</span>${qcThumbs(d.replyImgs,{del:'rep',nid:n.id})}</div>`:''}<div class="rv-acts"><button class="on" data-rvsub="${n.id}">Resubmit for review</button></div></div>`}
else{right=`${fbStamp}${replyHtml}`}}
const histHtml=hist.length?`<details class="rv-hist"><summary>Review history (${hist.length} round${hist.length===1?'':'s'})</summary><div>${hist.map(h=>`<div class="rv-hrow" style="--sc:${rvMeta[h.status]?.sc||'var(--ln)'}"><div><b>Round #${h.round||1} · ${esc(rvMeta[h.status]?.lbl||h.status)}</b> <small>by ${esc(h.by||'Admin')}${h.at?' · '+esc(fmtDt(h.at)):''}</small></div>${h.replyNote?`<small>Artist note: ${esc(h.replyNote)}</small>`:''}${h.replyImgs?.length?`<span class="qc-lbl">Submission images</span>${qcThumbs(h.replyImgs)}`:''}${h.note?`<p class="rv-note-txt">${esc(h.note)}</p>`:''}${Array.isArray(h.checklist)&&h.checklist.length?`<ul class="rv-ck">${h.checklist.map(c=>`<li>${esc(c.text||c)}</li>`).join('')}</ul>`:''}${h.imgs?.length?`<span class="qc-lbl">Feedback images</span>${qcThumbs(h.imgs)}`:''}</div>`).join('')}</div></details>`:'';
return`<article class="rv-card ${isUnread?'unread':''}" data-rvc="${n.id}" style="--sc:${meta.sc};--c:${col}"><div class="rv-left"><button class="rv-img" ${p?`data-zoom="${p}"`:`data-rvopen="${n.id}"`} aria-label="${p?'Zoom artwork':'Open item'}">${p?`<img data-i="${p}" src="${img[p]||''}" alt="">`:esc([...(n.name||'?')][0].toUpperCase())}</button><button class="rv-title" data-rvopen="${n.id}">${esc(n.name||'Untitled')}</button><div class="rv-meta">${face(who)}<b>${esc(who)}</b><span>· ${esc(cat(n)||'Uncategorised')}</span>${n.due?`<span>· due ${esc(n.due)}</span>`:''}</div>${artStrip}<div class="rv-lbtns"><button data-rvopen="${n.id}">Open details</button><button data-rvjump="${n.id}">Locate on canvas</button></div></div><div class="rv-right">${right}${histHtml}</div></article>`}).join(''):`<div class="rv-empty">${rvFilter==='pending'?(TEAM?'No items waiting for review right now.':'All caught up — nothing waiting for review.'):rvFilter==='changes'?'No items with changes requested.':rvFilter==='approved'?'No approved items yet.':rvFilter==='blocked'?'No blocked items.':'No reviewed items yet.'}</div>`;
return{tool,h:`<div class="rv"><div class="rv-stats">${stats.map(([k,l,c,sc])=>`<button class="rv-stat ${rvFilter===k?'on':''}" data-rvf="${k}" style="--sc:${sc}"><b>${c}</b><small>${l}</small></button>`).join('')}</div><div class="rv-list">${cards}</div></div>`}}
const rvSyncNotes=()=>{document.querySelectorAll('[data-rvnote]').forEach(el=>{el.value=rvDraftOf(el.dataset.rvnote).note})};
const vRevBase=view;view=function(){vRevBase();if(tab==='Reviews'){const r=reviewsView();$('#tool').innerHTML=r.tool;V.innerHTML=r.h;$('#ed').hidden=true;rvSyncNotes()}updateRevUI()};
if(!TEAM){
const baseTitle=document.title;
const revBtn=document.createElement('button');revBtn.id='revb';revBtn.title='Open Reviews';
const fbtn=$('#fbtn');if(fbtn)fbtn.before(revBtn);else $('header').append(revBtn);
notifyReview=(n,by,from)=>{pushToast('Ready for review',by||'Team',`<b>${esc(n.name||'Untitled')}</b>${from?` (${esc(from)} → Review)`:' moved to Review'}`,'var(--s2)','Review now',()=>{if(D.reviews?.[n.id])D.reviews[n.id].seen=true;rvFilter='pending';tab='Reviews';tabs();all()});playChime();
if(rvDesk&&typeof Notification!=='undefined'&&Notification.permission==='granted'){try{const nt=new Notification('Ready for review: '+(n.name||'Untitled'),{body:`${by||'A team member'} moved it to Review`+(from?` (from ${from})`:'')});nt.onclick=()=>{window.focus();rvFilter='pending';tab='Reviews';tabs();all();nt.close()}}catch(e){}}
updateRevUI()};
updateRevUI=()=>{const L=D.nodes.filter(n=>n.status==='Review'),R=D.reviews||{};Object.keys(R).forEach(id=>{if(!L.some(n=>n.id===id))delete R[id]});
const unread=L.filter(n=>R[n.id]&&!R[n.id].seen).length;
revBtn.className=unread?'hot':'';revBtn.innerHTML=`Review<span class="rc">${unread||L.length}</span>`;
revBtn.title=unread?`${unread} new item(s) waiting for review`:`${L.length} item(s) in Review`;
document.title=(unread?`(${unread}) `:'')+baseTitle};
revBtn.onclick=()=>{rvFilter='pending';tab='Reviews';tabs();all()};
updateRevUI()}
else{
checkTeamFb=nodes=>{if(!rvInit){nodes.forEach(n=>{if(n.revFeedback?.at)rvSeenFb[n.id]=n.revFeedback.at});rvInit=true;return}
nodes.forEach(n=>{const fb=n.revFeedback;if(!fb||!fb.at||(n.artist||'').trim()!==me)return;if(rvSeenFb[n.id]===fb.at)return;rvSeenFb[n.id]=fb.at;
const m=rvMeta[fb.status]||rvMeta.pending;playChime();
pushToast(fb.status==='approved'?'Task Approved!':fb.status==='changes'?'Changes Requested':'Task Blocked',fb.by||'Admin',`<b>${esc(n.name||'Untitled')}</b>${fb.note?': '+esc(fb.note):''}`,m.sc,'View feedback',()=>{rvFilter=fb.status;tab='Reviews';tabs();all()});
if(rvDesk&&typeof Notification!=='undefined'&&Notification.permission==='granted'){try{const nt=new Notification(m.lbl+': '+(n.name||'Untitled'),{body:fb.note||`Reviewed by ${fb.by||'Admin'}`});nt.onclick=()=>{window.focus();rvFilter=fb.status;tab='Reviews';tabs();all();nt.close()}}catch(e){}}})}}
document.addEventListener('input',e=>{if(e.target.dataset.rvnote)rvDraftOf(e.target.dataset.rvnote).note=e.target.value;if(e.target.dataset.rvcki)rvDraftOf(e.target.dataset.rvcki).item=e.target.value;if(e.target.dataset.rvrep)rvDraftOf(e.target.dataset.rvrep).reply=e.target.value});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset.rvcki){e.preventDefault();const id=e.target.dataset.rvcki,d=rvDraftOf(id),v=d.item.trim();if(v){d.list.push(v);d.item='';view();document.querySelector(`[data-rvcki="${id}"]`)?.focus()}}});
document.addEventListener('change',async e=>{if(e.target.dataset.rvart!==undefined){rvArtist=e.target.value;view();return}
if(e.target.id==='rvSnd'){rvSound=e.target.checked;localStorage.setItem('glumoRevSound',rvSound?'1':'0');if(rvSound)playChime()}
if(e.target.id==='rvDsk'){if(e.target.checked&&typeof Notification!=='undefined'&&Notification.permission==='default'){try{const perm=await Notification.requestPermission();if(perm!=='granted'){e.target.checked=false;say('Desktop notifications blocked by browser.');return}}catch(err){e.target.checked=false;return}}rvDesk=e.target.checked;localStorage.setItem('glumoRevDesk',rvDesk?'1':'0')}});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
if(d.rvf){rvFilter=d.rvf;view();return}
if(d.rvmark!==undefined){Object.values(D.reviews||{}).forEach(r=>r.seen=true);keep();all();return}
if(d.rvcka){const id=d.rvcka,dr=rvDraftOf(id),v=dr.item.trim();if(v){dr.list.push(v);dr.item='';view();document.querySelector(`[data-rvcki="${id}"]`)?.focus()}return}
if(d.rvckd){const[id,idx]=d.rvckd.split('|');rvDraftOf(id).list.splice(+idx,1);view();return}
if(d.rvopen){const n=D.nodes.find(x=>x.id===d.rvopen);if(n){if(!TEAM&&D.reviews?.[n.id])D.reviews[n.id].seen=true;if(!TEAM)openItem(n.id);else{tab='Nodes';sel=n.id;cam={x:V.clientWidth/2-n.x-90,y:V.clientHeight/2-n.y-40,z:1};tabs();all()}}return}
if(d.rvjump){const n=D.nodes.find(x=>x.id===d.rvjump);if(n){if(!TEAM&&D.reviews?.[n.id])D.reviews[n.id].seen=true;tab='Nodes';sel=n.id;cam={x:V.clientWidth/2-n.x-90,y:V.clientHeight/2-n.y-40,z:1};tabs();all()}return}
if(d.rvreopen&&!TEAM){const[nextSt,id]=d.rvreopen.split('|'),n=D.nodes.find(x=>x.id===id);if(!n)return;n.status=nextSt;if(nextSt==='Review'){rvFilter='pending';D.reviews=D.reviews||{};D.reviews[id]={by:n.artist||me,at:Date.now(),from:n.revFeedback?.status||'',seen:true}}save();all();tick();say(`Moved "${n.name||'Untitled'}" to ${nextSt}.`);return}
if(d.rvimg){const[kind,id]=d.rvimg.split('|');rvFileTarget={kind,id};rvFile.click();return}
if(d.rvmk){const[nid,imgId]=d.rvmk.split('|');openMarkup(nid,imgId);return}
if(d.rvimd){const[kind,id,idx]=d.rvimd.split('|');const dr=rvDraftOf(id);if(kind==='fb')dr.imgs.splice(+idx,1);else dr.replyImgs.splice(+idx,1);view();return}
if(d.rvsub&&TEAM){const id=d.rvsub,n=D.nodes.find(x=>x.id===id);if(!n)return;const dr=rvDraftOf(id),rep=(dr.reply||'').trim(),rImgs=[...(dr.replyImgs||[])];n.status='Review';n.revReply={by:me,note:rep,imgs:rImgs,at:Date.now(),round:(n.revHistory?.length||0)+1};delete rvDraft[id];save();all();tick();say(`Resubmitted "${n.name||'Untitled'}" for review.`);return}
if(d.rvdo&&!TEAM){const[kind,id]=d.rvdo.split('|'),n=D.nodes.find(x=>x.id===id);if(!n)return;const dr=rvDraftOf(id),note=dr.note.trim(),ck=dr.list.map(t=>({text:t})),fbImgs=[...(dr.imgs||[])];const nextSt={approved:'Done',changes:'In progress',blocked:'Blocked'}[kind];const round=(Array.isArray(n.revHistory)?n.revHistory.length:0)+1;const entry={id:uid(),by:me,status:kind,note,checklist:ck,imgs:fbImgs,replyNote:n.revReply?.note||'',replyImgs:[...(n.revReply?.imgs||[])],at:Date.now(),round};n.status=nextSt;n.revFeedback={by:me,status:kind,note,checklist:ck,imgs:fbImgs,at:entry.at,round};n.revHistory=[entry,...(Array.isArray(n.revHistory)?n.revHistory:[])];delete rvDraft[id];if(D.reviews)delete D.reviews[id];const lbl={approved:'Approved',changes:'Requested changes on',blocked:'Blocked'}[kind];save();all();tick();say(`${lbl} "${n.name||'Untitled'}" → ${nextSt}.`)}});
document.addEventListener('dragover',e=>{if(tab!=='Reviews')return;const c=e.target.closest('[data-rvc]');if(c){e.preventDefault();c.classList.add('drop')}});
document.addEventListener('dragleave',e=>{const c=e.target.closest('[data-rvc]');if(c&&!c.contains(e.relatedTarget))c.classList.remove('drop')});
document.addEventListener('drop',e=>{if(tab!=='Reviews')return;const c=e.target.closest('[data-rvc]');if(!c)return;e.preventDefault();e.stopPropagation();c.classList.remove('drop');addQcFiles(c.dataset.rvc,e.dataTransfer.files)});

/* Node creation (right-click & double-tap), Soft Delete, Ghost Staging & Trash */
createNodeAt=(wx,wy)=>{const tg={};G.forEach(g=>tg[g]=[...F[g]]);const n={id:uid(),name:'',status:ST[0],due:'',notes:'',tags:tg,artist:TEAM?me:'',x:Math.round(wx),y:Math.round(wy)};$('#q').value='';D.nodes.push(n);sel=n.id;save();view();editor();$('#ed [data-k=name]')?.focus()};
trashNodes=(ids,byName,at)=>{const doomedIds=doomed(ids.filter(Boolean));
if(TEAM){let cnt=0;D.nodes.forEach(n=>{if(doomedIds.includes(n.id)&&!n.lock&&!n.delReq){n.delReq={by:me,at:Date.now()};cnt++}});if(cnt){say(`Deleted ${cnt} node${cnt===1?'':'s'} (sent to the admin's Trash).`);setTimeout(tick,50)}else say('Locked nodes cannot be deleted.');return}
const gone=new Set(doomedIds);D.trash=D.trash||[];
D.nodes.filter(n=>gone.has(n.id)).forEach(n=>{const cp=clone(n);delete cp.delReq;delete cp.ghost;cp.deletedBy=byName||me;cp.deletedAt=at||Date.now();D.trash=[cp,...D.trash.filter(t=>t.id!==cp.id)];if(D.pendingMoves)delete D.pendingMoves[cp.id];if(D.reviews)delete D.reviews[cp.id]});
D.nodes.forEach(n=>{if(!gone.has(n.id)&&pa(n).some(i=>gone.has(i)))setPa(n,pa(n).filter(i=>!gone.has(i)));n.links=(n.links||[]).filter(i=>!gone.has(i))});
D.nodes=D.nodes.filter(n=>!gone.has(n.id))};

/* Right-click context menu & touch double-tap on Nodes canvas */
const ncm=document.body.appendChild(document.createElement('div'));ncm.id='ncm';ncm.hidden=true;
let ncmAt={x:0,y:0,nid:null};
$('#mid').addEventListener('contextmenu',e=>{if(tab!=='Nodes'||e.ctrlKey||!e.target.closest('#view'))return;e.preventDefault();
const el=e.target.closest('.node[data-n]'),r=V.getBoundingClientRect();
ncmAt={x:(e.clientX-r.left-cam.x)/cam.z-90,y:(e.clientY-r.top-cam.y)/cam.z-35,nid:el?el.dataset.n:null};
if(ncmAt.nid){const nd=D.nodes.find(x=>x.id===ncmAt.nid),lk=TEAM&&nd?.lock;
ncm.innerHTML=`<button data-nc="open">Open details</button><button data-nc="link">Connect node</button><button data-nc="dup"${lk?' disabled':''}>Duplicate node</button>${!TEAM?`<button data-nc="lock">${nd?.lock?'Unlock node':'Lock node'}</button>`:''}<hr><button class="dng" data-nc="del"${lk?' disabled':''}>Delete node</button>`}
else{ncm.innerHTML=`<button data-nc="new">+ Create node here</button><hr><button data-nc="deov">Fix overlaps</button><button data-nc="fit">Recentre view</button>`}
ncm.hidden=false;ncm.style.left=Math.min(e.clientX,innerWidth-ncm.offsetWidth-8)+'px';ncm.style.top=Math.max(8,Math.min(e.clientY,innerHeight-ncm.offsetHeight-8))+'px'});
addEventListener('pointerdown',e=>{if(!ncm.contains(e.target))ncm.hidden=true},true);
ncm.onclick=e=>{const a=e.target.dataset.nc;if(!a)return;ncm.hidden=true;
if(a==='new')createNodeAt(ncmAt.x,ncmAt.y);
else if(a==='deov'){$('[data-x="deoverlap"]')?.click()}
else if(a==='fit')fit();
else if(ncmAt.nid){const nd=D.nodes.find(x=>x.id===ncmAt.nid);if(!nd)return;
if(a==='open'){sel=nd.id;view();editor()}
else if(a==='link'){sel=nd.id;link=nd.id;view();editor()}
else if(a==='dup'){const cp=clone(nd);cp.id=uid();cp.name=(nd.name||'Untitled')+' copy';cp.x+=36;cp.y+=36;delete cp.ghost;delete cp.delReq;delete cp.lock;D.nodes.push(cp);sel=cp.id;save();view();editor()}
else if(a==='lock'&&!TEAM){lockAll([nd.id])}
else if(a==='del'){trashNodes([nd.id]);if(sel===nd.id)sel=null;save();all()}}};
let lastTap={t:0,x:0,y:0};
V.addEventListener('touchend',e=>{if(tab!=='Nodes'||e.touches.length||e.target.closest('[data-n],.ghost-box,button'))return;const p=e.changedTouches[0],nowT=Date.now();
if(nowT-lastTap.t<340&&Math.hypot(p.clientX-lastTap.x,p.clientY-lastTap.y)<36){e.preventDefault();const r=V.getBoundingClientRect();createNodeAt((p.clientX-r.left-cam.x)/cam.z-90,(p.clientY-r.top-cam.y)/cam.z-35);lastTap.t=0}else lastTap={t:nowT,x:p.clientX,y:p.clientY}},{passive:false});

/* Owner: Deleted Nodes Review / Trash Manager (no clutter on node graph) */
let syncBackupFile=async()=>{};
if(!TEAM){
let trashArmed=false;
const trashBtn=document.createElement('button');trashBtn.id='trashb';trashBtn.title='Deleted nodes / Trash';
const refH=$('#idleb')||$('#revb')||$('#fbtn');if(refH)refH.before(trashBtn);else $('header').append(trashBtn);
const trashM=document.body.appendChild(document.createElement('div'));trashM.id='trashm';trashM.hidden=true;
function updateStageBtns(){const tr=(D.trash||[]).length;
trashBtn.className=tr?'has':'';trashBtn.innerHTML=`Trash<span class="rc">${tr}</span>`;
trashBtn.title=tr?`${tr} deleted node(s) — click to restore or empty`:'Trash is empty';
if(!trashM.hidden)renderTrash()}
function renderTrash(){const TList=D.trash||[];
trashM.innerHTML=`<div class="pm-card" role="dialog" aria-modal="true" aria-label="Deleted nodes and Trash"><div class="pm-head"><h3>Deleted nodes / Trash (${TList.length})</h3><button data-trx="close" aria-label="Close">✕</button></div>
<div class="pm-bar"><small style="color:var(--mu)">Only deleted existing nodes are held here. Restore or permanently remove them.</small><span style="flex:1"></span>${TList.length?`<button class="rv-bk" data-tr="empty">${trashArmed?`Confirm empty (${TList.length})`:'Empty trash'}</button>`:''}</div>
<div class="pm-list">${TList.length?TList.map(n=>{const p=(n.imgs||[])[0];return`<div class="pm-row"><div class="pm-th">${p&&img[p]?`<img src="${img[p]}" alt="">`:esc([...(n.name||'?')][0].toUpperCase())}</div><div class="nm"><b>${esc(n.name||'Untitled')}</b><small>Deleted by ${esc(n.deletedBy||'Unknown')} · ${esc(fmtAgo(n.deletedAt))}${n.artist?` · assigned to ${esc(n.artist)}`:''}${n.status?` · ${esc(n.status)}`:''}</small></div><div class="pm-acts"><button class="rv-ok" data-trres="${n.id}">Restore</button><button class="rv-bk" data-trdel="${n.id}">Keep deleted</button></div></div>`}).join(''):'<small style="color:var(--mu)">Trash is empty.</small>'}</div></div>`}
const restoreFromTrash=id=>{const t=(D.trash||[]).find(x=>x.id===id);if(!t)return;const nd=clone(t);delete nd.deletedBy;delete nd.deletedAt;delete nd.delReq;delete nd.ghost;D.nodes.push(nd);D.trash=D.trash.filter(x=>x.id!==id);save();all();tick();say(`Restored "${nd.name||'Untitled'}".`)};
trashBtn.onclick=()=>{trashArmed=false;trashM.hidden=false;renderTrash()};
trashM.onclick=e=>{if(e.target===trashM||e.target.closest('[data-trx=close]')){trashM.hidden=true;trashArmed=false;return}const d=e.target.closest('button')?.dataset;if(!d)return;
if(d.tr==='empty'){if(!trashArmed){trashArmed=true;renderTrash();return}(D.trash||[]).flatMap(n=>n.imgs||[]).forEach(drop);D.trash=[];trashArmed=false;save();all();say('Trash emptied.')}
else if(d.trres){restoreFromTrash(d.trres)}
else if(d.trdel){const t=(D.trash||[]).find(x=>x.id===d.trdel);if(t){(t.imgs||[]).forEach(drop);D.trash=D.trash.filter(x=>x.id!==d.trdel);save();all();say('Deleted permanently.')}}};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!trashM.hidden){trashM.hidden=true;trashArmed=false;e.stopImmediatePropagation()}},true);
const vStage=view;view=function(){vStage();updateStageBtns();renderPresence()};
updateStageBtns();

/* Admin: dated backups in Google Drive & integrity check */
const bakBtn=document.createElement('button');bakBtn.id='bakb';bakBtn.title='Board backup & integrity check';
trashBtn.after(bakBtn);
const bakM=document.body.appendChild(document.createElement('div'));bakM.id='bakm';bakM.hidden=true;
let bakSnap=null,bakReport=null,bakToastSent=false,bakRestArmed=false,bakNames=[],bakName='';
const normNode=n=>({...clone(n),name:n.name||'',status:n.status||'',artist:n.artist||'',imgs:n.imgs||[],req:n.req||'',notes:n.notes||'',x:Math.round(+n.x||0),y:Math.round(+n.y||0)});
const setBak=(b,name)=>{const d=cleanBoard(b.board||b);bakSnap={savedAt:num(b.savedAt),nodes:d.nodes.map(normNode)};bakName=name||''};
const makeBak=()=>({savedAt:Date.now(),board:shared()});
function compareBackup(bak,curNodes){const bNodes=bak?.nodes||[],bMap=new Map(bNodes.map(n=>[n.id,n])),cMap=new Map(curNodes.map(n=>[n.id,n])),trashIds=new Set((D.trash||[]).map(t=>t.id));
const issues=[];let matched=0,totalPts=0;
bNodes.forEach(bn=>{const cn=cMap.get(bn.id);totalPts+=6;
if(!cn){if(!trashIds.has(bn.id))issues.push({type:'missing',sev:'crit',id:bn.id,name:bn.name||'Untitled',detail:'Node exists in backup but is missing from board (not in Trash)',bn});else matched+=3;return}
let pts=1;
if((cn.name||'')===bn.name)pts+=1;else if(bn.name&&!cn.name)issues.push({type:'wiped',sev:'warn',id:bn.id,name:bn.name,detail:'Node name was cleared',bn});
if((cn.imgs||[]).length>=(bn.imgs||[]).length)pts+=1;else issues.push({type:'wiped',sev:'warn',id:bn.id,name:cn.name||bn.name||'Untitled',detail:`Images dropped (${bn.imgs.length} → ${(cn.imgs||[]).length})`,bn});
if((cn.notes||'').length>=Math.min(bn.notes.length,Math.floor(bn.notes.length*0.5))&&(cn.req||'').length>=Math.min(bn.req.length,Math.floor(bn.req.length*0.5)))pts+=1;else issues.push({type:'wiped',sev:'warn',id:bn.id,name:cn.name||bn.name||'Untitled',detail:'Notes or requirements heavily reduced/cleared',bn});
if(cn.status===bn.status&&((cn.artist||'')===bn.artist))pts+=1;else issues.push({type:'changed',sev:'info',id:bn.id,name:cn.name||bn.name||'Untitled',detail:`Status/artist: ${bn.status} (${bn.artist||'Unassigned'}) → ${cn.status} (${cn.artist||'Unassigned'})`,bn});
const dist=Math.hypot((+cn.x||0)-bn.x,(+cn.y||0)-bn.y);
if(dist<=120)pts+=1;else issues.push({type:'moved',sev:'warn',id:bn.id,name:cn.name||bn.name||'Untitled',detail:`Moved ${Math.round(dist)}px from backup (${bn.x},${bn.y} → ${Math.round(cn.x)},${Math.round(cn.y)})`,bn});
matched+=pts});
const added=curNodes.filter(n=>!bMap.has(n.id)).length;
const sim=totalPts?Math.round(matched/totalPts*100):100;
const missingCnt=issues.filter(i=>i.type==='missing').length,wipedCnt=issues.filter(i=>i.type==='wiped').length,movedCnt=issues.filter(i=>i.type==='moved').length,chgCnt=issues.filter(i=>i.type==='changed').length;
const suspicious=issues.filter(i=>i.type==='missing'||i.type==='wiped');
const crit=missingCnt>=3||(bNodes.length>0&&missingCnt/bNodes.length>0.2)||wipedCnt>=2;
return{sim,bakCount:bNodes.length,curCount:curNodes.length,added,missingCnt,wipedCnt,movedCnt,chgCnt,issues,suspicious,crit,savedAt:bak?.savedAt||0}}
function updateBakUI(){if(!bakSnap){bakBtn.className='ok';bakBtn.innerHTML='Backup';return}
bakReport=compareBackup(bakSnap,D.nodes);const sc=bakReport.suspicious.length;
if(!sc){bakBtn.className='ok';bakBtn.innerHTML=`Backup ✓`;bakBtn.title=`Verified vs backup (${bakReport.sim}% match)`}
else{bakBtn.className=bakReport.crit?'crit':'warn';bakBtn.innerHTML=`Backup<span class="rc">${sc}</span>`;bakBtn.title=`${sc} suspicious change(s) vs backup (${bakReport.sim}% match)`;
if(!bakToastSent){bakToastSent=true;pushToast('Backup check alert',bakReport.sim+'% match',`Found <b>${sc}</b> suspicious difference${sc===1?'':'s'} compared to your saved node backup.`,bakReport.crit?'var(--s3)':'var(--s2)','Review diff',()=>{bakRestArmed=false;bakM.hidden=false;renderBak()})}}
if(!bakM.hidden)renderBak()}
function renderBak(){const r=bakReport||compareBackup(bakSnap||makeBak(),D.nodes);const bc=r.crit?'crit':r.suspicious.length?'warn':'';
const showList=r.suspicious.length?r.suspicious:r.issues;
bakM.innerHTML=`<div class="pm-card" role="dialog" aria-modal="true" aria-label="Node backup integrity check"><div class="pm-head"><h3>Node backup &amp; integrity check</h3><button data-bkx="close" aria-label="Close">✕</button></div>
<div class="pm-bar"><div class="bak-sim" style="flex:1"><div><b>${r.sim}%</b><br><small style="color:var(--mu)">similarity</small></div><div class="bak-bar ${bc}"><i style="width:${r.sim}%"></i></div><small style="color:var(--mu)">Backup: ${r.bakCount}<br>Current: ${r.curCount}</small></div></div>
<div class="pm-bar"><button class="rv-ok" data-bk="trust">Back up now</button><button data-bk="dl">Download backup file</button><span style="flex:1"></span>${r.issues.length?`<button class="rv-bk" data-bk="restall">${bakRestArmed?'Confirm restore ALL':'Restore ALL from backup'}</button>`:''}</div>
${bakNames.length?`<div class="pm-bar"><label style="margin:0">Compare with <select data-bakpick aria-label="Choose a backup">${bakNames.map(n=>`<option ${n===bakName?"selected":""}>${esc(n)}</option>`).join("")}</select></label></div>`:""}
<div class="pm-list"><small style="color:var(--mu)">${r.savedAt?'Comparing with: '+new Date(r.savedAt).toLocaleString():'No backup saved yet'}${r.added?` · ${r.added} new node(s) since backup`:''}</small>
${showList.length?showList.map(it=>`<div class="pm-row" style="border-left:3px solid ${it.sev==='crit'?'var(--s3)':it.sev==='warn'?'var(--s2)':'var(--s1)'}"><div class="pm-th">${it.type==='missing'?'!':it.type==='moved'?'⇄':it.type==='wiped'?'✎':'↻'}</div><div class="nm"><b>${esc(it.name)}</b><small>${esc(it.detail)}</small></div><div class="pm-acts"><button class="rv-ok" data-bkfix="${it.type}|${it.id}">${it.type==='missing'?'Restore':it.type==='moved'?'Revert pos':'Restore'}</button></div></div>`).join(''):`<div style="padding:20px;text-align:center;color:var(--s4)">✓ No suspicious changes found — your nodes match the backup cleanly.</div>`}</div></div>`}
bakBtn.onclick=()=>{bakRestArmed=false;updateBakUI();bakM.hidden=false;renderBak()};
bakM.onclick=e=>{if(e.target===bakM||e.target.closest('[data-bkx=close]')){bakM.hidden=true;bakRestArmed=false;return}const d=e.target.closest('button')?.dataset;if(!d)return;
if(d.bk==='trust'){const b=makeBak();if(!C.hasDrive){setBak(clone(b));updateBakUI();return say('Google Drive is not connected. Use Download to keep a backup file.')}
say('Saving the backup…');C.drive('backup',{data:JSON.stringify(b)}).then(r=>{setBak(clone(b),r.name);bakNames=[r.name,...bakNames.filter(n=>n!==r.name)];bakToastSent=false;bakRestArmed=false;updateBakUI();say('Backup saved in Google Drive.')}).catch(e=>say('Backup failed: '+e.message))}
else if(d.bk==='dl')out(`glumo-backup-${new Date().toLocaleDateString('en-CA')}.json`,JSON.stringify(shared()))
else if(d.bk==='restall'){if(!bakRestArmed){bakRestArmed=true;renderBak();return}const bNodes=bakSnap?.nodes||[];bNodes.forEach(bn=>{const idx=D.nodes.findIndex(x=>x.id===bn.id);if(idx<0)D.nodes.push(clone(bn));else D.nodes[idx]={...D.nodes[idx],...clone(bn)}});bakRestArmed=false;bakToastSent=false;save();all();tick();updateBakUI();say('Restored all nodes from backup.')}
else if(d.bkfix){const[type,id]=d.bkfix.split('|'),bn=(bakSnap?.nodes||[]).find(x=>x.id===id);if(!bn)return;const cn=D.nodes.find(x=>x.id===id);
if(type==='missing'||!cn){D.nodes.push(clone(bn));D.trash=(D.trash||[]).filter(t=>t.id!==id)}
else if(type==='moved'){cn.x=bn.x;cn.y=bn.y;}
else{cn.name=bn.name;cn.imgs=[...(bn.imgs||[])];cn.notes=bn.notes;cn.req=bn.req;cn.status=bn.status;cn.artist=bn.artist}
save();all();tick();updateBakUI();say(`Restored "${bn.name||'Untitled'}" from backup.`)}};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!bakM.hidden){bakM.hidden=true;bakRestArmed=false;e.stopImmediatePropagation()}},true);
const openBak=async name=>{const b=await C.drive('backupGet',{name});setBak(JSON.parse(b.data),name);updateBakUI()};
bakM.addEventListener('change',e=>{if(e.target.dataset.bakpick===undefined)return;bakRestArmed=false;openBak(e.target.value).catch(x=>say('Could not open that backup: '+x.message))});
// Once a day: compare with the last backup, then save today's under its own date. Old ones are never overwritten.
(async()=>{updateBakUI();if(!C.hasDrive)return;try{bakNames=(await C.drive('backups')).names||[];if(bakNames.length)await openBak(bakNames[0]);
if(D.nodes.length){const b=JSON.stringify(makeBak()),r=await C.drive('backup',{data:b,daily:true});if(!bakNames.includes(r.name))bakNames.unshift(r.name);if(!bakSnap){setBak(JSON.parse(b),r.name);updateBakUI()}}}catch(e){driveState('Backup problem: '+e.message)}})()}

/* Owner: Idle / Unassigned artist alerts + Quick-Assign modal */
if(!TEAM){
const idleBtn=document.createElement('button');idleBtn.id='idleb';idleBtn.hidden=true;idleBtn.title='Artists needing tasks or work in progress';
const revBtnRef=$('#revb')||$('#fbtn');if(revBtnRef)revBtnRef.before(idleBtn);else $('header').append(idleBtn);
const asnM=document.body.appendChild(document.createElement('div'));asnM.id='assignm';asnM.hidden=true;
const idleSent={};
idleStateOf=(name,tasks)=>{if(!name||name===D.owner||name===me)return null;const ac=D.access?.[name];if(!ac||ac.mode!=='edit')return null;
const list=tasks||D.nodes.filter(n=>!kids(n.id).length&&(n.artist||'').trim()===name);
const open=list.filter(n=>n.status!=='Done');if(!open.length)return{name,state:'none',open:0,wip:0};
const wip=open.filter(n=>n.status==='In progress').length;if(!wip)return{name,state:'no_wip',open:open.length,wip:0};
return null};
const getIdleList=()=>{const leaf=D.nodes.filter(n=>!kids(n.id).length);return Object.entries(D.access||{}).filter(([k,v])=>k&&k!==D.owner&&k!==me&&v&&v.mode==='edit').map(([k])=>idleStateOf(k,leaf.filter(n=>(n.artist||'').trim()===k))).filter(Boolean)};
function openAssign(name){if(!name)return;const leaf=D.nodes.filter(n=>!kids(n.id).length&&n.status!=='Done');
const un=leaf.filter(n=>!(n.artist||'').trim()),ownWait=leaf.filter(n=>(n.artist||'').trim()===name&&n.status!=='In progress'),other=leaf.filter(n=>(n.artist||'').trim()&&((n.artist||'').trim()!==name)&&n.status!=='In progress');
const group=(lbl,arr)=>arr.length?`<span class="qc-lbl" style="margin-top:4px">${lbl} (${arr.length})</span>${arr.map(n=>`<button class="act-task" data-asndo="${esc(name)}|${n.id}" style="--c:${catCol(cat(n))}" data-st="${esc(n.status)}"><span class="nm"><b>${esc(n.name||'Untitled')}</b><small>${esc(cat(n)||'Uncategorised')}${n.due?' · due '+esc(n.due):''}${n.artist?' · currently '+esc(n.artist):''}</small></span><span class="st">${esc(n.status)}</span></button>`).join('')}`:'';
asnM.innerHTML=`<div class="asn-card" role="dialog" aria-modal="true" aria-label="Assign task to ${esc(name)}"><div class="asn-head">${face(name)}<h3>Assign task to ${esc(name)}</h3><button data-asnx="close" aria-label="Close">✕</button></div><div class="asn-opt"><label><input type="checkbox" id="asnWip" checked> Also set status to <b>In progress</b></label></div><div class="asn-list">${group('Unassigned tasks',un)}${group('Assigned to '+name+' (not started yet)',ownWait)}${group('Reassign from others',other)}${!un.length&&!ownWait.length&&!other.length?'<small style="color:var(--mu)">No open tasks available. Add a new item in Table or Nodes.</small>':''}</div></div>`;asnM.hidden=false}
asnM.onclick=e=>{if(e.target===asnM||e.target.closest('[data-asnx=close]')){asnM.hidden=true;return}
const go=e.target.closest('[data-asndo]')?.dataset.asndo;if(!go)return;const[who,id]=go.split('|'),n=D.nodes.find(x=>x.id===id);if(!n)return;
const setWip=$('#asnWip')?.checked;n.artist=who;if(setWip)n.status='In progress';asnM.hidden=true;

save();all();tick();say(`Assigned "${n.name||'Untitled'}" to ${who}.`)};
function checkIdleAlerts(){const L=getIdleList(),hasNone=L.some(x=>x.state==='none');
idleBtn.hidden=!L.length;idleBtn.className=hasNone?'crit':'';
idleBtn.innerHTML=`Idle<span class="rc">${L.length}</span>`;
idleBtn.title=L.map(x=>x.name+': '+(x.state==='none'?'no tasks assigned':'nothing in progress')).join(' · ');
const active=new Set(L.map(x=>x.name));
Object.keys(idleSent).forEach(k=>{if(!active.has(k))delete idleSent[k]});
L.forEach(x=>{if(idleSent[x.name]===x.state)return;idleSent[x.name]=x.state;
const title=x.state==='none'?'Artist needs tasks':'No task in progress';
const body=x.state==='none'?`<b>${esc(x.name)}</b> has no open tasks assigned.`:`<b>${esc(x.name)}</b> has ${x.open} open task${x.open===1?'':'s'}, none in progress.`;
const sc=x.state==='none'?'var(--s3)':'var(--s2)';
pushToast(title,x.name,body,sc,'Assign task',()=>openAssign(x.name));
playChime();
if(rvDesk&&typeof Notification!=='undefined'&&Notification.permission==='granted'){try{const nt=new Notification(`${title}: ${x.name}`,{body:x.state==='none'?'No open tasks assigned.':'No task currently in progress.'});nt.onclick=()=>{window.focus();openAssign(x.name);nt.close()}}catch(e){}}})}
idleBtn.onclick=()=>{tab='Artists';tabs();all()};
document.addEventListener('click',e=>{const who=e.target.closest('[data-assign]')?.dataset.assign;if(who){e.preventDefault();e.stopPropagation();openAssign(who)}},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!asnM.hidden){asnM.hidden=true;e.stopImmediatePropagation()}},true);
const vIdle=view;view=function(){vIdle();checkIdleAlerts()};
checkIdleAlerts()}

if(!TEAM){const s1=selbar;selbar=function(){s1();if(!SB.hidden)SB.insertAdjacentHTML('beforeend','<button data-lock="sel">Lock / unlock</button>')};
const tb=document.body.appendChild(document.createElement('button')),tp=document.body.appendChild(document.createElement('div'));tb.id='teamb';tb.textContent='Team';tp.id='teamp';tp.hidden=true;
const panel=()=>{const names=[...new Set([...Object.keys(D.access||{}),...artists()])].filter(n=>n&&n!==D.owner&&n!==me);
const hasRj=names.some(n=>D.access?.[n]?.mode==='removed'&&D.access[n].rejoinReq),hasPend=names.some(n=>D.access?.[n]?.pid&&rights(n).mode==='pending');
tb.textContent=hasRj?'Team (rejoin request)':hasPend?'Team (new request)':'Team';
tp.innerHTML=`<h3>Team access</h3>${names.map(n=>{const a=rights(n),open=D.nodes.filter(x=>x.artist===n&&x.status!=='Done').length,k=esc(n),rem=a.mode==='removed',rj=rem&&!!a.rejoinReq;return`<div class="mem">${face(n,true)}<b>${k}</b>${rj?'<span class="ar-badge pend">Rejoin requested</span>':rem?'<span class="ar-badge bad">Removed</span>':''}<small>${emails[a.uid]?esc(emails[a.uid])+"<br>":""}${open} open tasks. ${seenAt[n]?'Last seen '+new Date(seenAt[n]).toLocaleString():'Not seen yet'}</small>
<select data-mode="${k}">${[['pending','Not approved'],['edit','Can edit'],['view','View only'],['removed','Removed']].map(([v,l])=>`<option value="${v}" ${a.mode===v?'selected':''}>${l}</option>`).join('')}</select>
<label><input type="checkbox" data-may="add" data-who="${k}" ${a.add?'checked':''}> Add nodes</label><label><input type="checkbox" data-may="board" data-who="${k}" ${a.board?'checked':''}> Edit board</label>
<select data-move="${k}"><option value="">Move open tasks to…</option>${artists().filter(x=>x!==n).map(x=>`<option>${esc(x)}</option>`).join('')}</select>${a.pid&&a.mode==='pending'?`<button data-ok="${k}">Approve</button>`:''}${rem?`<button class="ar-restore-btn" data-restore="${k}">${rj?'Approve rejoin':'Restore member'}</button>`:''}${rj?`<button data-dismissrj="${k}">Decline</button>`:''}${!rem?`<button class="ar-kick-btn" data-kick="${k}">Kick</button>`:''}${a.pid?`<button data-forget="${k}">Forget profile</button>`:''}</div>`}).join('')||'<p>No team members yet.</p>'}`};
refresh=()=>{panel()};
tp.onclick=e=>{const{ok,forget,restore,dismissrj}=e.target.dataset;
if(ok){setAccess(ok,{mode:'edit'});addArtists(ok)}
else if(restore){setAccess(restore,{mode:'edit',add:true,board:true,rejoinReq:0,rejoinDismissed:0});addArtists(restore);say(`${restore} can access the board again.`)}
else if(dismissrj){setAccess(dismissrj,{rejoinReq:0,rejoinDismissed:Date.now()});say(`Declined ${dismissrj}'s rejoin request.`)}
else if(forget){if(!arm(e.target))return;C.forget(D.access[forget].uid,forget).catch(denied)}
else return;e.stopPropagation();save();panel();all()};
tb.onclick=()=>{tp.hidden=!tp.hidden;if(!tp.hidden)panel()};
document.addEventListener('click',e=>{if(e.target.closest('[data-openteam]')){tp.hidden=false;panel()}});
tp.onchange=e=>{const d=e.target.dataset,n=d.mode||d.who||d.move;
if(d.mode!==undefined){setAccess(n,{mode:e.target.value});if(e.target.value==='edit'||e.target.value==='view')addArtists(n)}else if(d.may)setAccess(n,{[d.may]:e.target.checked});else if(e.target.value)D.nodes.forEach(x=>{if(x.artist===n&&x.status!=='Done')x.artist=e.target.value});
save();panel();view();e.target.blur();tick()}}
document.addEventListener('click',e=>{const id=e.target.closest('[data-lock]')?.dataset.lock;if(id)lockAll(id==='sel'?[...multi]:[id])});

if(TEAM){const vPres=view;view=function(){vPres();renderPresence()};
const TS=['Not started','In progress','On hold','Review'];let trimRaf=0;const trim=()=>{trimRaf=0;document.querySelectorAll('select[data-k=status],select[data-m=status],select[data-task],select[aria-label="Set status"]').forEach(s=>{if(s.value&&!TS.includes(s.value))s.disabled=true;[...s.options].forEach(o=>{if(o.value&&!TS.includes(o.value)&&!o.selected)o.remove()})});document.querySelectorAll('[data-k=due],[data-m=due]').forEach(i=>i.disabled=true)};
new MutationObserver(muts=>{if(trimRaf||drag||gs)return;if(muts.some(m=>m.addedNodes.length&&!m.target.closest?.('.pres-pin,#presStack,svg')))trimRaf=requestAnimationFrame(trim)}).observe(document.body,{childList:true,subtree:true});trim();
}
/* ---------- live updates from here on ---------- */
beforePush=()=>{if(!TEAM)D.nodes.forEach(n=>{if(n.status==='Review'&&!(D.reviews||{})[n.id])(D.reviews=D.reviews||{})[n.id]={by:n.artist||me,at:Date.now(),from:'',seen:true}})};
afterRemote=list=>{if(TEAM){checkTeamFb(D.nodes);return}const news=[];
list.forEach(({p,was,now})=>{if(!p.startsWith('nodes/')||!now||!was)return;const n=D.nodes.find(x=>'nodes/'+x.id===p),from=JSON.parse(was.status);if(n&&n.status==='Review'&&from!=='Review'){(D.reviews=D.reviews||{})[n.id]={by:n.artist||'',at:Date.now(),from,seen:false};news.push([n,n.artist||'A team member',from])}});
sweep();if(news.length){queue();news.forEach(a=>notifyReview(...a))}};
// Nodes a member deleted go to the admin's Trash
function sweep(){if(TEAM)return;const L=D.nodes.filter(n=>n.delReq).map(n=>[n.id,n.delReq]);if(!L.length)return;L.forEach(([id,r])=>trashNodes([id],r.by||'Unknown',r.at||Date.now()));last=snap();queue()}
C.connect({docs:ingest,members:setMembers,presence:setPresence,emails:m=>{emails=m;refresh()},self:m=>{mode=m.mode;document.body.classList.toggle('viewonly',mode==='view');$('#gate').textContent=mode==='view'?'View only: you can look, but not change the board':''}});
if(!TEAM){sweep();let fresh=false;D.nodes.forEach(n=>{if(n.status==='Review'&&!(D.reviews||{})[n.id]){(D.reviews=D.reviews||{})[n.id]={by:n.artist||'',at:Date.now(),from:'',seen:false};fresh=true}});if(fresh)queue();
document.addEventListener('click',e=>{const b=e.target.closest('#cleanimg');if(!b)return;if(!C.hasDrive)return say('Google Drive is not connected yet.');if(!confirm('Move images that the board no longer uses to the Google Drive trash? Drive keeps them there for 30 days.'))return;C.drive('clean',{used:imageIds()}).then(r=>say(`${r.removed} unused image${r.removed===1?'':'s'} moved to the Drive trash.`)).catch(e=>say('Could not clean up: '+e.message))})}
else checkTeamFb(D.nodes);
if(!C.hasDrive)driveState('Google Drive is not connected: images stay on this device');
sendImgs();view();queue()}
