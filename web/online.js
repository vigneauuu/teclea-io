// A real two-player room. The server owns start time, accepted progress and result.
export function createOnline({api,esc,keyboard,notify,tone}) {
 let resumeCode=sessionStorage.getItem('teclea-room')||'';
 let room=null,timer=null,flushTimer=null,queue=[],seq=0,busy=false,active=false,offset=0,localPosition=0,localErrors=0,joinCode=new URL(location.href).searchParams.get('sala')||'';
 const you=()=>room?.players.find(p=>p.you);
 const now=()=>Date.now()+offset;
 function adopt(value){room=value;sessionStorage.setItem('teclea-room',room.code);offset=room.now-Date.now();const me=you();if(!busy&&queue.length===0){seq=me.seq;localPosition=me.position;localErrors=me.errors;}if(room.ended){queue=[];localPosition=me.position;localErrors=me.errors;}update();if(room.ended){clearInterval(timer);clearInterval(pollTimer);}}
 function lobby(){return `<div class="page-heading"><div><p class="eyebrow">DOS PERSONAS. UN MISMO TEXTO.</p><h1>El ritmo se comparte<span class="dot">.</span></h1><p>Invita a alguien y descubre quién llega primero, tecla a tecla.</p></div><span class="mode-badge">ONLINE · 1V1</span></div><div class="online-lobby"><section class="card lobby-card"><span class="lobby-icon">↗↙</span><h2>Crea tu propia sala</h2><p>Te damos un código y un enlace para compartir. Tu rival puede entrar desde otro equipo.</p><button class="button dark" data-online="create">Crear sala 1v1 ↗</button></section><section class="card lobby-card"><span class="lobby-icon">⌘</span><h2>¿Tienes una invitación?</h2><p>Escribe el código de seis caracteres y entra a la sala de tu rival.</p><form id="join-form"><label class="sr-only" for="room-code">Código de sala</label><input id="room-code" maxlength="6" minlength="6" pattern="[A-Za-z2-9]{6}" value="${esc(joinCode.toUpperCase())}" placeholder="ABC234" required autocomplete="off"><button class="button dark" type="submit">Unirme ↗</button></form></section></div><div class="online-rules card"><b>Así funciona</b><p>Ambos marcan «Estoy listo». Después de 3 segundos, empieza la carrera. Gana quien complete el texto correctamente primero. Si pasan dos minutos, gana quien haya avanzado más; la precisión desempata.</p><small>Duelo amistoso por invitación. No hay bots, emparejamiento público ni ranking todavía.</small></div>`;}
 function arena(){return `<div class="page-heading"><div><p class="eyebrow">DUELO AMISTOSO · SALA ${esc(room.code)}</p><h1>Que hablen tus manos<span class="dot">.</span></h1><p id="race-message">Preparando la sala…</p></div><button class="text-button" data-online="leave">Salir de la sala</button></div><section class="card race-arena"><div class="room-share"><div><small>CÓDIGO DE INVITACIÓN</small><strong>${esc(room.code)}</strong></div><button class="button" data-online="copy">Copiar enlace ↗</button><span id="race-clock" class="race-clock">Esperando rival</span></div><div id="racers" class="racers"></div><div class="ready-row"><button class="button dark" id="ready" data-online="ready">Estoy listo ✓</button><span class="microcopy">Los dos deben estar listos. El servidor sincroniza la salida.</span></div><p id="race-text" class="target race-text" aria-label="Texto del duelo"></p><label class="sr-only" for="race-input">Escribe el texto del duelo</label><textarea id="race-input" rows="1" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="La carrera aún no comienza…" disabled></textarea><p class="microcopy">Si te equivocas, repite la tecla correcta. Puedes usar Retroceso. Pegar texto no cuenta.</p><div id="race-result" class="result" role="status" hidden></div>${keyboard()}<p class="microcopy">La conexión sincroniza el rival aproximadamente cada segundo. El servidor confirma cada avance y el ganador. Es una beta amistosa; no una certificación contra trampas.</p></section>`;}
 function render(){active=true;return room?arena():lobby();}
 function update(){
  if(!active||!room||!document.querySelector('#race-message'))return;
  const me=you(),remaining=room.starts?Math.max(0,room.starts-now()):0;
  const running=!!room.starts&&remaining<=0&&!room.ended;
  document.querySelector('#racers').innerHTML=room.players.map(p=>{const pos=p.you?localPosition:p.position;return `<div class="racer ${p.you?'you':''}"><span class="racer-avatar">${esc(p.username[0].toUpperCase())}</span><div><b>${esc(p.username)} ${p.you?'<small>TÚ</small>':''}</b><progress value="${pos}" max="${room.text.length}" aria-label="Avance de ${esc(p.username)}"></progress><small>${Math.round(pos/room.text.length*100)}% · ${p.wpm} ppm · ${p.accuracy}% precisión</small></div><span>${p.ready?'✓':'○'}</span></div>`;}).join('')+(room.players.length<2?'<div class="racer waiting"><span class="racer-avatar">?</span><div><b>Un lugar para tu rival</b><small>Comparte el código o el enlace.</small></div></div>':'');
  const message=room.ended?room.winner?`${room.winner} ganó esta carrera.`:'La carrera terminó en empate.':!room.starts?room.players.length<2?'Comparte el enlace y espera a tu rival.':'Marquen ambos «Estoy listo» para empezar.':remaining>0?'Dedos en posición. La carrera está por comenzar.':'¡Ahora! Escribe con precisión hasta el final.';
  document.querySelector('#race-message').textContent=message;
  document.querySelector('#race-clock').textContent=room.ended?'Finalizada':room.starts?remaining>0?String(Math.ceil(remaining/1000)):`${Math.ceil(Math.max(0,room.starts+room.duration-now())/1000)} s`:'Esperando';
  const ready=document.querySelector('#ready');ready.disabled=me.ready||room.ended;ready.textContent=me.ready?'✓ Estás listo':'Estoy listo ✓';
  document.querySelector('#race-text').innerHTML=[...room.text].map((c,i)=>`<span class="${i<localPosition?'typed':i===localPosition?'cursor':''}">${c===' '?'&nbsp;':esc(c)}</span>`).join('');
  const input=document.querySelector('#race-input'),wasDisabled=input.disabled;input.disabled=!running;input.placeholder=running?'Escribe aquí. ¡Vamos!':'Espera la salida…';if(running&&wasDisabled)input.focus({preventScroll:true});
  const result=document.querySelector('#race-result');if(room.ended){result.hidden=false;result.innerHTML=`<b>${room.winner===me.username?'¡Buen ritmo! Ganaste.':room.winner?'Una carrera más para seguir mejorando.':'Mismo ritmo. Fue un empate.'}</b><p>${esc(message)} Tus resultados: ${me.wpm} ppm · ${me.accuracy}% de precisión.</p><button class="button dark" data-online="leave">Volver al modo online ↗</button>`;}
 }
 function tick(){
  if(!active||!room||room.ended)return;
  const clock=document.querySelector('#race-clock');if(!clock)return;
  const remaining=room.starts?Math.max(0,room.starts-now()):0;
  const text=room.starts?remaining>0?String(Math.ceil(remaining/1000)):`${Math.ceil(Math.max(0,room.starts+room.duration-now())/1000)} s`:'Esperando';
  if(clock.textContent!==text)clock.textContent=text;
  if(room.starts&&remaining<=0&&document.querySelector('#race-input')?.disabled)update();
 }
 function enqueue(key){
  if(!room?.starts||now()<room.starts||room.ended)return;
  queue.push({seq:++seq,key});if(key==='Backspace')localPosition=Math.max(0,localPosition-1);else if(key===room.text[localPosition]){localPosition++;tone();}else{localErrors++;tone(true);}update();
  if(!flushTimer)flushTimer=setTimeout(()=>{flushTimer=null;flush();},150);
 }
 async function flush(){
  if(busy||!queue.length||!room||room.ended)return;
  busy=true;const events=queue.slice(0,64),code=room.code;
  try{const data=await api('duels/input',{code,events});if(room?.code!==code)return;queue=queue.filter(e=>e.seq>data.duel.players.find(p=>p.you).seq);busy=false;adopt(data.duel);}
  catch(e){busy=false;notify('Reconectando la carrera. '+e.message);try{const data=await api('duels/state?code='+code);if(room?.code!==code)return;const ack=data.duel.players.find(p=>p.you).seq;queue=queue.filter(e=>e.seq>ack);adopt(data.duel);}catch{/* The next poll retries without dropping unacknowledged events. */}}
  finally{busy=false;if(queue.length&&!room?.ended&&!flushTimer)flushTimer=setTimeout(()=>{flushTimer=null;flush();},250);}
 }
 async function poll(){
  if(!active||!room)return;const code=room.code;
  try{const data=await api('duels/state?code='+code);if(room?.code===code)adopt(data.duel);}catch(e){notify('No se pudo actualizar la sala. '+e.message);}
 }
 function mount(){
  stop();active=true;document.querySelector('#join-form')?.addEventListener('submit',e=>{e.preventDefault();join(document.querySelector('#room-code').value);});
  if(!room&&resumeCode){const code=resumeCode;resumeCode='';join(code,true);}
  const input=document.querySelector('#race-input');
  input?.addEventListener('paste',e=>{e.preventDefault();notify('Los duelos se escriben tecla a tecla.');});
  input?.addEventListener('keydown',e=>{if(e.key==='Backspace'){e.preventDefault();enqueue('Backspace');}});
  input?.addEventListener('input',e=>{if(e.isComposing)return;const value=input.value;input.value='';for(const c of value.normalize('NFC'))enqueue(c);});
  if(room){update();if(!room.ended){timer=setInterval(tick,200);pollTimer=setInterval(poll,1000);}}
 }
 let pollTimer=null;
 function stop(){active=false;clearInterval(timer);clearInterval(pollTimer);timer=null;pollTimer=null;}
 let rerender=()=>{};
 async function join(code,resuming=false){try{const d=await api('duels/join',{code});queue=[];busy=false;adopt(d.duel);seq=you().seq;localPosition=you().position;joinCode='';rerender();}catch(e){if(resuming)sessionStorage.removeItem('teclea-room');notify(e.message);}}
 async function action(name){try{
  if(name==='create'){const data=await api('duels/create',{});queue=[];busy=false;adopt(data.duel);seq=you().seq;localPosition=you().position;rerender();}
  if(name==='ready'){const d=await api('duels/ready',{code:room.code});adopt(d.duel);}
  if(name==='leave'){const code=room?.code||resumeCode;if(code&&(!room||!room.ended))await api('duels/leave',{code});room=null;resumeCode='';sessionStorage.removeItem('teclea-room');queue=[];busy=false;stop();rerender();}
  if(name==='copy'){const u=new URL(location.href);u.search='';u.searchParams.set('sala',room.code);try{await navigator.clipboard.writeText(u.href);notify('Enlace copiado. Compártelo con tu rival.');}catch{notify('Comparte este enlace: '+u.href);}}
 }catch(e){notify(e.message);}}
 return {render,mount,stop,action,join,setRender:fn=>rerender=fn,hasRoom:()=>!!room||!!resumeCode};
}
