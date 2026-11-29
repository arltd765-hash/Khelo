const G=(()=>{
// Authoritative game simulation (court units = metres). Player 0 is on +z, player 1 on -z.
const HW=2.59,HL=6.7,NET=1.55,G=9.8,K=0.04,ALPHA='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const sgn=i=>i===0?1:-1,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const code=rooms=>{let c;do{c=Array.from({length:6},()=>ALPHA[Math.random()*ALPHA.length|0]).join('')}while(rooms.has(c));return c};
const mkPlayer=(sid,name,tok)=>({sid,name,tok,ready:false,connected:true,x:0,z:0,y:0,vy:0,vx:0,vz:0,sw:0,st:0,done:false,lh:false,ls:false,lj:false,in:{x:0,y:0,j:0,h:0,s:0},dc:0});
const mkRoom=(c,quick)=>({code:c,quick,players:[],state:'lobby',paused:false,dcp:false,score:[0,0],sv:0,last:-1,msg:'',t:0,winner:-1,sh:{p:[0,1,0],v:[0,0,0]},rematch:[0,0],ev:[]});
function setServe(r){r.state='serve';r.last=-1;r.msg='';r.players.forEach((p,i)=>{p.x=0;p.z=sgn(i)*5;p.y=0;p.vy=p.vx=p.vz=0;p.sw=0});
 const s=r.players[r.sv];if(s)s.x=(r.score[r.sv]%2===0?1:-1)*sgn(r.sv)*1.3}
function startMatch(r){r.score=[0,0];r.sv=0;r.winner=-1;r.rematch=[0,0];setServe(r)}
function point(r,w,msg){r.score[w]++;r.sv=w;r.state='point';r.t=1.8;r.msg=msg;r.sh.v=[0,0,0];r.ev.push({t:'score',w});
 const a=r.score[w],b=r.score[1-w];if((a>=21&&a-b>=2)||a===30){r.state='over';r.winner=w;r.ev.push({t:'win',w})}}
function hit(r,i){const p=r.players[i],s=sgn(i),n=p.in;let vz,vy,vx=n.x*s*3.2;
 if(p.st===2){if(p.y>.25){vz=20;vy=-3.5}else{vz=15;vy=1.5}}
 else if(n.y<-.4){vz=6.5;vy=5.5}else if(n.y>.4){vz=9.5;vy=5.5}else{vz=10.5;vy=7}
 r.sh.v=[vx,vy,-s*vz];r.last=i;p.done=true;r.ev.push({t:'hit',k:p.st===2&&p.y>.25?2:1})}
function step(r,dt){
 if(r.paused||r.state==='lobby')return;
 r.players.forEach((p,i)=>{const s=sgn(i);
  if(p.y===0){p.vx=p.in.x*5.2*s;p.vz=-p.in.y*5.2*s}
  p.x=clamp(p.x+p.vx*dt,-HW-.4,HW+.4);p.z=s*clamp(s*(p.z+p.vz*dt),.5,HL+.6);
  if(p.lj&&p.y===0)p.vy=5.2;p.lj=false;
  if(p.y>0||p.vy>0){p.vy-=G*dt;p.y+=p.vy*dt;if(p.y<=0){p.y=0;p.vy=0}}
  if(p.sw<=0){if(p.lh){p.sw=.3;p.st=1;p.done=false}else if(p.ls){p.sw=.35;p.st=2;p.done=false}}
  p.lh=p.ls=false;if(p.sw>0)p.sw-=dt});
 const sh=r.sh,q=sh.p,v=sh.v;
 if(r.state==='point'){r.t-=dt;if(r.t<=0)setServe(r);return}
 if(r.state==='over')return;
 if(r.state==='serve'){const p=r.players[r.sv],s=sgn(r.sv);q[0]=p.x;q[1]=1;q[2]=p.z-s*.4;v[0]=v[1]=v[2]=0;
  if(p.sw>0&&!p.done){v[0]=-p.x*.75+p.in.x*s;v[1]=6.5;v[2]=-s*6.8;p.done=true;r.last=r.sv;r.state='play';r.ev.push({t:'hit',k:1})}return}
 r.players.forEach((p,i)=>{if(r.state!=='play'||p.sw<=0||p.done||r.last===i)return;const s=sgn(i);
  if(Math.hypot(p.x-q[0],p.y+1.25-q[1],p.z-s*.35-q[2])<1.5)hit(r,i)});
 const sp=Math.hypot(v[0],v[1],v[2]),pz=q[2];
 v[0]-=K*sp*v[0]*dt;v[1]-=(G+K*sp*v[1])*dt;v[2]-=K*sp*v[2]*dt;
 q[0]+=v[0]*dt;q[1]+=v[1]*dt;q[2]+=v[2]*dt;
 if(r.state==='play'&&pz*q[2]<0&&q[1]<NET&&Math.abs(q[0])<HW+.4)return point(r,1-r.last,'Net!');
 if(r.state==='play'&&q[1]<=.03){q[1]=0;const inb=Math.abs(q[0])<=HW&&Math.abs(q[2])<=HL,side=q[2]>0?0:1;
  if(inb&&side!==r.last)point(r,r.last,'In!');else point(r,1-r.last,inb?'Own side!':'Out!')}}
const pack=r=>({st:r.state,sc:r.score,sv:r.sv,pa:r.paused,msg:r.msg,w:r.winner,rm:r.rematch,
 p:r.players.map(p=>[p.x,p.y,p.z,p.vx,p.vz,Math.max(0,p.sw),p.st]),sh:[...r.sh.p,...r.sh.v]});
return {mkPlayer,mkRoom,code,startMatch,step,pack,setServe};

})();
const http=require('http'),fs=require('fs'),path=require('path'),express=require('express'),{Server}=require('socket.io');
const app=express();app.get('/health',(q,r)=>r.send('ok'));
const cd=path.join(__dirname,'..','client');if(fs.existsSync(cd))app.use(express.static(cd));
const srv=http.createServer(app),io=new Server(srv,{cors:{origin:process.env.CLIENT_ORIGIN||'*'}});
const rooms=new Map();let waiting=null;
const info=r=>({code:r.code,state:r.state,players:r.players.map(p=>({name:p.name,ready:p.ready,connected:p.connected}))});
const push=r=>io.to(r.code).emit('room',info(r));
const nm=n=>String(n||'Player').replace(/[<>]/g,'').slice(0,12)||'Player';
function add(s,r,name){const tok=Math.random().toString(36).slice(2),p=G.mkPlayer(s.id,nm(name),tok);r.players.push(p);s.join(r.code);s.data={code:r.code,tok};return{ok:1,code:r.code,me:r.players.length-1,tok}}
function end(r,why){io.to(r.code).emit('ended',why);io.in(r.code).socketsLeave(r.code);rooms.delete(r.code);if(waiting===r)waiting=null}
const find=s=>{const r=rooms.get(s.data&&s.data.code);return r&&{r,i:r.players.findIndex(p=>p.sid===s.id)}};
io.on('connection',s=>{
 s.on('create',(name,cb)=>{const r=G.mkRoom(G.code(rooms));rooms.set(r.code,r);cb(add(s,r,name));push(r)});
 s.on('join',(c,name,cb)=>{const r=rooms.get(String(c||'').toUpperCase().trim());
  if(!r)return cb({err:'Room not found'});if(r.players.length>=2)return cb({err:'Room is full'});cb(add(s,r,name));push(r)});
 s.on('quick',(name,cb)=>{let r=waiting;
  if(r&&rooms.has(r.code)&&r.players.length===1&&r.players[0].connected){cb(add(s,r,name));r.players.forEach(p=>p.ready=true);waiting=null;G.startMatch(r)}
  else{r=G.mkRoom(G.code(rooms),true);rooms.set(r.code,r);waiting=r;cb(add(s,r,name))}push(r)});
 s.on('ready',()=>{const f=find(s);if(!f||f.i<0)return;const{r}=f;r.players[f.i].ready=true;
  if(r.state==='lobby'&&r.players.length===2&&r.players.every(p=>p.ready))G.startMatch(r);push(r)});
 s.on('input',d=>{const f=find(s);if(!f||f.i<0||!d)return;const p=f.r.players[f.i],n=p.in;
  if(d.j&&!n.j)p.lj=true;if(d.h&&!n.h)p.lh=true;if(d.s&&!n.s)p.ls=true;
  p.in={x:Math.max(-1,Math.min(1,+d.x||0)),y:Math.max(-1,Math.min(1,+d.y||0)),j:+!!d.j,h:+!!d.h,s:+!!d.s}});
 s.on('pause',v=>{const f=find(s);if(f&&f.r.state!=='lobby'){f.r.paused=!!v;if(!v)f.r.dcp=false}});
 s.on('rematch',()=>{const f=find(s);if(!f||f.i<0||f.r.state!=='over')return;f.r.rematch[f.i]=1;if(f.r.rematch[0]&&f.r.rematch[1])G.startMatch(f.r)});
 s.on('leave',()=>{const f=find(s);if(f)end(f.r,'Opponent left the match')});
 s.on('rejoin',(c,tok,cb)=>{const r=rooms.get(c),i=r?r.players.findIndex(p=>p.tok===tok):-1;if(i<0)return cb({err:1});
  const p=r.players[i];p.sid=s.id;p.connected=true;s.join(r.code);s.data={code:r.code,tok};
  if(r.dcp&&r.players.every(q=>q.connected)){r.paused=false;r.dcp=false}cb({ok:1,code:r.code,me:i,tok});push(r)});
 s.on('p',(t,cb)=>cb&&cb(t));
 s.on('disconnect',()=>{const f=find(s);if(!f||f.i<0)return;const p=f.r.players[f.i];p.connected=false;p.dc=Date.now();
  if(f.r.state!=='lobby'&&f.r.state!=='over'){f.r.paused=true;f.r.dcp=true}push(f.r)})});
let tick=0;setInterval(()=>{tick++;rooms.forEach(r=>{G.step(r,1/60);r.ev.splice(0).forEach(e=>io.to(r.code).emit('ev',e));
 if(tick%2===0&&r.state!=='lobby')io.to(r.code).volatile.emit('s',G.pack(r))})},1000/60);
setInterval(()=>rooms.forEach(r=>{if(r.players.some(p=>!p.connected&&Date.now()-p.dc>30000))end(r,'Opponent disconnected')}),5000);
srv.listen(process.env.PORT||3000,()=>console.log('Badminton server on',process.env.PORT||3000));
