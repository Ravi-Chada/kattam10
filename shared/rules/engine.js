// outer path: 0 entry end, 6 bar centre, 12 junction, 13..59 loop, 60 = spiral
const loop=[];for(let i=0;i<6;i++)loop.push([6-i,6]);for(let i=0;i<12;i++)loop.push([0,6+i]);
for(let i=0;i<12;i++)loop.push([i,18]);for(let i=0;i<12;i++)loop.push([12,18-i]);for(let i=0;i<6;i++)loop.push([12-i,6]);
// loop runs counter-clockwise from the junction; right team is its mirror
const mir=(t,[x,y])=>[t?12-x:x,y];
function outer(t,p){if(p<=6)return mir(t,[p,0]);if(p<=12)return[6,p-6];return mir(!t,loop[(p-12)%48])}
function inner(t,d){let c;if(d<=6)c=[6,6+d];else if(d<=12)c=[6-(d-6)*5/6,12];else if(d<18)c=[1,d];else c=[6,14.5];return mir(t,c)}
const safe=([x,y])=>(y==0&&x%6==0)||((y==6||y==18)&&x%6==0)||(y==12&&(x==0||x==12||x==6))||((y==12||y==17)&&(x==1||x==11));
const key=c=>c.join();
const clone=o=>JSON.parse(JSON.stringify(o));
function launch(S,t){const T=S.teams[t];while(T.queue.length){const c=T.pos.map((p,i)=>p=='c'?i:-1).filter(i=>i>=0),n=T.queue[0];if(c.length<n)return;T.queue.shift();const ids=c.slice(0,n);ids.forEach(i=>T.pos[i]='g');T.groups.push({ids,d:1})}}
// all legal moves for one roll value
function moves(S,r){const P=S.players[S.turn],t=P.team,T=S.teams[t],out=[],seen={};if(!P.cape)return out;
const open=c=>safe(c)||S.teams[1-t].pos.filter(p=>typeof p=='number'&&p>=0&&key(outer(1-t,p))==key(c)).length<2;
T.pos.forEach((p,i)=>{const id=p<0?p+':'+T.out[i]:p;if(typeof p!='number'||seen[id])return;seen[id]=1;let to;
if(p<0){if(!STANDARD_RULES.entryRolls.includes(r))return;if(!T.out[i]&&P.launched&&T.out.filter(x=>!x).length<=S.players.filter(q=>q.team==t&&!q.launched).length)return;to=0}else{to=p+r;if(to>=60)to=P.spear?'c':to-48}
if(to=='c'||open(outer(t,to)))out.push({r,i,from:p,to,out:T.out[i]})});
if(P.spear)T.groups.forEach((g,k)=>{const n=g.ids.length;const to=g.d+r/n,blocked=S.teams[1-t].groups.some(e=>e.ids.length>n&&e.d>=1&&e.d<=5&&g.d<e.d&&to>e.d);if(r%n==0&&to<=18&&!blocked)out.push({r,g:k,from:g.d,to:g.d+r/n})});return out}
function apply(S,m){const P=S.players[S.turn],t=P.team,T=S.teams[t],E=S.teams[1-t];let k=0;
S.pool.splice(S.pool.indexOf(m.r),1);
if(m.g===undefined){if(m.from<0&&!T.out[m.i]){T.out[m.i]=true;P.launched=true}T.pos[m.i]=m.to;if(m.to!=='c'){const c=outer(t,m.to);if(!safe(c)){const v=E.pos.findIndex(p=>typeof p=='number'&&p>=0&&key(outer(1-t,p))==key(c));if(v>=0&&T.out.every(Boolean)){E.pos[v]=-1;k=1}}}}
else{const g=T.groups[m.g],n=g.ids.length;g.d=m.to;
E.groups=E.groups.filter(e=>{const z=e.ids.length,hit=e.d>=1&&e.d<=5&&((n==z&&m.to==e.d)||(n>z&&m.from<=e.d&&m.to>=e.d));if(!hit)return true;e.ids.forEach(i=>E.pos[i]=-1);E.queue.push(z);E.queue.sort((a,b)=>b-a);k++;return false});
if(m.to==18){g.ids.forEach(i=>T.pos[i]='f');T.groups.splice(m.g,1)}}
if(k){P.spear=true;S.rolls+=k}launch(S,t);if(T.pos.every(p=>p=='f'))S.over=t;return k}
function score(S,t){let v=0;for(const s of[0,1]){const T=S.teams[s];let x=T.out.filter(Boolean).length*25;T.pos.forEach(p=>x+=p=='f'?150:p=='c'?70:typeof p=='number'&&p>=0?12+p*.7:0);T.groups.forEach(g=>x+=g.ids.length*(75+g.d*3));v+=s==t?x:-x}
S.players.forEach(p=>{if(p.spear)v+=p.team==t?30:-30});return v}
function risk(S,t){let v=0;const at=(s)=>S.teams[s].pos.filter(p=>typeof p=='number'&&p>=0).map(p=>outer(s,p));const mine=at(t),foe=S.teams[1-t].pos.filter(p=>p>=0&&typeof p=='number');
for(const c of mine){if(safe(c)||mine.filter(d=>key(d)==key(c)).length>1)continue;if(foe.some(p=>{for(let r of[1,2,3,4,5,6,12])if(key(outer(1-t,(p+r)%60))==key(c))return true}))v+=18}return v}
// best sequence: prefers using more rolls, then score
function plan(S,hard){let best={u:-1,v:-1e9},nodes=0;const t=S.players[S.turn].team;
(function go(S,first,u){const ms=[...new Set(S.pool)].flatMap(r=>moves(S,r));if(!ms.length||nodes>(hard?4000:800)||S.over!=null){const v=score(S,t)-(hard?risk(S,t):0);if(u>best.u||(u==best.u&&v>best.v))best={u,v,m:first};return}
for(const m of ms){nodes++;const c=clone(S);apply(c,m);go(c,first||m,u+1)}})(S,null,0);return best.m}
