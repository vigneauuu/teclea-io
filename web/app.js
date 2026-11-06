import {createOnline} from './online.js';
import {codes,layouts,brands,catalogModels,label,isDeadKey,finger,physicalRows} from './keyboards.js';
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let lessons=[],session={user:null},view='home',selected=0,position=0,errors=0,started=0,finished=false,saving=false,result=null,calibrating=false,activeLayer='base',brand='ASUS',audio;
let generation=0;
let tutorialStep=0,authMode='register';
const online=createOnline({api,esc,keyboard,notify,tone});
online.setRender(()=>{view='online';render();});
let prefs={layout:'latam',custom:{},sound:true};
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
async function refresh(){session=await api('session');if(session.user)prefs={layout:'latam',custom:{},sound:true,...session.preferences};}
async function savePrefs(){
 localStorage.setItem('teclea-preferences',JSON.stringify(prefs));
 if(session.user)await api('preferences',prefs);
}
function notify(message){$('#notice').textContent=message;$('#notice').hidden=false;}
function reset(){generation++;position=0;errors=0;started=0;finished=false;saving=false;result=null;}
function miniKeyboard(l){return `<div class="mini-keyboard" aria-hidden="true">${physicalRows(l).slice(1,4).map(row=>`<div>${row.map(c=>`<i class="${c.startsWith('Key')?'':'mini-utility'}">${esc(c==='ISOEnterTop'?'↵':c==='ShiftLeft'||c==='ShiftRight'?'⇧':c==='Enter'?'↵':c==='CapsLock'?'⇪':c==='Tab'?'⇥':label(c,l))}</i>`).join('')}</div>`).join('')}</div>`;}
function keyboard(showLayer=activeLayer){return `<div class="keyboard-scroll"><div class="keyboard ${geometry()}" aria-label="Teclado visual: ${esc(layout().name)} (${showLayer})">${physicalRows({...layout(),shape:geometry()}).map(row=>`<div class="key-row">${row.map(c=>{const txt=c==='ISOEnterTop'?'↵':label(c,layout(),prefs.custom,showLayer);const dead=isDeadKey(c,layout());return `<div aria-hidden="true" data-code="${c==='ISOEnterTop'?'Enter':c}" class="key finger-${finger(c)} ${c==='Space'?'space':''} ${!c.startsWith('Key')&&!c.startsWith('Digit')?'utility':''} ${c==='ISOEnterTop'?'iso-enter-top':''} ${['KeyF','KeyJ'].includes(c)?'anchor':''} ${dead?'dead-key':''}" title="${dead?'Tecla muerta (acento/diacrítico)':''}">${esc(txt)}</div>`;}).join('')}</div>`).join('')}</div></div>`;}
function hands(){return `<div class="hands" aria-label="Guía de dedos por color"><div class="hand left">${[0,1,2,3,4].map((n,i)=>`<span class="finger-${n} digit digit-${i}"></span>`).join('')}</div><span class="hands-caption">Índices en <b>${esc(label('KeyF',layout(),prefs.custom)).toUpperCase()}</b> y <b>${esc(label('KeyJ',layout(),prefs.custom)).toUpperCase()}</b><small>Hombros sueltos · muñecas relajadas</small></span><div class="hand right">${[4,5,6,7,8].map((n,i)=>`<span class="finger-${n} digit digit-${4-i}"></span>`).join('')}</div></div>`;}
function learn(){
 const l=lessons[selected];
 return `<div class="page-heading"><div><p class="eyebrow">UN POCO CADA DÍA, UN POCO MEJOR.</p><h1>Encuentra tu ritmo<span class="dot">.</span></h1><p>Aprende a escribir sin mirar. Una tecla a la vez.</p></div><div class="edition"><span>✳</span> Hecho para tus manos</div></div>
 <div class="workspace"><section class="practice card"><div class="section-top"><div><span class="eyebrow">LECCIÓN ${String(selected+1).padStart(2,'0')} / 10</span><h2>${esc(l.title)}</h2></div><button class="text-button" data-action="restart">↻ Reiniciar</button></div>
 <p class="instruction">${esc(l.instruction)}</p>${layout().id==='dvorak'||layout().id==='colemak'?'<p class="layout-note">Este curso inicial enseña QWERTY. El teclado visual admite este mapa; la adaptación del curso alternativo está pendiente.</p>':''}
 <div class="metrics"><div><strong id="wpm">0</strong><span>palabras / min</span></div><div><strong id="accuracy">100<span>%</span></strong><span>precisión</span></div><div><strong>${l.target}<span>%</span></strong><span>objetivo</span></div><span id="practice-status" class="status">A tu ritmo</span></div>
 <div class="typing-zone"><p class="target" id="target" aria-label="Texto de la lección: ${esc(l.text)}"></p><label class="sr-only" for="typing-input">Escribe el texto de la lección</label><textarea id="typing-input" rows="1" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Haz clic aquí y empieza a escribir…" aria-describedby="typing-help"></textarea><p id="typing-help" class="microcopy">Escribe el carácter resaltado. Si te equivocas, vuelve a intentarlo. Tab te permite salir.</p></div>
 <progress id="lesson-progress" value="0" max="${l.text.length}" aria-label="Avance de la lección"></progress><div id="result" class="result" aria-live="polite" hidden></div>
 <div class="keyboard-top"><button class="layout-pill" data-view="keyboard">▦ ${esc(layout().name)}${Object.keys(prefs.custom||{}).length?' · personalizado':''} ↗</button><button class="text-button" data-action="sound" aria-pressed="${prefs.sound}">${prefs.sound?'♪ Sonido suave':'♪ Sin sonido'}</button></div>${keyboard()}${hands()}</section>
 <aside class="path card"><div class="section-top"><h2>Tu recorrido</h2><span class="tag">INICIO</span></div><p class="muted">La precisión abre el siguiente paso.</p><ol>${lessons.map((x,i)=>{const done=progress().find(p=>p.lesson===i&&p.passed);return `<li><button data-lesson="${i}" ${unlocked(i)?'':'disabled'} class="lesson ${i===selected?'current':''}"><span class="lesson-number">${done?'✓':unlocked(i)?String(i+1).padStart(2,'0'):'⌁'}</span><span>${esc(x.title)}<small>${done?'Completada':unlocked(i)?'Lista para practicar':'Completa la anterior'}</small></span>${i===selected?'<b>↗</b>':''}</button></li>`;}).join('')}</ol><div class="path-footer"><span>🌱</span><p>La constancia gana.<br><b>Cinco minutos también cuentan.</b></p></div></aside></div>
 ${session.user?'':`<div class="account-banner"><div><b>Que tu avance se quede contigo.</b><p>Prueba la primera lección. Crea tu cuenta para guardar y seguir.</p></div><button class="button dark" data-auth="register">Crear mi cuenta ↗</button></div>`}`;
}
function keyboardPage(){return `<div class="page-heading"><div><p class="eyebrow">TU TECLADO, TU PUNTO DE PARTIDA.</p><h1>Un lugar para cada tecla<span class="dot">.</span></h1><p>Primero elige un mapa. Después comprueba que coincide con tu teclado.</p></div></div>
 <section class="card catalog"><div class="section-top"><h2>Los tres más comunes</h2><span class="tag">01 · DISTRIBUCIÓN</span></div><div class="layout-grid">${layouts.slice(0,3).map(l=>layoutCard(l)).join('')}</div><details id="more-layouts"><summary>No es mi teclado · buscar por notebook o ver más mapas <span>↓</span></summary><div class="catalog-details"><label for="brand">Marca de tu notebook</label><select id="brand">${brands.map(x=>`<option ${x===brand?'selected':''}>${x}</option>`).join('')}</select><div id="model-hint">${modelHint()}</div><label for="layout-search">Buscar distribución</label><input id="layout-search" type="search" placeholder="Español, alemán, Dvorak…"><div class="layout-grid" id="all-layouts">${layouts.map(l=>layoutCard(l)).join('')}</div></div></details><p class="microcopy">Mapas iniciales orientativos, no un catálogo completo. Los dibujos muestran teclas por capa, no fotos comerciales. La marca del notebook no determina por sí sola el idioma del teclado.</p></section>
 <section class="card calibration"><div class="section-top"><div><span class="eyebrow">02 · COMPRUEBA LAS TECLAS Y CAPAS</span><h2>¿Se parece al tuyo?</h2></div><span class="tag">${geometry().toUpperCase()} · ESQUEMA</span></div><div class="geometry-picker"><label for="geometry">Forma física (geometría)</label><select id="geometry"><option value="iso" ${geometry()==='iso'?'selected':''}>ISO · Enter alto y tecla junto a Shift</option><option value="ansi" ${geometry()==='ansi'?'selected':''}>ANSI · Enter horizontal</option></select><div class="layer-tabs" role="group" aria-label="Capa del teclado">${[['base','Capa base'],['shift','⇧ Shift'],['altgr','AltGr / ⌥']].map(([id,name])=>`<button type="button" class="button ${activeLayer===id?'dark':''}" data-layer="${id}">${name}</button>`).join('')}</div></div><p>Las teclas se iluminan por posición física. Las teclas con punto superior son <b>teclas muertas</b> (acentos). Si un símbolo no coincide en la capa seleccionada (${activeLayer==='base'?'normal':activeLayer==='shift'?'con Shift':'con AltGr'}), activa la calibración y púlsalo.</p>${keyboard()}<div class="calibration-actions"><button class="button dark" data-action="calibrate">${calibrating?'Terminar calibración (Esc)':'Calibrar capa actual'}</button><button class="button" data-action="detect">Leer mapa del navegador</button><button class="text-button" data-action="clear-custom">Restablecer personalización</button></div><p class="microcopy" id="calibration-status" aria-live="polite">${calibrating?`Calibración activa (${activeLayer}): pulsa una tecla para asignarle su símbolo en esta capa. Escape termina.`:'Puedes explorar y calibrar las capas Base, Shift y AltGr por separado.'}</p></section>`;}
function modelHint(){
 const m=catalogModels.find(x=>x.brand===brand);
 if(!m)return `<div class="model-note"><b>¿No sabes el modelo exacto? No hace falta para empezar.</b><p>El catálogo detallado de ${esc(brand)} sigue en ampliación. Fíjate en la forma de la tecla Enter (ISO alta vs ANSI horizontal) y en dónde está la Ñ o el símbolo @, y luego usa la calibración.</p></div>`;
 return `<div class="model-note"><b>Ficha de referencia · ${esc(m.family)}</b><p><b>Formato:</b> ${esc(m.form)} · <b>Estado:</b> ${esc(m.verification)}</p><p>${esc(m.notes)}</p><div class="model-chips"><span>Geometrías habituales: ${m.geometries.map(g=>g.toUpperCase()).join(' / ')}</span><span>Mapas frecuentes: ${m.layouts.map(id=>layouts.find(l=>l.id===id)?.name||id).join(', ')}</span></div></div>`;
}
function layoutCard(l){return `<button class="layout-card ${layout().id===l.id?'selected':''}" data-layout="${l.id}" aria-pressed="${layout().id===l.id}">${miniKeyboard(l)}<b>${esc(l.name)}</b><small>${esc(l.tag)}</small><span class="selection-mark">${layout().id===l.id?'✓':'○'}</span></button>`;}
function progressPage(){const p=progress();return `<div class="page-heading"><div><p class="eyebrow">CADA INTENTO CUENTA.</p><h1>Así vas creciendo<span class="dot">.</span></h1><p>Tu mejor comparación es contigo.</p></div></div><div class="stat-grid"><div class="card"><span>Lecciones completadas</span><strong>${completed()}<small> / 10</small></strong></div><div class="card"><span>Mejor velocidad</span><strong>${Math.max(0,...p.map(x=>x.wpm))}<small> ppm</small></strong></div><div class="card"><span>Intentos guardados</span><strong>${p.reduce((a,x)=>a+x.attempts,0)}</strong></div></div><section class="card progress-list"><h2>Tu recorrido, a tu manera</h2>${p.length?`<div class="table-scroll"><table><thead><tr><th>Lección</th><th>Mejor precisión</th><th>Mejor velocidad</th><th>Intentos</th><th>Estado</th></tr></thead><tbody>${p.map(x=>`<tr><td>${esc(lessons[x.lesson].title)}</td><td>${x.accuracy}%</td><td>${x.wpm} ppm</td><td>${x.attempts}</td><td>${x.passed?'✓ Completada':'En práctica'}</td></tr>`).join('')}</tbody></table></div>`:`<div class="empty"><span>✳</span><h3>Tu primera palabra empieza aquí.</h3><p>${session.user?'Completa una lección y verás aquí tus resultados.':'Crea una cuenta para que tus resultados se guarden entre sesiones.'}</p><button class="button dark" ${session.user?'data-view="learn"':'data-auth="register"'}>${session.user?'Ir a practicar':'Crear mi cuenta'} ↗</button></div>`}<p class="microcopy">Una palabra equivale a 5 caracteres. Precisión = caracteres correctos / pulsaciones evaluadas. Son estadísticas de práctica declaradas por el navegador.</p></section>${session.user?`<section class="card progress-list"><div class="section-top"><h2>Datos de tu cuenta</h2><span class="tag">${esc(session.user.username)}</span></div><p class="microcopy">Puedes descargar una copia en JSON con tus preferencias y progreso, o eliminar tu cuenta y todos sus datos de forma permanente.</p><div class="calibration-actions"><button class="button" data-action="export-account">Exportar mis datos (JSON)</button><button class="text-button" data-action="delete-account">Eliminar mi cuenta</button></div></section>`:''}`;}
function homePage(){return `<div class="page-heading"><div><p class="eyebrow">ELIGE CÓMO ENCONTRAR TU RITMO.</p><h1>Tu próxima tecla empieza aquí<span class="dot">.</span></h1><p>Aprende lo básico, avanza a tu ritmo o comparte una carrera.</p></div></div><div class="mode-grid">${[['tutorial','01','◎','Tutorial','Conoce tu teclado, coloca las manos y prueba tus primeras teclas.',prefs.tutorialDone?'Repasar el tutorial':'Empezar por aquí'],['learn','02','⌘','Solo','Diez niveles para mejorar tu precisión y escribir sin mirar.',`Continuar · nivel ${Math.min(completed()+1,10)}`],['online','03','↗↙','Online','Mismo texto, dos personas. Invita a alguien a una carrera 1v1.','Crear o unirme a un duelo']].map(([id,n,icon,title,description,cta])=>`<button class="card mode-card ${id==='tutorial'?'recommended':''}" data-view="${id}"><div class="mode-card-top"><span>${n}</span><span>${id==='tutorial'?'PRIMER PASO':id==='learn'?'A TU RITMO':'1V1 REAL'}</span></div><span class="mode-symbol">${icon}</span><h2>${title}</h2><p>${description}</p><b>${cta} ↗</b></button>`).join('')}</div><div class="card home-note"><span>✳</span><div><b>Una cuenta. Tu ritmo, donde estés.</b><p>Tu avance, tu teclado y el tutorial se guardan para cuando vuelvas.</p></div></div>${new URL(location.href).searchParams.has('sala')?'<div class="notice">Tienes una invitación a un duelo. Entra a Online y pulsa Unirme con el código que ya aparece.</div>':''}`;}
function tutorialPage(){
 const screens=[
  `<span class="tutorial-art">▦</span><h2>Primero, reconoce tu teclado.</h2><p>El idioma y la forma son dos cosas distintas. Busca la Ñ, fíjate en la forma de Enter y compara Shift. No necesitas conocer el modelo exacto de tu notebook.</p><div class="tutorial-checks"><span>01 · Elige el idioma</span><span>02 · Compara ANSI / ISO</span><span>03 · Comprueba tus símbolos</span></div><button class="button" data-view="keyboard">Elegir y calibrar mi teclado ↗</button><p class="microcopy">Vuelve a Tutorial desde el menú para seguir. Los mapas del catálogo son orientativos.</p>`,
  `<h2>Manos tranquilas, dedos en casa.</h2><p>Siéntate con los pies apoyados, la espalda cómoda y los hombros relajados. Mantén las muñecas en una posición natural, sin presionarlas contra el borde.</p>${hands()}${keyboard()}<p>Apoya los índices en las teclas con relieve. Los otros dedos descansan a sus lados y los pulgares se encargan del espacio. Pulsa una tecla y verás su posición iluminada.</p><p class="microcopy">Las teclas con relieve cambian de símbolo según tu distribución; la posición física sigue siendo la referencia. Haz pausas si notas molestias.</p>`,
  `<h2>Prueba tus primeras pulsaciones.</h2><p>Mira la pantalla y escribe esta secuencia. Si una tecla no coincide, puedes volver a Mi teclado antes de practicar.</p><p class="target tutorial-target" id="tutorial-target">fj fj jf fj</p><label class="sr-only" for="tutorial-input">Escribe la secuencia del tutorial</label><textarea id="tutorial-input" rows="1" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Escribe fj fj jf fj…"></textarea><p class="microcopy" id="tutorial-feedback" role="status">No cuenta para tus niveles. Puedes repetir con calma.</p>${keyboard()}`,
  `<span class="tutorial-art">✳</span><h2>Ya conoces el camino.</h2><p>En Solo irás superando niveles por precisión. En Online competirás con otra persona sobre el mismo texto. El sonido se puede silenciar y tu teclado se puede ajustar cuando quieras.</p><div class="result-actions"><button class="button dark" data-view="learn">Empezar mis niveles ↗</button><button class="button" data-view="online">Probar un duelo 1v1 ↗</button></div>`
 ];return `<div class="page-heading"><div><p class="eyebrow">TUTORIAL · HECHO PARA EMPEZAR.</p><h1>Antes de correr, encuentra tus teclas<span class="dot">.</span></h1><p>Un recorrido corto para que tus manos sepan por dónde ir.</p></div></div><section class="card tutorial-card"><div class="tutorial-steps">${['Tu teclado','Tus manos','Primeras teclas','Todo listo'].map((name,i)=>`<span class="${i<=tutorialStep?'reached':''}"><b>${i<tutorialStep?'✓':i+1}</b>${name}</span>`).join('')}</div><div class="tutorial-content">${screens[tutorialStep]}</div><div class="tutorial-navigation">${tutorialStep>0?'<button class="text-button" data-action="tutorial-back">← Anterior</button>':'<span></span>'}${tutorialStep<3?`<button class="button dark" data-action="tutorial-next" id="tutorial-next" ${tutorialStep===2?'disabled':''}>${tutorialStep===2?'Terminar tutorial':'Continuar'} ↗</button>`:'<button class="text-button" data-view="home">Ver mis tres modos ↗</button>'}</div></section>`;
}
function bindTutorial(){
 const input=$('#tutorial-input');if(!input)return;
 let pos=0;const text='fj fj jf fj';
 input.addEventListener('paste',e=>e.preventDefault());
 input.addEventListener('input',e=>{if(e.isComposing)return;for(const c of input.value.normalize('NFC')){if(c===text[pos]){pos++;tone();}else tone(true);}input.value='';$('#tutorial-target').innerHTML=[...text].map((c,i)=>`<span class="${i<pos?'typed':i===pos?'cursor':''}">${c===' '?'&nbsp;':esc(c)}</span>`).join('');if(pos===text.length){$('#tutorial-feedback').textContent='¡Listo! Ya diste tus primeras pulsaciones. Puedes terminar el tutorial.';$('#tutorial-next').disabled=false;input.disabled=true;}});
}
function renderGate(){
 const register=authMode==='register';
 $('#app').innerHTML=`<div class="auth-shell"><section class="auth-story"><a class="logo" href="#" aria-label="Teclea.io"><span>t<span class="logo-dot">.</span></span>teclea<span class="logo-suffix">.io</span></a><div><p class="eyebrow">TUS MANOS TIENEN MUCHO QUE DECIR.</p><h1>Encuentra <br>tu ritmo<span class="dot">.</span></h1><p>Aprende a escribir sin mirar. <br>Una tecla a la vez. Solo o en compañía.</p><div class="auth-key-art" aria-hidden="true"><span>a</span><span>s</span><span>d</span><span>f</span><span>j</span><span>k</span><span>l</span><span>ñ</span></div><div class="auth-modes"><span>◎ Tutorial</span><span>⌘ Solo</span><span>↗↙ Online 1v1</span></div></div><small>Menos mirar las teclas. Más disfrutar el camino.</small></section><section class="auth-panel"><div id="notice" class="notice" role="status" hidden></div><p class="eyebrow">UN ESPACIO SOLO TUYO</p><h2>${register?'Tu primera tecla empieza aquí.':'Qué bueno verte otra vez.'}</h2><p>${register?'Elige un nombre único y guarda tu recorrido desde el primer día.':'Entra y continúa donde lo dejaste.'}</p><form id="gate-form"><label for="username">Nombre de usuario</label><input id="username" name="username" autocomplete="username" pattern="[a-zA-Z0-9_]{3,24}" minlength="3" maxlength="24" required placeholder="tu_nombre"><small>3–24 letras sin acentos, números o _.</small><label for="password">Contraseña</label><input id="password" name="password" type="password" autocomplete="${register?'new-password':'current-password'}" minlength="10" maxlength="128" required placeholder="Al menos 10 caracteres"><p id="auth-error" role="alert"></p><button class="button dark" type="submit">${register?'Crear mi cuenta':'Iniciar sesión'} ↗</button></form><button class="text-button auth-switch" data-auth="${register?'login':'register'}">${register?'Ya tengo cuenta · iniciar sesión':'Soy nuevo · crear una cuenta'}</button><p class="microcopy">Guardamos tu progreso y tu teclado. Tu usuario será visible para tu rival en los duelos. No pedimos tu nombre real ni correo. Aún no hay recuperación de contraseña.</p></section></div>`;
 $('#gate-form').addEventListener('submit',async e=>{e.preventDefault();const b=e.target.querySelector('[type=submit]');b.disabled=true;$('#auth-error').textContent='';try{await api(register?'register':'login',{username:$('#username').value,password:$('#password').value});await refresh();tutorialStep=prefs.tutorialStep||0;selected=Math.min(completed(),lessons.length-1);view='home';reset();render();}catch(err){$('#auth-error').textContent=err.message;b.disabled=false;}});
}
function render(){
 online.stop();
 if(!session.user){renderGate();return;}
 $('#app').innerHTML=`<aside class="sidebar"><a class="logo" href="#" aria-label="Teclea.io, inicio"><span>t<span class="logo-dot">.</span></span>teclea<span class="logo-suffix">.io</span><span class="beta">BETA</span></a><p class="sidebar-label">TU ESPACIO DE PRÁCTICA</p><nav aria-label="Navegación principal">${[['home','⌂','Mis modos'],['tutorial','◎','Tutorial'],['learn','⌘','Solo'],['online','↗↙','Online 1v1'],['keyboard','▦','Mi teclado'],['progress','↗','Mi progreso']].map(([id,icon,name])=>`<button data-view="${id}" class="nav-item ${view===id?'active':''}" ${view===id?'aria-current="page"':''}><span>${icon}</span>${name}</button>`).join('')}</nav><div class="side-note"><div class="plant">✳</div><b>Sin prisa.<br>Con intención.</b><p>Un buen hábito empieza<br>con un pequeño paso.</p></div><div class="sidebar-account">${session.user?`<span class="avatar">${esc(session.user.username[0].toUpperCase())}</span><div><b>${esc(session.user.username)}</b><button data-action="logout">Cerrar sesión</button></div>`:`<span class="avatar">↗</span><div><b>Hola, visitante</b><button data-auth="login">Iniciar sesión</button></div>`}</div></aside><main><header class="topbar"><span>Tu pequeña escuela de mecanografía</span><span class="topbar-right"><i></i> ${completed()} de 10 lecciones</span></header><div class="page"><div id="notice" class="notice" role="status" hidden></div>${view==='home'?homePage():view==='tutorial'?tutorialPage():view==='learn'?learn():view==='online'?online.render():view==='keyboard'?keyboardPage():progressPage()}<footer>teclea.io <span>·</span> Menos mirar las teclas. Más disfrutar el camino.<span class="footer-version">Primera edición / 2026</span></footer></div></main><dialog id="auth-dialog" aria-labelledby="auth-title"></dialog>`;
 if(view==='learn'){drawTarget();bindPractice();}if(view==='online')online.mount();if(view==='tutorial')bindTutorial();$('#brand')?.addEventListener('change',e=>{brand=e.target.value;$('#model-hint').innerHTML=modelHint();});
 $('#geometry')?.addEventListener('change',async e=>{prefs.geometry=e.target.value;try{await savePrefs();render();notify('Forma guardada. El idioma y la geometría se eligen por separado.');}catch(err){notify(err.message);}});
 $('#layout-search')?.addEventListener('input',e=>{const q=e.target.value.toLowerCase();$('#all-layouts').innerHTML=layouts.filter(l=>(l.name+' '+l.tag).toLowerCase().includes(q)).map(layoutCard).join('');});
}
function drawTarget(){
 const text=lessons[selected].text;
 $('#target').innerHTML=[...text].map((c,i)=>`<span class="${i<position?'typed':i===position?'cursor':''}">${c===' '?'&nbsp;':esc(c)}</span>`).join('');
 $('#lesson-progress').value=position;
 const accuracy=position+errors?Math.round(100*position/(position+errors)):100;
 $('#accuracy').innerHTML=`${accuracy}<span>%</span>`;
 $('#wpm').textContent=started?Math.round(position/5/(Math.max(1,(performance.now()-started)/1000)/60)):0;
 document.querySelectorAll('.key.next').forEach(el=>el.classList.remove('next'));
 if(!finished){const next=text[position]?.toLowerCase();const code=next===' '?'Space':codes.flat().find(c=>label(c,layout(),prefs.custom)===next);document.querySelector(`[data-code="${code}"]`)?.classList.add('next');}
}
function tone(wrong=false){if(!prefs.sound)return;try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=wrong?190:540;o.connect(g);g.connect(audio.destination);g.gain.setValueAtTime(.025,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.055);o.start();o.stop(audio.currentTime+.06);}catch{/* A blocked audio device must not block practice. */}}
function bindPractice(){
 const input=$('#typing-input');
 input.addEventListener('paste',e=>{e.preventDefault();notify('Esta prueba se hace tecla a tecla. El texto pegado no se evalúa.');});
 input.addEventListener('keydown',e=>{if(finished)return;if(e.key==='Backspace'){e.preventDefault();position=Math.max(0,position-1);drawTarget();}});
 input.addEventListener('input',e=>{if(e.isComposing)return;consume(input.value);input.value='';});
 // Browsers fire a final input event after compositionend; that event is evaluated once.
}
function consume(value){
 if(finished||!value)return;if(!started)started=performance.now();$('#practice-status').textContent='En marcha';
 for(const c of value.normalize('NFC')){if(position>=lessons[selected].text.length)break;const correct=c===lessons[selected].text[position];if(correct)position++;else errors++;tone(!correct);$('#typing-input').classList.toggle('mistake',!correct);}
 drawTarget();if(position===lessons[selected].text.length)finish();
}
async function finish(){
 finished=true;$('#typing-input').disabled=true;$('#practice-status').textContent='Completada';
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
 const count=$('.topbar-right');if(count)count.innerHTML=`<i></i> ${completed()} de 10 lecciones`;
 document.querySelectorAll('[data-lesson]').forEach(b=>{const i=Number(b.dataset.lesson),done=progress().find(p=>p.lesson===i&&p.passed);b.disabled=!unlocked(i);b.querySelector('.lesson-number').textContent=done?'✓':unlocked(i)?String(i+1).padStart(2,'0'):'⌁';b.querySelector('small').textContent=done?'Completada':unlocked(i)?'Lista para practicar':'Completa la anterior';});
}
function showResult(){
 const box=$('#result');box.hidden=false;box.innerHTML=`<b>${saving?'Guardando tu avance…':result.passed?'¡Buen ritmo! Objetivo alcanzado.':'Cada intento te acerca. Vamos otra vez.'}</b><p>${result.accuracy}% de precisión · ${result.wpm} palabras/min. ${result.saved?'Progreso guardado.':session.user?'':'Crea una cuenta y repite la lección para guardar tu avance.'}</p>${result.saveError?`<p>${esc(result.saveError)}</p><button class="button" data-action="retry-save">Reintentar guardado</button>`:''}<div class="result-actions"><button class="button" data-action="restart">Volver a practicar</button>${result.saved&&result.passed&&selected<lessons.length-1?'<button class="button dark" data-action="next">Siguiente lección ↗</button>':''}${!session.user?'<button class="button dark" data-auth="register">Crear cuenta</button>':''}</div>`;
}
function auth(mode){
 const register=mode==='register',d=$('#auth-dialog');d.innerHTML=`<button class="dialog-close" data-action="close-dialog" aria-label="Cerrar">×</button><span class="eyebrow">UN ESPACIO SOLO TUYO</span><h2 id="auth-title">${register?'Empieza tu recorrido.':'Qué bueno verte otra vez.'}</h2><p>${register?'Elige un nombre único. Guardaremos tus lecciones y tu teclado.':'Tu teclado y tus lecciones te están esperando.'}</p><form id="auth-form"><label for="username">Nombre de usuario</label><input id="username" name="username" autocomplete="username" pattern="[a-zA-Z0-9_]{3,24}" minlength="3" maxlength="24" required placeholder="tu_nombre"><small>3–24 letras sin acentos, números o _.</small><label for="password">Contraseña</label><input id="password" name="password" type="password" autocomplete="${register?'new-password':'current-password'}" minlength="10" maxlength="128" required><small>Entre 10 y 128 caracteres.</small><p id="auth-error" role="alert"></p><button class="button dark" type="submit">${register?'Crear mi cuenta':'Iniciar sesión'} ↗</button></form><button class="text-button auth-switch" data-auth="${register?'login':'register'}">${register?'Ya tengo una cuenta':'Quiero crear una cuenta'}</button><p class="microcopy">Tu progreso se guarda en tu cuenta. Tu nombre será visible para tu rival en los duelos. Aún no hay recuperación de contraseña.</p>`;if(!d.open)d.showModal();
 $('#auth-form').addEventListener('submit',async e=>{e.preventDefault();const b=e.target.querySelector('[type=submit]');b.disabled=true;$('#auth-error').textContent='';try{await api(register?'register':'login',{username:$('#username').value,password:$('#password').value});await refresh();reset();d.close();render();notify('Todo listo. Tu avance se guardará en esta cuenta.');}catch(err){$('#auth-error').textContent=err.message;b.disabled=false;}});
}
async function act(e){
 const b=e.target.closest('button, a.logo');if(!b)return;
 if(b.dataset.online){await online.action(b.dataset.online);return;}
 if(b.dataset.auth&& !session.user){authMode=b.dataset.auth;renderGate();return;}
 try{
 if(b.matches('a.logo')){e.preventDefault();view='home';calibrating=false;reset();render();}
 if(b.dataset.view){if(calibrating)await savePrefs();view=b.dataset.view;calibrating=false;reset();render();}
 if(b.dataset.auth)auth(b.dataset.auth);
 if(b.dataset.lesson!==undefined){selected=Number(b.dataset.lesson);reset();render();$('#typing-input').focus();}
 if(b.dataset.layout){prefs.layout=b.dataset.layout;delete prefs.geometry;prefs.custom={};calibrating=false;await savePrefs();render();notify('Distribución guardada. Comprueba los símbolos antes de practicar.');}
 if(b.dataset.layer){activeLayer=b.dataset.layer;render();}
 switch(b.dataset.action){
 case 'tutorial-next':tutorialStep=Math.min(3,tutorialStep+1);prefs.tutorialStep=tutorialStep;if(tutorialStep===3)prefs.tutorialDone=true;await savePrefs();render();break;
 case 'tutorial-back':tutorialStep=Math.max(0,tutorialStep-1);prefs.tutorialStep=tutorialStep;await savePrefs();render();break;
 case 'restart':reset();render();$('#typing-input').focus();break;
 case 'next':selected++;reset();render();$('#typing-input').focus();break;
 case 'sound':prefs.sound=!prefs.sound;await savePrefs();b.textContent=prefs.sound?'♪ Sonido suave':'♪ Sin sonido';b.setAttribute('aria-pressed',String(prefs.sound));tone();break;
 case 'logout':if(online.hasRoom())await online.action('leave');await api('logout',{});session={user:null};view='home';selected=0;reset();render();break;
 case 'close-dialog':$('#auth-dialog').close();break;
 case 'calibrate':if(calibrating)await savePrefs();calibrating=!calibrating;render();break;
 case 'clear-custom':prefs.custom={};await savePrefs();render();notify('Símbolos personalizados borrados.');break;
 case 'detect':
 if(!navigator.keyboard?.getLayoutMap){notify('Tu navegador no permite leer el mapa. Usa la calibración manual.');break;}
 try{const map=await navigator.keyboard.getLayoutMap();prefs.custom=Object.fromEntries([...map].filter(([c,v])=>codes.flat().includes(c)&&v.length<=8));await savePrefs();render();notify('Mapa leído. Comprueba las teclas: el navegador puede omitir algunas.');}catch{notify('El navegador no permitió leer el mapa. Puedes calibrar manualmente.');}break;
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
 if(!session.user||$('#auth-dialog')?.open)return;
 document.querySelectorAll(`[data-code="${e.code}"]`).forEach(x=>x.classList.add('pressed'));
 if(!calibrating)return;
 if(e.key==='Escape'){e.preventDefault();calibrating=false;try{await savePrefs();render();notify('Calibración guardada.');}catch(err){notify(err.message);}return;}
 if(e.ctrlKey||e.metaKey||['Shift','Alt','AltGraph','Control','Meta'].includes(e.key))return;
 if(codes.flat().includes(e.code)&&[...e.key].length===1){const k=activeLayer==='base'?e.code:activeLayer+':'+e.code;e.preventDefault();prefs.custom={...prefs.custom,[k]:e.key};document.querySelectorAll(`[data-code="${e.code}"]`).forEach(x=>x.textContent=e.key);$('#calibration-status').textContent=`Registrada (${activeLayer}): ${e.code} → ${e.key===' '?'espacio':e.key}. Pulsa Escape para guardar.`;}
});
document.addEventListener('keyup',e=>document.querySelectorAll(`[data-code="${e.code}"]`).forEach(x=>x.classList.remove('pressed')));
window.addEventListener('blur',()=>document.querySelectorAll('.pressed').forEach(x=>x.classList.remove('pressed')));
async function boot(){try{[lessons]=[(await api('lessons')).lessons];await refresh();tutorialStep=prefs.tutorialStep||0;selected=Math.min(completed(),lessons.length-1);render();}catch(err){$('#app').innerHTML=`<div class="boot-error"><h1>No pudimos abrir Teclea.io.</h1><p>${esc(err.message)}</p><p>Comprueba que el servidor sigue abierto y recarga la página.</p></div>`;}}
boot();
