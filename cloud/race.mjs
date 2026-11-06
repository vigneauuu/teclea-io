export const RACE_MS = 120000;
export const RACE_TEXTS = [
 'Cada tecla es un paso. Escribe con calma, encuentra tu ritmo y deja que tus manos hagan el resto. La carrera empieza contigo.',
 'Las buenas ideas empiezan con una palabra. Practica un poco cada dia y convierte cada error en una oportunidad para mejorar.',
 'No hace falta correr para llegar lejos. Mira la pantalla, relaja los hombros y escribe con confianza hasta la ultima palabra.'
];
export function applyEvents(player,text,events,elapsed) {
 if(!Array.isArray(events)||events.length<1||events.length>64)throw new Error('Envía entre 1 y 64 pulsaciones.');
 const next={...player};
 for(const event of events){
  if(!Number.isSafeInteger(event.seq)||typeof event.key!=='string')throw new Error('Pulsación inválida.');
  if(event.seq<=next.seq)continue; // Acknowledged retries are idempotent.
  if(event.seq!==next.seq+1)throw new Error('Faltan pulsaciones. Resincroniza la sala.');
  if(event.key==='Backspace')next.position=Math.max(0,next.position-1);
  else if([...event.key].length===1){if(event.key===text[next.position])next.position++;else next.errors++;}
  else throw new Error('La tecla no es un carácter válido.');
  next.seq=event.seq;
  if(next.position===text.length)break;
 }
 // An abuse bound, not a claim of cheat-proof competitive certification.
 if(next.position>Math.floor(Math.max(0,elapsed)/1000*30)+8||next.errors>10000)throw new Error('Ritmo de pulsaciones inválido.');
 return next;
}
export function raceResult(room,players,now) {
 const timedOut=room.starts!==null&&now>=room.starts+RACE_MS;
 const expired=room.expires<=now;
 let winner=room.winner;
 if(!winner&&timedOut&&players.length===2){
  const [a,b]=players;
  if(a.position!==b.position)winner=a.position>b.position?a.uid:b.uid;
  else if(a.errors!==b.errors)winner=a.errors<b.errors?a.uid:b.uid;
 }
 return {ended:!!room.winner||timedOut||expired,winner:winner||null};
}
