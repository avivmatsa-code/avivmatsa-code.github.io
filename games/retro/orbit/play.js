const $ = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const c = canvas.getContext('2d');
c.scale(2,2);
const path = [[48,365],[180,365],[312,365],[312,225],[180,225],[48,225],[48,85],[180,85],[312,85]];
const kinds = ['gate','wheel','magnet','bridge','gate','wheel','bridge','magnet'];
const targets = [.38,.59,.45,.69,.34,.56,.72,.48];
const mint = '#61ffd5', red = '#ff604e', gold = '#ffbf42';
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
  elapsed = score = stage = until = 0;
  remaining = 5;
  held = flight = null;
  state = 'ready';
  update();
}
function update(){
  $('balls').textContent = remaining;
  $('score').textContent = score;
  $('time').textContent = Math.max(0,Math.ceil(60-elapsed));
  $('load').disabled = !['ready','next'].includes(state);
  $('hit').disabled = state !== 'aim';
  $('hit').classList.toggle('held',!!held);
  const margin = tolerance(stage);
  $('zone').style.left = (targets[stage]-margin)*100+'%';
  $('zone').style.width = 200*margin+'%';
  $('hint').textContent = elapsed < until ? notice :
    state === 'ready' ? '5 כדורים • 60 שניות • לחצו על ״כדור חדש״' :
    state === 'next' ? 'לחצו על ״כדור חדש״ להמשך' :
    state === 'aim' ? 'החזיקו ״מכה״ ושחררו כשהאור והמד בירוק' : '';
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
  dialog.querySelector('h2').textContent = 'מסלול הכוכבים';
  dialog.querySelector('p').textContent = 'נסו להביא חמישה כדורים לכוכב תוך דקה. החזיקו את כפתור המכה כדי לצבור עוצמה. שחררו כשהסמן בפס הירוק והנורה ליד הכדור ירוקה. מכה חלשה תחזיר את הכדור למקום. מכה חזקה מדי או פגיעה במכשול תעלה בכדור.';
  $('resume').hidden = false;
  dialog.showModal();
}
$('pause').onclick = pause;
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
function tolerance(i){ return .19-i*.01; }
function power(){ return held ? Math.min(1,(elapsed-held.start)/1.15) : 0; }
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
    const distance = 1+(force-targets[stage])*.92;
    const weak = force < targets[stage]-tolerance(stage);
    const strong = force > targets[stage]+tolerance(stage);
    const blocked = !obstacle(stage,elapsed+.2).open;
    flight = {start:elapsed,distance,weak,strong,blocked};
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
  if (e.code==='Space' && !dialog.open) {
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
  } else if(stage===7){
    score++;
    state = 'next';
    notice = 'הכדור הגיע לכוכב!';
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
function obstacle(i,t){
  const angle = t*(1.85+i*.14)+i*1.4+.38;
  const offset = Math.sin(angle);
  let open;
  switch(kinds[i]){
    case 'gate': open = Math.abs(offset)>.45; break;
    case 'wheel': open = Math.abs(offset)>.56; break;
    case 'bridge': open = Math.abs(offset)<.72; break;
    case 'magnet': open = Math.cos(angle)<.38;
  }
  return {angle,offset,open};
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
function local(i){
  const [x,y]=path[i], [a,b]=path[i+1];
  c.save();
  c.translate((x+a)/2,(y+b)/2);
  c.rotate(Math.atan2(b-y,a-x));
}
function board(){
  box(0,0,360,440,28,gradient(0,440,'#ffe187','#ffac28','#e47122'));
  box(8,8,344,424,22,'#793e22');
  box(11,12,338,417,20,gradient(12,417,'#173b59','#091b33','#16475b'));
  for(let i=1;i<135;i++){
    const x=22+(i*137)%316, y=42+(i*i*43)%375;
    circle(x,y,i%6===0?1.4:.65,'#c5f8ff80');
  }
  for(const x of [21,339]) for(const y of [22,418]){
    chrome(x,y,5);
    box(x-3,y-1,6,2,1,'#182e43');
  }
  label('★   S T A R   O R B I T   ★',180,35,16,gold);
  for(const y of [155,295]){
    c.save();
    c.translate(y===155?231:128,y);
    c.rotate(-.32);
    circle(0,0,20,gradient(-20,40,'#f99a68','#b03c63','#552953'));
    c.beginPath();
    c.ellipse(0,0,34,7,0,0,Math.PI);
    c.strokeStyle='#ffc578';
    c.lineWidth=4;
    c.stroke();
    c.restore();
  }
  for(let i=0;i<8;i++){
    local(i);
    box(-69,-19,138,41,9,'#020c1c');
    box(-69,-18,138,36,8,gradient(-18,36,'#defaff','#458097','#182c45','#83c2ce'));
    box(-69,-13,138,26,5,'#11283d');
    for(let x=-40;x<45;x+=10) box(x,-10,3,20,1,'#214258');
    c.restore();
  }
  path.forEach(([x,y],i)=>{
    circle(x,y+4,28,'#020c1c');
    circle(x,y,28,gradient(y-28,56,'#f9ffff','#557992','#b4dce8'));
    circle(x,y,24,i===8?gold:'#15354b');
    circle(x,y,19,'#081726');
    if(i===8) label('★',x,y+9,26,gold);
    else {
      local(i);
      c.translate(-Math.hypot(path[i+1][0]-x,path[i+1][1]-y)/2,0);
      label('➤',0,6,18,'#8ab3c3');
      c.restore();
    }
  });
  label('START',48,407,11,mint);
  label('FINISH',312,128,11,gold);
}
const background = document.createElement('canvas');
background.width=720;
background.height=880;
board();
background.getContext('2d').drawImage(canvas,0,0);
function drawTrap(i){
  local(i);
  const {angle,offset}=obstacle(i,elapsed);
  circle(0,0,31,'#061323');
  circle(0,0,28,'#32536b');
  circle(0,0,25,'#08192e');
  if(kinds[i]==='wheel'){
    c.save();
    c.rotate(angle);
    box(-6,-28,12,56,5,'#fa6248');
    for(const y of [-21,21]) circle(0,y,5,gold);
    chrome(0,0,6);
    c.restore();
  } else if(kinds[i]==='gate'){
    for(const sign of [-1,1]){
      const y=sign*(13+Math.abs(offset)*19);
      box(-11,y-12,22,24,4,'#ec5443');
      box(-7,y-6,14,3,1,'#ffbc76');
      box(-7,y+2,14,3,1,'#ffbc76');
    }
  } else if(kinds[i]==='bridge'){
    box(-24,offset*20-14,48,28,4,'#d68826');
    for(let x=-20;x<=20;x+=8) box(x-3,offset*20-12,6,24,2,'#ffdf76');
  } else {
    c.save();
    c.rotate(angle);
    c.lineWidth=9;
    c.strokeStyle='#ef4c4e';
    c.beginPath();
    c.arc(0,0,14,Math.PI/2,Math.PI*1.5);
    c.stroke();
    for(const y of [-14,14]){
      box(-1,y-4.5,17,9,1,'#ef4c4e');
      box(12,y-4.5,8,9,1,'#e0faff');
    }
    c.restore();
  }
  if(i===stage && state==='aim'){
    const safe=obstacle(i,elapsed+.2).open;
    c.shadowColor=c.fillStyle=safe?mint:red;
    c.shadowBlur=15;
    label('➤',-37,6,17,safe?mint:red);
    c.shadowBlur=0;
  }
  c.restore();
}
function drawBall(){
  const [x,y]=path[stage], [a,b]=path[stage+1];
  if(!flight){
    const color=obstacle(stage,elapsed+.2).open?mint:red;
    circle(x,y,22,color);
    circle(x,y,18,'#0c2134');
    chrome(x,y,13);
    return;
  }
  const t=(elapsed-flight.start)/.4;
  let progress=t, scale=1;
  if(t>.5){
    const u=(t-.5)*2;
    if(flight.blocked){
      progress=.5;
      scale=Math.max(0,1-u);
    } else {
      progress=.5+(flight.distance-.5)*u;
      if(t>1){
        const tail=(t-1)*2;
        if(flight.weak) progress=flight.distance*(1-tail);
        else if(flight.strong) scale=Math.max(0,1-tail);
        else progress=flight.distance+(1-flight.distance)*tail;
      }
    }
  }
  const bx=x+(a-x)*progress, by=y+(b-y)*progress;
  const lift= Math.sin(Math.min(1,t)*Math.PI);
  circle(bx,by+4,11*scale,'#0008');
  chrome(bx,by-12*lift,(13+3*lift)*scale);
}
function frame(now){
  const dt=(now-last)/1000;
  last=now;
  if(!dialog.open){
    if(state!=='ready'){
      elapsed+=dt;
      if(elapsed>=60) finish();
      else if(flight && elapsed-flight.start>=.6) land();
      else if(elapsed-dt<until && elapsed>=until) update();
      $('time').textContent=Math.max(0,Math.ceil(60-elapsed));
    }
    c.clearRect(0,0,360,440);
    c.drawImage(background,0,0,360,440);
    for(let i=0;i<8;i++) drawTrap(i);
    if(state==='aim'||flight) drawBall();
    if(state==='ready') chrome(48,365,13);
    $('needle').style.left=power()*100+'%';
  }
  requestAnimationFrame(frame);
}
reset();
requestAnimationFrame(frame);
