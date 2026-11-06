import {createOnline} from './online.js';
import {codes,layouts,brands,catalogModels,label,isDeadKey,finger,fingerNames,resolveExpectedStroke,physicalRows} from './keyboards.js';
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let lessons=[],session={user:null},view='home',selected=0,position=0,errors=0,started=0,finished=false,saving=false,result=null,calibrating=false,activeLayer='base',brand='ASUS',audio;
let generation=0,composingDead=false;
let authMode='register';
const online=createOnline({api,esc,keyboard,notify,tone});
online.setRender(()=>{view='online';render();});
let prefs={layout:'latam',geometry:'iso',custom:{},sound:true,keyboardChosen:false};
try{prefs={...prefs,...JSON.parse(localStorage.getItem('teclea-preferences')||localStorage.getItem('teclario-preferences')||'{}')};}catch{}
const layout=()=>layouts.find(x=>x.id===prefs.layout)||layouts[0];
const geometry=()=>['ansi','iso'].includes(prefs.geometry)?prefs.geometry:layout().shape;
const progress=()=>session.progress||[];
const completed=()=>progress().filter(x=>x.passed).length;
const unlocked=i=>i===0||!!progress().find(x=>x.lesson===i-1&&x.passed);
async function api(path,body){
 const response=await fetch('/api/'+path,{method:body?'POST':'GET',credentials:'same-origin',headers:body?{'Content-Type':'application/json','X-CSRF-Token':session.csrf||''}:{},body:body?JSON.stringify(body):undefined}).catch(()=>{throw new Error('No se pudo conectar. Revisa tu conexión y vuelve a intentar.');});
 const data=await response.json();if(!response.ok)throw new Error(data.error||'No se pudo conectar.');return data;
}
async function refresh(){session=await api('session');if(session.user)prefs={layout:'latam',geometry:'iso',custom:{},sound:true,keyboardChosen:false,...session.preferences};}
async function savePrefs(){
 localStorage.setItem('teclea-preferences',JSON.stringify(prefs));
 if(session.user)await api('preferences',prefs);
}
function notify(message){const n=$('#notice');if(n){n.textContent=message;n.hidden=false;}}
function reset(){generation++;position=0;errors=0;started=0;finished=false;saving=false;result=null;composingDead=false;}
function miniKeyboard(l,shapeOverride){
 const shape=shapeOverride||l.shape;
 return `<div class="mini-keyboard ${shape}" aria-hidden="true">${physicalRows({...l,shape}).slice(1,4).map(row=>`<div>${row.map(c=>`<i class="${c.startsWith('Key')?'':'mini-utility'} ${['KeyF','KeyJ'].includes(c)?'mini-anchor':''}">${esc(c==='ISOEnterTop'?'↵':c==='ShiftLeft'||c==='ShiftRight'?'⇧':c==='Enter'?'↵':c==='CapsLock'?'⇪':c==='Tab'?'⇥':label(c,l))}</i>`).join('')}</div>`).join('')}</div>`;
}
function handsOverlaySvg(){
 // Translucent anatomical hands overlay anchored over the keyboard (home positions + dynamic animated finger).
 return `<svg id="hands-overlay" class="hands-overlay" viewBox="0 0 900 310" aria-hidden="true">
  <defs>
   <filter id="finger-glow" x="-30%" y="-30%" width="160%" height="160%">
    <feDropShadow dx="0" dy="2" stdDeviation="4" flood-color="#355b48" flood-opacity="0.38"/>
   </filter>
  </defs>
  <g class="hand-group left-hand">
   <path class="palm" d="M 155,235 C 145,195 168,162 205,158 L 322,158 C 352,162 368,190 362,235 C 356,278 328,302 260,304 C 192,302 162,278 155,235 Z"/>
   <g class="overlay-finger" data-finger="0" data-rest-x="166" data-rest-y="142"><line class="tendon" x1="185" y1="185" x2="166" y2="142"/><circle class="tip" cx="166" cy="142" r="14"/></g>
   <g class="overlay-finger" data-finger="1" data-rest-x="216" data-rest-y="138"><line class="tendon" x1="224" y1="176" x2="216" y2="138"/><circle class="tip" cx="216" cy="138" r="15"/></g>
   <g class="overlay-finger" data-finger="2" data-rest-x="266" data-rest-y="136"><line class="tendon" x1="266" y1="172" x2="266" y2="136"/><circle class="tip" cx="266" cy="136" r="15"/></g>
   <g class="overlay-finger" data-finger="3" data-rest-x="316" data-rest-y="138"><line class="tendon" x1="308" y1="176" x2="316" y2="138"/><circle class="tip" cx="316" cy="138" r="15"/></g>
   <g class="overlay-finger" data-finger="4" data-side="left" data-rest-x="388" data-rest-y="236"><line class="tendon" x1="348" y1="226" x2="388" y2="236"/><circle class="tip" cx="388" cy="236" r="16"/></g>
  </g>
  <g class="hand-group right-hand">
   <path class="palm" d="M 538,235 C 532,190 548,162 578,158 L 695,158 C 732,162 755,195 745,235 C 738,278 708,302 640,304 C 572,302 544,278 538,235 Z"/>
   <g class="overlay-finger" data-finger="4" data-side="right" data-rest-x="512" data-rest-y="236"><line class="tendon" x1="552" y1="226" x2="512" y2="236"/><circle class="tip" cx="512" cy="236" r="16"/></g>
   <g class="overlay-finger" data-finger="5" data-rest-x="568" data-rest-y="138"><line class="tendon" x1="582" y1="176" x2="568" y2="138"/><circle class="tip" cx="568" cy="138" r="15"/></g>
   <g class="overlay-finger" data-finger="6" data-rest-x="618" data-rest-y="136"><line class="tendon" x1="624" y1="172" x2="618" y2="136"/><circle class="tip" cx="618" cy="136" r="15"/></g>
   <g class="overlay-finger" data-finger="7" data-rest-x="668" data-rest-y="138"><line class="tendon" x1="666" y1="176" x2="668" y2="138"/><circle class="tip" cx="668" cy="138" r="15"/></g>
   <g class="overlay-finger" data-finger="8" data-rest-x="718" data-rest-y="142"><line class="tendon" x1="705" y1="185" x2="718" y2="142"/><circle class="tip" cx="718" cy="142" r="14"/></g>
  </g>
 </svg>`;
}
function keyboard(showLayer=activeLayer,withOverlay=false){
 return `<div class="keyboard-scroll"><div class="keyboard-stage"><div class="keyboard ${geometry()}" aria-label="Teclado visual: ${esc(layout().name)} (${showLayer})">${physicalRows({...layout(),shape:geometry()}).map(row=>`<div class="key-row">${row.map(c=>{const txt=c==='ISOEnterTop'?'↵':label(c,layout(),prefs.custom,showLayer);const dead=isDeadKey(c,layout());return `<div aria-hidden="true" data-code="${c==='ISOEnterTop'?'Enter':c}" class="key finger-${finger(c)} ${c==='Space'?'space':''} ${!c.startsWith('Key')&&!c.startsWith('Digit')?'utility':''} ${c==='ISOEnterTop'?'iso-enter-top':''} ${['KeyF','KeyJ'].includes(c)?'anchor':''} ${dead?'dead-key':''}" title="${dead?'Tecla muerta (acento/diacrítico)':''}">${esc(txt)}</div>`;}).join('')}</div>`).join('')}</div>${withOverlay?handsOverlaySvg():''}</div></div>`;
}
function updateHandsOverlay(stroke){
 const svg=$('#hands-overlay');
 const board=document.querySelector('.keyboard-stage .keyboard');
 if(!svg||!board)return;
 const boardRect=board.getBoundingClientRect();
 if(!boardRect.width||!boardRect.height)return;
 const scaleX=900/boardRect.width,scaleY=310/boardRect.height;
 const homeCodes={0:'KeyA',1:'KeyS',2:'KeyD',3:'KeyF',5:'KeyJ',6:'KeyK',7:'KeyL',8:'Semicolon'};
 svg.querySelectorAll('.overlay-finger').forEach(g=>{
  const f=Number(g.dataset.finger);
  let cx=Number(g.dataset.restX),cy=Number(g.dataset.restY);
  const homeCode=homeCodes[f];
  if(homeCode){
   const homeEl=board.querySelector(`[data-code="${homeCode}"]`);
   if(homeEl){const r=homeEl.getBoundingClientRect();cx=(r.left+r.width/2-boardRect.left)*scaleX;cy=(r.top+r.height/2-boardRect.top)*scaleY;}
  }else if(f===4){
   const spaceEl=board.querySelector('[data-code="Space"]');
   if(spaceEl){const r=spaceEl.getBoundingClientRect();cx=(r.left+r.width*(g.dataset.side==='left'?0.38:0.62)-boardRect.left)*scaleX;cy=(r.top+r.height/2-boardRect.top)*scaleY;}
  }
  g.classList.remove('active-finger','mod-finger');
  let tx=cx,ty=cy;
  if(stroke&&stroke.fingerIndex===f&&stroke.code){
   const targetEl=board.querySelector(`[data-code="${stroke.code}"]`);
   if(targetEl){
    const r=targetEl.getBoundingClientRect();
    tx=(r.left+r.width/2-boardRect.left)*scaleX;
    ty=(r.top+r.height/2-boardRect.top)*scaleY;
    g.classList.add('active-finger');
   }
  }else if(stroke&&stroke.modFingerIndex===f&&stroke.shiftKey){
   const modEl=board.querySelector(`[data-code="${stroke.shiftKey}"]`);
   if(modEl){
    const r=modEl.getBoundingClientRect();
    tx=(r.left+r.width/2-boardRect.left)*scaleX;
    ty=(r.top+r.height/2-boardRect.top)*scaleY;
    g.classList.add('mod-finger');
   }
  }
  const line=g.querySelector('.tendon'),tip=g.querySelector('.tip');
  if(line){line.setAttribute('x2',tx.toFixed(1));line.setAttribute('y2',ty.toFixed(1));}
  if(tip){tip.setAttribute('cx',tx.toFixed(1));tip.setAttribute('cy',ty.toFixed(1));}
 });
}
const popularPresets=[
 {id:'latam-iso',layout:'latam',geometry:'iso',title:'Español Latinoamericano · ISO (Notebook estándar)',subtitle:'Con tecla Ñ, @ en la Q, tilde junto a P y Enter alto de 2 filas (ASUS VivoBook, Lenovo, HP, Acer en Latam)'},
 {id:'latam-ansi',layout:'latam',geometry:'ansi',title:'Español Latinoamericano · ANSI (Enter horizontal)',subtitle:'Con tecla Ñ, @ en la Q y tecla Enter ancha de 1 sola fila'},
 {id:'es-iso',layout:'es',geometry:'iso',title:'Español de España · ISO',subtitle:'Con tecla Ñ, Ç, @ en el 2 y Enter alto de 2 filas'},
 {id:'us-ansi',layout:'us',geometry:'ansi',title:'Inglés US · ANSI (Internacional)',subtitle:'Sin tecla Ñ física impresa, Enter horizontal ancho'}
];
function keyboardPage(onboarding=false){
 return `<div class="page-heading"><div><p class="eyebrow">${onboarding?'PASO 1 · CONFIGURA TU TECLADO ANTES DE EMPEZAR':'TU TECLADO · CONFIGURACIÓN VISUAL'}</p><h1>Elige tu teclado<span class="dot">.</span></h1><p>Selecciona gráficamente el teclado que tienes frente a ti. Si alguna tecla varía en tu notebook, ajústala abajo.</p></div>${prefs.keyboardChosen?`<button class="button dark btn-lg" data-action="confirm-keyboard">Continuar a los modos (Enter ↵)</button>`:''}</div>
 <section class="card catalog"><div class="section-top"><h2>1. Elige la forma e idioma de tu teclado</h2><span class="tag">SELECCIÓN GRÁFICA</span></div>
 <div class="preset-grid">${popularPresets.map(p=>{const l=layouts.find(x=>x.id===p.layout)||layouts[0];const isSel=prefs.layout===p.layout&&geometry()===p.geometry;return `<button class="layout-card preset-card ${isSel?'selected':''}" data-preset-layout="${p.layout}" data-preset-geo="${p.geometry}" aria-pressed="${isSel}">${miniKeyboard(l,p.geometry)}<b>${esc(p.title)}</b><small>${esc(p.subtitle)}</small><span class="selection-mark">${isSel?'✓ Seleccionado':'Elegir'}</span></button>`;}).join('')}</div>
 <details id="more-layouts"><summary>Buscar por marca de notebook (ASUS, Lenovo, HP, Apple…) o ver otros idiomas <span>↓</span></summary><div class="catalog-details"><label for="brand">Marca de tu notebook</label><select id="brand">${brands.map(x=>`<option ${x===brand?'selected':''}>${x}</option>`).join('')}</select><div id="model-hint">${modelHint()}</div><label for="layout-search">Otras distribuciones (Alemán, Francés, Portugués, Dvorak, Colemak…)</label><input id="layout-search" type="search" placeholder="Buscar distribución…"><div class="layout-grid" id="all-layouts">${layouts.map(l=>layoutCard(l)).join('')}</div></div></details></section>
 <section class="card calibration"><div class="section-top"><div><span class="eyebrow">2. VISTA PREVIA EN TIEMPO REAL Y CALIBRACIÓN</span><h2>Comprueba que es idéntico al tuyo</h2></div><div class="layer-tabs" role="group" aria-label="Capa del teclado">${[['base','Capa normal'],['shift','⇧ Shift'],['altgr','AltGr / ⌥']].map(([id,name])=>`<button type="button" class="button ${activeLayer===id?'dark':''}" data-layer="${id}">${name}</button>`).join('')}</div></div>
 <div class="geometry-picker"><label for="geometry">Forma física de la tecla Enter:</label><select id="geometry"><option value="iso" ${geometry()==='iso'?'selected':''}>ISO · Enter alto y tecla &lt; &gt; junto a Shift izquierdo</option><option value="ansi" ${geometry()==='ansi'?'selected':''}>ANSI · Enter horizontal de una fila</option></select></div>
 ${keyboard()}
 <div class="calibration-actions"><button class="button dark btn-lg" data-action="confirm-keyboard">✓ Este es mi teclado · Continuar (Enter ↵)</button><button class="button" data-action="calibrate">${calibrating?'Terminar calibración (Esc)':'Personalizar una tecla que no coincida'}</button><button class="button" data-action="detect">Detectar del navegador</button><button class="text-button" data-action="clear-custom">Restablecer</button></div>
 <p class="microcopy" id="calibration-status" aria-live="polite">${calibrating?`Calibración activa (${activeLayer}): pulsa en tu teclado físico la tecla que quieras corregir. Pulsa Escape al terminar.`:'Pulsa cualquier tecla física para ver cómo se ilumina, o presiona Enter para guardar y pasar a Mecanografía / Jugar.'}</p></section>`;
}
function modelHint(){
 const m=catalogModels.find(x=>x.brand===brand);
 if(!m)return `<div class="model-note"><b>¿No sabes el modelo exacto? No hace falta.</b><p>Compara la tecla Enter (alta ISO vs horizontal ANSI) y fíjate si tienes la Ñ. Si una tecla de símbolo cambia, usa el botón «Personalizar una tecla» abajo.</p></div>`;
 return `<div class="model-note"><b>Ficha de referencia · ${esc(m.family)}</b><p><b>Formato:</b> ${esc(m.form)} · <b>Estado:</b> ${esc(m.verification)}</p><p>${esc(m.notes)}</p><div class="model-chips"><span>Geometrías: ${m.geometries.map(g=>g.toUpperCase()).join(' / ')}</span><span>Mapas: ${m.layouts.map(id=>layouts.find(l=>l.id===id)?.name||id).join(', ')}</span></div></div>`;
}
function layoutCard(l){return `<button class="layout-card ${layout().id===l.id?'selected':''}" data-layout="${l.id}" aria-pressed="${layout().id===l.id}">${miniKeyboard(l)}<b>${esc(l.name)}</b><small>${esc(l.tag)}</small><span class="selection-mark">${layout().id===l.id?'✓':'○'}</span></button>`;}
function homePage(){
 const nextLesson=Math.min(completed()+1,lessons.length);
 return `<div class="page-heading"><div><p class="eyebrow">TECLADO CONFIGURADO · ${esc(layout().name.toUpperCase())} (${geometry().toUpperCase()})</p><h1>¿Qué quieres hacer hoy?<span class="dot">.</span></h1><p>Elige entre el curso completo de mecanografía paso a paso o competir en duelos en vivo.</p></div><button class="button" data-view="keyboard">▦ Cambiar mi teclado</button></div>
 <div class="mode-grid two-modes">
  <button class="card mode-card primary-mode" data-view="learn">
   <div class="mode-card-top"><span>MODO 01 · CURSO COMPLETO DE PRINCIPIO A FIN</span><span>${completed()} / ${lessons.length} CLASES</span></div>
   <span class="mode-symbol">⌘</span>
   <h2>Mecanografía</h2>
   <p>Aprende desde las teclas guía F y J hasta escribir párrafos grandes con tildes, comas, puntos, mayúsculas y números usando la posición exacta de tus manos sobre el teclado.</p>
   <b>Continuar en clase ${nextLesson} (o pulsa Enter ↵) ↗</b>
  </button>
  <button class="card mode-card" data-view="online">
   <div class="mode-card-top"><span>MODO 02 · MULTIJUGADOR EN TIEMPO REAL</span><span>DUELOS 1V1</span></div>
   <span class="mode-symbol">↗↙</span>
   <h2>Jugar</h2>
   <p>Crea una sala o únete con un código para competir 1 contra 1 en tiempo real escribiendo el mismo texto.</p>
   <b>Entrar a Jugar ↗</b>
  </button>
 </div>
 ${new URL(location.href).searchParams.has('sala')?'<div class="notice">Tienes una invitación a un duelo. Entra a Jugar y pulsa Unirme con el código que ya aparece.</div>':''}`;
}
function learn(){
 const l=lessons[selected];
 return `<div class="workspace"><section class="practice card">
  <div class="section-top">
   <div><span class="eyebrow">${esc(l.unit||'CURSO DE MECANOGRAFÍA')} · CLASE ${String(selected+1).padStart(2,'0')} DE ${lessons.length}</span><h2>${esc(l.title)}</h2></div>
   <div class="practice-controls"><button class="layout-pill" data-view="keyboard">▦ ${esc(layout().name)} (${geometry().toUpperCase()})</button><button class="text-button" data-action="sound" aria-pressed="${prefs.sound}">${prefs.sound?'♪ Sonido':'♪ Silencio'}</button><button class="text-button" data-action="restart">↻ Reiniciar (Tab)</button></div>
  </div>
  <p class="instruction">${esc(l.instruction)}</p>
  <div class="metrics">
   <div><strong id="wpm">0</strong><span>palabras / min</span></div>
   <div><strong id="accuracy">100<span>%</span></strong><span>precisión</span></div>
   <div><strong>${l.target}<span>%</span></strong><span>meta de aprobación</span></div>
   <div class="finger-badge"><span class="eyebrow">DEDO ACTIVO</span><strong id="finger-hint">Índices en F y J</strong></div>
   <span id="practice-status" class="status">Escribe directamente · sin usar el mouse</span>
  </div>
  <div class="typing-zone" id="typing-zone">
   <p class="target" id="target" aria-label="Texto de la lección: ${esc(l.text)}"></p>
   <label class="sr-only" for="typing-input">Escribe el texto de la lección</label>
   <textarea id="typing-input" class="hidden-live-input" rows="1" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="typing-help"></textarea>
  </div>
  <progress id="lesson-progress" value="0" max="${l.text.length}" aria-label="Avance de la lección"></progress>
  <div id="result" class="result" aria-live="polite" hidden></div>
  ${keyboard('base',true)}
 </section>
 <aside class="path card"><div class="section-top"><h2>Temario (${completed()}/${lessons.length})</h2><span class="tag">PROGRESO</span></div><ol class="course-list">${lessons.map((x,i)=>{const done=progress().find(p=>p.lesson===i&&p.passed);return `<li><button data-lesson="${i}" ${unlocked(i)?'':'disabled'} class="lesson ${i===selected?'current':''}"><span class="lesson-number">${done?'✓':unlocked(i)?String(i+1).padStart(2,'0'):'🔒'}</span><span>${esc(x.title)}<small>${esc(x.unit||'')}</small></span></button></li>`;}).join('')}</ol></aside></div>`;
}
function progressPage(){
 const p=progress();
 return `<div class="page-heading"><div><p class="eyebrow">CADA INTENTO CUENTA.</p><h1>Tu progreso en el curso<span class="dot">.</span></h1><p>Revisa tus estadísticas por clase o administra tu cuenta.</p></div></div><div class="stat-grid"><div class="card"><span>Clases superadas</span><strong>${completed()}<small> / ${lessons.length}</small></strong></div><div class="card"><span>Mejor velocidad</span><strong>${Math.max(0,...p.map(x=>x.wpm))}<small> ppm</small></strong></div><div class="card"><span>Intentos totales</span><strong>${p.reduce((a,x)=>a+x.attempts,0)}</strong></div></div><section class="card progress-list"><h2>Historial por clase</h2>${p.length?`<div class="table-scroll"><table><thead><tr><th>Clase</th><th>Mejor precisión</th><th>Mejor velocidad</th><th>Intentos</th><th>Estado</th></tr></thead><tbody>${p.map(x=>`<tr><td>${esc(lessons[x.lesson]?.title||('Clase '+(x.lesson+1)))}</td><td>${x.accuracy}%</td><td>${x.wpm} ppm</td><td>${x.attempts}</td><td>${x.passed?'✓ Completada':'En práctica'}</td></tr>`).join('')}</tbody></table></div>`:`<div class="empty"><span>✳</span><h3>Aún no has completado tu primera clase.</h3><button class="button dark" data-view="learn">Ir a Mecanografía ↗</button></div>`}</section>${session.user?`<section class="card progress-list"><div class="section-top"><h2>Datos de tu cuenta</h2><span class="tag">${esc(session.user.username)}</span></div><p class="microcopy">Puedes descargar una copia en JSON con tus preferencias y progreso, o eliminar tu cuenta permanentemente.</p><div class="calibration-actions"><button class="button" data-action="export-account">Exportar mis datos (JSON)</button><button class="text-button" data-action="delete-account">Eliminar mi cuenta</button></div></section>`:''}`;
}
function renderGate(){
 const register=authMode==='register';
 $('#app').innerHTML=`<div class="auth-shell"><section class="auth-story"><a class="logo" href="#" aria-label="Teclea.io"><span>t<span class="logo-dot">.</span></span>teclea<span class="logo-suffix">.io</span></a><div><p class="eyebrow">ESCUELA INTERACTIVA DE MECANOGRAFÍA</p><h1>Encuentra <br>tu ritmo<span class="dot">.</span></h1><p>Aprende de principio a fin con guía visual de manos sobre tu propio teclado, o compite en vivo.</p><div class="auth-key-art" aria-hidden="true"><span>a</span><span>s</span><span>d</span><span>f</span><span>j</span><span>k</span><span>l</span><span>ñ</span></div><div class="auth-modes"><span>▦ 1. Elige tu teclado</span><span>⌘ 2. Mecanografía</span><span>↗↙ 3. Jugar</span></div></div><small>Sin usar el mouse. Directo, visual y a tu ritmo.</small></section><section class="auth-panel"><div id="notice" class="notice" role="status" hidden></div><p class="eyebrow">${register?'CREA TU CUENTA EN SEGUNDOS':'BIENVENIDO DE VUELTA'}</p><h2>${register?'Tu primera tecla empieza aquí.':'Continúa donde lo dejaste.'}</h2><p>${register?'Elige un nombre de usuario único y una contraseña para guardar tu teclado y tu avance en el curso.':'Ingresa tu usuario y contraseña para entrar.'}</p><form id="gate-form"><label for="username">Nombre de usuario</label><input id="username" name="username" autocomplete="username" pattern="[a-zA-Z0-9_]{3,24}" minlength="3" maxlength="24" required placeholder="ej: matias_26"><small>3–24 letras sin acentos, números o guion bajo (_).</small><label for="password">Contraseña</label><input id="password" name="password" type="password" autocomplete="${register?'new-password':'current-password'}" minlength="10" maxlength="128" required placeholder="Mínimo 10 caracteres"><p id="auth-error" role="alert"></p><button class="button dark btn-xl" type="submit">${register?'Crear mi cuenta y elegir teclado':'Iniciar sesión'} ↗</button></form><button class="text-button auth-switch" data-auth="${register?'login':'register'}">${register?'¿Ya tienes cuenta? Inicia sesión aquí':'¿Eres nuevo? Crear una cuenta'}</button></section></div>`;
 $('#username')?.focus();
 $('#gate-form').addEventListener('submit',async e=>{
  e.preventDefault();const b=e.target.querySelector('[type=submit]');b.disabled=true;$('#auth-error').textContent='';
  try{
   await api(register?'register':'login',{username:$('#username').value,password:$('#password').value});
   await refresh();
   selected=Math.min(completed(),lessons.length-1);
   view=prefs.keyboardChosen?'home':'keyboard';
   reset();render();
  }catch(err){$('#auth-error').textContent=err.message;b.disabled=false;}
 });
}
function render(){
 online.stop();
 if(!session.user){renderGate();return;}
 if(!prefs.keyboardChosen&&view==='home')view='keyboard';
 $('#app').innerHTML=`<aside class="sidebar"><a class="logo" href="#" aria-label="Teclea.io, inicio"><span>t<span class="logo-dot">.</span></span>teclea<span class="logo-suffix">.io</span></a><p class="sidebar-label">NAVEGACIÓN</p><nav aria-label="Navegación principal">${[['home','⌂','Inicio'],['learn','⌘','Mecanografía'],['online','↗↙','Jugar'],['keyboard','▦','Mi teclado'],['progress','↗','Mi progreso']].map(([id,icon,name])=>`<button data-view="${id}" class="nav-item ${view===id?'active':''}" ${view===id?'aria-current="page"':''}><span>${icon}</span>${name}</button>`).join('')}</nav><div class="side-note"><div class="plant">✳</div><b>Sin usar el mouse.</b><p>En Mecanografía escribe directo y pulsa <b>Enter ↵</b> al terminar cada clase.</p></div><div class="sidebar-account"><span class="avatar">${esc(session.user.username[0].toUpperCase())}</span><div><b>${esc(session.user.username)}</b><button data-action="logout">Cerrar sesión</button></div></div></aside><main><header class="topbar"><span>Curso interactivo de mecanografía · Teclado ${esc(layout().name)} (${geometry().toUpperCase()})</span><span class="topbar-right"><i></i> ${completed()} de ${lessons.length} clases</span></header><div class="page"><div id="notice" class="notice" role="status" hidden></div>${view==='home'?homePage():view==='learn'?learn():view==='online'?online.render():view==='keyboard'?keyboardPage(!prefs.keyboardChosen):progressPage()}</div></main>`;
 if(view==='learn'){drawTarget();bindPractice();}
 if(view==='online')online.mount();
 $('#brand')?.addEventListener('change',e=>{brand=e.target.value;$('#model-hint').innerHTML=modelHint();});
 $('#geometry')?.addEventListener('change',async e=>{prefs.geometry=e.target.value;try{await savePrefs();render();notify('Forma física actualizada.');}catch(err){notify(err.message);}});
 $('#layout-search')?.addEventListener('input',e=>{const q=e.target.value.toLowerCase();$('#all-layouts').innerHTML=layouts.filter(l=>(l.name+' '+l.tag).toLowerCase().includes(q)).map(layoutCard).join('');});
}
function drawTarget(){
 const text=lessons[selected].text;
 $('#target').innerHTML=[...text].map((c,i)=>`<span class="${i<position?'typed':i===position?'cursor':''}">${c===' '?'&nbsp;':esc(c)}</span>`).join('');
 $('#lesson-progress').value=position;
 const accuracy=position+errors?Math.round(100*position/(position+errors)):100;
 $('#accuracy').innerHTML=`${accuracy}<span>%</span>`;
 $('#wpm').textContent=started?Math.round(position/5/(Math.max(1,(performance.now()-started)/1000)/60)):0;
 document.querySelectorAll('.key.next, .key.mod-next').forEach(el=>{el.classList.remove('next','mod-next');});
 const hintEl=$('#finger-hint');
 if(!finished){
  const nextChar=text[position];
  const stroke=resolveExpectedStroke(nextChar,layout(),prefs.custom,composingDead);
  const targetLayer=stroke.shift?'shift':stroke.altgr?'altgr':'base';
  document.querySelectorAll('.keyboard-stage .key[data-code]').forEach(el=>{
   const c=el.dataset.code;
   if(c&&c!=='Enter')el.textContent=label(c,layout(),prefs.custom,targetLayer);
  });
  if(stroke.code)document.querySelector(`.keyboard-stage [data-code="${stroke.code}"]`)?.classList.add('next');
  if(stroke.shiftKey)document.querySelector(`.keyboard-stage [data-code="${stroke.shiftKey}"]`)?.classList.add('mod-next');
  if(hintEl){
   if(stroke.dead)hintEl.textContent=`1º Tecla tilde (´) con ${fingerNames[stroke.fingerIndex]} → luego ${stroke.nextVowel}`;
   else if(stroke.shift)hintEl.textContent=`${fingerNames[stroke.fingerIndex]} + Shift (${fingerNames[stroke.modFingerIndex]})`;
   else if(stroke.fingerIndex!==null)hintEl.textContent=fingerNames[stroke.fingerIndex];
  }
  requestAnimationFrame(()=>updateHandsOverlay(stroke));
 }else{
  if(hintEl)hintEl.textContent='¡Clase terminada! Pulsa Enter ↵';
  requestAnimationFrame(()=>updateHandsOverlay(null));
 }
}
function tone(wrong=false){if(!prefs.sound)return;try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=wrong?190:540;o.connect(g);g.connect(audio.destination);g.gain.setValueAtTime(.025,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.055);o.start();o.stop(audio.currentTime+.06);}catch{}}
function bindPractice(){
 const input=$('#typing-input');if(!input)return;
 input.focus({preventScroll:true});
 $('#typing-zone')?.addEventListener('click',()=>input.focus({preventScroll:true}));
 input.addEventListener('paste',e=>{e.preventDefault();notify('Escribe tecla a tecla con tus manos.');});
 input.addEventListener('compositionstart',()=>{composingDead=true;drawTarget();});
 input.addEventListener('compositionend',()=>{composingDead=false;consume(input.value);input.value='';});
 input.addEventListener('keydown',e=>{
  if(e.key==='Tab'){e.preventDefault();reset();render();return;}
  if(finished){
   if(e.key==='Enter'){
    e.preventDefault();
    if(result?.passed&&selected<lessons.length-1)selected++;
    reset();render();
   }
   return;
  }
  if(e.key==='Dead'){composingDead=true;drawTarget();return;}
  if(e.key==='Backspace'){e.preventDefault();composingDead=false;position=Math.max(0,position-1);drawTarget();}
 });
 input.addEventListener('input',e=>{if(e.isComposing)return;composingDead=false;consume(input.value);input.value='';});
}
function consume(value){
 if(finished||!value)return;if(!started)started=performance.now();$('#practice-status').textContent='En marcha · mira la pantalla';
 for(const c of value.normalize('NFC')){if(position>=lessons[selected].text.length)break;const correct=c===lessons[selected].text[position];if(correct)position++;else errors++;tone(!correct);$('#typing-zone')?.classList.toggle('mistake',!correct);}
 drawTarget();if(position===lessons[selected].text.length)finish();
}
async function finish(){
 finished=true;$('#practice-status').textContent='Completada · Pulsa Enter ↵';
 const duration=Math.max(1,(performance.now()-started)/1000);
 result={accuracy:Math.round(1000*position/(position+errors))/10,wpm:Math.round(position/5/(duration/60)*10)/10};result.passed=result.accuracy>=lessons[selected].target;
 showResult();if(session.user){saving=true;showResult();await saveAttempt(duration);}else showResult();
}
async function saveAttempt(duration){
 const ticket=generation;
 try{const outcome=await api('attempt',{lesson:selected,total:position,errors,duration});await refresh();if(ticket!==generation)return;result=outcome;saving=false;result.saved=true;updatePath();showResult();}
 catch(e){if(ticket!==generation)return;saving=false;result.saveError=e.message;result.duration=duration;showResult();}
}
function updatePath(){
 const count=$('.topbar-right');if(count)count.innerHTML=`<i></i> ${completed()} de ${lessons.length} clases`;
 document.querySelectorAll('[data-lesson]').forEach(b=>{const i=Number(b.dataset.lesson),done=progress().find(p=>p.lesson===i&&p.passed);b.disabled=!unlocked(i);b.querySelector('.lesson-number').textContent=done?'✓':unlocked(i)?String(i+1).padStart(2,'0'):'🔒';});
}
function showResult(){
 const box=$('#result');if(!box)return;box.hidden=false;
 const nextActionText=result.passed&&selected<lessons.length-1?'Pulsa <b>Enter ↵</b> para avanzar a la siguiente clase':'Pulsa <b>Enter ↵</b> para repetir esta clase y superar el '+lessons[selected].target+'%';
 box.innerHTML=`<div class="result-banner"><div><b>${saving?'Guardando tu avance…':result.passed?'¡Clase aprobada! Excelente trabajo.':'Casi lo tienes. Necesitas '+lessons[selected].target+'% de precisión.'}</b><p>${result.accuracy}% de precisión · ${result.wpm} palabras/min · ${nextActionText}.</p></div><div class="result-actions"><button class="button dark" data-action="${result.passed&&selected<lessons.length-1?'next':'restart'}">${result.passed&&selected<lessons.length-1?'Siguiente clase (Enter ↵) ↗':'Repetir clase (Enter ↵) ↻'}</button></div></div>`;
}
async function confirmKeyboardSelection(){
 prefs.keyboardChosen=true;calibrating=false;
 await savePrefs();view='home';reset();render();
}
async function act(e){
 const b=e.target.closest('button, a.logo');if(!b)return;
 if(b.dataset.online){await online.action(b.dataset.online);return;}
 if(b.dataset.auth&&!session.user){authMode=b.dataset.auth;renderGate();return;}
 try{
  if(b.matches('a.logo')){e.preventDefault();view=prefs.keyboardChosen?'home':'keyboard';calibrating=false;reset();render();}
  if(b.dataset.view){if(calibrating)await savePrefs();view=b.dataset.view;calibrating=false;reset();render();}
  if(b.dataset.lesson!==undefined){selected=Number(b.dataset.lesson);reset();render();}
  if(b.dataset.presetLayout){
   prefs.layout=b.dataset.presetLayout;prefs.geometry=b.dataset.presetGeo;prefs.custom={};calibrating=false;
   await savePrefs();render();notify('Teclado seleccionado. Revisa el esquema abajo y pulsa Enter o «Este es mi teclado» para continuar.');
  }
  if(b.dataset.layout){prefs.layout=b.dataset.layout;prefs.geometry=layout().shape;prefs.custom={};calibrating=false;await savePrefs();render();notify('Distribución cambiada. Comprueba los símbolos abajo.');}
  if(b.dataset.layer){activeLayer=b.dataset.layer;render();}
  switch(b.dataset.action){
   case 'confirm-keyboard':await confirmKeyboardSelection();break;
   case 'restart':reset();render();break;
   case 'next':if(selected<lessons.length-1)selected++;reset();render();break;
   case 'sound':prefs.sound=!prefs.sound;await savePrefs();b.textContent=prefs.sound?'♪ Sonido':'♪ Silencio';b.setAttribute('aria-pressed',String(prefs.sound));tone();break;
   case 'logout':if(online.hasRoom())await online.action('leave');await api('logout',{});session={user:null};view='home';selected=0;reset();render();break;
   case 'calibrate':if(calibrating)await savePrefs();calibrating=!calibrating;render();break;
   case 'clear-custom':prefs.custom={};await savePrefs();render();notify('Símbolos personalizados restablecidos.');break;
   case 'detect':
    if(!navigator.keyboard?.getLayoutMap){notify('Tu navegador no expone el mapa automático. Usa la calibración manual.');break;}
    try{const map=await navigator.keyboard.getLayoutMap();prefs.custom=Object.fromEntries([...map].filter(([c,v])=>codes.flat().includes(c)&&v.length<=8));await savePrefs();render();notify('Mapa leído desde el navegador.');}catch{notify('No se pudo leer el mapa. Usa el botón de personalizar tecla.');}break;
   case 'retry-save':saving=true;showResult();await saveAttempt(result.duration);break;
   case 'export-account':{
    const data=await api('account/export',{});
    const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=`teclea-${session.user.username}.json`;a.click();URL.revokeObjectURL(url);
    notify('Datos exportados.');break;
   }
   case 'delete-account':{
    const confirmName=prompt(`Para eliminar tu cuenta permanentemente, escribe tu nombre de usuario (${session.user.username}):`);
    if(!confirmName)break;
    if(online.hasRoom())await online.action('leave');
    await api('account/delete',{confirm:confirmName.trim().toLowerCase()});
    session={user:null};view='home';selected=0;reset();render();break;
   }
  }
 }catch(err){notify(err.message);}
}
document.addEventListener('click',act);
document.addEventListener('keydown',async e=>{
 if(!session.user)return;
 document.querySelectorAll(`[data-code="${e.code}"]`).forEach(x=>x.classList.add('pressed'));
 if(view==='keyboard'){
  if(!calibrating&&e.key==='Enter'&&document.activeElement?.tagName!=='INPUT'&&document.activeElement?.tagName!=='SELECT'){
   e.preventDefault();await confirmKeyboardSelection();return;
  }
  if(!calibrating)return;
  if(e.key==='Escape'){e.preventDefault();calibrating=false;try{await savePrefs();render();notify('Calibración guardada.');}catch(err){notify(err.message);}return;}
  if(e.ctrlKey||e.metaKey||['Shift','Alt','AltGraph','Control','Meta'].includes(e.key))return;
  if(codes.flat().includes(e.code)&&[...e.key].length===1){const k=activeLayer==='base'?e.code:activeLayer+':'+e.code;e.preventDefault();prefs.custom={...prefs.custom,[k]:e.key};document.querySelectorAll(`[data-code="${e.code}"]`).forEach(x=>x.textContent=e.key);$('#calibration-status').textContent=`Registrada (${activeLayer}): ${e.code} → ${e.key===' '?'espacio':e.key}. Pulsa Escape para guardar.`;}
  return;
 }
 if(view==='home'&&e.key==='Enter'&&document.activeElement?.tagName!=='BUTTON'){
  e.preventDefault();view='learn';reset();render();return;
 }
 if(view==='learn'){
  const input=$('#typing-input');
  if(!input)return;
  if(finished&&e.key==='Enter'){
   e.preventDefault();
   if(result?.passed&&selected<lessons.length-1)selected++;
   reset();render();return;
  }
  if(document.activeElement!==input&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
   input.focus({preventScroll:true});
  }
 }
});
document.addEventListener('keyup',e=>document.querySelectorAll(`[data-code="${e.code}"]`).forEach(x=>x.classList.remove('pressed')));
window.addEventListener('blur',()=>document.querySelectorAll('.pressed').forEach(x=>x.classList.remove('pressed')));
window.addEventListener('resize',()=>{if(view==='learn'&&!finished){const nextChar=lessons[selected]?.text[position];updateHandsOverlay(resolveExpectedStroke(nextChar,layout(),prefs.custom,composingDead));}});
async function boot(){try{[lessons]=[(await api('lessons')).lessons];await refresh();selected=Math.min(completed(),lessons.length-1);view=prefs.keyboardChosen?'home':'keyboard';render();}catch(err){$('#app').innerHTML=`<div class="boot-error"><h1>No pudimos abrir Teclea.io.</h1><p>${esc(err.message)}</p><p>Comprueba tu conexión y recarga la página.</p></div>`;}}
boot();
