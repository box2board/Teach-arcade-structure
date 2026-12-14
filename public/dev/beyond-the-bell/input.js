// Game input: keyboard and pointer sources, independent of journal focus.
export function bindMovement({canvas,buttons,held,touch,canMove,onInteract,onEscape,clear,flush=()=>{},cancel=()=>{}}){
const keyDir={ArrowUp:'up',KeyW:'up',w:'up',ArrowDown:'down',KeyS:'down',s:'down',ArrowLeft:'left',KeyA:'left',a:'left',ArrowRight:'right',KeyD:'right',d:'right'};
const pressed=new Map();
const direction=e=>keyDir[e.code]||keyDir[e.key]||keyDir[e.key?.toLowerCase()];
const editing=e=>!!e.target?.closest?.('input,textarea,select,[contenteditable="true"]');
function sync(){held.clear();for(const d of pressed.values())held.add(d);}
function reset(){cancel();pressed.clear();held.clear();touch.clear();}
function down(e){if(e.key==='Escape'){if(onEscape())e.preventDefault();return;}if(editing(e)||e.ctrlKey||e.metaKey||e.altKey)return;if(e.target?.closest?.('[role=tab]')&&['ArrowLeft','ArrowRight'].includes(e.key))return;const d=direction(e);if(d&&canMove()){e.preventDefault();e.stopPropagation();if(pressed.has(e.code||e.key))return;flush();pressed.set(e.code||e.key,d);sync();return;}const k=e.key?.toLowerCase();if(k==='e'&&!e.repeat&&canMove()){e.preventDefault();e.stopPropagation();onInteract();}else if((k==='enter'||k===' ')&&!e.repeat&&e.target?.tagName!=='BUTTON'&&canMove()){e.preventDefault();onInteract();}}
function up(e){if(!pressed.has(e.code||e.key))return;flush();pressed.delete(e.code||e.key);sync();}
window.addEventListener('keydown',down,true);window.addEventListener('keyup',up,true);
function release(e){if(touch.has(e.pointerId)){flush();touch.delete(e.pointerId);}}
for(const b of buttons){b.addEventListener('pointerdown',e=>{if(!canMove())return;e.preventDefault();canvas.focus({preventScroll:true});flush();touch.set(e.pointerId,b.dataset.dir);try{b.setPointerCapture(e.pointerId);}catch{}});for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,release);}
window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);
window.addEventListener('blur',()=>{reset();clear?.();});document.addEventListener('visibilitychange',()=>{if(document.hidden){reset();clear?.();}});
return {reset,focus:()=>canvas.focus({preventScroll:true})};}
