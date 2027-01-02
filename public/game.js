const $=id=>document.getElementById(id),WAVES=[4,2,2,1,1],NAME=['Red','Green'],COL=['var(--a)','var(--b)'],COLORS={Red:'#e0243f',Green:'#14a86b',Blue:'#2563eb',Purple:'#a855f7',Orange:'#f97316',Pink:'#ec4899'};
// outer path: 0 entry end, 6 bar centre, 12 junction, 13..59 loop, 60 = spiral
const loop=[];for(let i=0;i<6;i++)loop.push([6-i,6]);for(let i=0;i<12;i++)loop.push([0,6+i]);
for(let i=0;i<12;i++)loop.push([i,18]);for(let i=0;i<12;i++)loop.push([12,18-i]);for(let i=0;i<6;i++)loop.push([12-i,6]);
// loop runs counter-clockwise from the junction; right team is its mirror
const mir=(t,[x,y])=>[t?12-x:x,y];
function outer(t,p){if(p<=6)return mir(t,[p,0]);if(p<=12)return[6,p-6];return mir(!t,loop[(p-12)%48])}
function inner(t,d){let c;if(d<=6)c=[6,6+d];else if(d<=12)c=[6-(d-6)*5/6,12];else if(d<18)c=[1,d];else c=[6,14.5];return mir(t,c)}
const safe=([x,y])=>(y==0&&x%6==0)||((y==6||y==18)&&x%6==0)||(y==12&&(x==0||x==12||x==6))||((y==12||y==17)&&(x==1||x==11));
const key=c=>c.join();
let G,avs=[],names=[],seats=[],hist=[],start,sel=null,mute=false,AC,colors=['Red','Green'];
function beep(f){if(mute)return;try{AC=AC||new AudioContext;const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f;g.gain.value=.08;o.connect(g).connect(AC.destination);o.start();o.stop(AC.currentTime+.09)}catch(e){}}
const log=m=>{if(G.cur!=null)G.log[G.cur].notes.push(m)};
const rolls=(r,left)=>{const l=[...left];return'['+r.map(v=>{const i=l.indexOf(v);if(i<0)return`<s>${v}</s>`;l.splice(i,1);return`<b>${v}</b>`}).join(',')+']'};
const clone=o=>JSON.parse(JSON.stringify(o));
const player=()=>G.players[G.turn];
function newGame(){G={log:[],cur:null,tn:[...NAME],colors:[...colors],turn:0,pool:[],rolls:1,dice:null,over:null,opening:seats.map(()=>({turns:0,done:false})),turnOne:false,fives:0,players:seats.map((s,i)=>({team:i%2,kind:s,cape:false,spear:false,name:names[i]||NAME[i%2]+' '+((i>>1)+1)})),
teams:[0,1].map(()=>({pos:Array(10).fill(-1),out:Array(10).fill(false),groups:[],queue:[...WAVES]}))};begin()}
// pos: -1 start, 0..59 outer, 'c' spiral, 'g' in group, 'f' finished
function begin(){hist=[];sel=null;start=clone(G);render();if(!window.ONLINE&&player().kind!='Human')setTimeout(bot,pace(),G)}
function next(){if(G.cur!=null){G.log[G.cur].left=[...G.pool];G.cur=null}G.teams.forEach(T=>T.groups.forEach(g=>delete g.wait));const opening=G.opening[G.turn];if(!opening.done){opening.turns++;if(G.turnOne||opening.turns>=3)opening.done=true}if(opening.done)G.turn=(G.turn+1)%G.players.length;G.pool=[];G.rolls=1;G.dice=null;G.turnOne=false;G.fives=0;begin()}
function launch(S,t){const T=S.teams[t];while(T.queue.length){const c=T.pos.map((p,i)=>p=='c'?i:-1).filter(i=>i>=0),n=T.queue[0];if(c.length<n)return;T.queue.shift();const ids=c.slice(0,n);ids.forEach(i=>T.pos[i]='g');const g={ids,d:1};T.groups.push(g);hold(S,t,g)}}
// a group sharing a stem box with a larger opposing group must stay until its team's next turn
function hold(S,t,g){if(g.d<=5&&S.teams[1-t].groups.some(e=>e.d==g.d&&e.ids.length>g.ids.length))g.wait=true}
// all legal moves for one roll value
function moves(S,r){const P=S.players[S.turn],t=P.team,T=S.teams[t],out=[],seen={};if(!P.cape)return out;
// unsafe squares: an opponent can only be landed on to kill it, and a pair blocks
const open=c=>safe(c)||S.teams[1-t].pos.filter(p=>typeof p=='number'&&p>=0&&key(outer(1-t,p))==key(c)).length<(T.out.every(Boolean)?2:1);
T.pos.forEach((p,i)=>{const id=p<0?p+':'+T.out[i]:p;if(typeof p!='number'||seen[id])return;seen[id]=1;let to;
if(p<0){if(r!=1&&r!=5)return;if(!T.out[i]&&P.launched&&T.out.filter(x=>!x).length<=S.players.filter(q=>q.team==t&&!q.launched).length)return;to=0}else{to=p+r;if(to>=60){if(P.spear&&to>60)return;to=P.spear?'c':to-48}}
if(to=='c'||open(outer(t,to)))out.push({r,i,from:p,to,out:T.out[i]})});
if(P.spear)T.groups.forEach((g,k)=>{if(g.wait)return;const n=g.ids.length,step=(d,double)=>{const to=g.d+d,blocked=S.teams[1-t].groups.some(e=>e.ids.length>n&&e.d>=1&&e.d<=5&&g.d<e.d&&to>e.d);if(to<=18&&!blocked)out.push({r,g:k,from:g.d,to,double})};
if(r%n==0)step(r/n);if(n==2&&(r==1||r==5)&&S.pool.filter(v=>v==r).length>1)step(r,true)});return out}
function apply(S,m){const P=S.players[S.turn],t=P.team,T=S.teams[t],E=S.teams[1-t];let k=0;
for(let u=m.double?2:1;u--;)S.pool.splice(S.pool.indexOf(m.r),1);
if(m.g===undefined){if(m.from<0&&!T.out[m.i]){T.out[m.i]=true;P.launched=true}T.pos[m.i]=m.to;if(m.to!=='c'){const c=outer(t,m.to);if(!safe(c)){const v=E.pos.findIndex(p=>typeof p=='number'&&p>=0&&key(outer(1-t,p))==key(c));if(v>=0&&T.out.every(Boolean)){E.pos[v]=-1;k=1}}}}
else{const g=T.groups[m.g],n=g.ids.length;g.d=m.to;
E.groups=E.groups.filter(e=>{const z=e.ids.length,hit=e.d>=1&&e.d<=5&&((n==z&&m.to==e.d)||(n>z&&m.from<=e.d&&m.to>=e.d));if(!hit)return true;e.ids.forEach(i=>E.pos[i]=-1);E.queue.push(z);E.queue.sort((a,b)=>b-a);k++;return false});
hold(S,t,g);
if(m.to==18){g.ids.forEach(i=>T.pos[i]='f');T.groups.splice(m.g,1)}}
if(k){P.spear=true;S.rolls+=k}launch(S,t);if(T.pos.every(p=>p=='f')&&S.pool.length===0)S.over=t;return k}
function score(S,t){let v=0;for(const s of[0,1]){const T=S.teams[s];let x=T.out.filter(Boolean).length*25;T.pos.forEach(p=>x+=p=='f'?150:p=='c'?70:typeof p=='number'&&p>=0?12+p*.7:0);T.groups.forEach(g=>x+=g.ids.length*(75+g.d*3));v+=s==t?x:-x}
S.players.forEach(p=>{if(p.spear)v+=p.team==t?30:-30});return v}
function risk(S,t){let v=0;const at=(s)=>S.teams[s].pos.filter(p=>typeof p=='number'&&p>=0).map(p=>outer(s,p));const mine=at(t),foe=S.teams[1-t].pos.filter(p=>p>=0&&typeof p=='number');
for(const c of mine){if(safe(c)||mine.filter(d=>key(d)==key(c)).length>1)continue;if(foe.some(p=>{for(let r of[1,2,3,4,5,6,12])if(key(outer(1-t,(p+r)%60))==key(c))return true}))v+=18}return v}
// best sequence: prefers using more rolls, then score
function plan(S,hard){let best={u:-1,v:-1e9},nodes=0;const t=S.players[S.turn].team;
(function go(S,first,u){const ms=[...new Set(S.pool)].flatMap(r=>moves(S,r));if(!ms.length||nodes>(hard?4000:800)||S.over!=null){const v=score(S,t)-(hard?risk(S,t):0);if(u>best.u||(u==best.u&&v>best.v))best={u,v,m:first};return}
for(const m of ms){nodes++;const c=clone(S);apply(c,m);go(c,first||m,u+(m.double?2:1))}})(S,null,0);return best.m}
function roll(){if(window.ONLINE)return sendAction({type:'roll'});if(!G.rolls||G.over!=null)return;const f=()=>Math.random()*4|0,a=f(),b=f(),r=a+b||12,P=player();G.dice=[a,b];G.rolls--;G.pool.push(r);if([1,5,6,12].includes(r))G.rolls++;
if(G.cur==null){G.log=G.log.slice(-59);G.cur=G.log.push({n:P.name,t:P.team,r:[],left:null,notes:[]})-1}const e=G.log[G.cur];e.r.push(r);let one=r==1;if(!P.cape&&r==5&&++G.fives==3){for(const values of [G.pool,e.r]){values[values.indexOf(5)]=1;for(let i=0;i<2;i++)values.splice(values.indexOf(5),1)}e.notes.push('three 5s = 1');G.fives=0;one=true}
if(one){G.turnOne=true;if(!P.cape){P.cape=true;start.players[G.turn].cape=true;log('cape')}}beep(300+r*30);hist=[];sel=null;render(true)}
function play(m){if(window.ONLINE)return sendAction({type:'play',move:m});hist.push(clone(G));const P=player(),k=apply(G,m);if(k)log('kill!');beep(k?900:520);sel=null;if(G.over!=null)log(NAME[G.over]+' team wins!');render()}
const stuck=()=>!G.rolls&&G.pool.length&&!G.pool.some(r=>moves(G,r).length);
function forfeit(){if(window.ONLINE)return sendAction({type:'forfeit'});const e=G.cur!=null&&G.log[G.cur];const cape=player().cape,turn=G.turn,turnOne=G.turnOne;G=clone(start);G.players[turn].cape=cape;G.turnOne=turnOne;if(e)G.log.push({...e,left:e.r,notes:[...e.notes,'forfeited']});next()}
const pace=()=>[1800,1100,650,300,80][($('spd').value||3)-1];
function bot(g){if(g!==G||G.over!=null)return;const k=player().kind;
if(G.rolls){roll()}else if(G.pool.length){let m;if(k=='Easy'){const a=G.pool.flatMap(r=>moves(G,r));m=a[Math.random()*a.length|0]}else m=plan(G,k=='Hard');if(!m)return forfeit();play(m)}else return next();
setTimeout(bot,pace(),G)}
