export const codes = [['Backquote',...'1234567890'.split('').map(n=>'Digit'+n),'Minus','Equal','Backspace'],['Tab',...'QWERTYUIOP'.split('').map(x=>'Key'+x),'BracketLeft','BracketRight','Backslash'],['CapsLock',...'ASDFGHJKL'.split('').map(x=>'Key'+x),'Semicolon','Quote','Enter'],['ShiftLeft','IntlBackslash',...'ZXCVBNM'.split('').map(x=>'Key'+x),'Comma','Period','Slash','ShiftRight'],['ControlLeft','MetaLeft','AltLeft','Space','AltRight','ControlRight']];
const common={Backquote:'`',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Backslash:'\\',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',IntlBackslash:'<'};
const commonShift={Backquote:'~',Digit1:'!',Digit2:'@',Digit3:'#',Digit4:'$',Digit5:'%',Digit6:'^',Digit7:'&',Digit8:'*',Digit9:'(',Digit0:')',Minus:'_',Equal:'+',BracketLeft:'{',BracketRight:'}',Backslash:'|',Semicolon:':',Quote:'"',Comma:'<',Period:'>',Slash:'?',IntlBackslash:'>'};
const letters=(top,home,bottom)=>Object.fromEntries([...('QWERTYUIOP'.split('').map((x,i)=>['Key'+x,top[i]])),...('ASDFGHJKL'.split('').map((x,i)=>['Key'+x,home[i]])),...('ZXCVBNM'.split('').map((x,i)=>['Key'+x,bottom[i]]))]);
const upperMap=m=>Object.fromEntries(Object.entries(m).filter(([k,v])=>k.startsWith('Key')&&v.length===1).map(([k,v])=>[k,v.toUpperCase()]));
export const layouts=[
{id:'latam',name:'Español latinoamericano',tag:'ISO · QWERTY · Ñ',shape:'iso',map:{...common,...letters('qwertyuiop','asdfghjkl','zxcvbnm'),Backquote:'|',Minus:"'",Equal:'¿',Slash:'-',Semicolon:'ñ',Quote:'{',BracketLeft:'´',BracketRight:'+',Backslash:'}'},shift:{...upperMap(letters('qwertyuiop','asdfghjkl','zxcvbnm')),Backquote:'°',Digit1:'!',Digit2:'"',Digit3:'#',Digit4:'$',Digit5:'%',Digit6:'&',Digit7:'/',Digit8:'(',Digit9:')',Digit0:'=',Minus:'?',Equal:'¡',BracketLeft:'¨',BracketRight:'*',Backslash:']',Semicolon:'Ñ',Quote:'[',Comma:';',Period:':',Slash:'_',IntlBackslash:'>'},altgr:{KeyQ:'@',Backquote:'¬',BracketLeft:'^',BracketRight:'~',Quote:'^',Backslash:'`'},dead:['BracketLeft']},
{id:'es',name:'Español de España',tag:'ISO · QWERTY · Ñ',shape:'iso',map:{...common,...letters('qwertyuiop','asdfghjkl','zxcvbnm'),Backquote:'º',Minus:"'",Equal:'¡',Slash:'-',Semicolon:'ñ',Quote:'´',BracketLeft:'`',BracketRight:'+',Backslash:'ç'},shift:{...upperMap(letters('qwertyuiop','asdfghjkl','zxcvbnm')),Backquote:'ª',Digit1:'!',Digit2:'"',Digit3:'·',Digit4:'$',Digit5:'%',Digit6:'&',Digit7:'/',Digit8:'(',Digit9:')',Digit0:'=',Minus:'?',Equal:'¿',BracketLeft:'^',BracketRight:'*',Backslash:'Ç',Semicolon:'Ñ',Quote:'¨',Comma:';',Period:':',Slash:'_',IntlBackslash:'>'},altgr:{Backquote:'\\',Digit1:'|',Digit2:'@',Digit3:'#',Digit4:'~',Digit6:'¬',KeyE:'€',BracketLeft:'[',BracketRight:']',Quote:'{',Backslash:'}'},dead:['BracketLeft','Quote']},
{id:'us',name:'Inglés de Estados Unidos',tag:'ANSI · QWERTY',shape:'ansi',map:{...common,...letters('qwertyuiop','asdfghjkl','zxcvbnm')},shift:{...commonShift,...upperMap(letters('qwertyuiop','asdfghjkl','zxcvbnm'))},altgr:{},dead:[]},
{id:'uk',name:'Inglés del Reino Unido',tag:'ISO · QWERTY',shape:'iso',map:{...common,...letters('qwertyuiop','asdfghjkl','zxcvbnm'),Backslash:'#'},shift:{...commonShift,...upperMap(letters('qwertyuiop','asdfghjkl','zxcvbnm')),Backquote:'¬',Digit2:'"',Digit3:'£',Quote:'@',Backslash:'~',IntlBackslash:'|'},altgr:{Backquote:'¦',Digit4:'€'},dead:[]},
{id:'de',name:'Alemán',tag:'ISO · QWERTZ',shape:'iso',map:{...common,...letters('qwertzuiop','asdfghjkl','yxcvbnm'),Backquote:'^',Equal:'´',Slash:'-',Semicolon:'ö',Quote:'ä',BracketLeft:'ü',BracketRight:'+',Backslash:'#',Minus:'ß'},shift:{...upperMap(letters('qwertzuiop','asdfghjkl','yxcvbnm')),Backquote:'°',Digit1:'!',Digit2:'"',Digit3:'§',Digit4:'$',Digit5:'%',Digit6:'&',Digit7:'/',Digit8:'(',Digit9:')',Digit0:'=',Minus:'?',Equal:'`',BracketLeft:'Ü',BracketRight:'*',Backslash:"'",Semicolon:'Ö',Quote:'Ä',Comma:';',Period:':',Slash:'_',IntlBackslash:'>'},altgr:{KeyQ:'@',KeyE:'€',Digit2:'²',Digit3:'³',Digit7:'{',Digit8:'[',Digit9:']',Digit0:'}',Minus:'\\',BracketRight:'~',IntlBackslash:'|',KeyM:'µ'},dead:['Backquote','Equal']},
{id:'fr',name:'Francés',tag:'ISO · AZERTY',shape:'iso',map:{...common,...letters('azertyuiop','qsdfghjkl','wxcvbn,'),Semicolon:'m',Backquote:'²',Minus:')',Equal:'=',BracketLeft:'^',BracketRight:'$',Backslash:'*',Quote:'ù',Comma:';',Period:':',Slash:'!',Digit1:'&',Digit2:'é',Digit3:'"',Digit4:"'",Digit5:'(',Digit6:'-',Digit7:'è',Digit8:'_',Digit9:'ç',Digit0:'à'},shift:{...upperMap(letters('azertyuiop','qsdfghjkl','wxcvbn,')),Semicolon:'M',Digit1:'1',Digit2:'2',Digit3:'3',Digit4:'4',Digit5:'5',Digit6:'6',Digit7:'7',Digit8:'8',Digit9:'9',Digit0:'0',Minus:'°',Equal:'+',BracketLeft:'¨',BracketRight:'£',Backslash:'µ',Quote:'%',KeyM:'?',Comma:'.',Period:'/',Slash:'§',IntlBackslash:'>'},altgr:{Digit2:'~',Digit3:'#',Digit4:'{',Digit5:'[',Digit6:'|',Digit7:'`',Digit8:'\\',Digit9:'^',Digit0:'@',Minus:']',Equal:'}',KeyE:'€',BracketRight:'¤'},dead:['BracketLeft']},
{id:'pt',name:'Portugués',tag:'ISO · QWERTY · Ç',shape:'iso',map:{...common,...letters('qwertyuiop','asdfghjkl','zxcvbnm'),Semicolon:'ç',Backquote:'\\',Minus:"'",Equal:'«',BracketLeft:'+',BracketRight:'´',Backslash:'~',Quote:'º',Slash:'-'},shift:{...upperMap(letters('qwertyuiop','asdfghjkl','zxcvbnm')),Backquote:'|',Digit1:'!',Digit2:'"',Digit3:'#',Digit4:'$',Digit5:'%',Digit6:'&',Digit7:'/',Digit8:'(',Digit9:')',Digit0:'=',Minus:'?',Equal:'»',BracketLeft:'*',BracketRight:'`',Backslash:'^',Semicolon:'Ç',Quote:'ª',Comma:';',Period:':',Slash:'_',IntlBackslash:'>'},altgr:{Digit2:'@',Digit3:'£',Digit4:'§',Digit7:'{',Digit8:'[',Digit9:']',Digit0:'}',KeyE:'€',BracketLeft:'¨'},dead:['BracketRight','Backslash']},
{id:'dvorak',name:'Dvorak (US)',tag:'ANSI · Alternativo',shape:'ansi',map:{...common,...letters("',.pyfgcrl",'aoeuidhtn',';qjkxbm'),Semicolon:'s',Quote:'-',Comma:'w',Period:'v',Slash:'z'},shift:{...commonShift,...upperMap(letters("',.pyfgcrl",'aoeuidhtn',';qjkxbm')),KeyQ:'"',KeyW:'<',KeyE:'>',KeyZ:':',Semicolon:'S',Quote:'_',Comma:'W',Period:'V',Slash:'Z'},altgr:{},dead:[]},
{id:'colemak',name:'Colemak',tag:'ANSI · Alternativo',shape:'ansi',map:{...common,...letters('qwfpgjluy;','arstdhnei','zxcvbkm'),Semicolon:'o',Quote:"'",Comma:',',Period:'.',Slash:'/'},shift:{...commonShift,...upperMap(letters('qwfpgjluy;','arstdhnei','zxcvbkm')),KeyP:':',Semicolon:'O'},altgr:{},dead:[]},
];
export const brands=['ASUS','Acer','Apple','Dell','HP','Lenovo','MSI','Otra marca'];
export const catalogModels=[
 {id:'asus-x415da',brand:'ASUS',family:'VivoBook 14 X415DA / M415DA',form:'Compacto 14" (sin pad numérico dedicado)',verification:'Equipo de referencia local (DMI verificada · variantes regionales según país)',geometries:['iso','ansi'],layouts:['latam','es','us'],notes:'Este chasis de 14 pulgadas suele venderse en Hispanoamérica y España con matriz ISO (Enter alto de dos filas y tecla `< >` junto a Shift izquierdo) o en variante US con matriz ANSI (Enter horizontal). El botón de encendido está integrado en la esquina superior derecha del bloque principal.'},
 {id:'lenovo-ideapad-3',brand:'Lenovo',family:'IdeaPad / ThinkBook (referencia general)',form:'14" compacto o 15.6" con pad numérico',verification:'Guía orientativa (varía por SKU regional)',geometries:['iso','ansi'],layouts:['latam','es','us','pt'],notes:'Los teclados Lenovo suelen tener la parte inferior de las teclas ligeramente curva. Verifica si junto a la tecla L tienes la Ñ y si el símbolo `@` está en la Q (Latinoamérica) o en el 2 (España).'},
 {id:'hp-pavilion-14',brand:'HP',family:'Pavilion / 240 / 245 (referencia general)',form:'14" y 15.6"',verification:'Guía orientativa (varía por SKU regional)',geometries:['iso','ansi'],layouts:['latam','es','us'],notes:'En variantes en español de HP es común encontrar distribución Latinoamérica (`@` en Q, acento agudo junto a P). Comprueba la forma de la tecla Enter antes de calibrar.'},
 {id:'apple-macbook',brand:'Apple',family:'MacBook Air / Pro (referencia general)',form:'Compacto 60%/75% con tecla Command (⌘)',verification:'Guía orientativa (capas Option varían en macOS)',geometries:['iso','ansi'],layouts:['latam','es','us','uk','de','fr'],notes:'En macOS los símbolos de tercera capa se obtienen con Option (⌥). Usa la calibración manual si alguna tecla de signos difiere de los mapas estándar de Windows/Linux.'}
];
export const special={Backspace:'← ⌫',Tab:'Tab',CapsLock:'Bloq',Enter:'Enter',ShiftLeft:'Shift',ShiftRight:'Shift',ControlLeft:'Ctrl',ControlRight:'Ctrl',MetaLeft:'⌘',AltLeft:'Alt',AltRight:'Alt Gr',Space:'Espacio'};
export function label(code,layout,custom={},layer='base') {
 if(layer==='shift')return custom['shift:'+code]??layout.shift?.[code]??(layout.map[code]?.length===1?layout.map[code].toUpperCase():special[code]??'');
 if(layer==='altgr')return custom['altgr:'+code]??layout.altgr?.[code]??(special[code]??'');
 return custom[code]??layout.map[code]??(code.startsWith('Digit')?code.slice(5):special[code]??code);
}
export function isDeadKey(code,layout){return !!layout.dead?.includes(code);}
export function finger(code){if(/Key[QAZ]/.test(code)||['Backquote','Digit1','Tab','CapsLock','ShiftLeft','IntlBackslash'].includes(code))return 0;if(/Key[WSX]/.test(code)||code==='Digit2')return 1;if(/Key[EDC]/.test(code)||code==='Digit3')return 2;if(/Key[RFVTGB]/.test(code)||['Digit4','Digit5'].includes(code))return 3;if(code==='Space')return 4;if(/Key[YHNUJM]/.test(code)||['Digit6','Digit7'].includes(code))return 5;if(/Key[IK]/.test(code)||['Digit8','Comma'].includes(code))return 6;if(/Key[OL]/.test(code)||['Digit9','Period'].includes(code))return 7;return 8;}
export const fingerNames=['Meñique izquierdo','Anular izquierdo','Medio izquierdo','Índice izquierdo','Pulgar (Espacio)','Índice derecho','Medio derecho','Anular derecho','Meñique derecho'];
const acuteMap={a:'á',e:'é',i:'í',o:'ó',u:'ú',A:'Á',E:'É',I:'Í',O:'Ó',U:'Ú'};
const acuteReverse=Object.fromEntries(Object.entries(acuteMap).map(([v,acc])=>[acc,v]));
export function resolveExpectedStroke(char,layout,custom={},composing=false){
 if(!char)return {code:null,shift:false,altgr:false,dead:false,fingerIndex:null};
 if(char===' ')return {code:'Space',shift:false,altgr:false,dead:false,fingerIndex:4};
 if(acuteReverse[char]){
  const deadCode=layout.dead?.[0]||(layout.id==='es'?'Quote':'BracketLeft');
  if(!composing){
   return {code:deadCode,shift:false,altgr:false,dead:true,nextVowel:acuteReverse[char],fingerIndex:finger(deadCode)};
  }
  char=acuteReverse[char];
 }
 const flat=codes.flat();
 const baseCode=flat.find(c=>label(c,layout,custom,'base')===char||(c.startsWith('Digit')&&c.slice(5)===char));
 if(baseCode)return {code:baseCode,shift:false,altgr:false,dead:false,fingerIndex:finger(baseCode)};
 const shiftCode=flat.find(c=>label(c,layout,custom,'shift')===char);
 if(shiftCode){
  const f=finger(shiftCode);
  const shiftKey=f<=3?'ShiftRight':'ShiftLeft';
  return {code:shiftCode,shift:true,shiftKey,altgr:false,dead:false,fingerIndex:f,modFingerIndex:finger(shiftKey)};
 }
 const altCode=flat.find(c=>label(c,layout,custom,'altgr')===char);
 if(altCode)return {code:altCode,shift:false,altgr:true,shiftKey:'AltRight',dead:false,fingerIndex:finger(altCode),modFingerIndex:8};
 const fallback=flat.find(c=>label(c,layout,custom,'base')?.toLowerCase()===char.toLowerCase());
 return {code:fallback||null,shift:char!==char.toLowerCase(),shiftKey:fallback&&finger(fallback)<=3?'ShiftRight':'ShiftLeft',altgr:false,dead:false,fingerIndex:fallback?finger(fallback):null};
}
export function physicalRows(l){return codes.map((row,i)=>{let r=[...row];if(l.shape==='iso'){if(i===1)r=r.map(c=>c==='Backslash'?'ISOEnterTop':c);if(i===2)r.splice(r.length-1,0,'Backslash');}else r=r.filter(c=>c!=='IntlBackslash');return r;});}
