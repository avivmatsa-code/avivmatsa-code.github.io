const $ = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const c = canvas.getContext('2d');
c.scale(3,3);
const stops=[[241,230],[119,230],[119,280],[241,280],[241,330],[119,380],[241,430],[119,430],[119,480],[241,480],[109,564]];
const centers=[[180,230],[74,255],[180,280],[286,305],[180,330],[180,380],[180,430],[74,455],[180,480],[286,505]];
const routes=centers.map(([x,y],i)=>{
  const from=stops[i],to=stops[i+1];
  if(i===9) return [from,[285,480],[306,495],[306,516],[285,530],[200,530],[109,530],to];
  if(from[1]===to[1]) return [from,[x,y],to];
  const bend=i===4?45:i===5?315:x;
  const side=to[0]>bend?-1:1;
  if(i===4 || i===5) return [from,[x,y],[bend-side*20,y],[bend,y+10],[bend,y+40],[bend-side*20,y+50],to];
  return [from,[x,y-25],[x+side*19,y-15],[x+side*23,y],[x+side*19,y+15],[x,y+25],to];
});
const targets=[.42,.33,.5,.38,.58,.45,.55,.37,.5,.41];
const dialog = document.querySelector('dialog');
let elapsed, remaining, score, stage, state, held, flight, notice, until;
let muted = false, sound, last = performance.now();
function beep(freq, duration=.09, end=freq) {
  if (!sound || muted) return;
  const osc = sound.createOscillator(), gain = sound.createGain();
  const now = sound.currentTime;
  osc.frequency.value = freq;
  osc.frequency.exponentialRampToValueAtTime(end,now+duration);
  gain.gain.setValueAtTime(.09,now);
  gain.gain.exponentialRampToValueAtTime(.001,now+duration);
  osc.connect(gain).connect(sound.destination);
  osc.start();
  osc.stop(now+duration);
}
function enableSound() {
  if (!muted && window.AudioContext) {
    sound ||= new AudioContext();
    if (sound.state === 'suspended') sound.resume();
  }
}
function reset(){
  dialog.close();
  motorTime = 0;
  elapsed = score = stage = until = 0;
  remaining = 5;
  held = flight = null;
  state = 'ready';
  update();
}
function update(){
  for(const button of speeds) button.disabled=!!flight || !!held;

  $('score').textContent = score;
  $('time').textContent = Math.max(0,Math.ceil(60-elapsed));
  $('load').disabled = !['ready','next'].includes(state);
  $('hit').disabled = state !== 'aim';
  $('hit').classList.toggle('held',!!held);
  const margin = tolerance(stage);
  $('zone').style.left = (targets[stage]-margin)*100+'%';
  $('zone').style.width = 200*margin+'%';
  $('hint').textContent = elapsed < until ? notice :
    state === 'ready' ? 'לחצו על הכפתור האדום להוצאת כדור' :
    state === 'next' ? 'לחצו על הכפתור האדום לכדור הבא' :
    flight?.detach ? 'הכדור בתנועה • המתינו לעצירה' :
    state === 'aim' ? 'טבעת ירוקה? לחצו על PUSH ושחררו בפס הירוק' : '';
}
function finish(){
  state = 'over';
  held = flight = null;
  update();
  beep(score ? 550 : 240,.5,score ? 1100 : 80);
  dialog.querySelector('h2').textContent = score===5 ? 'מושלם!' : elapsed>=60 ? 'נגמר הזמן' : 'נגמרו הכדורים';
  dialog.querySelector('p').textContent = 'כדורים שהגיעו ליעד: '+score+' מתוך 5';
  $('resume').hidden = true;
  dialog.showModal();
}
function pause(){
  if (dialog.open) return;
  held = null;
  update();
  dialog.querySelector('h2').textContent = 'Tricky Traps';
  dialog.querySelector('p').textContent = 'נסו להביא חמישה כדורים ליעד תוך דקה. כשהטבעת ירוקה התחילו להחזיק את מקש PUSH כדי לצבור עוצמה. שחררו כשהסמן בפס הירוק והטבעת סביב הכדור ירוקה. מכה חלשה תחזיר את הכדור למקום. מכה חזקה מדי או פגיעה במכשול תעלה בכדור.';
  $('resume').hidden = false;
  dialog.showModal();
}
$('pause').onclick = pause;
$('timer').onclick = () => {
  if(state==='ready') $('load').click();
  else pause();
};
$('resume').onclick = () => { dialog.close(); last = performance.now(); };
$('restart').onclick = reset;
dialog.oncancel = e => { e.preventDefault(); if(state!=='over') $('resume').click(); };
document.addEventListener('visibilitychange',()=>{ if(document.hidden && state!=='ready') pause(); });
$('audio').onclick = () => {
  muted = !muted;
  $('audio').textContent = muted ? 'צליל כבוי' : 'צליל פעיל';
  enableSound();
  beep(720);
};
$('load').onclick = () => {
  enableSound();
  remaining--;
  stage = until = 0;
  state = 'aim';
  beep(300,.16,700);
  update();
};
function tolerance(i){ return .23-i*.009; }
function power(){ return held ? Math.min(1,(elapsed-held.start)/chargeTime) : 0; }
function press(id){
  if (state!=='aim' || held || dialog.open) return;
  held = {id,start:elapsed};
  until = 0;
  beep(200,.04);
  update();
}
function release(id,cancel=false){
  if (held?.id !== id) return;
  const force = power();
  held = null;
  if (!cancel) {
    flight = makeFlight(force);
    state = 'jump';
    beep(260,.15,480+force*650);
  }
  update();
}
const hit = $('hit');
hit.onpointerdown = e => {
  if (e.button!==0) return;
  hit.setPointerCapture(e.pointerId);
  press(e.pointerId);
};
hit.onpointerup = e => release(e.pointerId);
hit.onlostpointercapture = hit.onpointercancel = e => release(e.pointerId,true);
hit.oncontextmenu = e => e.preventDefault();
window.onkeydown = e => {
  if (e.code==='Space' && !dialog.open && state==='aim' && !e.target.dataset.rate) {
    e.preventDefault();
    if (!e.repeat) press('key');
  }
};
window.onkeyup = e => { if(e.code==='Space') release('key'); };
window.onblur = () => { if(held) release(held.id,true); };
function land(){
  const {weak,strong,blocked} = flight;
  flight = null;
  state = 'aim';
  if(blocked || strong){
    state = 'next';
    notice = blocked ? 'המכשול עצר את הכדור' : 'חזק מדי! הכדור יצא מהמסלול';
    beep(350,.35,62);
  } else if(weak){
    notice = 'חלש מדי • החזיקו קצת יותר';
    beep(240,.15,130);
  } else if(stage===9){
    score++;
    state = 'next';
    notice = 'הכדור הגיע ליעד!';
    beep(600,.42,1500);
  } else {
    stage++;
    notice = '';
    beep(580+stage*65);
  }
  if(state==='next' && !remaining) return finish();
  until = elapsed+(notice ? 1.25 : 0);
  update();
}
// The clip shows one full turn of the yellow arm in about 2.95 seconds.
const cycle = 2.95;
const speeds = document.querySelectorAll('#speeds button');
let speed = 1;
let motorTime = 0;
for(const button of speeds){
  button.onclick = () => {
    speed = Number(button.dataset.rate);
    for(const option of speeds) option.setAttribute('aria-pressed',String(option===button));
  };
}
function obstacle(i,time){
  const phase=time*2*Math.PI/cycle;
  const tilt=Math.sin(phase);
  switch(i){
    case 1: {
      const angle=.65+.71*time;
      return {angle,open:Math.abs(Math.cos(angle))<.8};
    }
    case 3: {
      const angle=phase-2.1;
      return {angle,open:Math.sin(angle)<-.48};
    }
    case 4: return {tilt,open:tilt>-.58};
    case 6: return {tilt,open:Math.abs(tilt)<.84};
    case 7: {
      const angle=2.2-.85*time;
      return {angle,open:Math.abs(Math.cos(angle))<.8};
    }
    case 8: return {tilt,open:tilt<.55};
    case 9: {
      const angle=1.54+.6*time;
      return {angle,open:Math.abs(Math.sin(angle))>.66};
    }
    default: return {open:true};
  }
}
const chargeTime=.95;
const approach=.18;
function safeRelease(delay){
  return obstacle(stage,motorTime+speed*(delay+approach)).open;
}
function readyToPress(){
  const delay=chargeTime*targets[stage];
  return safeRelease(delay-.07) && safeRelease(delay+.1) && safeRelease(delay+.29);
}
function ringIsGreen(){
  if(!held) return readyToPress();
  const untilTarget=Math.max(0,(targets[stage]-power())*chargeTime);
  return safeRelease(untilTarget);
}
function makeFlight(force){
  const distance=1+(force-targets[stage])*.92;
  const weak=force<targets[stage]-tolerance(stage);
  const strong=force>targets[stage]+tolerance(stage);
  const blocked=!weak && !safeRelease(0);
  const shot={start:elapsed,distance,weak,strong,blocked,duration:.6};
  if(weak || strong || blocked || (stage!==3 && stage!==9)) return shot;

  // Attach to the actual moving tip or upper pocket until it reaches the exit.
  const magnet=stage===3;
  let angle=obstacle(stage,motorTime+approach*speed).angle;
  if(!magnet && Math.sin(angle)>0) angle+=Math.PI;
  shot.entry=Math.atan2(Math.sin(angle),Math.cos(angle));
  shot.rate=speed*(magnet?2*Math.PI/cycle:.6);
  shot.exit=magnet?Math.PI/2:2.78;
  shot.detach=approach+(shot.exit-shot.entry)/shot.rate;
  shot.duration=shot.detach+(magnet ? .22 : .54);
  return shot;
}
function circle(x,y,r,color){
  c.beginPath();
  c.arc(x,y,r,0,2*Math.PI);
  c.fillStyle=color;
  c.fill();
}
function box(x,y,w,h,r,color){
  c.beginPath();
  c.roundRect(x,y,w,h,r);
  c.fillStyle=color;
  c.fill();
}
function label(str,x,y,size,color){
  c.fillStyle=color;
  c.font='900 '+size+'px Arial';
  c.textAlign='center';
  c.fillText(str,x,y);
}
function gradient(y,h,...colors){
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function chrome(x,y,r){
  circle(x+2,y+4,r,'#0007');
  const g=c.createRadialGradient(x-r*.38,y-r*.48,0,x,y,r);
  ['white','#eefbff','#91b3c9','#253955','#d4efff'].forEach((s,i)=>g.addColorStop(i/4,s));
  circle(x,y,r,g);
  circle(x-r*.32,y-r*.4,r*.2,'white');
}
const ink='#19181d', yellow='#ffcf08';
function line(points,w,color){
  c.beginPath();
  for(const [x,y] of points) c.lineTo(x,y);
  c.strokeStyle=color;
  c.lineWidth=w;
  c.stroke();
}
function shape(points,color){
  c.beginPath();
  for(const [x,y] of points) c.lineTo(x,y);
  c.closePath();
  c.fillStyle=color;
  c.fill();
}
function raised(fn){
  c.save();
  c.shadowColor='#000b';
  c.shadowOffsetY=8;
  c.shadowBlur=12;
  fn();
  c.restore();
}
function board(){
  box(0,0,360,700,27,gradient(0,700,'#fff26a','#ffc803','#ce8500','#ffcf00','#bf7800'));
  box(5,3,350,690,24,gradient(0,700,'#ffe23c','#f9bd00','#ffe544','#ffcb00'));
  box(16,8,328,131,8,ink);
  shape([[20,11],[216,11],[148,92],[149,140],[19,140]],yellow);
  for(let i=0;i<3;i++){
    const y=36+i*17;
    shape([[275+i*8,y],[333,y],[323,y+14],[284+i*8,y+14],[245,y+65],[232,y+52]],yellow);
  }
  box(273,84,71,56,3,yellow);
  label('TIMER',300,29,15,yellow);
  label('STOP',300,48,13,ink);
  label('START',305,65,13,ink);
  label('NEXT BALL',308,94,10,ink);
  c.save();
  c.translate(28,49);
  c.scale(.88,1);
  c.font='1000 40px Arial Black, Arial';
  c.letterSpacing='-2px';
  c.lineWidth=2;
  c.strokeStyle=c.fillStyle=ink;
  c.textAlign='left';
  for(const [title,y] of [['TRICKY',0],['TRAPS',39]]){
    c.fillStyle=ink;
    c.fillText(title,0,y);
    c.strokeText(title,0,y);
    for(let x=22;x<135;x+=24) box(x,y-31,1,32,0,yellow);
  }
  c.restore();
  label('A FASCINATING',72,111,10,ink);
  label('ELECTRIC-MECHANICAL',94,123,10,ink);
  label('GAME',44,135,10,ink);
  box(16,146,328,528,10,'#b37600');
  box(18,151,324,520,8,'#080808');
  box(23,158,314,509,6,gradient(158,510,'#303036','#202125','#15161b','#101014'));
  c.lineCap='round';
  c.lineJoin='round';
  const track=new Path2D('M302 171 V221 Q302 230 288 230 H72 Q45 230 45 255 Q45 280 72 280 H288 Q315 280 315 305 Q315 330 288 330 H72 Q45 330 45 355 Q45 380 72 380 H288 Q315 380 315 405 Q315 430 288 430 H72 Q45 430 45 455 Q45 480 72 480 H288 Q315 480 315 505 Q315 530 288 530 H109 L109 564');
  for(const [width,color] of [[30,'#404044'],[28,'#08090c'],[23,'#18191d'],[19,'#25262b']]){
    c.strokeStyle=color;
    c.lineWidth=width;
    c.stroke(track);
  }
  box(65,177,220,16,8,'#18191d');
  box(72,180,207,3,1,'#414147');
  box(299,157,7,22,2,'#fa4822');
  for(const [x,y] of stops){
    circle(x,y,10,'#111');
    circle(x,y,6.6,gradient(y-7,14,'#6c1916','#e93b1e'));
  }
  for(const y of [230,280,330,380,430,480]){
    box(133,y-13,94,26,3,'#060609');
  }
  label('GOAL',81,555,14,'#ee4327');
  circle(109,564,13,'#1478bf');
  shape([[96,563],[109,539],[122,563]],'#1478bf');
  box(35,602,290,31,14,'#08090a');
  label('TOMY',306,650,16,'#504f4b');
  shape([[78,680],[101,637],[259,637],[282,680]],yellow);
}
const background=document.createElement('canvas');
background.width=canvas.width;
background.height=canvas.height;
board();
background.getContext('2d').drawImage(canvas,0,0);
function controls(){
  raised(()=>circle(223,80,45,'#b59663'));
  circle(223,77,45,gradient(32,90,'white','#ded2b5'));
  circle(223,77,35,ink);
  c.beginPath();
  c.arc(223,77,31,1.8,3.95);
  c.lineWidth=3;
  c.strokeStyle='#2674ae';
  c.stroke();
  const theta=-.3+elapsed/60*4.8;
  line([[213,77],[223,77],[223+31*Math.cos(theta),77+31*Math.sin(theta)]],4,'#ff4130');
  circle(215,77,9,'#ff4130');
  const down=$('load').disabled?4:0;
  raised(()=>box(281,100,53,36,4,'#ac1a10'));
  box(282,98+down,52,30,4,gradient(98,32,'#ff8982','#ff3127','#f21d13'));
  const push=held?6:0;
  raised(()=>box(107,652,146,42,13,'#b29e7a'));
  box(107,647+push,146,39,12,gradient(647,40,'#fffef1','#f6efe1','#ded4c0'));
  label('P U S H',180,676+push,22,'#fffdf5');
  label('P U S H',180,674+push,22,'#bfb6a6');
}
function rotor(x,y,angle,fn){
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  fn();
  c.restore();
}
function plank(x,y,w,h){
  raised(()=>box(x,y,w,h,2,gradient(y,h,'#ff8874','#f34330','#c22718','#ff6046')));
  if(w>32){
    for(const dy of [3,h-5]) box(x+w*.28,y+dy,w*.44,2,1,'#721910');
  }
}
function drawTrap(i){
  const [x,y]=centers[i];
  const {angle,tilt}=obstacle(i,motorTime);
  switch(i){
    case 0:
      plank(x-26,y-13,52,26);
      box(x-5,y-18,10,36,2,'#39383a');
      break;
    case 1: case 7: case 9:
      rotor(x,y,angle,()=>{
        const blue=i!==7;
        raised(()=>circle(0,0,33,gradient(-33,66,...(blue?['#69d5ff','#1799db','#0578b9']:['#fff35a','#ffcf08','#da8900']))));
        if(i===9){
          for(const dx of [-21,21]) circle(dx,0,8,'#0975af');
  
        }else{
          line([[-29,0],[0,-4],[29,0]],5,blue?'#096eb1':'#c99509');
          line([[-29,-2],[0,-6],[29,-2]],2,blue?'#65d2ff':'#fff45c');
        }
      });
      if(i===9) box(x-35,y+6,27,6,2,ink);
      break;
    case 2:
      box(x-47,y-10,94,20,2,'#35373b');
      plank(x-13,y-12,26,24);
      break;
    case 3:
      raised(()=>circle(x,y,22,'#e8ae00'));
      rotor(x,y,angle,()=>{
        box(0,-10,35,20,5,gradient(-10,20,'#ffed57','#efac00'));
        circle(34,0,10,'#ffd529');
      });
      break;
    case 4:
      plank(x-46,y-12,92,24);
      box(x+30,y-11,15,22,2,'rgba(255,255,255,'+(.24-.22*tilt)+')');
      break;
    case 5:
      plank(x-45,y-3,90,6);
      break;
    case 6:
      for(const side of [-1,1]){
        const left=side===-1?x-46:x+1;
        const height=23+side*tilt*3;
        plank(left,y-height/2,45,height);
        box(left,y-height/2,45,height,2,'rgba(255,255,255,'+(.16-.16*side*tilt)+')');
      }
      break;
    case 8:
      box(x,y-8,17-7*tilt,16,1,'#e5ddce');
      plank(x-44,y-8,44,16);
      plank(x-13,y-14,26,28);
      circle(x, y, 6, ink);
      break;
  }
}
function carriedPosition(t){
  const {entry,rate,detach,duration}=flight;
  const [x,y]=centers[stage];
  const radius=stage===3?34:21;
  const angle=entry+rate*(Math.min(detach,Math.max(approach,t))-approach);
  const tipX=x+radius*Math.cos(angle), tipY=y+radius*Math.sin(angle);
  if(t<approach){
    const [sx,sy]=stops[stage];
    return [sx+(tipX-sx)*t/approach,sy+(tipY-sy)*t/approach];
  }
  if(t<=detach) return [tipX,tipY];
  const progress=(t-detach)/(duration-detach);
  if(stage===3) return [tipX+(241-tipX)*progress,tipY+(330-tipY)*progress];
  if(progress<.2) return [tipX,tipY+(530-tipY)*progress/.2];
  if(progress<.8) return [tipX+(109-tipX)*(progress-.2)/.6,530];
  return [109,530+34*(progress-.8)/.2];
}
function drawBall(){
  const [x,y]=stops[stage];
  if(!flight){
    c.beginPath();
    c.arc(x,y,11+Math.sin(elapsed*6),0,Math.PI*2);
    c.strokeStyle=ringIsGreen()?'#55ffb4':'#ff654a';
    c.lineWidth=2;
    c.stroke();
    chrome(x,y,8);
    return;
  }
  const {start,blocked,weak,strong,distance}=flight;
  const t=elapsed-start;
  const route=routes[stage];
  const [mx,my]=centers[stage];
  let bx=x,by=y,scale=1;
  if(flight.detach){
    [bx,by]=carriedPosition(t);
  }else if(blocked || weak || strong){
    const travel=weak ? distance*.65 : strong&&!blocked ? 1.5 : 1;
    const fraction=Math.min(1,t/.24)*travel;
    const end=Math.max(0,(t-.24)/.36);
    const k=weak?fraction*(1-end):fraction;
    bx+=(mx-x)*k;
    by+=(my-y)*k;
    if(!weak) scale=Math.max(0,1-end);
  }else{
    const p=Math.min(1,t/.6)* (route.length-1);
    const j=Math.min(route.length-2,Math.floor(p));
    const [a,b]=route[j], [d,e]=route[j+1];
    bx=a+(d-a)*(p-j);
    by=b+(e-b)*(p-j);
  }
  const lift=Math.sin(Math.min(1,t/(flight.detach?approach:.32))*Math.PI)*distance;
  circle(bx,by+4,7*scale,'#0009');
  chrome(bx,by-9*lift,(8+2*lift)*scale);
}
function render(){
  c.clearRect(0,0,360,700);
  c.drawImage(background,0,0,360,700);
  controls();
  for(let i=0;i<10;i++) drawTrap(i);
  for(let i=0;i<remaining;i++) chrome(50+i*17,618,8);
  for(let i=0;i<5-remaining-score-Number(state==='aim'||state==='jump');i++) chrome(307-i*17,618,8);
  for(let i=0;i<score;i++) chrome(109+i*17,564,8);
  if(state==='aim'||flight) drawBall();
  const glare=c.createLinearGradient(20,155,330,665);
  glare.addColorStop(0,'#ffffff31');
  glare.addColorStop(.43,'#ffffff07');
  glare.addColorStop(.435,'#ffffff12');
  glare.addColorStop(1,'#ffffff00');
  box(19,152,322,482,6,glare);
}

function frame(now){
  const dt=(now-last)/1000;
  last=now;
  if(!dialog.open){
    if(state!=='ready'){
      elapsed+=dt;
      motorTime+=speed*dt;
      if(elapsed>=60) finish();
      else if(flight && elapsed-flight.start>=flight.duration) land();
      else if(elapsed-dt<until && elapsed>=until) update();
      $('time').textContent=Math.max(0,Math.ceil(60-elapsed));
    }
    render();
    $('needle').style.left=power()*100+'%';
  }
  requestAnimationFrame(frame);
}
reset();
requestAnimationFrame(frame);
