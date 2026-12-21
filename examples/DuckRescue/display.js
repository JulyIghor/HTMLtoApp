// The entire display page is embedded at package time for the original
// one-document presentation API. It receives state, never pixels or files.
import {Ocean} from "./view.js";
import {smooth,unpack} from "./wire.js";
import {$,setUpHud,drawHud,write} from "./hud.js";

const view=new Ocean($("sea"));
setUpHud($("game"),true);
let previous, frame, last=0, timer=0;
const status=$("flash");
function cover() {
  view.cover(0);
  $("hud").hidden=$("arrow").hidden=$("tip").hidden=true;
  status.hidden=false;
  write("flash","Duck Rescue • Press Play on your device");
}
function draw(now) {
  timer=0;
  if (!frame) return cover();
  const g=smooth(previous,frame.g,Math.min(1,(now-last)/66));
  view.draw(g,frame.seat,g.time,frame.style,frame.far);
  $("hud").hidden=false;
  status.hidden=!(g.done || frame.paused);
  if (!status.hidden) write("flash",g.done?(g.hitBy===null?"Everyone is home!":"Game over. A boat bumped a duckling!"):"Paused");
  drawHud(g,frame.seat,view,false);
  if (now-last<85) timer=requestAnimationFrame(draw);
}
function render() {
  if (!timer) timer=requestAnimationFrame(draw);
}
addEventListener("resize",()=>{view.resize();render()});
addEventListener("htmltoapp-displaymessage",({detail})=>{
  try {
    const packet=JSON.parse(detail.message);
    if(packet.t==="lobby") {frame=null;render();return}
    const incoming=unpack(packet);
    if(!incoming) return;
    previous=frame?.round===incoming.round ? frame.g : incoming.g;
    frame=incoming;
    last=performance.now();
    render();
  } catch { /* The next valid snapshot is sufficient to recover. */ }
});
cover();
window.HTMLtoAppDisplay?.postMessage("ready").catch(()=>{});
