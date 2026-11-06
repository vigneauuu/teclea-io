import {createOnline} from './online.js';
import {codes,layouts,brands,catalogModels,label,isDeadKey,finger,fingerNames,resolveExpectedStroke,physicalRows} from './keyboards.js';
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let lessons=[],session={user:null},view='home',selected=0,position=0,errors=0,started=0,finished=false,saving=false,result=null,calibrating=false,activeLayer='base',brand='ASUS',audio;
let generation=0,composingDead=false;
let typedChars=[];
let authMode='register';
const online=createOnline({api,esc,keyboard,notify,tone});
online.setRender(()=>{view='online';render();});
let prefs={layout:'latam',geometry:'iso',custom:{},sound:true};
try{prefs={...prefs,...JSON.parse(localStorage.getItem('teclea-preferences')||localStorage.getItem('teclario-preferences')||'{}')};}catch{}
const layout=()=>layouts.find(x=>x.id===prefs.layout)||layouts[0];
const geometry=()=>['ansi','iso'].includes(prefs.geometry)?prefs.geometry:layout().shape;
const keyboardChosen=()=>!!(prefs.tutorialDone||prefs.keyboardChosen);
function progress(){
 const map=new Map();
 for(const p of (session.progress||[]))map.set(Number(p.lesson),{...p,lesson:Number(p.lesson)});
 if(prefs.custom){
  for(const [k,v] of Object.entries(prefs.custom)){
   if(k.startsWith('p_')&&typeof v==='string'){
    const idx=Number(k.slice(2));
    const [passed,acc,wpm]=v.split(',').map(Number);
    const cur=map.get(idx);
    if(!cur||(passed&&!cur.passed)){
     map.set(idx,{lesson:idx,passed:passed?1:0,accuracy:acc||100,wpm:wpm||0,attempts:(cur?.attempts||0)+1});
    }
   }
  }
 }
 return [...map.values()].sort((a,b)=>a.lesson-b.lesson);
}
const completed=()=>progress().filter(x=>x.passed).length;
const unlocked=i=>i===0||!!progress().find(x=>x.lesson===i-1&&x.passed);
async function api(path,body){
 const response=await fetch('/api/'+path,{method:body?'POST':'GET',credentials:'same-origin',headers:body?{'Content-Type':'application/json','X-CSRF-Token':session.csrf||''}:{},body:body?JSON.stringify(body):undefined}).catch(()=>{throw new Error('No se pudo conectar. Revisa tu conexión y vuelve a intentar.');});
 const data=await response.json();if(!response.ok)throw new Error(data.error||'No se pudo conectar.');return data;
}
async function refresh(){session=await api('session');if(session.user)prefs={layout:'latam',geometry:'iso',custom:{},sound:true,...session.preferences};}
async function savePrefs(){
 localStorage.setItem('teclea-preferences',JSON.stringify(prefs));
 if(session.user){
  const cleanPayload={
   layout:prefs.layout,
   geometry:geometry(),
   sound:!!prefs.sound,
   tutorialDone:!!(prefs.tutorialDone||prefs.keyboardChosen),
   custom:prefs.custom||{}
  };
  await api('preferences',cleanPayload);
 }
}
function notify(message){const n=$('#notice');if(n){n.textContent=message;n.hidden=false;}}
function reset(){
 generation++;position=0;errors=0;started=0;finished=false;saving=false;result=null;composingDead=false;
 typedChars=[];
}
function miniKeyboard(l,shapeOverride){
 const shape=shapeOverride||l.shape;
 return `<div class="mini-keyboard ${shape}" aria-hidden="true">${physicalRows({...l,shape}).slice(1,4).map(row=>`<div>${row.map(c=>`<i class="${c.startsWith('Key')?'':'mini-utility'} ${['KeyF','KeyJ'].includes(c)?'mini-anchor':''}">${esc(c==='ISOEnterTop'?'↵':c==='ShiftLeft'||c==='ShiftRight'?'⇧':c==='Enter'?'↵':c==='CapsLock'?'⇪':c==='Tab'?'⇥':label(c,l))}</i>`).join('')}</div>`).join('')}</div>`;
}
let handsSvgDoc=null;
async function fetchHandsSvg(){
 if(handsSvgDoc)return handsSvgDoc;
 try{
  const res=await fetch('/hands.svg');
  if(!res.ok)return null;
  const text=await res.text();
  const doc=new DOMParser().parseFromString(text,'image/svg+xml');
  handsSvgDoc=doc.querySelector('#hand-both');
  return handsSvgDoc;
 }catch{return null;}
}
const CODE_TO_HAND={
 KeyA:'hand-a',KeyB:'hand-b',KeyC:'hand-c',KeyD:'hand-d',KeyE:'hand-e',
 KeyF:'hand-f',KeyG:'hand-g',KeyH:'hand-h',KeyI:'hand-i',KeyJ:'hand-j',
 KeyK:'hand-k',KeyL:'hand-l',KeyM:'hand-m',KeyN:'hand-n',KeyO:'hand-o',
 KeyP:'hand-p',KeyQ:'hand-q',KeyR:'hand-r',KeyS:'hand-s',KeyT:'hand-t',
 KeyU:'hand-u',KeyV:'hand-v',KeyW:'hand-w',KeyX:'hand-x',KeyY:'hand-y',
 KeyZ:'hand-z',
 Digit1:'hand-1',Digit2:'hand-2',Digit3:'hand-3',Digit4:'hand-4',Digit5:'hand-5',
 Digit6:'hand-6',Digit7:'hand-7',Digit8:'hand-8',Digit9:'hand-9',Digit0:'hand-0',
 Minus:'hand-minus',Equal:'hand-equal',Backquote:'hand-tilda',
 BracketLeft:'hand-left-center-bracket',BracketRight:'hand-right-center-bracket',
 Backslash:'hand-backslash',IntlBackslash:'hand-backslash',
 Semicolon:'hand-semicolon',Quote:'hand-single-quote',
 Comma:'hand-comma',Period:'hand-dot',Slash:'hand-slash',
 Space:'hand-space',Enter:'hand-enter',Tab:'hand-tab',Backspace:'hand-equal',
 ShiftLeft:'hand-shift-left',ShiftRight:'hand-shift-right',
 AltLeft:'hand-alt-left',AltRight:'hand-alt-right'
};
const LEFT_HAND_CODES=new Set([
 'KeyQ','KeyW','KeyE','KeyR','KeyT','KeyA','KeyS','KeyD','KeyF','KeyG',
 'KeyZ','KeyX','KeyC','KeyV','KeyB','Digit1','Digit2','Digit3','Digit4','Digit5',
 'Backquote','Tab','CapsLock','ShiftLeft','AltLeft'
]);
function handsOverlaySvg(){
 return '<div id="hands-wrapper" class="hands-overlay" aria-hidden="true"></div>';
}
function keyboard(showLayer=activeLayer,withOverlay=false){
 return `<div class="keyboard-scroll"><div class="keyboard-stage"><div class="keyboard ${geometry()}" aria-label="Teclado visual: ${esc(layout().name)} (${showLayer})">${physicalRows({...layout(),shape:geometry()}).map(row=>`<div class="key-row">${row.map(c=>{const txt=c==='ISOEnterTop'?'↵':label(c,layout(),prefs.custom,showLayer);const dead=isDeadKey(c,layout());return `<div aria-hidden="true" data-code="${c==='ISOEnterTop'?'Enter':c}" class="key finger-${finger(c)} ${c==='Space'?'space':''} ${!c.startsWith('Key')&&!c.startsWith('Digit')?'utility':''} ${c==='ISOEnterTop'?'iso-enter-top':''} ${['KeyF','KeyJ'].includes(c)?'anchor':''} ${dead?'dead-key':''}" title="${dead?'Tecla muerta (acento/diacrítico)':''}">${esc(txt)}</div>`;}).join('')}</div>`).join('')}</div>${withOverlay?handsOverlaySvg():''}</div></div>`;
}
function updateHandsOverlay(stroke){
 const container=document.getElementById('hands-wrapper');
 const board=document.querySelector('.keyboard-stage .keyboard');
 if(!container||!board)return;
 let svg=container.querySelector('#hand-both');
 if(!svg){
  if(!handsSvgDoc){
   fetchHandsSvg().then(()=>updateHandsOverlay(stroke));
   return;
  }
  container.innerHTML='';
  svg=handsSvgDoc.cloneNode(true);
  container.appendChild(svg);
 }
 const boardRect=board.getBoundingClientRect();
 if(!boardRect.width||!boardRect.height)return;
 const svgScale=900/boardRect.width;
 function keyCenter(code){
  const el=board.querySelector(`[data-code="${code}"]`);
  if(!el)return null;
  const r=el.getBoundingClientRect();
  return{
   cx:(r.left+r.width/2-boardRect.left)*svgScale,
   cy:(r.top+r.height/2-boardRect.top)*svgScale
  };
 }
 const sx=1.68,sy=1.50;
 const fCenter=keyCenter('KeyF')||{cx:275,cy:128};
 const jCenter=keyCenter('KeyJ')||{cx:439,cy:128};
 let leftPose='hand-neutral-left';
 let rightPose='hand-neutral-right';
 let leftTx=fCenter.cx-263*sx,leftTy=fCenter.cy-168*sy;
 let rightTx=jCenter.cx-354*sx,rightTy=jCenter.cy-168*sy;
 let mainDot=null,modDot=null;
 if(stroke&&stroke.code){
  const code=stroke.code==='ISOEnterTop'?'Enter':stroke.code;
  const handId=CODE_TO_HAND[code];
  const kc=keyCenter(code);
  if(handId&&kc){
   mainDot=kc;
   if(code==='Space'){
    rightPose='hand-space';
    const g=svg.querySelector(`#${rightPose}`);
    const tx=Number(g?.dataset.tipX||323.4),ty=Number(g?.dataset.tipY||218.2);
    mainDot={cx:kc.cx+35,cy:kc.cy};
    rightTx=mainDot.cx-tx*sx;
    rightTy=mainDot.cy-ty*sy;
   }else if(LEFT_HAND_CODES.has(code)){
    leftPose=handId;
    const g=svg.querySelector(`#${leftPose}`);
    const tx=Number(g?.dataset.tipX||265.6),ty=Number(g?.dataset.tipY||168.1);
    leftTx=kc.cx-tx*sx;
    leftTy=kc.cy-ty*sy;
    if(stroke.shiftKey){
     const sc=keyCenter(stroke.shiftKey);
     if(sc){
      rightPose='hand-shift-right';
      const sg=svg.querySelector(`#${rightPose}`);
      const stx=Number(sg?.dataset.tipX||495.7),sty=Number(sg?.dataset.tipY||191);
      rightTx=sc.cx-stx*sx;
      rightTy=sc.cy-sty*sy;
      modDot=sc;
     }
    }
   }else{
    rightPose=handId;
    const g=svg.querySelector(`#${rightPose}`);
    const tx=Number(g?.dataset.tipX||357.1),ty=Number(g?.dataset.tipY||159.1);
    rightTx=kc.cx-tx*sx;
    rightTy=kc.cy-ty*sy;
    if(stroke.shiftKey){
     const sc=keyCenter(stroke.shiftKey);
     if(sc){
      leftPose='hand-shift-left';
      const sg=svg.querySelector(`#${leftPose}`);
      const stx=Number(sg?.dataset.tipX||142.8),sty=Number(sg?.dataset.tipY||191.9);
      leftTx=sc.cx-stx*sx;
      leftTy=sc.cy-sty*sy;
      modDot=sc;
     }
    }
   }
  }
 }
 const dotEl=svg.querySelector('#finger-press-dot');
 if(dotEl){
  if(mainDot){
   dotEl.setAttribute('cx',mainDot.cx.toFixed(1));
   dotEl.setAttribute('cy',mainDot.cy.toFixed(1));
   dotEl.classList.add('dot-active');
  }else{
   dotEl.classList.remove('dot-active');
  }
 }
 const modDotEl=svg.querySelector('#finger-mod-dot');
 if(modDotEl){
  if(modDot){
   modDotEl.setAttribute('cx',modDot.cx.toFixed(1));
   modDotEl.setAttribute('cy',modDot.cy.toFixed(1));
   modDotEl.classList.add('dot-active');
  }else{
   modDotEl.classList.remove('dot-active');
  }
 }
 const groups=svg.querySelectorAll('g.hand-pose');
 for(let i=0;i<groups.length;i++){
  const g=groups[i];
  if(g.id===leftPose){
   g.setAttribute('transform',`translate(${leftTx.toFixed(1)},${leftTy.toFixed(1)}) scale(${sx},${sy})`);
   g.classList.add('pose-active');
  }else if(g.id===rightPose){
   g.setAttribute('transform',`translate(${rightTx.toFixed(1)},${rightTy.toFixed(1)}) scale(${sx},${sy})`);
   g.classList.add('pose-active');
  }else{
   g.classList.remove('pose-active');
  }
 }
}
const popularPresets=[
 {id:'latam-iso',layout:'latam',geometry:'iso',title:'Español Latinoamericano · ISO (Notebook estándar)',subtitle:'Con tecla Ñ, @ en la Q, tilde junto a P y Enter alto de 2 filas (ASUS VivoBook, Lenovo, HP, Acer en Latam)'},
 {id:'latam-ansi',layout:'latam',geometry:'ansi',title:'Español Latinoamericano · ANSI (Enter horizontal)',subtitle:'Con tecla Ñ, @ en la Q y tecla Enter ancha de 1 sola fila'},
 {id:'es-iso',layout:'es',geometry:'iso',title:'Español de España · ISO',subtitle:'Con tecla Ñ, Ç, @ en el 2 y Enter alto de 2 filas'},
 {id:'us-ansi',layout:'us',geometry:'ansi',title:'Inglés US · ANSI (Internacional)',subtitle:'Sin tecla Ñ física impresa, Enter horizontal ancho'}
];
function keyboardPage(){
 return `<div class="page-heading"><div><p class="eyebrow">PASO 1 DE MECANOGRAFÍA · SELECCIONA TU TECLADO FÍSICO</p><h1>Elige tu teclado<span class="dot">.</span></h1><p>Haz clic en el esquema que coincide con tu teclado físico y presiona <b>Enter ↵</b> para comenzar el curso.</p></div><button class="button dark btn-lg" data-action="confirm-keyboard">Empezar Mecanografía (Enter ↵) ↗</button></div>
 <section class="card catalog"><div class="section-top"><h2>1. Elige la forma e idioma de tu teclado</h2><span class="tag">SELECCIÓN GRÁFICA</span></div>
 <div class="preset-grid">${popularPresets.map(p=>{const l=layouts.find(x=>x.id===p.layout)||layouts[0];const isSel=prefs.layout===p.layout&&geometry()===p.geometry;return `<button class="layout-card preset-card ${isSel?'selected':''}" data-preset-layout="${p.layout}" data-preset-geo="${p.geometry}" aria-pressed="${isSel}">${miniKeyboard(l,p.geometry)}<b>${esc(p.title)}</b><small>${esc(p.subtitle)}</small><span class="selection-mark">${isSel?'✓ Seleccionado':'Elegir'}</span></button>`;}).join('')}</div>
 <details id="more-layouts"><summary>Buscar por marca de notebook (ASUS, Lenovo, HP, Apple…) o ver otros idiomas <span>↓</span></summary><div class="catalog-details"><label for="brand">Marca de tu notebook</label><select id="brand">${brands.map(x=>`<option ${x===brand?'selected':''}>${x}</option>`).join('')}</select><div id="model-hint">${modelHint()}</div><label for="layout-search">Otras distribuciones (Alemán, Francés, Portugués, Dvorak, Colemak…)</label><input id="layout-search" type="search" placeholder="Buscar distribución…"><div class="layout-grid" id="all-layouts">${layouts.map(l=>layoutCard(l)).join('')}</div></div></details></section>
 <section class="card calibration"><div class="section-top"><div><span class="eyebrow">2. VISTA PREVIA EN TIEMPO REAL Y CALIBRACIÓN</span><h2>Comprueba que es idéntico al tuyo</h2></div><div class="layer-tabs" role="group" aria-label="Capa del teclado">${[['base','Capa normal'],['shift','⇧ Shift'],['altgr','AltGr / ⌥']].map(([id,name])=>`<button type="button" class="button ${activeLayer===id?'dark':''}" data-layer="${id}">${name}</button>`).join('')}</div></div>
 <div class="geometry-picker"><label for="geometry">Forma física de la tecla Enter:</label><select id="geometry"><option value="iso" ${geometry()==='iso'?'selected':''}>ISO · Enter alto y tecla &lt; &gt; junto a Shift izquierdo</option><option value="ansi" ${geometry()==='ansi'?'selected':''}>ANSI · Enter horizontal de una fila</option></select></div>
 ${keyboard()}
 <div class="calibration-actions"><button class="button dark btn-lg" data-action="confirm-keyboard">✓ Este es mi teclado · Empezar Mecanografía (Enter ↵)</button><button class="button" data-action="calibrate">${calibrating?'Terminar calibración (Esc)':'Personalizar una tecla que no coincida'}</button><button class="button" data-action="detect">Detectar del navegador</button><button class="text-button" data-action="clear-custom">Restablecer</button></div>
 <p class="microcopy" id="calibration-status" aria-live="polite">${calibrating?`Calibración activa (${activeLayer}): pulsa en tu teclado físico la tecla que quieras corregir. Pulsa Escape al terminar.`:'Pulsa cualquier tecla física para ver cómo se ilumina, o presiona Enter para ir directo a Mecanografía.'}</p></section>`;
}
function modelHint(){
 const m=catalogModels.find(x=>x.brand===brand);
 if(!m)return `<div class="model-note"><b>¿No sabes el modelo exacto? No hace falta.</b><p>Compara la tecla Enter (alta ISO vs horizontal ANSI) y fíjate si tienes la Ñ. Si una tecla de símbolo cambia, usa el botón «Personalizar una tecla» abajo.</p></div>`;
 return `<div class="model-note"><b>Ficha de referencia · ${esc(m.family)}</b><p><b>Formato:</b> ${esc(m.form)} · <b>Estado:</b> ${esc(m.verification)}</p><p>${esc(m.notes)}</p><div class="model-chips"><span>Geometrías: ${m.geometries.map(g=>g.toUpperCase()).join(' / ')}</span><span>Mapas: ${m.layouts.map(id=>layouts.find(l=>l.id===id)?.name||id).join(', ')}</span></div></div>`;
}
function layoutCard(l){return `<button class="layout-card ${layout().id===l.id?'selected':''}" data-layout="${l.id}" aria-pressed="${layout().id===l.id}">${miniKeyboard(l)}<b>${esc(l.name)}</b><small>${esc(l.tag)}</small><span class="selection-mark">${layout().id===l.id?'✓':'○'}</span></button>`;}
function homePage(){
 return `<div class="split-home">
  <button class="split-choice choice-typing" data-action="enter-typing">
   <span class="split-tag">CURSO DE PRINCIPIO A FIN · ${completed()}/${lessons.length} CLASES</span>
   <span class="split-icon">⌘</span>
   <h2>Mecanografía</h2>
   <p>Elige tu teclado y aprende paso a paso con manos superpuestas hasta escribir párrafos completos con tildes, comas, puntos y números sin usar el mouse.</p>
   <span class="split-cta">Entrar a Mecanografía (Enter ↵) ↗</span>
  </button>
  <button class="split-choice choice-play" data-view="online">
   <span class="split-tag">MULTIJUGADOR EN TIEMPO REAL · 1V1</span>
   <span class="split-icon">↗↙</span>
   <h2>Jugar</h2>
   <p>Crea una sala o únete con un código de invitación para competir tecla a tecla contra otra persona.</p>
   <span class="split-cta">Entrar a Jugar ↗</span>
  </button>
 </div>`;
}
function levelGraphHtml(){
 const l=lessons[selected];
 const pct=lessons.length?Math.round(100*completed()/lessons.length):0;
 return `<div class="level-graph" aria-label="Progreso del curso">
  <div class="level-graph-top">
   <span class="level-graph-title"><b>Nivel ${selected+1} de ${lessons.length}</b> · ${esc(l.unit||'Curso de mecanografía')}</span>
   <span class="level-graph-pct">${completed()}/${lessons.length} completados (${pct}%)</span>
  </div>
  <div class="level-track" role="navigation" aria-label="Niveles del curso">
   ${lessons.map((x,i)=>{
    const done=!!progress().find(p=>p.lesson===i&&p.passed);
    const isCur=i===selected;
    const can=unlocked(i);
    return `<button type="button" class="level-node ${done?'done':''} ${isCur?'current':''}" data-jump-lesson="${i}" ${can?'':'disabled'} title="Nivel ${i+1}: ${esc(x.title)}">${i+1}</button>`;
   }).join('')}
  </div>
 </div>`;
}
function learn(){
 const l=lessons[selected];
 return `<div class="learn-container">
  ${levelGraphHtml()}
  <section class="practice card">
   <div class="section-top">
    <div>
     <span class="eyebrow">${esc(l.unit||'CURSO DE MECANOGRAFÍA')} · CLASE ${String(selected+1).padStart(2,'0')} DE ${lessons.length}</span>
     <h2>${esc(l.title)}</h2>
    </div>
    <div class="practice-controls">
     <select id="lesson-jumper" class="lesson-select" aria-label="Cambiar de clase">
      ${lessons.map((x,i)=>{const done=progress().find(p=>p.lesson===i&&p.passed);return `<option value="${i}" ${i===selected?'selected':''} ${unlocked(i)?'':'disabled'}>${done?'✓ ':unlocked(i)?'':'🔒 '}Clase ${i+1}: ${esc(x.title)}</option>`;}).join('')}
     </select>
     <button class="layout-pill" data-view="keyboard">▦ ${esc(layout().name)} (${geometry().toUpperCase()})</button>
     <button class="text-button" data-action="sound" aria-pressed="${prefs.sound}">${prefs.sound?'♪ Sonido':'♪ Silencio'}</button>
     <button class="text-button" data-action="restart">↻ Reiniciar (Tab)</button>
    </div>
   </div>
   <p class="instruction">${esc(l.instruction)}</p>
   <div class="metrics">
    <div><strong id="wpm">0</strong><span>palabras / min</span></div>
    <div><strong id="accuracy">100<span>%</span></strong><span>precisión</span></div>
    <div><strong>${l.target}<span>%</span></strong><span>meta</span></div>
    <div class="finger-badge"><span class="eyebrow">MOVIMIENTO DE MANOS</span><strong id="finger-hint">Índices en F y J</strong></div>
    <span id="practice-status" class="status">Escribe directo · sin usar el mouse</span>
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
 </div>`;
}
function progressPage(){
 const p=progress();
 return `<div class="page-heading"><div><p class="eyebrow">ESTADÍSTICAS Y CUENTA</p><h1>Tu progreso<span class="dot">.</span></h1></div><button class="button" data-view="learn">← Volver a Mecanografía</button></div><div class="stat-grid"><div class="card"><span>Clases superadas</span><strong>${completed()}<small> / ${lessons.length}</small></strong></div><div class="card"><span>Mejor velocidad</span><strong>${Math.max(0,...p.map(x=>x.wpm))}<small> ppm</small></strong></div><div class="card"><span>Intentos</span><strong>${p.reduce((a,x)=>a+x.attempts,0)}</strong></div></div><section class="card progress-list"><h2>Historial por clase</h2>${p.length?`<div class="table-scroll"><table><thead><tr><th>Clase</th><th>Mejor precisión</th><th>Mejor velocidad</th><th>Estado</th></tr></thead><tbody>${p.map(x=>`<tr><td>${esc(lessons[x.lesson]?.title||('Clase '+(x.lesson+1)))}</td><td>${x.accuracy}%</td><td>${x.wpm} ppm</td><td>${x.passed?'✓ Completada':'En práctica'}</td></tr>`).join('')}</tbody></table></div>`:`<div class="empty"><span>✳</span><h3>Aún no has completado tu primera clase.</h3><button class="button dark" data-view="learn">Ir a Mecanografía ↗</button></div>`}</section>${session.user?`<section class="card progress-list"><div class="section-top"><h2>Datos de tu cuenta</h2><span class="tag">${esc(session.user.username)}</span></div><div class="calibration-actions"><button class="button" data-action="export-account">Exportar mis datos (JSON)</button><button class="text-button" data-action="delete-account">Eliminar mi cuenta</button></div></section>`:''}`;
}
function renderGate(){
 const register=authMode==='register';
 $('#app').innerHTML=`<div class="auth-shell"><section class="auth-story"><a class="logo" href="#" aria-label="Teclea.io"><span>t<span class="logo-dot">.</span></span>teclea<span class="logo-suffix">.io</span></a><div><p class="eyebrow">ESCUELA INTERACTIVA DE MECANOGRAFÍA</p><h1>Encuentra <br>tu ritmo<span class="dot">.</span></h1><p>Aprende de principio a fin con guía visual de manos sobre tu propio teclado, o compite en vivo.</p><div class="auth-key-art" aria-hidden="true"><span>a</span><span>s</span><span>d</span><span>f</span><span>j</span><span>k</span><span>l</span><span>ñ</span></div></div><small>Sin usar el mouse. Directo, visual y a tu ritmo.</small></section><section class="auth-panel"><div id="notice" class="notice" role="status" hidden></div><div class="auth-tabs" role="tablist"><button type="button" class="auth-tab ${register?'active':''}" data-auth="register">Crear cuenta</button><button type="button" class="auth-tab ${!register?'active':''}" data-auth="login">Iniciar sesión</button></div><h2>${register?'Crea tu cuenta única.':'Inicia sesión.'}</h2><p>${register?'Elige un nombre que no esté ocupado y una contraseña para guardar tu avance.':'Ingresa con tu usuario y contraseña.'}</p><form id="gate-form"><label for="username">Nombre de usuario</label><input id="username" name="username" autocomplete="username" pattern="[a-zA-Z0-9_]{3,24}" minlength="3" maxlength="24" required placeholder="ej: MatiMolloXD"><small>3–24 letras sin acentos, números o guion bajo (_).</small><label for="password">Contraseña</label><input id="password" name="password" type="password" autocomplete="${register?'new-password':'current-password'}" minlength="10" maxlength="128" required placeholder="Mínimo 10 caracteres"><p id="auth-error" role="alert"></p><button class="button dark btn-xl" type="submit">${register?'Crear mi cuenta':'Entrar a mi cuenta'} ↗</button></form></section></div>`;
 $('#username')?.focus();
 $('#gate-form').addEventListener('submit',async e=>{
  e.preventDefault();const b=e.target.querySelector('[type=submit]');b.disabled=true;$('#auth-error').textContent='';
  try{
   const enteredName=$('#username').value.trim();
   await api(register?'register':'login',{username:enteredName,password:$('#password').value});
   await refresh();
   selected=Math.min(completed(),lessons.length-1);
   view='home';
   reset();render();
  }catch(err){$('#auth-error').textContent=err.message;b.disabled=false;}
 });
}
function render(){
 online.stop();
 if(!session.user){renderGate();return;}
 if(view==='home'){
  $('#app').innerHTML=`<div class="minimal-shell"><header class="mini-header"><a class="logo logo-sm" href="#" aria-label="Teclea.io"><span>t<span class="logo-dot">.</span></span>teclea<span class="logo-suffix">.io</span></a><div class="mini-user"><span>${esc(session.user.username)}</span><button class="mini-link" data-action="logout">Salir</button></div></header><div id="notice" class="notice" role="status" hidden></div>${homePage()}</div>`;
  return;
 }
 $('#app').innerHTML=`<div class="minimal-shell"><header class="mini-header"><a class="logo logo-sm" href="#" aria-label="Volver al inicio"><span>t<span class="logo-dot">.</span></span>teclea<span class="logo-suffix">.io</span></a><div class="mini-nav"><button class="mini-link ${view==='learn'?'active':''}" data-action="enter-typing">Mecanografía</button><button class="mini-link ${view==='online'?'active':''}" data-view="online">Jugar</button><button class="mini-link ${view==='keyboard'?'active':''}" data-view="keyboard">Teclado (${geometry().toUpperCase()})</button><button class="mini-link ${view==='progress'?'active':''}" data-view="progress">${completed()}/${lessons.length} clases</button></div><div class="mini-user"><span>${esc(session.user.username)}</span><button class="mini-link" data-action="logout">Salir</button></div></header><main class="full-main"><div class="page"><div id="notice" class="notice" role="status" hidden></div>${view==='learn'?learn():view==='online'?online.render():view==='keyboard'?keyboardPage():progressPage()}</div></main></div>`;
 if(view==='learn'){drawTarget();bindPractice();}
 if(view==='online')online.mount();
 $('#lesson-jumper')?.addEventListener('change',e=>{selected=Number(e.target.value);reset();render();});
 $('#brand')?.addEventListener('change',e=>{brand=e.target.value;$('#model-hint').innerHTML=modelHint();});
 $('#geometry')?.addEventListener('change',async e=>{prefs.geometry=e.target.value;try{await savePrefs();render();notify('Forma física actualizada.');}catch(err){notify(err.message);}});
 $('#layout-search')?.addEventListener('input',e=>{const q=e.target.value.toLowerCase();$('#all-layouts').innerHTML=layouts.filter(l=>(l.name+' '+l.tag).toLowerCase().includes(q)).map(layoutCard).join('');});
}
function drawTarget(){
 const text=lessons[selected].text;
 $('#target').innerHTML=[...text].map((c,i)=>{
  if(i<position){
   const typed=typedChars[i];
   const ok=typed===c;
   const shown=ok?c:(typed===' '?'␣':typed);
   return `<span class="${ok?'typed':'wrong'}">${shown===' '?'&nbsp;':esc(shown)}</span>`;
  }
  const disp=c===' '?'&nbsp;':esc(c);
  return `<span class="${i===position?'cursor':''}">${disp}</span>`;
 }).join('');
 $('#lesson-progress').value=position;
 const accuracy=position+errors?Math.round(100*position/(position+errors)):100;
 $('#accuracy').innerHTML=`${accuracy}<span>%</span>`;
 $('#wpm').textContent=started?Math.round(position/5/(Math.max(1,(performance.now()-started)/1000)/60)):0;
 document.querySelectorAll('.key.next, .key.mod-next').forEach(el=>{el.classList.remove('next','mod-next');});
 const hintEl=$('#finger-hint');
 if(!finished){
  const nextChar=text[Math.min(position,text.length-1)];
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
function stepBack(){
 composingDead=false;
 if(typedChars.length>0){
  typedChars.pop();
  position=typedChars.length;
  const hasWrong=typedChars.some((ch,idx)=>ch!==lessons[selected].text[idx]);
  $('#typing-zone')?.classList.toggle('mistake',hasWrong);
  drawTarget();
 }
}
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
  if(!finished&&position===lessons[selected].text.length&&e.key==='Enter'){
   e.preventDefault();
   finish();
   return;
  }
  if(e.key==='Dead'){composingDead=true;drawTarget();return;}
  if(e.key==='Backspace'||e.key==='ArrowLeft'){
   e.preventDefault();
   stepBack();
  }
 });
 input.addEventListener('input',e=>{if(e.isComposing)return;composingDead=false;consume(input.value);input.value='';});
}
function consume(value){
 if(finished||!value)return;
 if(!started)started=performance.now();
 const text=lessons[selected].text;
 for(const c of value.normalize('NFC')){
  if(position>=text.length)break;
  const correct=c===text[position];
  typedChars[position]=c;
  position=typedChars.length;
  if(!correct)errors++;
  tone(!correct);
  $('#typing-zone')?.classList.toggle('mistake',!correct);
 }
 const wrongCount=typedChars.reduce((acc,ch,idx)=>acc+(ch!==text[idx]?1:0),0);
 $('#practice-status').textContent=wrongCount>0?`${wrongCount} en rojo · corrige con ← o ⌫`:'En marcha · mira la pantalla';
 drawTarget();
 if(position===text.length&&wrongCount===0)finish();
}
async function finish(){
 finished=true;$('#practice-status').textContent='Completada · Pulsa Enter ↵';
 const duration=Math.max(1,(performance.now()-started)/1000);
 result={accuracy:Math.round(1000*position/(position+errors))/10,wpm:Math.round(position/5/(duration/60)*10)/10};result.passed=result.accuracy>=lessons[selected].target;
 showResult();if(session.user){saving=true;showResult();await saveAttempt(duration);}else showResult();
}
async function saveAttempt(duration){
 const ticket=generation;
 try{
  prefs.custom={...prefs.custom,[`p_${selected}`]:`${result.passed?1:0},${result.accuracy},${result.wpm}`};
  await savePrefs();
  try{await api('attempt',{lesson:selected,total:position,errors,duration});}catch{}
  await refresh();if(ticket!==generation)return;saving=false;result.saved=true;showResult();
 }catch(e){if(ticket!==generation)return;saving=false;result.saveError=e.message;result.duration=duration;showResult();}
}
function showResult(){
 const box=$('#result');if(!box)return;box.hidden=false;
 const nextActionText=result.passed&&selected<lessons.length-1?'Pulsa <b>Enter ↵</b> para pasar a la siguiente clase':'Pulsa <b>Enter ↵</b> para repetir esta clase y superar el '+lessons[selected].target+'%';
 box.innerHTML=`<div class="result-banner"><div><b>${saving?'Guardando tu avance…':result.passed?'¡Clase aprobada! Excelente trabajo.':'Casi lo tienes. Necesitas '+lessons[selected].target+'% de precisión.'}</b><p>${result.accuracy}% de precisión · ${result.wpm} palabras/min · ${nextActionText}.</p></div><div class="result-actions"><button class="button dark" data-action="${result.passed&&selected<lessons.length-1?'next':'restart'}">${result.passed&&selected<lessons.length-1?'Siguiente clase (Enter ↵) ↗':'Repetir clase (Enter ↵) ↻'}</button></div></div>`;
}
async function confirmKeyboardSelection(){
 prefs.tutorialDone=true;prefs.keyboardChosen=true;calibrating=false;
 await savePrefs();view='learn';reset();render();
}
async function act(e){
 const b=e.target.closest('button, a.logo');if(!b)return;
 if(b.dataset.online){await online.action(b.dataset.online);return;}
 if(b.dataset.auth&&!session.user){authMode=b.dataset.auth;renderGate();return;}
 try{
  if(b.matches('a.logo')){e.preventDefault();view='home';calibrating=false;reset();render();return;}
  if(b.dataset.jumpLesson!==undefined){
   const idx=Number(b.dataset.jumpLesson);
   if(unlocked(idx)){selected=idx;reset();render();}
   return;
  }
  if(b.dataset.view){if(calibrating)await savePrefs();view=b.dataset.view;calibrating=false;reset();render();return;}
  if(b.dataset.presetLayout){
   prefs.layout=b.dataset.presetLayout;prefs.geometry=b.dataset.presetGeo;calibrating=false;
   await savePrefs();render();notify('Teclado seleccionado. Presiona Enter ↵ o haz clic en «Empezar Mecanografía».');return;
  }
  if(b.dataset.layout){prefs.layout=b.dataset.layout;prefs.geometry=layout().shape;calibrating=false;await savePrefs();render();notify('Distribución cambiada. Comprueba los símbolos abajo.');return;}
  if(b.dataset.layer){activeLayer=b.dataset.layer;render();return;}
  switch(b.dataset.action){
   case 'enter-typing':view=keyboardChosen()?'learn':'keyboard';calibrating=false;reset();render();break;
   case 'confirm-keyboard':await confirmKeyboardSelection();break;
   case 'restart':reset();render();break;
   case 'next':if(selected<lessons.length-1)selected++;reset();render();break;
   case 'sound':prefs.sound=!prefs.sound;await savePrefs();b.textContent=prefs.sound?'♪ Sonido':'♪ Silencio';b.setAttribute('aria-pressed',String(prefs.sound));tone();break;
   case 'logout':if(online.hasRoom())await online.action('leave');await api('logout',{});session={user:null};view='home';selected=0;reset();render();break;
   case 'calibrate':if(calibrating)await savePrefs();calibrating=!calibrating;render();break;
   case 'clear-custom':prefs.custom=Object.fromEntries(Object.entries(prefs.custom||{}).filter(([k])=>k.startsWith('p_')));await savePrefs();render();notify('Símbolos personalizados restablecidos.');break;
   case 'detect':
    if(!navigator.keyboard?.getLayoutMap){notify('Tu navegador no expone el mapa automático. Usa la calibración manual.');break;}
    try{const map=await navigator.keyboard.getLayoutMap();prefs.custom={...prefs.custom,...Object.fromEntries([...map].filter(([c,v])=>codes.flat().includes(c)&&v.length<=8))};await savePrefs();render();notify('Mapa leído desde el navegador.');}catch{notify('No se pudo leer el mapa. Usa el botón de personalizar tecla.');}break;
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
  e.preventDefault();view=keyboardChosen()?'learn':'keyboard';reset();render();return;
 }
 if(view==='learn'){
  const input=$('#typing-input');
  if(!input)return;
  if(finished&&e.key==='Enter'){
   e.preventDefault();
   if(result?.passed&&selected<lessons.length-1)selected++;
   reset();render();return;
  }
  if(!finished&&(e.key==='ArrowLeft'||e.key==='Backspace')&&document.activeElement!==input){
   e.preventDefault();
   stepBack();
   input.focus({preventScroll:true});
   return;
  }
  if(document.activeElement!==input&&document.activeElement?.tagName!=='SELECT'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
   input.focus({preventScroll:true});
  }
 }
});
document.addEventListener('keyup',e=>document.querySelectorAll(`[data-code="${e.code}"]`).forEach(x=>x.classList.remove('pressed')));
window.addEventListener('blur',()=>document.querySelectorAll('.pressed').forEach(x=>x.classList.remove('pressed')));
window.addEventListener('resize',()=>{if(view==='learn'&&!finished){const nextChar=lessons[selected]?.text[position];updateHandsOverlay(resolveExpectedStroke(nextChar,layout(),prefs.custom,composingDead));}});
async function boot(){fetchHandsSvg();try{[lessons]=[(await api('lessons')).lessons];await refresh();selected=Math.min(completed(),lessons.length-1);view='home';render();}catch(err){$('#app').innerHTML=`<div class="boot-error"><h1>No pudimos abrir Teclea.io.</h1><p>${esc(err.message)}</p><p>Comprueba tu conexión y recarga la página.</p></div>`;}}
boot();
