const $=id=>document.getElementById(id),NAME=['Red','Green'],COL=['var(--a)','var(--b)'];
let G,avs=[],names=[],seats=[],hist=[],start,sel=null;
const log=m=>{if(G.cur!=null)G.log[G.cur].notes.push(m)};
const rolls=(r,left)=>{const l=[...left];return'['+r.map(v=>{const i=l.indexOf(v);if(i<0)return`<s>${v}</s>`;l.splice(i,1);return`<b>${v}</b>`}).join(',')+']'};
const player=()=>G.players[G.turn];
function newGame(){G={log:[],cur:null,tn:[...NAME],turn:0,pool:[],rolls:1,dice:null,over:null,players:seats.map((s,i)=>({team:i%2,kind:s,cape:false,spear:false,name:names[i]||NAME[i%2]+' '+((i>>1)+1)})),
teams:[0,1].map(()=>({pos:Array(10).fill(-1),out:Array(10).fill(false),groups:[],queue:[...WAVES]}))};begin()}
// pos: -1 start, 0..59 outer, 'c' spiral, 'g' in group, 'f' finished
function begin(){hist=[];sel=null;start=clone(G);render();if(player().kind!='Human')setTimeout(bot,pace(),G)}
function next(){if(G.cur!=null){G.log[G.cur].left=[...G.pool];G.cur=null}G.turn=(G.turn+1)%G.players.length;G.pool=[];G.rolls=1;G.dice=null;begin()}
function roll(){if(!G.rolls||G.over!=null)return;const f=()=>Math.random()*STANDARD_RULES.diceFaces|0,a=f(),b=f(),r=a+b||STANDARD_RULES.blankRoll,P=player();G.dice=[a,b];G.rolls--;G.pool.push(r);if(STANDARD_RULES.extraRolls.includes(r))G.rolls++;
if(r==1&&!P.cape){P.cape=true;start.players[G.turn].cape=true;P.fresh=true}if(G.cur==null){G.log=G.log.slice(-59);G.cur=G.log.push({n:P.name,t:P.team,r:[],left:null,notes:[]})-1}G.log[G.cur].r.push(r);if(P.fresh){log('cape');delete P.fresh}playMedia(GAME_EVENTS.DICE_ROLLED,{roll:r});hist=[];sel=null;render(true)}
function play(m){hist.push(clone(G));const P=player(),k=apply(G,m);if(k)log('kill!');playMedia(k?GAME_EVENTS.PIECE_CAPTURED:GAME_EVENTS.PIECE_MOVED);sel=null;if(G.over!=null)log(NAME[G.over]+' team wins!');render()}
const stuck=()=>!G.rolls&&G.pool.length&&!G.pool.some(r=>moves(G,r).length);
function forfeit(){const e=G.cur!=null&&G.log[G.cur];const cape=player().cape,turn=G.turn;G=clone(start);G.players[turn].cape=cape;if(e)G.log.push({...e,left:e.r,notes:[...e.notes,'forfeited']});next()}
const pace=()=>[1800,1100,650,300,80][($('spd').value||3)-1];
function bot(g){if(g!==G||G.over!=null)return;const k=player().kind;
if(G.rolls){roll()}else if(G.pool.length){let m;if(k=='Easy'){const a=G.pool.flatMap(r=>moves(G,r));m=a[Math.random()*a.length|0]}else m=plan(G,k=='Hard');if(!m)return forfeit();play(m)}else return next();
setTimeout(bot,pace(),G)}
const initials=n=>{const w=n.trim().split(/\s+/);return(w.length>1?w[0][0]+w[w.length-1][0]:w[0].slice(0,2)).toUpperCase()};
let endTimer,view={x:-.3,y:-.3,w:13.6},spots=[],down,pick=()=>{};
const sv=document.getElementById('s'),frame=()=>sv.setAttribute('viewBox',`${view.x} ${view.y} ${view.w} ${view.w*19.6/13.6}`);
const zoom=f=>{const w=Math.min(13.6,Math.max(5,view.w*f));view.x+=(view.w-w)/2;view.y+=(view.w-w)*.72;view.w=w;frame()};
const pt=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(sv.getScreenCTM().inverse());
sv.onpointerdown=e=>{down={x:e.clientX,y:e.clientY,p:pt(e),moved:0};sv.setPointerCapture(e.pointerId)};
sv.onpointermove=e=>{if(!down)return;if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>8)down.moved=1;if(down.moved){const q=pt(e);view.x+=down.p.x-q.x;view.y+=down.p.y-q.y;frame()}};
sv.onpointerup=e=>{const d=down;down=null;if(!d||d.moved)return;const q=pt(e);let best,near=.9;for(const o of spots){const n=Math.hypot(o.x-q.x,o.y-q.y);if(n<near){near=n;best=o}}if(best)pick(best.id)};
sv.onpointercancel=()=>down=null;
$('zi').onclick=()=>zoom(.75);$('zo').onclick=()=>zoom(1.33);$('zr').onclick=()=>{view={x:-.3,y:-.3,w:13.6};frame()};frame();
// new game opens only after a deliberate slide
{const k=$('knob');let x0=null,dx=0;k.onpointerdown=e=>{x0=e.clientX;dx=0;k.setPointerCapture(e.pointerId)};
k.onpointermove=e=>{if(x0===null)return;dx=Math.max(0,Math.min(182,e.clientX-x0));k.style.transform=`translateX(${dx}px)`};
k.onpointerup=k.onpointercancel=e=>{if(e.type=='pointerup'&&dx>160)openSetup(true);x0=null;dx=0;k.style.transform=''};
k.onclick=e=>{if(!e.detail)openSetup(true)}}
function render(anim){if(G.tn)NAME.splice(0,2,...G.tn);sync();const t=player().team,human=player().kind=='Human'&&G.over==null&&mine();let h='';
h='';spots=[];
const box=(c,w=1)=>{const x=c[0]+.5-w/2,y=c[1];h+=`<rect x="${x}" y="${y}" width="${w}" height="1" fill="${safe(c)?'#e6bd4f':'#fdf6e0'}" stroke="#8a6a1f" stroke-width=".05"/>`;if(safe(c))h+=`<path d="M${x} ${y}l${w} 1m0-1l${-w} 1" stroke="#8a6a1f" stroke-width=".04"/>`};
for(let x=0;x<13;x++){box([x,0]);box([x,6]);box([x,18]);box([x==6?6:x<6?6-(6-x)*5/6:6+(x-6)*5/6,12],5/6)}
for(let y=1;y<12;y++)if(y!=6)box([6,y]);for(let y=7;y<18;y++){box([0,y]);box([12,y])}for(let y=13;y<18;y++){box([1,y],5/6);box([11,y],5/6)}
const text=(x,y,v)=>h+=`<text x="${x}" y="${y}">${v}</text>`;text(6.5,14,'FINISH');
const all=human?[...new Set(G.pool)].flatMap(r=>moves(G,r)):[];
const dot=(x,y,r,k,out,id,can,group)=>{h+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${COL[k]}" stroke="${sel&&sel==id?'#1d4ed8':can?'#facc15':group?'#3b2352':'#fff'}" stroke-width="${r*(can||group?.45:.15)}"/>`;if(out)h+=`<circle cx="${x}" cy="${y}" r="${r*.3}" fill="#fff"/>`;if(can)spots.push({x,y,id})};
const cells={},put=(c,d)=>(cells[key(c)]=cells[key(c)]||{c,l:[]}).l.push(d);
G.teams.forEach((T,k)=>{const X=k?9.5:3.5,mine=k==t;let tray=0,sp=0,fin=0;text(X,1.6,NAME[k]+' start');text(X,7.6,'Spiral');text(X,k?15:14.9,NAME[k]+' home');
T.pos.forEach((p,i)=>{if(p==='c'){dot(X-1+sp%5*.5,8.4+(sp/5|0)*.5,.22,k,1);sp++}else if(p==='f'){dot(X-1+fin%5*.5,15.7+(fin/5|0)*.5,.22,k,1);fin++}else if(typeof p=='number'){const o=T.out[i],id=k+':o'+p+(p<0&&o?'s':''),can=mine&&all.some(m=>m.g===undefined&&m.from===p&&(p>=0||m.out==o));
if(p<0){dot(X-1.8+tray%5*.9,2.5+(tray/5|0)*.9,.36,k,o,id,can);tray++}else put(outer(k,p),{k,o,id,can})}});
T.groups.forEach((g,j)=>g.ids.forEach(()=>put(inner(k,g.d),{k,o:1,id:k+':g'+j,can:mine&&all.some(m=>m.g===j),group:1})))});
for(const {c,l} of Object.values(cells)){const n=Math.ceil(Math.sqrt(l.length)),z=.96/n,rows=Math.ceil(l.length/n);l.forEach((d,i)=>dot(c[0]+.5+(i%n-(n-1)/2)*z,c[1]+.5+((i/n|0)-(rows-1)/2)*z,n==1?.36:z*.4,d.k,d.o,d.id,d.can,d.group))}
const idOf=m=>t+':'+(m.g===undefined?'o'+m.from+(m.from<0&&m.out?'s':''):'g'+m.g);
const targets=sel?all.filter(m=>idOf(m)==sel):[],used={};
targets.forEach((m,j)=>{const c=m.g!==undefined?inner(t,m.to):m.to==='c'?[t?9:3,8]:outer(t,m.to),at=key(c),n=used[at]||0;used[at]=n+1;const x=c[0]+.5+n*.95,y=c[1]+.5;
h+=`<circle cx="${x}" cy="${y}" r=".48" fill="#1d4ed8" stroke="#fff" stroke-width=".1"/><text x="${x}" y="${y}" style="fill:#fff">${m.r}</text>`;spots.unshift({x,y,id:'go:'+j})});
$('s').innerHTML=h;
pick=id=>{if(id.startsWith('go:'))return play(targets[+id.slice(3)]);const ms=all.filter(m=>idOf(m)==id);if(!ms.length)return;if(ms.length==1)return play(ms[0]);sel=sel==id?null:id;render()};
[0,1].forEach(k=>$('p'+k).innerHTML=G.players.map((P,i)=>P.team!=k?'':`<div class="pl${i==G.turn&&G.over==null?' on':''}${P.cape?' cape':''}${P.spear?' bow':''}" style="--c:${COL[k]}" title="${P.name}"><i>${avs[i]||initials(P.name)}</i><span>${P.name}${P.spear?' 🏹':''}</span></div>`).join(''));
$('who').textContent=G.over!=null?NAME[G.over]+' team wins':player().name+' ('+player().kind+')';$('who').style.color=COL[G.over??t];
$('dice').innerHTML=(G.dice||[0,0]).map(d=>`<svg viewBox="0 0 120 26" style="width:140px;margin:2px;${anim?'animation:r .35s':''}"><rect width="120" height="26" rx="8" fill="none" stroke="var(--line)" stroke-width="2"/>${[...Array(d)].map((_,i)=>`<circle cx="${60+(i-(d-1)/2)*24}" cy="13" r="6" fill="var(--ink)"/>`).join('')}</svg>`).join('')+'<style>@keyframes r{from{transform:rotateX(180deg)}}</style>';
const c=$('ctl');c.innerHTML=`<div>Rolls: ${G.cur!=null?rolls(G.log[G.cur].r,G.pool):'none yet'}</div>`;
const lines=G.log.map((e,i)=>({t:e.t,h:`<div style="color:${COL[e.t]}">${e.n}: ${rolls(e.r,i===G.cur?G.pool:e.left||[])} ${e.notes.join(', ')}</div>`})).reverse();
$('log').innerHTML=lines.map(x=>x.h).join('');[0,1].forEach(k=>$('log'+k).innerHTML=lines.filter(x=>x.t==k).slice(0,8).map(x=>x.h).join(''));
$('speed').hidden=!G.players.every(p=>p.kind!='Human');
const btn=(n,f,off)=>{const b=document.createElement('button');b.textContent=n;b.onclick=f;b.disabled=off;c.append(b)};
if(human){btn('Roll'+(G.rolls>1?` (${G.rolls})`:''),roll,!G.rolls);btn('Undo move',()=>{G=hist.pop();sel=null;render()},!hist.length);btn('Forfeit turn',forfeit,!stuck())}
$('msg').textContent=!human?'':stuck()?'No legal move for what is left. Undo to try another order, or forfeit.':!player().cape&&!G.rolls?'No 1 rolled, so no cape yet. End your turn.':all.length?'Tap a gold-ringed piece, then a green spot if offered. Drag to rotate.':'';
if(human&&!player().cape&&!G.rolls&&G.pool.length){$('msg').textContent='No 1 rolled, so no cape yet.';c.innerHTML=''}
clearTimeout(endTimer);if(human&&!G.rolls){const done=!G.pool.length||!player().cape,dead=!done&&stuck()&&!hist.length;if(done||dead){const g=G;$('msg').textContent+=' Turn ending…';endTimer=setTimeout(()=>{if(g===G)dead?forfeit():next()},1800)}}
G.teams.forEach((T,k)=>$('t'+k).innerHTML=`<div class="team" style="border-color:${COL[k]};color:${COL[k]}"><b>${NAME[k]}</b><small>Launched ${T.out.filter(Boolean).length}/10 · Home ${T.pos.filter(p=>p=='f').length}/10 · Next group ${T.queue[0]||'–'}</small></div>`);
$('a'+(G.over??t)).append($('play'));}
function seatUI(){$('seats').innerHTML=[...Array($('n').value*2)].map((_,i)=>`<div>${NAME[i%2]} ${(i>>1)+1} <input size="10" maxlength="20" placeholder="Name"> <select class="av"><option value="">Initials<option>🦁<option>🐯<option>🦊<option>🐼<option>🦉<option>🐘<option>🦚</select> <select class="kind">${['Human','Easy','Normal','Hard'].map(k=>`<option ${k==(i?'Normal':'Human')?'selected':''}>${k}`).join('')}</select></div>`).join('')}
const clean=v=>v.replace(/[<>&"]/g,'').trim(),fields=q=>[...$('seats').querySelectorAll(q)];
function teamNames(){NAME.splice(0,2,clean($('tn0').value)||'Red',clean($('tn1').value)||'Green')}
let slid=false;
function fill(){seatUI();const q=fields('input'),k=fields('.kind'),a=fields('.av');G.players.forEach((P,i)=>{if(!q[i])return;const def=G.tn[i%2]+' '+((i>>1)+1);q[i].value=P.name==def?'':P.name;k[i].value=P.kind;a[i].value=avs[i]||''});
const same=$('n').value*2==G.players.length;$('save').hidden=!same;$('go').hidden=same&&!slid;$('hint').textContent=same?(slid?'':'Names save without restarting.'):'Changing team size starts a new game.'}
function openSetup(s){slid=s;$('tn0').value=NAME[0];$('tn1').value=NAME[1];$('n').value=G.players.length/2;fill();$('setup').showModal()}
$('who2').onclick=()=>openSetup(false);$('n').onchange=fill;
$('save').onclick=()=>{teamNames();const q=fields('input').map(e=>clean(e.value));avs=fields('.av').map(e=>e.value);
[G,start,...hist].forEach(x=>{x.tn=[...NAME];x.players.forEach((P,i)=>P.name=q[i]||NAME[i%2]+' '+((i>>1)+1))});$('setup').close();render()};
$('go').onclick=()=>{teamNames();$('setup').close();names=[...$('seats').querySelectorAll('input')].map(e=>e.value.replace(/[<>&"]/g,'').trim());seats=[...$('seats').querySelectorAll('.kind')].map(e=>e.value);avs=[...$('seats').querySelectorAll('.av')].map(e=>e.value);newGame()};
$('mute').onclick=e=>{e.target.textContent=toggleMute()?'🔇':'🔊'};
let ready=!window.ONLINE,last='',seat=-1,room;
function mine(){return seat<0||G.turn==seat}
function sync(){if(!window.ONLINE||!ready)return;const d=JSON.stringify({G,start,avs});if(d!==last){last=d;fetch('state?room='+room,{method:'POST',body:d})}}
if(window.ONLINE){room=new URLSearchParams(location.search).get('room');if(!room){room=Math.random().toString(36).slice(2,8);history.replaceState(0,'','?room='+room)}
$('net').innerHTML='<p>This device plays <select id="me"><option value="-1">every seat'+[0,1,2,3,4,5].map(i=>`<option value="${i}">${i%2?'Green':'Red'} ${(i>>1)+1}`).join('')+'</select> <button id="inv">Copy invite link</button></p>';
$('me').onchange=e=>{seat=+e.target.value;render()};$('inv').onclick=()=>navigator.clipboard?navigator.clipboard.writeText(location.href):prompt('Invite link',location.href)}
seats=['Human','Normal'];newGame();
if(window.ONLINE)new EventSource('events?room='+room).onmessage=e=>{const d=JSON.parse(e.data);ready=true;if(!d)return sync();const j=JSON.stringify(d);if(j===last)return;last=j;({G,start,avs}=d);hist=[];sel=null;render()};
