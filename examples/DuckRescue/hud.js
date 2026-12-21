import {icon} from "./icons.js";
import {clamp,shades} from "./lagoon.js";

export const $=id=>document.getElementById(id);
export function button(id,name,label,cls="round") {
  return '<button type="button" id="'+id+'" class="'+cls+'" aria-label="'+label+'" title="'+label+'">'+
      (name?icon(name):"")+(cls.includes("round")?"":"<span>"+label+"</span>")+'</button>';
}
export const counter=(id,name)=>'<div class="badge">'+icon(name)+'<span id="'+id+'"></span></div>';
export function write(id,value) {
  const el=$(id);
  if (el && el.textContent!==String(value)) el.textContent=String(value);
}

export function setUpHud(root,tv=false) {
  $("hud").innerHTML=counter("saved","anchor")+counter("train","boat")+
    (tv?"":button("zoom","zoom","Change view")+button("pause","pause","Pause"));
  root.insertAdjacentHTML("beforeend",'<div id="arrow" hidden>'+icon("anchor")+'</div><div id="tip" class="tip" hidden></div>');
}
export function drawHud(g,id,view,firstTrip=true) {
  const boat=g.players[id];
  const delivered=g.players.reduce((s,p)=>s+p.score,0);
  write("saved",g.mode==="race"?boat.score+" pts":delivered+" / "+g.total);
  write("train",boat.trail.length);
  if(g.players.length>1) $("train").parentElement.style.borderColor=shades[id];
  const target=boat.trail.length ? g.map.home : g.ducks.reduce((closest,d)=>{
    const dist=o=>(o.x-boat.x)**2+(o.z-boat.z)**2;
    return !closest || dist(d)<dist(closest) ? d : closest;
  },null);
  const arrow=$("arrow");
  arrow.hidden=true;
  if(target) {
    const [u,v]=view.projection(target.x,target.z);
    const [cx,cy]=view.projection(boat.x,boat.z);
    if (u<.045 || u>.955 || v<.09 || v>.94) {
      const w=innerWidth,h=innerHeight;
      const dx=(u-cx)*w,dy=(v-cy)*h;
      const a=Math.atan2(dx,-dy);
      const factor=Math.min((dx<0?cx*w-36:(1-cx)*w-36)/Math.abs(dx),
        (dy<0?cy*h-96:(1-cy)*h-Math.min(h*.27,155))/Math.abs(dy));
      arrow.style.setProperty("--a",a+"rad");
      arrow.style.left=clamp(cx*w+dx*factor,35,w-35)+"px";
      arrow.style.top=clamp(cy*h+dy*factor,92,h-50)+"px";
      arrow.classList.toggle("duck",!boat.trail.length);
      arrow.hidden=false;
    }
  }
  let tip="";
  if(firstTrip && !delivered) {
    if(boat.trail.length) tip="Bring them to the red and white ring!";
    else if(g.time<9) tip=$("wheel")?.hidden ? "Tilt to steer. Hold Go to sail!" : "Turn the wheel. Hold Go to sail!";
  }
  $("tip").hidden=!tip || !$("flash")?.hidden;
  write("tip",tip);
}
