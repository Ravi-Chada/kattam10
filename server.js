const http=require('http'),fs=require('fs'),rooms={};
const page=fs.readFileSync(__dirname+'/public/index.html','utf8').replace('<script>','<script>window.ONLINE=1</script>\n<script>');
http.createServer((req,res)=>{const u=new URL(req.url,'http://x'),id=u.searchParams.get('room')||'';
const room=()=>rooms[id]||(rooms[id]={state:'null',users:new Set()});
if(u.pathname==='/events'){const r=room();res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'});res.write(`data: ${r.state}\n\n`);r.users.add(res);const beat=setInterval(()=>res.write(':\n\n'),20000);req.on('close',()=>{clearInterval(beat);r.users.delete(res)})}
else if(u.pathname==='/state'&&req.method==='POST'){let b='';req.on('data',c=>{b+=c;if(b.length>1e5)req.destroy()});req.on('end',()=>{try{const r=room();r.state=JSON.stringify(JSON.parse(b));r.users.forEach(x=>x.write(`data: ${r.state}\n\n`))}catch(e){}res.end()})}
else{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(page)}
}).listen(process.env.PORT||3000,()=>console.log('Kattam 10 on port '+(process.env.PORT||3000)));
