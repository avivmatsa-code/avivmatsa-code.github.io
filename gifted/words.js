'use strict';
const $=sel=>document.querySelector(sel);
const letters='אבגד';
const key='zinuk.quiz';
const mix=array=>{
  const copy=array.slice();
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
};
function round(ids,review=false){
  return {ids:mix(ids), review, chosen:[], orders:ids.map(()=>mix([0,1,2,3])), index:0};
}
function fresh(){return round(questions.map(q=>q.id))}
let state;
try{state=JSON.parse(localStorage.getItem(key))}catch{}
if(!state?.ids?.length||!state.orders)state=fresh();
const player=new Audio();
let playing=null,serial=0,utterance;
const soundIcon=$('#read').innerHTML;
const stopIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/></svg>';
function stop(){
  serial++;
  player.onended=player.onerror=null;
  player.pause();
  if(utterance){window.speechSynthesis.cancel();utterance=null}
  if(playing){
    playing.classList.remove('playing');
    playing.innerHTML=playing.original;
    playing.setAttribute('aria-label',playing.description);
    playing=null;
  }
  document.querySelectorAll('.now').forEach(row=>row.classList.remove('now'));
}
function warn(message){
  $('#note').textContent=message;
  $('#note').hidden=false;
}
function listen(btn,list){
  const wasPlaying=btn===playing;
  stop();
  if(wasPlaying)return;
  $('#note').hidden=true;
  playing=btn;
  playing.original=playing.innerHTML;
  playing.description=playing.getAttribute('aria-label')||playing.textContent;
  playing.classList.add('playing');
  playing.innerHTML=stopIcon+(btn.id==='all'?'עצירת ההקראה':'');
  playing.setAttribute('aria-label','עצירת ההקראה');
  function playNext(){
    const id=++serial;
    const part=list.shift();
    if(!part)return stop();
    document.querySelectorAll('.answer').forEach((row,i)=>row.classList.toggle('now',i===part.row));
    function failed(){
      if(serial!==id)return;
      stop();warn('לא הצלחנו להשמיע את הקטע. בדקו את החיבור ונסו שוב.');
    }
    function ended(){if(id===serial)playNext()}
    let usedFallback=false;
    function fallback(){
      if(serial!==id||usedFallback)return;
      usedFallback=true;
      try{
        const synth=window.speechSynthesis;
        const voice=synth.getVoices().find(v=>/^(he|iw)(-|_|$)/i.test(v.lang));
        if(!voice)return failed();
        utterance=new SpeechSynthesisUtterance(part.text);
        Object.assign(utterance,{voice,lang:'he-IL',rate:0.94,onend:ended,onerror:failed});
        synth.speak(utterance);
      }catch{failed()}
    }
    player.src='audio/'+part.name+'.mp3';
    player.onended=ended;
    player.onerror=fallback;
    player.play().catch(fallback);
  }
  playNext();
}
function render(){
  stop();
  const {ids,index,chosen,orders,review}=state;
  const total=ids.length;
  const errors=chosen.flatMap((value,i)=>value?[ids[i]]:[]);
  const score=chosen.length-errors.length;
  const lastError=chosen.findLastIndex(v=>v!==0);
  const done=index===total;
  $('#position').textContent=(review?'חזרה על טעויות · ':'')+(done?'סיכום':'שאלה '+(index+1)+' מתוך '+total);
  $('#score').textContent=score+' נכונות · רצף '+(chosen.length-1-lastError);
  $('progress').max=total;
  $('progress').value=chosen.length;
  $('#quiz').hidden=done;
  $('#summary').hidden=!done;
  try{localStorage.setItem(key,JSON.stringify(state))}catch{warn('השמירה בדפדפן אינה זמינה. אפשר להמשיך לתרגל בעמוד הזה.')}
  if(done){
    $('#summary p').textContent='עניתם נכון על '+score+' מתוך '+total+' שאלות ('+Math.round(score*100/total)+'%).';
    $('#retry').hidden=!errors.length;
    $('#retry').onclick=()=>{state=round(errors,true);render()};
    $('#summary div').innerHTML=errors.length?'<h3>ביטויים לחזרה</h3>'+errors.map(id=>{
      const q=questions[id-1];return '<p><strong>'+q.expression+'</strong><br>'+q.correct+'</p>';
    }).join(''):'כל התשובות נכונות. כל הכבוד!';
    return;
  }
  const q=questions[ids[index]-1];
  const picked=chosen[index],answered=picked!==undefined;
  const answers=[q.correct,...q.distractors];
  const full=[{name:q.id+'-q',text:q.ttsQuestion}];
  $('#kind').textContent=q.sentenceHtml?'ביטוי במשפט':'פירוש ביטוי';
  $('#instruction').textContent=q.sentenceHtml?'מה משמעות הביטוי המודגש במשפט?':'מה משמעות הביטוי הבא?';
  $('#question').innerHTML=q.sentenceHtml||q.expression;
  $('#question').classList.toggle('standalone',!q.sentenceHtml);
  $('#read').onclick=()=>listen($('#read'),[full[0]]);
  $('#answers').replaceChildren();
  orders[index].forEach((value,i)=>{
    const row=document.createElement('div');
    const status=!answered?'':value===0?'correct':value===picked?'wrong':'';
    row.className='answer '+status;
    const text=answers[value],part={name:q.id+'-'+value,text,row:i};
    full.push({name:'letter'+i,text:'תשובה '+['אלף','בית','גימל','דלת'][i],row:i},part);
    row.innerHTML='<button class="choose"><b>'+letters[i]+'</b><span>'+text+'</span>'+(status?'<strong>'+(value?'✕':'✓')+'</strong>':'')+'</button><button class="sound" aria-label="הקראת תשובה '+letters[i]+'" title="הקראת תשובה '+letters[i]+'">'+soundIcon+'</button>';
    row.firstChild.disabled=answered;
    row.firstChild.onclick=()=>{
      if(state.chosen.length!==index)return;
      state.chosen.push(value);
      render();
      $('#feedback').scrollIntoView({block:'nearest',behavior:'smooth'});
      $('#next').focus({preventScroll:true});
    };
    row.lastChild.onclick=()=>listen(row.lastChild,[part]);
    $('#answers').append(row);
  });
  $('#all').onclick=()=>listen($('#all'),full.slice());
  $('#feedback').hidden=!answered;
  if(answered){
    $('#feedback').className=picked?'incorrect':'';
    $('#result').textContent=picked?'התשובה הנכונה היא '+letters[orders[index].indexOf(0)]+'׳':'נכון מאוד!';
    $('#meaning').textContent=q.expression+' — '+q.literal;
    $('#explanation').textContent=q.explanation;
    $('#explain').onclick=()=>listen($('#explain'),[{name:q.id+'-e',text:[q.expression,q.literal,q.explanation].join('. ')}]);
    $('#next span').textContent=index+1===total?'לסיכום הסבב':'לשאלה הבאה';
  }
}
function next(){
  render();window.scrollTo(0,0);
  if(!$('#quiz').hidden)$('#question').focus({preventScroll:true});
}
$('#next').onclick=()=>{if(state.chosen.length>state.index){state.index++;next()}};
$('#reset').onclick=()=>{
  stop();
  if(!state.chosen.length||state.index===state.ids.length){state=fresh();next()}
  else{$('dialog').returnValue='';$('dialog').showModal()}
};
$('dialog').onclose=()=>{if($('dialog').returnValue==='reset'){state=fresh();next()}};
window.addEventListener('pagehide',stop);
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
render();
