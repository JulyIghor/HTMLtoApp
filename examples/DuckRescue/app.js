import { Ocean } from "./view.js";
import { Pilot } from "./input.js";
import { Sounds } from "./sound.js";
import { createGame, step } from "./sim.js";
import { lagoon, skins, costumes, clamp } from "./lagoon.js";
import { chart } from "./chart.js";
import { fromScan } from "./maps.js";
import { createNetwork } from "./network.js";
import { pack, unpack, smooth } from "./wire.js";
import { $, button, counter, setUpHud, drawHud, write } from "./hud.js";
import { icon } from "./icons.js";

const api = window.HTMLtoApp;
const { fullscreen, ar, haptics, presentation, device } = api || {};
const hasScreen = typeof fullscreen?.enter === "function" && !!fullscreen.exit && !!fullscreen.getState;
const ui = $("game"), panel = $("panel");
const caps = {}, sound = new Sounds();
const needs = [0,5,15,35,60];
const names = ["Tiny Tug","Bubble Sub","Hovercraft","Pirate Ship","Speedboat"];
const hats = ["No hat","Sailor","Flower","Pirate","Crown"];
const profile = {saved:0, boat:0, hat:0, audio:true};
try {
  const saved = JSON.parse(localStorage.getItem("duck-rescue-1"));
  if (Number.isSafeInteger(saved?.saved) && saved.saved >= 0) {
    profile.saved = saved.saved;
    for (const key of ["boat","hat"]) {
      if (Number.isInteger(saved[key]) && needs[saved[key]] <= saved.saved) profile[key] = saved[key];
    }
    profile.audio = saved.audio !== false;
  }
} catch {}
sound.setEnabled(profile.audio);
function save() {
  try { localStorage.setItem("duck-rescue-1", JSON.stringify(profile)); }
  catch { notify("Play on! Progress is only saved for this visit."); }
}
let ocean;
try { ocean = new Ocean($("sea")); }
catch (err) {
  $("notice").hidden = false;
  write("notice","Duck Rescue needs WebGL 2. Please reopen the game on a device with 3D graphics enabled.");
  throw err;
}
setUpHud(ui);
ui.insertAdjacentHTML("beforeend",button("exitScreen","close","Exit full screen"));
const exitScreen = $("exitScreen");
exitScreen.hidden = true;
exitScreen.onclick = ()=>changeScreen(false);
$("drive").innerHTML = button("horn","horn","Honk","") + button("go","play","Go","gold");
let pilot = new Pilot(api,caps,notify);
pilot.setActive(false);
const net = createNetwork(api,caps,connection,receive);
let map = lagoon, game = null, seat = 0, far = false, paused = false, waiting = false;
let round = 0, remote = [], lastKeys = new Map(), previous, receivedAt = 0;
let garage, outfit, style, totalBefore, flashTimer, dialogClose, full = false;
let display, displayBusy = false, nextScreen = 0, nextSync = 0, nextBuzz = 0;
let controllerEntered = false, changingScreen = false, focused = true;
let elapsed = 0, lastFrame, lastPaint = -Infinity, dirty = true;
function notify(message) {
  if(panel.open && $("feedback")) return write("feedback", message);
  write("flash",message);
  $("flash").hidden = !message;
  clearTimeout(flashTimer);
  if(message) flashTimer = setTimeout(()=>notify(""),3000);
}
const action = (id,name,label,gold=false)=>button(id,name,label,gold?"gold":"");
function tap(id,fn) {
  const el = $(id);
  if (el) el.onclick = fn;
}
function closePanel() {
  dialogClose = null;
  if(panel.open) panel.close();
  panel.replaceChildren();
  dirty = true;
}
function modal(title,content,cancel=closePanel) {
  dialogClose = cancel;
  panel.innerHTML = '<h2 id="title">'+title+'</h2>'+button("dismiss","close","Close","round dismiss")+
    '<div class="stack">'+content+'</div><p id="feedback" role="status"></p>';
  tap("dismiss",cancel);
  if(!panel.open) panel.showModal();
  panel.scrollTop = 0;
}
panel.oncancel = e=>{ e.preventDefault(); dialogClose?.(); };
function syncMusic() {
  sound.music(!!game && !game.done && !paused && !waiting && focused && !document.hidden);
}
document.addEventListener("pointerdown",()=>{
  if(!inPlayer) return;
  sound.unlock();
  syncMusic();
}, {capture:true});

function homeButtons() {
  if(!inPlayer || game || garage) return;
  $("top").innerHTML = button("audio",profile.audio?"audio":"silent",profile.audio?"Mute":"Sound on") +
    (caps.htmlPresentation ? button("tv","tv","TV screen") : "") +
    (hasScreen && exitScreen.hidden ? button("screen",full?"shrink":"expand",full?"Exit full screen":"Full screen") : "") +
    counter("total","gold");
  write("total",profile.saved);
  $("tv")?.classList.toggle("active",onTV());
  $("play").hidden = $("choices").hidden = false;
  $("play").innerHTML = icon("play")+"<span>Play</span>";
  $("choices").innerHTML = action("modes","gold","Games") +
    (caps.arRoomPlan ? action("room","scan","Room") : "") + action("fleetOpen","boat","Boats");
  tap("play",()=>start("rescue"));
  tap("modes",games);
  tap("room",()=>room());
  tap("fleetOpen",fleet);
  tap("audio",()=>{ toggleAudio(); homeButtons(); });
  tap("tv",toggleTV);
  tap("screen",toggleScreen);
}
function toggleAudio() {
  profile.audio = !profile.audio;
  sound.setEnabled(profile.audio);
  sound.play("tap");
  save();
}
function fleet() {
  garage = true;
  let boat = profile.boat, hat = profile.hat;
  $("cover").hidden = true;
  $("top").innerHTML = button("back","left","Back to menu") + counter("total","gold");
  write("total",profile.saved);
  ui.insertAdjacentHTML("beforeend",'<h2 id="fleet-title">Boathouse</h2><section id="fleet">'+
    ["boat","hat"].map(key=>'<div class="row">'+button(key+"L","left","Previous "+key)+
      '<output id="'+key+'"></output>'+button(key+"R","right","Next "+key)+'</div>').join("")+
    action("choose","ok","Set sail",true)+'</section>');
  const preview = ()=>{
    outfit = {boat,hat};
    write("boat",names[boat]);
    write("hat",hats[hat]);
    const locked = Math.max(needs[boat],needs[hat])-profile.saved;
    $("choose").disabled = locked > 0;
    $("choose").innerHTML = locked > 0 ? icon("lock")+"<span>Rescue "+locked+" more</span>" : icon("ok")+"<span>Choose</span>";
    sound.play("tap");
    dirty = true;
  };
  tap("boatL",()=>{boat=(boat+skins.length-1)%skins.length;preview()});
  tap("boatR",()=>{boat=(boat+1)%skins.length;preview()});
  tap("hatL",()=>{hat=(hat+costumes.length-1)%costumes.length;preview()});
  tap("hatR",()=>{hat=(hat+1)%costumes.length;preview()});
  tap("choose",()=>{profile.boat=boat;profile.hat=hat;save();home()});
  tap("back",home);
  preview();
}
function room(candidate=map) {
  const preview=!!candidate.shore;
  modal(preview?"Your lagoon":"Room scan",
    (preview ? chart(candidate)+
      '<p>Your walls form the shore. Bring the ducks to the striped ring.</p>'+
      action("useRoom","play","Play here",true) :
      '<p>With a grown-up, scan the walls and corners from a safe spot. Your furniture becomes islands.</p>')+
    action("scan","scan",preview?"Scan again":"Scan room",!preview)+action("defaultMap","home","Use original lagoon")+
    '<p class="local">Map not saved. Your TV and nearby crew can see this layout.</p>');
  tap("defaultMap",()=>{map=lagoon;closePanel();notify("Original lagoon selected")});
  tap("useRoom",()=>{map=candidate;start("rescue")});
  tap("scan",async e=>{
    const request = e.currentTarget;
    request.disabled=true;
    write("feedback","Opening the scanner...");
    try {
      const result=await ar.scanRoom();
      if(!request.isConnected) return;
      const next=fromScan(result);
      // Check the largest possible crew before offering to play.
      createGame(next,"rescue",skins.slice(0,4));
      room(next);
    } catch(err) {
      if(request.isConnected) notify(err instanceof RangeError ?
        "Not enough open water. Scan again in a more open space." :
        err.message || "Could not scan. You can still play in the original lagoon.");
    } finally {request.disabled=false;}
  });
}
function games() {
  modal("Choose a game",action("all","boat","Rescue 100 ducks",true)+
    action("golden","gold","Find 10 golden ducks")+
    (caps.nearby ? action("crew","crew","Play nearby") : "")+
    '<p>Honk to gather ducks. Steer them to the striped ring. Hitting a duck in a line ends the round!</p>'+
    '<p>Turn the wheel and hold Go to sail. Release Go to coast. On a keyboard, use the arrows and Space.</p>'+
    action("make","book","Make a game"));
  tap("all",()=>start("rescue"));
  tap("golden",()=>start("treasure"));
  tap("crew",friends);
  tap("make",guide);
}

function guide() {
  const prompt="Read https://htmlto.app/agents.md first. Make a colorful 3D game where I steer a rocket to collect baby stars and lead them home. If I cross my trail, end the round. Add touch controls and an optional TV mode where my iPhone becomes the controller. Make it work offline and give me a ready-to-import .htmltoapp file.";
  modal("Make a game",
    '<p>With a grown-up, paste this into an AI chat. Change the rocket, the stars or the rules to make it yours.</p>'+
    '<p id="prompt" data-copyable></p>'+action("copy","copy","Copy prompt",true)+
    '<p>Open the file in HTML to App. Review it together before you run it. For changes, ask in the same chat and keep the project ID.</p>'+
    action("toGames","left","Back to games"),games);
  write("prompt",prompt);
  tap("toGames",games);
  tap("copy",async e=>{
    const button=e.currentTarget;
    button.disabled=true;
    try {
      const clipboard=caps.clipboard && api.clipboard?.writeText ? api.clipboard : navigator.clipboard;
      if(!clipboard || await clipboard.writeText(prompt)===false) throw new Error();
      if(button.isConnected) write("feedback","Copied! Paste it into your AI chat.");
    } catch {
      if(button.isConnected) write("feedback","Select the prompt and choose Copy.");
    } finally { button.disabled=false; }
  });
}

function friends() {
  modal("Nearby crew",'<p>Ask friends to open Duck Rescue. One player hosts. Everyone else joins and checks the pairing code.</p>'+
    (map.shore ? '<p>Hosting shares your lagoon outline and landmarks with the crew.</p>'+action("original","home","Use original lagoon") : "")+
    action("host","anchor",map.shore?"Host my lagoon":"Host a game",true)+action("join","crew","Join a friend"),home);
  tap("original",()=>{map=lagoon;friends()});
  for(const kind of ["host","join"]) tap(kind,async e=>{
    const trigger=e.currentTarget;
    $("host").disabled=$("join").disabled=true;
    write("feedback","Connecting nearby...");
    try {
      if(await net[kind]()) lobby();
    } catch {
      if(trigger.isConnected) {
        notify("Could not connect. Allow Nearby access or try again.");
        $("host").disabled=$("join").disabled=false;
      }
    }
  });
}
function lobby() {
  const hosting=net.role==="host";
  modal("Nearby crew",'<p id="paired"></p>'+(hosting ?
      action("team","crew","Rescue together",true)+action("race","boat","Most ducks wins")+
      action("treasure","gold","Golden ducks") : "")+action("leave","close","Leave"),home);
  const count=net.peers.length;
  write("paired",hosting ? count ? (count+1)+" captains ready!" : "Waiting for friends to join..." :
    count ? "Ready! Your friend will start the game." : "Waiting to pair with a host...");
  for(const key of ["team","race","treasure"]) {
    if(!hosting) break;
    $(key).disabled=!count;
    tap(key,()=>start(key==="team"?"rescue":key));
  }
  tap("leave",home);
}
function connection(event,id) {
  if(event==="closed" || (event==="lost" && game && remote.includes(id))) {
    if(game || panel.open) {
      home();
      notify("Crew disconnected. You can play solo or reconnect.");
    }
  } else if(!game) lobby();
  else if(event==="paired" && net.role==="host") net.send({t:"busy"},id);
}

function receive(packet,id) {
  if(net.role==="host") {
    if(!game || packet.t!=="keys" || packet.round!==round || !remote.includes(id)) return;
    const {gas,steer,horn,heading}=packet;
    if(!Number.isFinite(gas) || !Number.isFinite(steer) || typeof horn!=="boolean") return;
    lastKeys.set(id,{gas:clamp(gas,0,1),steer:clamp(steer,-1,1),horn,
      heading:Number.isFinite(heading)?clamp(heading,-Math.PI,Math.PI):undefined,at:performance.now()});
    return;
  }
  if(packet.t==="busy") {
    home();
    return notify("Game in progress. Join before your friend presses Play.");
  }
  const info=unpack(packet);
  if(!info || info.seat===0 || net.role!=="guest") return;
  if(!game || round!==info.round) {
    round=info.round;
    seat=info.seat;
    style=info.style;
    previous=null;
    game=info.g;
    openWater(info.paused);
  } else {
    if(game.done || seat!==info.seat || game.players.length!==info.g.players.length || game.mode!==info.g.mode) return;
    previous=game;
    game=info.g;
    const before=previous.players[seat], now=game.players[seat];
    if(now.horn>before.horn) cue("horn");
    if(now.score>before.score) reward(now.score-before.score);
    else if(now.trail.length>before.trail.length) cue("catch");
  }
  receivedAt=performance.now();
  if(waiting!==info.paused) {
    waiting=info.paused;
    pilot.setActive(!waiting && !paused);
    syncMusic();
    if(!paused) notify(waiting?"Host paused the game":"All aboard!");
  }
  if(game.done) finish();
}
function sync(now) {
  if(!game || !net.role || now<nextSync) return;
  nextSync=now+(game.done || paused || waiting?400:100);
  if(net.role==="host") {
    remote.forEach((id,i)=>net.send(pack(game,round,i+1,style,paused,far),id));
  } else if(!game.done) {
    const controls=paused || waiting ? {gas:0,steer:0,horn:false} : pilot.read();
    net.send({t:"keys",round,...controls});
  }
}

function home() {
  ui.classList.remove("voyage");
  closePanel();
  game=null;
  paused=waiting=false;
  syncMusic();
  garage=false;
  remote=[];
  net.leave();
  lastKeys.clear();
  pilot.setActive(false);
  $("top").hidden=$("cover").hidden=false;
  for(const id of ["controls","hud","tip","arrow"]) $(id).hidden=true;
  $("fleet")?.remove();
  $("fleet-title")?.remove();
  notify("");
  homeButtons();
  dirty=true;
}
function start(mode) {
  seat=0;
  lastKeys.clear();
  round=Date.now();
  style=costumes[profile.hat];
  remote=net.peers;
  game=createGame(map,mode,[skins[profile.boat],...remote.map((_,i)=>skins[(profile.boat+1+i)%skins.length])]);
  openWater();
}
function openWater(hostPaused=false) {
  ui.classList.add("voyage");
  closePanel();
  totalBefore=profile.saved;
  paused=far=false;
  waiting=hostPaused;
  nextSync=nextScreen=0;
  notify("");
  $("top").hidden=$("cover").hidden=true;
  $("hud").hidden=$("controls").hidden=false;
  $("zoom").classList.remove("active");
  $("train").parentElement.style.borderColor="";
  pilot.setActive(!waiting);
  sound.unlock();
  syncMusic();
  sound.play("start");
  dirty=true;
}
function cue(type,count=1) {
  sound.play(type,count);
  const now=performance.now();
  if(caps.haptics && now>nextBuzz) {
    nextBuzz=now+220;
    haptics.impact(type==="bump"?"soft":"light").catch(()=>{});
  }
}
function reward(n) {
  cue("rescue",n);
  const before=profile.saved;
  profile.saved+=n;
  const unlocked=needs.findLastIndex(x=>before<x && x<=profile.saved);
  if(!onTV()) notify(unlocked>0 ? "New boat! "+names[unlocked] : "+"+n+" home!");
  save();
}
function finish() {
  paused=waiting=false;
  syncMusic();
  pilot.setActive(false);
  nextSync=nextScreen=0;
  dirty=true;
  notify("");
  const lost=game.hitBy!==null;
  if(lost) cue("bump");
  else sound.play("finish");
  const scores=game.players.map(p=>p.score);
  const winners=scores.filter(s=>s===Math.max(...scores)).length;
  const message=game.mode==="race" ? (winners>1?"A tie!":"Boat "+(scores.indexOf(Math.max(...scores))+1)+" wins!") : "All home!";
  const who=game.hitBy===seat?"Your boat":"Boat "+(game.hitBy+1);
  const summary=lost ? who+" bumped a duckling! Take a wider turn around the line." : game.total+" ducklings reunited with Mama!";
  modal(lost?"Game over":message,'<p>'+summary+'</p>'+
    (lost?'<p>'+scores.reduce((a,b)=>a+b,0)+' of '+game.total+' home</p>':"")+
    (scores.length>1?'<p>'+scores.map((s,i)=>(i===seat?"You":"Boat "+(i+1))+" "+s).join(" / ")+'</p>':"")+
    (net.role==="guest"?"":action("again","play",lost?"Try again":"Play again",true))+action("done","home","Main menu"),home);
  tap("again",()=>start(game.mode));
  tap("done",home);
}

function resume() {
  closePanel();
  paused=false;
  nextSync=nextScreen=0;
  pilot.setActive(!waiting);
  sound.unlock();
  syncMusic();
}
function pause() {
  if(!game || game.done) return;
  paused=true;
  syncMusic();
  dirty=true;
  pilot.setActive(false);
  nextSync=nextScreen=0;
  modal("Pit stop",action("resume","play","Continue",true)+
    (caps.accelerometer ? action("tilt","tilt","Use tilt steering"):"")+
    '<div class="row">'+action("sound",profile.audio?"audio":"silent",profile.audio?"Mute":"Sound on")+
    (caps.htmlPresentation?action("toggleTV","tv",onTV()?"Stop TV":"TV"):"")+"</div>"+
    (hasScreen?action("full",full?"shrink":"expand",full?"Exit full screen":"Full screen"):"")+
    action("return","home",net.role?"Leave crew":"Main menu"),resume);
  tap("resume",resume);
  tap("return",home);
  tap("tilt",async ()=>{
    resume();
    if(await pilot.toggleTilt()) notify("Tilt to turn. Hold Go to sail.");
  });
  tap("sound",()=>{toggleAudio();pause()});
  tap("toggleTV",toggleTV);
  tap("full",toggleScreen);
}
tap("pause",pause);
tap("zoom",()=>{far=!far;$("zoom").classList.toggle("active",far);dirty=true;});
function screenState(active,custom=full && !exitScreen.hidden) {
  const wasFull=full;
  full=!!active;
  if(!full) controllerEntered=false;
  const canReplace=full && fullscreen?.supportsCustomCloseButton===true;
  ui.classList.toggle("with-exit",canReplace);
  exitScreen.hidden=!(canReplace && custom);
  homeButtons();
  if(game && paused) pause();
  // A widget or shortcut can put this page in fullscreen before or after load.
  // Calling enter again changes the existing host's close control in place.
  if(canReplace && !wasFull && !changingScreen) void changeScreen(true);
}
async function changeScreen(enter) {
  if(!hasScreen || changingScreen) return false;
  changingScreen=true;
  const custom=enter && fullscreen.supportsCustomCloseButton===true;
  try {
    const result=enter
      ? await (custom ? fullscreen.enter({showCloseButton:false}) : fullscreen.enter())
      : await fullscreen.exit();
    screenState(result,custom);
    return full===enter;
  } catch {
    notify("Full screen is unavailable in this view.");
    return false;
  } finally { changingScreen=false; }
}
function toggleScreen() { return changeScreen(!full); }

const onTV=()=>!!(display?.mode==="html" && display.presenting && display.session);
async function controllerScreen(connected) {
  if(!hasScreen || !focused || document.hidden) return;
  if(connected && !full) {
    controllerEntered=await changeScreen(true);
  } else if(!connected && controllerEntered) {
    controllerEntered=false;
    // The player revokes TV access on lock. That is not a request to exit.
    if(device?.isFocused && !await device.isFocused().catch(()=>false)) return;
    if(focused && !document.hidden && !onTV()) await changeScreen(false);
  }
}
function updateTV(state) {
  const before=onTV();
  display=state;
  if(before!==onTV()) {
    pilot.reset();
    ui.classList.toggle("controller",onTV());
    $("sea").style.visibility=onTV()?"hidden":"";
    $("pad").hidden=!onTV();
    $("tip").hidden=$("arrow").hidden=true;
    void controllerScreen(onTV());
  }
  nextScreen=0;
  dirty=true;
  $("tv")?.classList.toggle("active",onTV());
  if($("toggleTV")) $("toggleTV").innerHTML=icon("tv")+"<span>"+(onTV()?"Stop TV":"TV")+"</span>";
}
async function toggleTV(e) {
  const trigger=e.currentTarget;
  trigger.disabled=true;
  try {
    if(onTV() || display?.pending) await presentation.stop();
    else {
      // Request the display from the final presenter, not the window we leave.
      await controllerScreen(true);
      await presentation.startHTML({path:"DuckRescue/screen.html"});
    }
    updateTV(await presentation.getState());
    if(!onTV() && !display?.pending) await controllerScreen(false);
    notify(onTV()?"TV connected. Steer here and watch the TV.":
      display?.pending?"Connect an external screen. Tap TV again to cancel.":"TV off");
  } catch {
    if(!onTV()) await controllerScreen(false);
    notify("Connect a screen and allow TV access to play there.");
  }
  finally {trigger.disabled=false;}
}
async function sendScreen(now) {
  if(!onTV() || displayBusy || now<nextScreen) return;
  displayBusy=true;
  nextScreen=now+(!game || game.done || paused ? 600 : 66);
  try {
    const frame=game?pack(game,round,seat,style,paused || waiting,far):{t:"lobby"};
    await presentation.postMessage(display.session,JSON.stringify(frame));
  } catch { /* Reconnect on the next display state update. */ }
  finally {displayBusy=false;}
}
function stop() {
  controllerEntered=false;
  if(game && !game.done && !paused) pause();
  sound.suspend();
  if(onTV() || display?.pending) presentation.stop().catch(()=>{});
}
document.addEventListener("visibilitychange",()=>{
  if(document.hidden) stop();
  lastFrame=undefined;
  dirty=true;
});
addEventListener("htmltoapp-suspend",stop);
addEventListener("htmltoapp-focuschange",e=>{
  focused=e.detail.focused;
  syncMusic();
  if(!focused) controllerEntered=false;
});
addEventListener("pagehide",stop);
addEventListener("htmltoapp-displaychange",e=>updateTV(e.detail));
addEventListener("htmltoapp-fullscreenchange",e=>screenState(e.detail.fullscreen));
addEventListener("keydown",e=>{
  if(e.repeat || !inPlayer || panel.open) return;
  if(e.code==="Escape" && full) {
    void changeScreen(false);
  } else if(e.code==="Escape" || e.code==="KeyP") {
    if(game) pause();
    else if(garage) home();
  } else if(e.code==="KeyF" && hasScreen) toggleScreen();
});
function tick(dt) {
  elapsed+=dt;
  if(!game || game.done || paused || seat!==0) return;
  const now=performance.now();
  const inputs=[pilot.read(),...remote.map(id=>{
    const item=lastKeys.get(id);
    return item && now-item.at<450 ? item : {};
  })];
  for (const {type,player,count} of step(game,inputs,dt)) {
    if(type==="finish") finish();
    else if(player===seat) {
      if(type==="rescue") reward(count);
      else cue(type,count);
    }
  }
}
function paint(now) {
  dirty=false;
  if(onTV()) {
    write("tvStatus",waiting?"Host paused":"TV connected");
    return;
  }
  if(!game) {
    ocean.cover(elapsed,skins[garage?outfit.boat:profile.boat],
      garage?costumes[outfit.hat]:profile.hat?costumes[profile.hat]:"sailor",!!garage);
    return;
  }
  const view=seat && !game.done && !waiting ? smooth(previous,game,clamp((now-receivedAt)/100,0,1)) : game;
  ocean.draw(view,seat,view.time,style,far);
  drawHud(view,seat,ocean,totalBefore===0);
  if(waiting) {write("tip","Waiting for the host");$("tip").hidden=false}
}
let remainder=0;
function run(seconds) {
  remainder+=seconds;
  while(remainder>=1/60-1e-8) {tick(1/60);remainder-=1/60;}
  const now=performance.now();
  sync(now);
  if(onTV()) void sendScreen(now);
  if(dirty || (!onTV() && now-lastPaint>=(game?15:32) && !panel.open && !waiting && !game?.done)) {
    paint(now);
    lastPaint=now;
  }
}
function frame(now) {
  if(!document.hidden) run(clamp((now-(lastFrame??now))*.001,0,.12));
  lastFrame=now;
  requestAnimationFrame(frame);
}
window.advanceTime=ms=>{
  dirty=true;
  run(clamp(Number(ms)||0,0,60000)*.001);
  lastFrame=performance.now();
};
addEventListener("resize",()=>{ocean.resize();dirty=true;});

window.render_game_to_text=()=>JSON.stringify({
  mode:game?.done?(game.hitBy===null?"finished":"game-over"):paused?"paused":game?.mode || (garage?"boathouse":inPlayer?"home":"open in HTML to App"),
  menu:panel.open ? $("title").textContent : undefined, seat, saved:profile.saved, far, screen:onTV(),
  fullscreen:full, customExit:!exitScreen.hidden,
  music:!!sound.song,
  ...(game ? {
    controls:{tilt:pilot.tilt, wheel:pilot.wheel, go:$("go").classList.contains("pressed")},
    axes:"x right, z down. North is 0, angles clockwise in radians.",
    home:game.map.home, shore:game.map.shore, total:game.total, free:game.ducks.length, time:game.time,
    boats:game.players.map(({x,z,a,speed,skin,trail,score,horn})=>({x,z,a,speed,skin,following:trail.length,score,horn})),
    ducks:game.ducks.map(({x,z})=>[x,z]), islands:game.map.islands
  }:{})
},(k,v)=>typeof v==="number"?Math.round(v*100)/100:v);
async function init() {
  if(!inPlayer) return;
  homeButtons();
  try { Object.assign(caps,await device?.getCapabilities?.()); } catch {}
  caps.arRoomPlan &&= typeof ar?.scanRoom === "function";
  caps.htmlPresentation &&= !!(presentation?.startHTML && presentation.stop && presentation.postMessage && presentation.getState);
  caps.haptics &&= typeof haptics?.impact === "function";
  caps.nearby &&= !!(api.nearby?.host && api.nearby.join && api.nearby.send && api.nearby.disconnect);
  caps.accelerometer &&= !!(api.motion?.start && api.motion.stop);
  pilot.motion=caps.accelerometer && api.motion;
  homeButtons();
  if(hasScreen) {
    try { screenState(await fullscreen.getState()); } catch {}
  }
  if(caps.htmlPresentation) presentation.getState().then(updateTV).catch(()=>{});
}
init();
requestAnimationFrame(frame);
