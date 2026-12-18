/* Hayakkom Factory: the 3D world (three.js r149, MIT, in three.min.js next to this file).
   A glass hall in Cairo: the pyramids, the Sphinx, the Nile with yachts and feluccas, the airport. Inside, the agents
   are people at their stations, clients ride the line Enquiry → Planning → Quote → Boarding gate, fly to the Egypt
   table and move along their routes; partners are small buildings (green = on board, brown = not yet).
   The main page (index.html) owns the data. It calls HK3D.init(api) once, HK3D.update() when the data, filter or
   selection changes, and HK3D.visit / think / say while you chat with an agent. */
(function(){
"use strict";
var W = window.HK3D = { ok:false, labels:true };
var T = window.THREE;
var F, S, scene, camera, renderer, host, tagsEl, ray, sun, hemi, amb, dyn, selRing = null, sky, skyTex, stars;
var people = {}, clientObjs = [], partnerObjs = [], pickables = [], lamps = [], cityMats = [], belt = null, screens = {}, boats = [], jet = null;
var orbit = { tx:2, ty:0, tz:-4, r:68, th:0.38, ph:0.98, goal:null, follow:false };
var TABLE = { x:4, z:-11, top:1.25 };
var ST = {
  zara:  {x:-24, z:2,   label:"ENQUIRY"},
  rafiq: {x:-15, z:2,   label:"PLANNING"},
  amin:  {x:-6,  z:2,   label:"QUOTE & PAYMENT"},
  jisr:  {x:-24, z:-13, label:"PARTNERS"},
  rawaj: {x:24,  z:-14, label:"MARKETING"},
  master:{x:20,  z:2,   label:"DUTY MANAGER"}
};
/* how each agent looks: professional outfits, with the agent colour as tie, scarf or shirt and on the name badge */
var LOOK = {
  zara:  {female:true, skirt:true, suit:0x22304d, skirtC:0x2f3544, shirt:0xf4f1ea, scarf:0x2bb3a8, hair:0x2a1c14, hairStyle:"bun", skin:0xd9a67e},
  rafiq: {suit:0x3d4c63, shirt:0xf4f6f8, tie:0x5b9cf0, hair:0x1d1612, hairStyle:"short", skin:0xc68d63},
  amin:  {suit:0x2a2e35, shirt:0xffffff, tie:0x2e8b57, hair:0x2b2b2b, hairStyle:"neat", skin:0xd2a07a, glasses:true},
  jisr:  {suit:0x5f5040, shirt:0xf1ede4, tie:0x8b6fd6, hair:0x24170f, hairStyle:"short", skin:0xb98058},
  rawaj: {suit:0x1f2a44, shirt:0xef9a4b, hair:0x3a2618, hairStyle:"styled", skin:0xc99470},
  master:{suit:0x161d2b, shirt:0xffffff, tie:0xc9a245, hair:0x9a9a9a, hairStyle:"neat", skin:0xc68d63, scale:1.2}
};
var LINE_X = [-24, -15, -6], GATE = {x:12, z:5}, HOME = {x:28, z:6}, DOOR = new T.Vector3(32, 3.5, 6);
var AISLE = 6.4;
var TOD = {
  morning:{top:0x6fa8dc, hor:0xf3d7b5, sun:0xffd7a3, si:.85, sp:[-70,40,40],  hemi:.5,  lamp:0,  city:0,   stars:0},
  midday: {top:0x4f8fd6, hor:0xcfe6f5, sun:0xffffff, si:1.0, sp:[15,90,25],   hemi:.55, lamp:0,  city:0,   stars:0},
  sunset: {top:0x3b4f8f, hor:0xf2925f, sun:0xff8a3d, si:.8,  sp:[90,18,-30],  hemi:.32, lamp:.5, city:.45, stars:.15},
  night:  {top:0x02040d, hor:0x0d1a3a, sun:0x6f86d6, si:.12, sp:[-30,60,-40], hemi:.08, lamp:1,  city:1,   stars:1}
};
var tod = null, todFrom = null, todT = 1, todCur = null;

/* ---------------- helpers: soft rounded shapes and shared materials ---------------- */
function rnd(seed){ return function(){ seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
var GC = {}, MC = {};
function rgeo(w, h, d, r){
  var k = [w,h,d,r].join(); if(GC[k]) return GC[k];
  r = Math.max(.004, Math.min(r, w/2-.01, h/2-.01, d/2-.01));
  var iw = w-2*r, ih = h-2*r, cr = Math.min(r*.8, iw/2-.001, ih/2-.001), s = new T.Shape(), x = -iw/2, y = -ih/2;
  if(cr > .003){ s.moveTo(x+cr,y); s.lineTo(x+iw-cr,y); s.quadraticCurveTo(x+iw,y,x+iw,y+cr); s.lineTo(x+iw,y+ih-cr); s.quadraticCurveTo(x+iw,y+ih,x+iw-cr,y+ih); s.lineTo(x+cr,y+ih); s.quadraticCurveTo(x,y+ih,x,y+ih-cr); s.lineTo(x,y+cr); s.quadraticCurveTo(x,y,x+cr,y); }
  else { s.moveTo(x,y); s.lineTo(x+iw,y); s.lineTo(x+iw,y+ih); s.lineTo(x,y+ih); s.lineTo(x,y); }
  var g = new T.ExtrudeGeometry(s, {depth:Math.max(.002, d-2*r), bevelEnabled:true, bevelSegments:3, bevelSize:r, bevelThickness:r, curveSegments:5});
  g.center(); return GC[k] = g;
}
function mat(c, o){
  o = o || {}; var k = c + "|" + JSON.stringify(o); if(MC[k]) return MC[k];
  var m = new T.MeshStandardMaterial({color:c, roughness:o.r!=null?o.r:.55, metalness:o.m||0});
  if(o.e!=null){ m.emissive = new T.Color(o.e); m.emissiveIntensity = o.ei!=null?o.ei:1; }
  if(o.t!=null){ m.transparent = true; m.opacity = o.t; m.depthWrite = false; }
  if(o.ds) m.side = T.DoubleSide;
  return MC[k] = m;
}
function own(c, o){ return mat(c, o).clone(); }  /* a material of its own, for things that change colour or glow */
function mesh(geo, m, x, y, z, parent, shadow){ var me = new T.Mesh(geo, m); me.position.set(x||0, y||0, z||0); if(shadow !== false){ me.castShadow = true; me.receiveShadow = true; } (parent||scene).add(me); return me; }
function rbox(w, h, d, r, m, x, y, z, parent, shadow){ return mesh(rgeo(w,h,d,r), m, x, y, z, parent, shadow); }
function cyl(rt, rb, h, m, x, y, z, parent, seg, shadow){ return mesh(new T.CylinderGeometry(rt, rb, h, seg||24), m, x, y, z, parent, shadow); }
function canvasTex(w, h, draw){ var c = document.createElement("canvas"); c.width = w; c.height = h; var g = c.getContext("2d"); draw(g, w, h); var t = new T.CanvasTexture(c); t.anisotropy = 4; t._c = c; t._g = g; return t; }
function roundRect(g, x, y, w, h, r){ g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); }
function panelText(text, w, h, col, bg, size){
  var tex = canvasTex(1024, Math.round(1024*h/w), function(g, cw, ch){ if(bg){ g.fillStyle = bg; roundRect(g, 0, 0, cw, ch, ch*.25); g.fill(); } g.fillStyle = col; g.font = "700 "+(size||Math.round(ch*0.5))+"px system-ui,Segoe UI,Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, cw/2, ch/2+2); });
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({map:tex, transparent:true, depthWrite:false}));
}
function sprite(text, col, scale, bg){
  var tex = canvasTex(512, 128, function(g){
    g.font = "600 46px system-ui,Segoe UI,Arial"; g.textAlign = "center"; g.textBaseline = "middle";
    if(bg){ var tw = Math.min(500, g.measureText(text).width + 44); g.fillStyle = bg; roundRect(g, 256-tw/2, 22, tw, 84, 36); g.fill(); g.fillStyle = col; g.fillText(text, 256, 66); }
    else { g.lineWidth = 9; g.strokeStyle = "rgba(10,16,20,.8)"; g.strokeText(text, 256, 64); g.fillStyle = col; g.fillText(text, 256, 64); }
  });
  var s = new T.Sprite(new T.SpriteMaterial({map:tex, depthWrite:false, transparent:true})); s.scale.set(4*(scale||1), 1*(scale||1), 1); return s;
}
function Tll(ll, up){ return new T.Vector3(TABLE.x + (ll[0]-30.95)*1.7, TABLE.top + 0.5 + (up||0), TABLE.z - (ll[1]-26.8)*1.7); }
function ease(a, b, k){ return a + (b-a)*k; }
function angEase(a, b, k){ var d = ((b - a + Math.PI*3) % (Math.PI*2)) - Math.PI; return a + d*k; }

/* ---------------- people ---------------- */
var PG = null;
function pgeo(){
  if(PG) return PG;
  PG = {
    leg: new T.CapsuleGeometry(.085, .6, 4, 12), legF: new T.CapsuleGeometry(.062, .62, 4, 12),
    shoe: rgeo(.13, .08, .26, .035), heel: rgeo(.1, .09, .22, .03),
    torso: new T.CapsuleGeometry(.2, .42, 6, 18), arm: new T.CapsuleGeometry(.058, .5, 4, 12), hand: new T.SphereGeometry(.052, 12, 10),
    neck: new T.CylinderGeometry(.065, .07, .14, 14), head: new T.SphereGeometry(.17, 28, 20),
    cap: new T.SphereGeometry(.182, 28, 16, 0, Math.PI*2, 0, Math.PI*.52), back: new T.SphereGeometry(.18, 20, 14, 0, Math.PI*2, Math.PI*.3, Math.PI*.4),
    bun: new T.SphereGeometry(.085, 14, 12), long: new T.CapsuleGeometry(.15, .28, 4, 14), quiff: rgeo(.24, .07, .14, .03),
    eye: new T.SphereGeometry(.021, 10, 8), smile: new T.TorusGeometry(.042, .007, 6, 14, Math.PI),
    lens: new T.TorusGeometry(.046, .007, 8, 20), bridge: new T.CylinderGeometry(.005, .005, .05, 6),
    vee: (function(){ var s = new T.Shape(); s.moveTo(-.085, .07); s.lineTo(.085, .07); s.lineTo(0, -.16); s.lineTo(-.085, .07); return new T.ShapeGeometry(s); })(),
    tie: rgeo(.06, .3, .025, .01), scarf: new T.TorusGeometry(.12, .035, 8, 20), badge: rgeo(.07, .045, .015, .008),
    skirt: new T.CylinderGeometry(.215, .2, .44, 22), dress: new T.CylinderGeometry(.2, .3, .7, 22)
  };
  return PG;
}
function person(o){
  var G = pgeo(), g = new T.Group(), body = new T.Group(), small = !!o.small; g.add(body);
  var skin = mat(o.skin||0xc99470, {r:.62}), suit = mat(o.suit||0x2a2e35, {r:.52}), hairM = mat(o.hair||0x222222, {r:.75}), shoeM = mat(0x16191d, {r:.3, m:.25});
  function add(geo, m, x, y, z, parent){ var me = new T.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = !small; (parent||body).add(me); return me; }
  function leg(x){
    var p = new T.Group(); p.position.set(x, .92, 0); body.add(p);
    add(o.skirt ? G.legF : G.leg, o.skirt ? mat(o.tights||0xb98d70, {r:.45}) : mat(o.pants||o.suit||0x2a2e35, {r:.55}), 0, -.44, 0, p);
    add(o.skirt ? G.heel : G.shoe, shoeM, 0, -.85, .05, p); return p;
  }
  var legL = leg(-.1), legR = leg(.1);
  if(o.skirt) add(G.skirt, mat(o.skirtC||o.suit, {r:.6}), 0, .73, 0);
  if(o.dress) add(G.dress, mat(o.dress, {r:.6}), 0, .62, 0);
  var torso = new T.Group(); torso.position.y = .95; body.add(torso);
  var tor = add(G.torso, suit, 0, .42, 0, torso); tor.scale.set(o.female ? 1.0 : 1.16, 1, .74);
  if(o.shirt != null) add(G.vee, mat(o.shirt, {r:.5, ds:true}), 0, .63, .152, torso);
  if(o.tie != null) add(G.tie, mat(o.tie, {r:.35}), 0, .5, .158, torso);
  if(o.scarf != null){ var sc = add(G.scarf, mat(o.scarf, {r:.5}), 0, .74, 0, torso); sc.rotation.x = Math.PI/2; }
  if(o.accent != null) add(G.badge, mat(o.accent, {r:.3, e:o.accent, ei:.3}), -.11, .56, .155, torso);
  add(G.neck, skin, 0, .81, 0, torso);
  var head = new T.Group(); head.position.y = .86; torso.add(head);
  var hd = add(G.head, skin, 0, .15, 0, head); hd.scale.set(1, 1.08, 1);
  var cap = add(G.cap, hairM, 0, .165, -.01, head); cap.scale.set(1, o.hairStyle === "styled" ? 1.1 : 1, 1);
  add(G.back, hairM, 0, .16, -.02, head);
  if(o.hairStyle === "bun") add(G.bun, hairM, 0, .3, -.15, head);
  if(o.hairStyle === "long") add(G.long, hairM, 0, -.02, -.1, head);
  if(o.hairStyle === "styled"){ var q = add(G.quiff, hairM, 0, .33, .04, head); q.rotation.x = -.3; }
  var eyeM = mat(0x1a1410, {r:.3});
  add(G.eye, eyeM, -.062, .17, .152, head); add(G.eye, eyeM, .062, .17, .152, head);
  if(!small){ var sm = add(G.smile, mat(0x7a3b2e, {r:.5}), 0, .095, .158, head); sm.rotation.z = Math.PI; }
  if(o.glasses){ var gm = mat(0x111111, {r:.3, m:.5}); add(G.lens, gm, -.062, .17, .17, head); add(G.lens, gm, .062, .17, .17, head); var br = add(G.bridge, gm, 0, .175, .172, head); br.rotation.z = Math.PI/2; }
  function arm(x){ var p = new T.Group(); p.position.set(x, .7, 0); torso.add(p); add(G.arm, suit, 0, -.3, 0, p); add(G.hand, skin, 0, -.62, 0, p); return p; }
  var w = o.female ? .235 : .275, armL = arm(-w), armR = arm(w);
  g.scale.setScalar(o.scale||1);
  g.userData = {legL:legL, legR:legR, armL:armL, armR:armR, torso:torso, head:head, body:body, ph:Math.random()*6, wt:0};
  return g;
}
/* natural movement: every joint eases toward a target pose, so nothing snaps */
function animPerson(p, mode, t, dt){
  var u = p.userData, k = Math.min(1, dt*7), ph = u.ph, L = {aLx:.05, aLz:.07, aRx:.05, aRz:-.07, lL:0, lR:0, hx:0, hy:0, hz:0, by:0, tz:0};
  var wander = .28*Math.sin(t*.31+ph) + .12*Math.sin(t*.83+ph*2);
  if(mode !== "walk" && u.waveUntil && u.waveUntil > performance.now()) mode = "wave";
  if(mode === "wave"){
    L.aRz = -2.45 + Math.sin(t*9)*.28; L.aRx = -.15; L.aLx = .05; L.hy = .1*Math.sin(t*1.3); L.hx = -.06;
  } else if(mode === "walk"){
    u.wt += dt*7.5; var s = Math.sin(u.wt);
    L.lL = s*.5; L.lR = -s*.5; L.aLx = -s*.4; L.aRx = s*.4; L.by = Math.abs(Math.cos(u.wt))*.035; L.hy = wander*.3;
  } else if(mode === "work"){
    var look = Math.sin(t*.23+ph) > .82;                 /* now and then they look up from the laptop */
    L.aLx = -.95 + Math.sin(t*11+ph)*.04; L.aRx = -.95 + Math.cos(t*12+ph)*.04; L.aLz = .12; L.aRz = -.12;
    L.hx = look ? -.05 : .22; L.hy = look ? wander : wander*.2;
  } else if(mode === "think"){
    L.aRx = -2.05; L.aRz = -.55; L.aLx = -.75; L.aLz = .55; L.hz = .1; L.hx = -.05; L.hy = .15*Math.sin(t*.7);
  } else if(mode === "talk"){
    L.aRx = -.9 + Math.sin(t*2.6+ph)*.35; L.aRz = -.25; L.aLx = -.3; L.hx = Math.sin(t*5)*.06; L.hy = wander*.4;
  } else if(mode === "sit"){
    L.lL = -1.5; L.lR = -1.5; L.aLx = -.55; L.aRx = -.55; L.hy = wander;
  } else { L.hy = wander; L.tz = Math.sin(t*.5+ph)*.015; }
  var w = mode === "walk";
  u.armL.rotation.x = ease(u.armL.rotation.x, L.aLx, w?1:k); u.armL.rotation.z = ease(u.armL.rotation.z, L.aLz, k);
  u.armR.rotation.x = ease(u.armR.rotation.x, L.aRx, w?1:k); u.armR.rotation.z = ease(u.armR.rotation.z, L.aRz, k);
  u.legL.rotation.x = ease(u.legL.rotation.x, L.lL, w?1:k); u.legR.rotation.x = ease(u.legR.rotation.x, L.lR, w?1:k);
  u.head.rotation.x = ease(u.head.rotation.x, L.hx, k*.6); u.head.rotation.y = ease(u.head.rotation.y, L.hy, k*.5); u.head.rotation.z = ease(u.head.rotation.z, L.hz, k*.6);
  u.body.position.y = ease(u.body.position.y, L.by, w?1:k); u.body.rotation.z = ease(u.body.rotation.z, L.tz, k);
  u.torso.scale.y = 1 + Math.sin(t*1.7+ph)*.012;                       /* breathing */
}

/* ---------------- the hall, the views outside, the table ---------------- */
function buildWorld(){
  hemi = new T.HemisphereLight(0xdfefff, 0x5a4a30, .55); scene.add(hemi);
  amb = new T.AmbientLight(0xffffff, .08); scene.add(amb);
  sun = new T.DirectionalLight(0xffffff, 1.0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  var sc = sun.shadow.camera; sc.left = -50; sc.right = 50; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 260; sun.shadow.bias = -0.0005;
  scene.add(sun); scene.add(sun.target); sun.target.position.set(0, 0, -5);
  scene.fog = new T.Fog(0xcfe6f5, 180, 560);

  /* sky dome and stars */
  skyTex = canvasTex(4, 256, function(){}); sky = new T.Mesh(new T.SphereGeometry(700, 32, 16), new T.MeshBasicMaterial({map:skyTex, side:T.BackSide, fog:false, depthWrite:false}));
  scene.add(sky);
  var sg = new T.BufferGeometry(), spts = [], r0 = rnd(3); for(var i=0;i<600;i++){ var th = r0()*Math.PI*2, ph = r0()*Math.PI*.42; spts.push(650*Math.sin(ph)*Math.cos(th), 650*Math.cos(ph), 650*Math.sin(ph)*Math.sin(th)); }
  sg.setAttribute("position", new T.Float32BufferAttribute(spts, 3)); stars = new T.Points(sg, new T.PointsMaterial({color:0xffffff, size:2, sizeAttenuation:false, transparent:true, opacity:0, fog:false})); scene.add(stars);

  /* desert, the Nile with yachts and feluccas */
  var ground = new T.Mesh(new T.PlaneGeometry(1400, 1400), mat(0xc29d66, {r:1})); ground.rotation.x = -Math.PI/2; ground.position.y = -0.06; ground.receiveShadow = true; scene.add(ground);
  var bankM = mat(0x5f8f4a, {r:.95});
  [-55.5, -72.5].forEach(function(z){ var b = new T.Mesh(new T.PlaneGeometry(900, 4), bankM); b.rotation.x = -Math.PI/2; b.position.set(0, -.04, z); scene.add(b); });
  var nile = new T.Mesh(new T.PlaneGeometry(900, 14), mat(0x2b7fb5, {r:.15, m:.2})); nile.rotation.x = -Math.PI/2; nile.position.set(0, -.03, -64); nile.receiveShadow = true; scene.add(nile);
  var rb = rnd(11);
  for(var b=0;b<7;b++){ var boat = b%3===2 ? felucca() : yacht(b%2 ? 0xffffff : 0xf2f4f7, b%2===0); boat.position.set(-120 + b*42 + rb()*15, 0, -64 + (rb()-.5)*7); boat.userData.dir = b%2 ? 1 : -1; boat.rotation.y = boat.userData.dir > 0 ? 0 : Math.PI; boat.userData.sp = 1.2 + rb()*1.5; scene.add(boat); boats.push(boat); }

  /* Giza: the pyramids and the Sphinx, across the river */
  var stoneTex = canvasTex(128, 128, function(g, w, h){ g.fillStyle = "#d8b27a"; g.fillRect(0,0,w,h); g.strokeStyle = "rgba(120,85,40,.35)"; g.lineWidth = 2; for(var y=4;y<h;y+=8){ g.beginPath(); g.moveTo(0,y); g.lineTo(w,y); g.stroke(); } });
  stoneTex.wrapS = stoneTex.wrapT = T.RepeatWrapping; stoneTex.repeat.set(6, 6);
  var stone = new T.MeshStandardMaterial({map:stoneTex, roughness:.95, flatShading:true});
  [[-75,-118,30,38],[-40,-138,24,31],[-100,-142,13,17]].forEach(function(p){ var m = new T.Mesh(new T.ConeGeometry(p[2], p[3], 4, 1), stone); m.rotation.y = Math.PI/4; m.position.set(p[0], p[3]/2, p[1]); m.castShadow = true; scene.add(m); });
  sphinx(-52, -92);

  /* Cairo: Cairo Tower and the skyline */
  var cityTex = canvasTex(64, 128, function(g, w, h){ g.fillStyle = "#000"; g.fillRect(0,0,w,h); var r = rnd(7); for(var y=6;y<h;y+=12) for(var x=4;x<w;x+=10) if(r()<0.55){ g.fillStyle = r()<.5?"#ffd27a":"#fff2c4"; g.fillRect(x,y,6,7); } });
  var r = rnd(42);
  for(var c=0;c<40;c++){
    var w = 7 + r()*10, h = 10 + r()*36, d = 7 + r()*8, x = 20 + r()*170, z = -95 - r()*90;
    var cm = own([0xc9bfae,0xa9a192,0xd8cdb6,0x9b968f][c%4], {r:.8, e:0xffffff, ei:0}); cm.emissiveMap = cityTex; cityMats.push(cm);
    rbox(w, h, d, .8, cm, x, h/2, z, null, false);
  }
  var tower = mat(0xb07a4a, {r:.7}); cyl(1.2, 2.3, 46, tower, 60, 23, -120); cyl(3.4, 2.5, 4, mat(0x6f8f7a, {r:.5}), 60, 47, -120); cyl(.25, .25, 7, tower, 60, 52, -120, null, 8);

  /* the airport, east of the hall: runway, terminal, control tower, parked planes and one taking off */
  var rwTex = canvasTex(64, 512, function(g, w, h){ g.fillStyle = "#33373c"; g.fillRect(0,0,w,h); g.fillStyle = "#e9e9e9"; for(var y=10;y<h;y+=48) g.fillRect(w/2-2, y, 4, 24); g.fillRect(2,0,3,h); g.fillRect(w-5,0,3,h); });
  var rw = new T.Mesh(new T.PlaneGeometry(12, 170), new T.MeshStandardMaterial({map:rwTex, roughness:.9})); rw.rotation.x = -Math.PI/2; rw.position.set(92, -.02, -30); rw.receiveShadow = true; scene.add(rw);
  var apron = new T.Mesh(new T.PlaneGeometry(30, 60), mat(0x484c52, {r:.95})); apron.rotation.x = -Math.PI/2; apron.position.set(72, -.025, -20); scene.add(apron);
  var term = new T.Mesh(new T.CylinderGeometry(14, 14, 7, 32, 1, false, Math.PI*.15, Math.PI*.7), mat(0x9fd3ff, {r:.1, m:.4, t:.55})); term.position.set(55, 3.5, -22); term.rotation.y = Math.PI/2; scene.add(term);
  rbox(4, 7.4, 26, 1, mat(0xe8eaed, {r:.5}), 47.5, 3.7, -22); rbox(16, .8, 30, .4, mat(0xf4f6f8, {r:.4}), 54, 7.6, -22);
  var tsign = panelText("CAIRO AIRPORT ✈", 12, 1.6, "#ffffff", "#1f2d4a"); tsign.position.set(45.3, 6, -22); tsign.rotation.y = -Math.PI/2; scene.add(tsign);
  cyl(1.2, 1.6, 18, mat(0xe8eaed, {r:.5}), 64, 9, -48); cyl(3, 2.2, 3.2, mat(0x9fd3ff, {r:.1, m:.4, t:.7}), 64, 19.6, -48); cyl(3.2, 3.2, .5, mat(0x30363d), 64, 21.4, -48);
  [[72,-8],[72,-26],[72,-40]].forEach(function(p, k){ var pl = plane3d(0xf4f6f8, 3.4, k===0); pl.position.set(p[0], 2.1, p[1]); pl.rotation.y = Math.PI; scene.add(pl); });
  jet = plane3d(0xffffff, 3.4, true); jet.position.set(92, 2.1, 50); scene.add(jet);
  /* parking lot */
  var asphalt = new T.Mesh(new T.PlaneGeometry(20, 12), mat(0x3b3f44, {r:1})); asphalt.rotation.x = -Math.PI/2; asphalt.position.set(44, -0.03, -8); asphalt.receiveShadow = true; scene.add(asphalt);
  [0xd94f4f, 0xf2f2f2, 0x3d6fd9, 0x2bb3a8].forEach(function(cc, k){ car(cc, 38 + k*4.4, -8, 0); });
  /* palm trees around the hall */
  [[-36,16],[-36,-8],[-36,-28],[36,-26],[36,14],[-20,18],[8,18],[30,18],[-10,-28],[16,-28]].forEach(function(p, k){ palm(p[0], p[1], 6 + (k%3)); });

  /* the hall: polished floor, glass walls, round columns */
  var floor = new T.Mesh(new T.PlaneGeometry(66, 38), mat(0x2c3337, {r:.32, m:.15})); floor.rotation.x = -Math.PI/2; floor.position.set(0, 0, -5.5); floor.receiveShadow = true; scene.add(floor);
  var grid = new T.GridHelper(66, 22, 0x46535b, 0x3a454c); grid.position.set(0, 0.01, -5.5); grid.material.transparent = true; grid.material.opacity = .22; scene.add(grid);
  rbox(60, .03, .16, .01, mat(0xe2b75a, {r:.5}), 0, .02, 6.9, null, false);
  var frameM = mat(0x3c464d, {r:.45, m:.4}), glass = mat(0xbfe3ff, {r:.05, m:.3, t:.1});
  rbox(64.6, .5, .5, .2, frameM, 0, .25, -23); rbox(64.6, .5, .5, .2, frameM, 0, 8.6, -23);
  for(var px=-32; px<=32; px+=8) cyl(.22, .22, 8.6, frameM, px, 4.3, -23, null, 16);
  var gb = new T.Mesh(new T.PlaneGeometry(64, 8.2), glass); gb.position.set(0, 4.4, -23); scene.add(gb);
  rbox(.5, .5, 36, .2, frameM, -32, .25, -5); rbox(.5, .5, 36, .2, frameM, -32, 8.6, -5);
  for(var pz=-23; pz<=13; pz+=6) cyl(.22, .22, 8.6, frameM, -32, 4.3, pz, null, 16);
  var gl = new T.Mesh(new T.PlaneGeometry(36, 8.2), glass); gl.rotation.y = Math.PI/2; gl.position.set(-32, 4.4, -5); scene.add(gl);
  rbox(.5, 1.1, 27, .22, frameM, 32, .55, -9.5); rbox(.5, 1.1, 4.5, .22, frameM, 32, .55, 10.8);
  cyl(.22, .22, 4, frameM, 32, 2, 4); cyl(.22, .22, 4, frameM, 32, 2, 8.4); rbox(.5, .5, 4.9, .2, frameM, 32, 4.1, 6.2);
  var ex = panelText("HOME ✓", 3.6, .9, "#ffffff", "#2e9b5f"); ex.position.set(31.6, 4.9, 6.2); ex.rotation.y = -Math.PI/2; scene.add(ex);
  var sign = panelText("HAYAKKOM FACTORY · EGYPT OPERATIONS", 22, 1.3, "#e2b75a", "#14202a"); sign.position.set(0, 7.6, -22.6); scene.add(sign);
  /* pendant lamps: they light up in the evening */
  for(var lx=-20; lx<=20; lx+=20) for(var lz=-14; lz<=4; lz+=18){
    var pl = new T.PointLight(0xffe2b0, 0, 40, 1.6); pl.position.set(lx, 8, lz); scene.add(pl);
    cyl(.02, .02, 2.2, mat(0x222222), lx, 9.7, lz, null, 6, false);
    cyl(.25, .9, .6, mat(0x1d2327, {r:.4, m:.5}), lx, 8.4, lz, null, 24, false);
    var lm = own(0x333333, {e:0xffe2b0, ei:0}); var disc = new T.Mesh(new T.CircleGeometry(.85, 24), lm); disc.rotation.x = Math.PI/2; disc.position.set(lx, 8.09, lz); scene.add(disc);
    lamps.push({l:pl, m:lm});
  }

  /* the conveyor: clients ride it from Enquiry to the boarding gate */
  rbox(58, .7, 2.3, .3, mat(0x20272b, {r:.4, m:.4}), -1, .35, 9);
  var stripes = canvasTex(128, 32, function(g, w, h){ g.fillStyle = "#2a3236"; g.fillRect(0,0,w,h); g.fillStyle = "#3a454b"; for(var x=0;x<w;x+=32) g.fillRect(x,0,14,h); });
  stripes.wrapS = T.RepeatWrapping; stripes.repeat.set(30, 1); belt = stripes;
  var top = new T.Mesh(new T.PlaneGeometry(57, 1.9), new T.MeshStandardMaterial({map:stripes, roughness:.7})); top.rotation.x = -Math.PI/2; top.position.set(-1, .71, 9); top.receiveShadow = true; scene.add(top);
  [["ENQUIRY",-24],["PLANNING",-15],["QUOTE",-6],["BOARDING",12],["IN EGYPT ↑",21],["HOME →",28]].forEach(function(s){ var t = panelText(s[0], 4.6, .75, "#e2b75a"); t.rotation.x = -Math.PI/2; t.position.set(s[1], .03, 11); scene.add(t); });

  /* boarding gate: soft seats and a sign */
  var seatM = mat(0x2b5f8a, {r:.45});
  for(var sx=0; sx<6; sx++) for(var sz=0; sz<2; sz++){ rbox(.95, .35, .9, .14, seatM, GATE.x-3+sx*1.2, .55, GATE.z-.6+sz*1.6); rbox(.95, .8, .16, .07, seatM, GATE.x-3+sx*1.2, .95, GATE.z-1.02+sz*1.6); cyl(.05, .05, .4, frameM, GATE.x-3+sx*1.2, .2, GATE.z-.6+sz*1.6, null, 8); }
  cyl(.12, .12, 4, frameM, GATE.x-4, 2, GATE.z-2.2); cyl(.12, .12, 4, frameM, GATE.x+4, 2, GATE.z-2.2);
  var gs = panelText("GATE · BOARDING ✈", 8, 1, "#1b1408", "#e2b75a"); gs.position.set(GATE.x, 4.1, GATE.z-2.2); scene.add(gs);

  /* the Egypt table */
  rbox(23.5, TABLE.top, 19.5, .35, mat(0x5b4128, {r:.45, m:.1}), TABLE.x, TABLE.top/2, TABLE.z);
  var sea = new T.Mesh(new T.PlaneGeometry(22.6, 18.6), mat(0x1f5f80, {r:.2, m:.2})); sea.rotation.x = -Math.PI/2; sea.position.set(TABLE.x, TABLE.top+.02, TABLE.z); sea.receiveShadow = true; scene.add(sea);
  var shp = new T.Shape(F.EGYPT.map(function(ll){ var v = Tll(ll); return new T.Vector2(v.x, -v.z); }));
  var land = new T.Mesh(new T.ExtrudeGeometry(shp, {depth:.42, bevelEnabled:true, bevelSize:.08, bevelThickness:.08, bevelSegments:3}), mat(0xd6b77c, {r:.9}));
  land.rotation.x = -Math.PI/2; land.position.y = TABLE.top; land.castShadow = land.receiveShadow = true; scene.add(land);
  var lake = new T.Shape(F.LAKE.map(function(ll){ var v = Tll(ll); return new T.Vector2(v.x, -v.z); }));
  var lk = new T.Mesh(new T.ShapeGeometry(lake), mat(0x2f86c0, {r:.2})); lk.rotation.x = -Math.PI/2; lk.position.y = TABLE.top+.53; scene.add(lk);
  [F.NILE, F.ROSETTA, F.DAMIETTA].forEach(function(n){ var cv = new T.CatmullRomCurve3(n.map(function(ll){ return Tll(ll, .04); })); scene.add(new T.Mesh(new T.TubeGeometry(cv, 60, .09, 8), mat(0x2f86c0, {r:.2, e:0x1a5f99, ei:.4}))); });
  Object.keys(F.CITIES).forEach(function(cn){
    var p = Tll(F.CITIES[cn]); cyl(.07, .07, .2, mat(0xffffff, {e:0xffffff, ei:.4}), p.x, p.y+.1, p.z, null, 10, false);
    if(F.MINOR && F.MINOR[cn]) return;
    var s = sprite(cn, "#ffffff", .5); s.position.set(p.x, p.y+.6, p.z); scene.add(s);
  });
  var tl = panelText("EGYPT — partners and travellers", 10, .8, "#e2b75a"); tl.rotation.x = -Math.PI/2; tl.position.set(TABLE.x, .02, TABLE.z+10.6); scene.add(tl);

  /* stations: a standing desk with a laptop and a screen for each agent */
  var deskTop = mat(0xe9e4dc, {r:.35}), deskLeg = mat(0x2d3338, {r:.3, m:.6}), alu = mat(0xb8bec4, {r:.3, m:.7});
  F.AGENTS.forEach(function(a){
    var s = ST[a.id]; if(!s) return;
    var lk2 = Object.assign({}, LOOK[a.id] || {}); lk2.accent = new T.Color(a.color).getHex();
    var p = person(lk2); p.position.set(s.x, 0, s.z); scene.add(p); p.userData.pick = {kind:"agent", id:a.id};
    people[a.id] = p; pickables.push(p);
    if(a.id !== "master"){
      rbox(3, .1, 1.2, .05, deskTop, s.x, 1.12, s.z+1.25); [-1.25,1.25].forEach(function(dx){ rbox(.1, 1.08, .9, .04, deskLeg, s.x+dx, .55, s.z+1.25); });
      rbox(.8, .04, .55, .02, alu, s.x, 1.19, s.z+1.25);
      var lid = rbox(.8, .52, .03, .02, alu, s.x, 1.45, s.z+1.52); lid.rotation.x = .25;
      var glow = new T.Mesh(new T.CircleGeometry(.07, 16), mat(0xffffff, {e:a.color, ei:1})); glow.position.set(s.x, 1.47, s.z+1.555); glow.rotation.x = .25; scene.add(glow);
    } else {
      rbox(1.5, 1.15, 1, .2, mat(0x2a3238, {r:.35, m:.4}), s.x, .58, s.z+1.4);   /* the duty manager's podium with the day's schedule */
      var cal = panelText("TODAY ✓", 1.2, .35, "#1b1408", "#e2b75a"); cal.position.set(s.x, 1.05, s.z+1.91); scene.add(cal);
    }
    var tex = canvasTex(512, 288, function(){}), scr = new T.Mesh(new T.PlaneGeometry(3.2, 1.8), new T.MeshBasicMaterial({map:tex}));
    scr.position.set(s.x, 3.9, s.z-.95); scene.add(scr); rbox(3.4, 2, .14, .1, mat(0x111618, {r:.3, m:.3}), s.x, 3.9, s.z-1.04); cyl(.06, .06, 3, deskLeg, s.x, 1.5, s.z-1.1, null, 8);
    screens[a.id] = {tex:tex, a:a, i:0};
    var fl = panelText(s.label, 4.6, .65, a.color); fl.rotation.x = -Math.PI/2; fl.position.set(s.x, .03, s.z+2.6); scene.add(fl);
  });
  /* Rawaj's studio: ring light and camera */
  var rw2 = ST.rawaj, ring = new T.Mesh(new T.TorusGeometry(.7, .07, 10, 40), mat(0xffffff, {e:0xffffff, ei:1})); ring.position.set(rw2.x+2.8, 2.1, rw2.z+2.4); ring.rotation.y = -0.6; scene.add(ring);
  cyl(.04, .04, 1.9, deskLeg, rw2.x+2.8, .95, rw2.z+2.4, null, 8); rbox(.6, .42, .5, .12, mat(0x222222, {r:.3, m:.4}), rw2.x-2.8, 1.8, rw2.z+2.6); cyl(.04, .04, 1.6, deskLeg, rw2.x-2.8, .8, rw2.z+2.6, null, 8);
  /* Jisr's partner board */
  rbox(.3, 3.4, 6, .12, mat(0x2f3a40, {r:.5}), ST.jisr.x-4.2, 2.4, ST.jisr.z+1);
  if(people.master) people.master.userData.yaw = 0;
  buildBrand(); buildLife(); buildGuide();
}
function car(col, x, z, ry, parent){
  var g = new T.Group();
  rbox(2.2, .9, 4.2, .35, mat(col, {r:.3, m:.45}), 0, .6, 0, g); rbox(1.9, .75, 2.2, .3, mat(0x1b2a33, {r:.15, m:.4}), 0, 1.35, -.3, g);
  [-1.3,1.3].forEach(function(dz){ [-1,1].forEach(function(dx){ var wh = cyl(.38, .38, .3, mat(0x111111, {r:.6}), dx*1.05, .38, dz, g, 14); wh.rotation.z = Math.PI/2; }); });
  [-.65,.65].forEach(function(dx){ rbox(.4, .16, .05, .03, mat(0xfff6d8, {e:0xfff2c0, ei:.6}), dx, .7, 2.1, g, false); });
  g.position.set(x, 0, z); g.rotation.y = ry || 0; (parent||scene).add(g); return g;
}

/* ---------------- the Hayakkom logo: big on top of the hall, and over the entrance arch ---------------- */
var LOGO = { tex:null, wait:[] }, signMats = [];
function withLogo(cb){
  if(LOGO.tex) return cb(LOGO.tex);
  LOGO.wait.push(cb); if(LOGO.wait.length > 1) return;
  function done(t){ t.anisotropy = 8; LOGO.tex = t; LOGO.wait.forEach(function(f){ f(t); }); LOGO.wait = []; }
  function fallback(){ /* the wordmark drawn by hand when the picture can't load (e.g. an offline copy without it) */
    done(canvasTex(1200, 286, function(g){ g.font = "600 210px Georgia,'Times New Roman',serif"; g.textBaseline = "middle"; g.fillStyle = "#b8912f"; g.fillText("Hayak", 30, 150); var w = g.measureText("Hayak").width; g.fillStyle = "#1a1a1a"; g.fillText("kom", 30 + w, 150); }));
  }
  try{ new T.TextureLoader().load(W.logoSrc || window.HK_LOGO || "/assets/logo.png", done, undefined, fallback); }catch(e){ fallback(); }
}
function logoSign(w, parent){
  var g = new T.Group(), h = w*143/600, sm = own(0xf7f1e3, {r:.45, e:0xfff6e0, ei:0}); signMats.push(sm);
  rbox(w+1.4, h+1, .4, .32, sm, 0, 0, 0, g);
  rbox(w+1.7, h+1.3, .3, .36, mat(0xc9a245, {r:.35, m:.6}), 0, 0, -.12, g);
  var m = new T.MeshBasicMaterial({transparent:true, depthWrite:false, color:0xffffff, opacity:0});
  var pl = new T.Mesh(new T.PlaneGeometry(w, h), m); pl.position.z = .22; g.add(pl);
  withLogo(function(t){ m.map = t; m.opacity = 1; m.needsUpdate = true; });
  (parent||scene).add(g); return g;
}
function buildBrand(){
  var frameM = mat(0x3c464d, {r:.45, m:.4});
  /* on top of the back wall, seen from everywhere in the hall */
  var top = logoSign(18); top.position.set(0, 8.85 + 18*143/600/2 + .9, -23);
  [-7, 7].forEach(function(x){ cyl(.12, .12, 1.4, frameM, x, 9.4, -23.1, null, 10); });
  /* the entrance: a red carpet and an arch with the logo outside the door */
  var carpet = new T.Mesh(new T.PlaneGeometry(14, 3.2), mat(0x8e2b2b, {r:.9})); carpet.rotation.x = -Math.PI/2; carpet.position.set(39.5, .015, 6.2); carpet.receiveShadow = true; scene.add(carpet);
  [4.1, 8.3].forEach(function(z){ rbox(1, 6.2, 1, .42, mat(0xe9e2d2, {r:.5}), 36.5, 3.1, z); cyl(.62, .62, .25, mat(0xc9a245, {r:.35, m:.6}), 36.5, 6.3, z, null, 20); });
  rbox(1.2, .7, 6.2, .3, mat(0xe9e2d2, {r:.5}), 36.5, 6.75, 6.2);
  var arch = logoSign(6.2); arch.position.set(36.9, 8.2, 6.2); arch.rotation.y = Math.PI/2;
  [[34.2, 3], [34.2, 9.4]].forEach(function(p){ cyl(.55, .4, .9, mat(0xc9a245, {r:.4, m:.5}), p[0], .45, p[1], null, 16); var pl = new T.Group(); pl.position.set(p[0], .9, p[1]); scene.add(pl); for(var k=0;k<6;k++){ var l = new T.Mesh(new T.ConeGeometry(.18, 1.4, 4, 1), mat(0x3f8f45, {r:.7, ds:true})); l.position.y = .6; l.rotation.z = (k%2 ? 1 : -1)*.45; l.rotation.y = k*1.05; pl.add(l); } });
  var wel = panelText("WELCOME · أهلاً وسهلاً", 6, .8, "#1b1408", "#e2b75a"); wel.position.set(36.95, 5.6, 6.2); wel.rotation.y = Math.PI/2; scene.add(wel);
}

/* ---------------- life around the factory: guard, cat, dog, pigeons, birds, camels, balloons, boats, cars, the moon ---------------- */
var LIFE = {birds:[], pigeons:[], camels:[], balloons:[], clouds:[], walkers:[], cars:[], dog:null, cat:null, guard:null, plane:null, moon:null, rod:null};
function birdMesh(col, s){
  var g = new T.Group(), m = mat(col, {r:.6}), b = new T.Mesh(new T.CapsuleGeometry(.1, .32, 4, 8), m);
  b.rotation.z = Math.PI/2; g.add(b);
  var hd = new T.Mesh(new T.SphereGeometry(.09, 10, 8), m); hd.position.set(.25, .05, 0); g.add(hd);
  var bk = new T.Mesh(new T.ConeGeometry(.03, .1, 6), mat(0xe2a33a)); bk.rotation.z = -Math.PI/2; bk.position.set(.36, .04, 0); g.add(bk);
  function wing(side){ var p = new T.Group(); g.add(p); var w = new T.Mesh(rgeo(.3, .02, .5, .008), m); w.position.set(-.02, 0, side*.27); p.add(w); return p; }
  g.userData = {wl:wing(1), wr:wing(-1), ph:Math.random()*6};
  g.scale.setScalar(s||1); return g;
}
function flap(b, t, speed){ var a = Math.sin(t*(speed||14) + b.userData.ph)*.7; b.userData.wl.rotation.x = a; b.userData.wr.rotation.x = -a; }
function quad(o){ /* a small four-legged animal (cat, dog, camel) */
  var g = new T.Group(), m = mat(o.col, {r:.8}), dk = mat(o.dark || o.col, {r:.8}), L = o.leg, legs = [];
  var body = new T.Mesh(new T.CapsuleGeometry(o.bw, o.bl, 6, 12), m); body.rotation.z = Math.PI/2; body.position.y = L + o.bw*.7; body.castShadow = true; g.add(body);
  [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(function(s){ var p = new T.Group(); p.position.set(s[0]*o.bl*.45, L + o.bw*.4, s[1]*o.bw*.55); g.add(p); var l = new T.Mesh(new T.CapsuleGeometry(o.lw, L*.8, 4, 8), dk); l.position.y = -L*.5; l.castShadow = true; p.add(l); legs.push(p); });
  var neck = new T.Group(); neck.position.set(o.bl*.55, L + o.bw*1.1, 0); g.add(neck);
  if(o.neck){ var n = new T.Mesh(new T.CapsuleGeometry(o.bw*.35, o.neck, 4, 8), m); n.position.set(o.neck*.25, o.neck*.4, 0); n.rotation.z = -.55; n.castShadow = true; neck.add(n); }
  var head = new T.Group(); head.position.set(o.neck ? o.neck*.5 : o.bw*.4, o.neck ? o.neck*.85 : o.bw*.35, 0); neck.add(head);
  var hd = new T.Mesh(new T.SphereGeometry(o.hs, 14, 12), m); hd.scale.set(o.snout ? 1.35 : 1, 1, 1); head.add(hd);
  if(o.snout){ var sn = new T.Mesh(new T.CapsuleGeometry(o.hs*.45, o.snout, 4, 8), m); sn.rotation.z = Math.PI/2; sn.position.set(o.hs*1.1, -o.hs*.25, 0); head.add(sn); var no = new T.Mesh(new T.SphereGeometry(o.hs*.2, 8, 6), mat(0x1a1410)); no.position.set(o.hs*1.1 + o.snout*.6, -o.hs*.15, 0); head.add(no); }
  if(o.ears) [-1,1].forEach(function(s){ var e = new T.Mesh(new T.ConeGeometry(o.hs*.38, o.ears, 4), dk); e.position.set(0, o.hs*.85, s*o.hs*.5); e.rotation.x = s*-.25; head.add(e); });
  [-1,1].forEach(function(s){ var e = new T.Mesh(new T.SphereGeometry(o.hs*.14, 8, 6), mat(o.eye || 0x1a1410)); e.position.set(o.hs*.8, o.hs*.25, s*o.hs*.38); head.add(e); });
  if(o.hump){ var h = new T.Mesh(new T.SphereGeometry(o.hump, 14, 10), m); h.scale.set(1.2, .85, .9); h.position.set(-o.bl*.05, L + o.bw*1.35, 0); h.castShadow = true; g.add(h); }
  var tail = new T.Group(); tail.position.set(-o.bl*.62, L + o.bw*1.0, 0); g.add(tail);
  var tl = new T.Mesh(new T.CapsuleGeometry(o.tw || .03, o.tl, 4, 8), dk); tl.position.set(-o.tl*.35, o.tl*.3, 0); tl.rotation.z = .8; tail.add(tl);
  g.userData = {legs:legs, head:head, neck:neck, tail:tail, wt:0, ph:Math.random()*6};
  return g;
}
function walkQuad(a, dt, moving, speed){
  var u = a.userData; u.wt += moving ? dt*(speed||8) : 0; var s = Math.sin(u.wt)*(moving ? .55 : 0);
  u.legs[0].rotation.z = s; u.legs[3].rotation.z = s; u.legs[1].rotation.z = -s; u.legs[2].rotation.z = -s;
}
function balloon(col1, col2){
  var g = new T.Group(), tex = canvasTex(256, 64, function(c, w, h){ for(var i=0;i<8;i++){ c.fillStyle = i%2 ? col1 : col2; c.fillRect(i*w/8, 0, w/8, h); } });
  var env = new T.Mesh(new T.SphereGeometry(4, 24, 18), new T.MeshStandardMaterial({map:tex, roughness:.7})); env.scale.set(1, 1.2, 1); env.position.y = 7; env.castShadow = true; g.add(env);
  var nk = new T.Mesh(new T.CylinderGeometry(1.4, .7, 1.6, 16, 1, true), new T.MeshStandardMaterial({map:tex, roughness:.7, side:T.DoubleSide})); nk.position.y = 2.7; g.add(nk);
  rbox(1.2, .9, 1.2, .15, mat(0x8a6a44, {r:.9}), 0, .45, 0, g);
  [[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]].forEach(function(p){ var r = cyl(.02, .02, 1.6, mat(0x333333), p[0]*1.1, 1.6, p[1]*1.1, g, 4); r.rotation.z = p[0]*.25; });
  var fl = new T.PointLight(0xffa040, 0, 12, 2); fl.position.y = 2.2; g.add(fl); g.userData.flame = fl;
  return g;
}
function cloud(){
  var g = new T.Group(), m = mat(0xffffff, {r:1});
  for(var i=0;i<6;i++){ var s = new T.Mesh(new T.SphereGeometry(5 + Math.random()*4, 12, 10), m); s.position.set(i*5 - 12, Math.random()*3, (Math.random()-.5)*6); s.scale.y = .6; g.add(s); }
  return g;
}
function buildLife(){
  var r = rnd(77), i;
  /* the security guard at the entrance, with a cap */
  var gd = person({suit:0x22262b, shirt:0xdfe6ee, tie:0x111111, hair:0x1d1612, hairStyle:"short", skin:0xb98058, accent:0xc9a245});
  var capM = mat(0x1b2027, {r:.5}); var cp = new T.Mesh(new T.CylinderGeometry(.19, .19, .1, 18), capM); cp.position.y = .3; gd.userData.head.add(cp); var vz = new T.Mesh(rgeo(.24, .03, .14, .012), capM); vz.position.set(0, .26, .18); gd.userData.head.add(vz);
  gd.position.set(35.6, 0, 9.9); gd.rotation.y = Math.PI/2; gd.userData.yaw = Math.PI/2; scene.add(gd); LIFE.guard = gd;
  /* an Egyptian cat sitting by the arch */
  var cat = quad({col:0xc9a46a, dark:0x8a6a44, leg:.22, bw:.13, bl:.32, lw:.035, hs:.12, ears:.12, tl:.38, tw:.025, eye:0x5f8f2a});
  cat.position.set(35.2, 0, 3.1); cat.rotation.y = -.6; cat.scale.setScalar(1.25); scene.add(cat); LIFE.cat = cat;
  cat.userData.legs[2].rotation.z = .9; cat.userData.legs[3].rotation.z = .9; cat.userData.legs[2].position.y -= .1; cat.userData.legs[3].position.y -= .1;
  /* the guard's dog walks its rounds outside */
  var dog = quad({col:0x8a6a44, dark:0x5a4030, leg:.32, bw:.17, bl:.5, lw:.05, hs:.15, snout:.14, ears:.1, tl:.32, tw:.035});
  dog.userData.path = [new T.Vector3(48,0,14), new T.Vector3(48,0,-1), new T.Vector3(35,0,-1.5), new T.Vector3(35,0,-20), new T.Vector3(48,0,-20), new T.Vector3(50,0,-1), new T.Vector3(50,0,14)];
  dog.userData.k = 0; dog.position.copy(dog.userData.path[0]); scene.add(dog); LIFE.dog = dog;
  /* pigeons on the square in front of the entrance: they fly off when you come close */
  for(i=0;i<9;i++){ var p = birdMesh([0x8e949c, 0x9aa1a8, 0x6f757c][i%3], .8); p.userData.home = new T.Vector3(40 + r()*7, .12, 8.4 + r()*3 + (r()<.5 ? -5.6 : 0)); p.position.copy(p.userData.home); p.rotation.y = r()*6.28; p.userData.fly = -1; scene.add(p); LIFE.pigeons.push(p); }
  /* a flock of birds circling over the Nile */
  for(i=0;i<16;i++){ var b = birdMesh(0x2a2a2a, 1.6); b.userData.c = new T.Vector3(-20 + r()*30, 16 + r()*10, -66 + r()*8); b.userData.rad = 12 + r()*16; b.userData.sp = (.18 + r()*.2)*(i%4 ? 1 : -1); b.userData.a = r()*6.28; b.userData.flee = 0; scene.add(b); LIFE.birds.push(b); }
  /* camels with riders by the pyramids */
  for(i=0;i<3;i++){
    var cm = quad({col:0xc8a06a, dark:0xa98250, leg:1.5, bw:.55, bl:1.5, lw:.12, hs:.32, snout:.35, neck:1.2, hump:.6, tl:.6, tw:.05, ears:.12});
    var rider = person({small:true, suit:[0xf4f1ea, 0x2b4a7a, 0x7a2b2b][i], hair:0x1d1612, hairStyle:"short", skin:0xa86f48}); rider.position.set(-.35, 2.15, 0); rider.rotation.y = Math.PI/2; rider.scale.setScalar(.95); cm.add(rider); rider.userData.legL.rotation.x = -1.4; rider.userData.legR.rotation.x = -1.4;
    var tb = new T.Mesh(new T.CylinderGeometry(.19, .2, .12, 14), mat(0xffffff, {r:.6})); tb.position.y = .3; rider.userData.head.add(tb);
    cm.userData.x0 = -112 + i*9; cm.userData.x1 = -30 - i*6; cm.userData.z = -100 - i*3.2; cm.userData.dir = i%2 ? -1 : 1; cm.position.set(-80 + i*12, 0, cm.userData.z); scene.add(cm); LIFE.camels.push(cm);
  }
  /* hot-air balloons over the desert */
  [["#e2b75a","#8e2b2b",-70,48,-150],["#2bb3a8","#ffffff",-20,40,-175],["#ef9a4b","#1f2d4a",-120,55,-120]].forEach(function(b){ var bl = balloon(b[0], b[1]); bl.position.set(b[2], b[3], b[4]); bl.userData.y = b[3]; scene.add(bl); LIFE.balloons.push(bl); });
  /* clouds */
  for(i=0;i<8;i++){ var cl = cloud(); cl.position.set(-300 + i*80 + r()*30, 80 + r()*35, -150 - r()*250); scene.add(cl); LIFE.clouds.push(cl); }
  /* the moon, and a plane high in the sky with a blinking light */
  LIFE.moon = new T.Mesh(new T.SphereGeometry(14, 24, 18), new T.MeshBasicMaterial({color:0xf3efdc, transparent:true, opacity:0, fog:false})); LIFE.moon.position.set(-240, 300, -520); scene.add(LIFE.moon);
  var sp = plane3d(0xffffff, 2.2, true); sp.userData.blink = new T.Mesh(new T.SphereGeometry(.4, 8, 6), new T.MeshBasicMaterial({color:0xff3b3b, fog:false})); sp.userData.blink.position.set(0, -.9, 0); sp.add(sp.userData.blink);
  var trail = new T.Mesh(new T.CylinderGeometry(.35, .05, 60, 8), new T.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:.35, fog:false})); trail.rotation.z = Math.PI/2; trail.position.x = -34; sp.add(trail);
  scene.add(sp); LIFE.plane = sp;
  /* a fisherman and people walking on the Nile bank */
  var fm = person({small:true, suit:0x6f8f7a, pants:0x3c3c3c, hair:0x2b2b2b, hairStyle:"short", skin:0x8a5634}); fm.position.set(-6, .25, -56.6); fm.rotation.y = Math.PI; fm.scale.setScalar(1.6); scene.add(fm); LIFE.fisher = fm;
  rbox(1.6, .5, .6, .2, mat(0x6b4a2a, {r:.9}), -6, .25, -56.3);
  var rod = cyl(.025, .035, 5, mat(0x3a2a1a), 0, 0, 0, null, 6); rod.position.set(-6, 2.4, -58.6); rod.rotation.x = -.95; LIFE.rod = rod;
  var line = cyl(.006, .006, 3.2, mat(0xdddddd), -6, 1.2, -60.7, null, 4);
  for(i=0;i<3;i++){ var wk = person({small:true, female:i===1, dress:i===1 ? 0xec7fb0 : null, suit:[0x2b5f8a, 0xf4f1ea, 0x8a6a44][i], hair:HAIRS[i], hairStyle:i===1 ? "long" : "short", skin:SKINS[i]}); wk.scale.setScalar(1.7); wk.userData.x = -60 + i*45; wk.userData.dir = i%2 ? -1 : 1; wk.position.set(wk.userData.x, 0, -54.4 - i*.5); scene.add(wk); LIFE.walkers.push(wk); }
  /* the road in front of the factory, with Cairo taxis (white with a black-and-white check) */
  var road = new T.Mesh(new T.PlaneGeometry(500, 8), mat(0x34383d, {r:.95})); road.rotation.x = -Math.PI/2; road.position.set(0, -.02, 27); road.receiveShadow = true; scene.add(road);
  var dash = canvasTex(256, 8, function(c, w, h){ c.fillStyle = "#34383d"; c.fillRect(0,0,w,h); c.fillStyle = "#e9e9e9"; for(var x=0;x<w;x+=32) c.fillRect(x, 3, 16, 2); }); dash.wrapS = T.RepeatWrapping; dash.repeat.set(40, 1);
  var dl = new T.Mesh(new T.PlaneGeometry(500, .25), new T.MeshBasicMaterial({map:dash})); dl.rotation.x = -Math.PI/2; dl.position.set(0, -.01, 27); scene.add(dl);
  [[0xffffff, 1, 28.8, 0], [0xf2f2f2, -1, 25.2, 90], [0xd94f4f, 1, 28.8, 170], [0xffffff, -1, 25.2, -140]].forEach(function(c, k){ var cr = car(c[0], c[3], c[2], c[1] > 0 ? Math.PI/2 : -Math.PI/2); if(k%2 === 0){ var chk = new T.Mesh(rgeo(2.22, .18, 4.22, .06), mat(0x111111, {r:.6})); chk.position.y = .62; cr.add(chk); } cr.userData.dir = c[1]; cr.userData.sp = 9 + k*2; LIFE.cars.push(cr); });
}
var SKINS = [0xc99470, 0xe6bf98, 0x8a5634], HAIRS = [0x1d1612, 0x3a2618, 0x2b2b2b];
function lifeTick(t, dt, run){
  var cp = camera.position, sp = run ? S.speed : 0;
  /* guard looks at you when you come near, and salutes once */
  var gd = LIFE.guard; if(gd){ var near = cp.distanceTo(gd.position) < 13; var gu = gd.userData; if(near && !gu.saluted){ gu.saluted = true; gu.waveUntil = performance.now() + 2200; } if(!near && cp.distanceTo(gd.position) > 25) gu.saluted = false;
    animPerson(gd, gu.waveUntil > performance.now() ? "wave" : "idle", t, dt); gu.head.rotation.y = near ? Math.max(-1, Math.min(1, Math.atan2(cp.x - gd.position.x, cp.z - gd.position.z) - gd.rotation.y)) : gu.head.rotation.y; }
  /* the cat swishes her tail and watches you */
  if(LIFE.cat){ var cu = LIFE.cat.userData; cu.tail.rotation.y = Math.sin(t*1.6)*.6; cu.tail.rotation.z = Math.sin(t*.9)*.15; if(cp.distanceTo(LIFE.cat.position) < 10) cu.head.rotation.y = ease(cu.head.rotation.y, .7, dt*2); else cu.head.rotation.y = ease(cu.head.rotation.y, Math.sin(t*.4)*.4, dt*2); }
  /* the dog trots its rounds, wagging */
  var dg = LIFE.dog; if(dg){ var du = dg.userData, to = du.path[du.k], d = to.clone().sub(dg.position); d.y = 0; var dist = d.length();
    if(dist < .2) du.k = (du.k + 1) % du.path.length; else { dg.position.add(d.normalize().multiplyScalar(Math.min(dist, 2.2*dt))); dg.rotation.y = angEase(dg.rotation.y, Math.atan2(-d.z, d.x), Math.min(1, dt*5)); }
    walkQuad(dg, dt, true, 11); du.tail.rotation.y = Math.sin(t*9)*.5; }
  /* pigeons peck, and take off when you (or the guide) come close */
  LIFE.pigeons.forEach(function(p, i){ var u = p.userData;
    if(u.fly < 0){ var g2 = GUIDE.p && GUIDE.p.position.distanceTo(p.position) < 1.8; if(cp.distanceTo(p.position) < 8 || g2){ u.fly = 0; u.away = new T.Vector3(Math.random()-.5, 0, Math.random()-.5).normalize(); }
      else { u.head = (u.head||0) + dt; p.position.y = u.home.y; p.rotation.x = Math.sin(t*6 + i) > .6 ? -.35 : 0; u.wl.rotation.x = .1; u.wr.rotation.x = -.1; if(Math.random() < dt*.3) p.rotation.y += (Math.random()-.5); } }
    else { u.fly += dt; var f = u.fly < 4 ? u.fly/4 : Math.max(0, (9 - u.fly)/5);
      p.position.copy(u.home).add(u.away.clone().multiplyScalar(f*14)); p.position.y = u.home.y + Math.sin(f*Math.PI/2)*8; p.rotation.x = 0; p.rotation.y = Math.atan2(-u.away.z, u.away.x) + (u.fly > 4 ? Math.PI : 0); flap(p, t, 22);
      if(u.fly > 9){ u.fly = -1; p.position.copy(u.home); } } });
  /* the flock over the Nile scatters when you fly close */
  LIFE.birds.forEach(function(b){ var u = b.userData; u.a += u.sp*dt*(1 + u.flee*1.5);
    var near = cp.distanceTo(b.position) < 22; u.flee = ease(u.flee, near ? 1 : 0, dt*(near ? 3 : .3));
    var rad = u.rad + u.flee*14, x = u.c.x + Math.cos(u.a)*rad, z = u.c.z + Math.sin(u.a)*rad, y = u.c.y + Math.sin(t*.7 + u.ph)*1.5 + u.flee*10;
    b.position.set(x, y, z); b.rotation.y = -u.a - (u.sp > 0 ? Math.PI/2 : -Math.PI/2); flap(b, t, 9 + u.flee*10); });
  /* camels walk up and down by the pyramids */
  LIFE.camels.forEach(function(c){ var u = c.userData; c.position.x += u.dir*sp*1.1*dt; if(c.position.x > u.x1) u.dir = -1; if(c.position.x < u.x0) u.dir = 1; c.rotation.y = angEase(c.rotation.y, u.dir > 0 ? 0 : Math.PI, Math.min(1, dt*1.5)); walkQuad(c, dt*sp, sp > 0, 4); u.neck.rotation.z = Math.sin(t*2)*.06; });
  LIFE.balloons.forEach(function(b, i){ b.position.y = b.userData.y + Math.sin(t*.3 + i*2)*2.5; b.position.x += sp*.6*dt; if(b.position.x > 60) b.position.x = -160; b.userData.flame.intensity = (Math.sin(t*3 + i) > .7 ? 2 : 0)*(todCur ? .3 + todCur.lamp : 1); });
  LIFE.clouds.forEach(function(c){ c.position.x += sp*1.5*dt; if(c.position.x > 400) c.position.x = -400; });
  LIFE.walkers.forEach(function(w){ var u = w.userData; w.position.x += u.dir*sp*1.1*dt; if(w.position.x > 70) u.dir = -1; if(w.position.x < -90) u.dir = 1; w.rotation.y = angEase(w.rotation.y, u.dir > 0 ? Math.PI/2 : -Math.PI/2, Math.min(1, dt*3)); animPerson(w, sp > 0 ? "walk" : "idle", t, dt*Math.max(.2, sp)); });
  if(LIFE.fisher){ animPerson(LIFE.fisher, "sit", t, dt); LIFE.rod.rotation.x = -.95 + Math.sin(t*.8)*.05; }
  LIFE.cars.forEach(function(c){ c.position.x += c.userData.dir*c.userData.sp*sp*dt; if(c.position.x > 250) c.position.x = -250; if(c.position.x < -250) c.position.x = 250; });
  var pl = LIFE.plane; if(pl){ var k2 = ((t*.012) % 1); pl.position.set(-450 + k2*900, 140, -260); pl.rotation.set(0, 0, 0); pl.userData.blink.visible = Math.sin(t*6) > .6; }
  if(LIFE.moon && todCur) LIFE.moon.material.opacity = Math.min(1, todCur.stars*1.1);
}

function yacht(col, big){
  var g = new T.Group(), s = new T.Shape(), L = big ? 1.4 : 1;
  s.moveTo(-2.2*L, -.75); s.lineTo(1.3*L, -.75); s.quadraticCurveTo(2.5*L, -.2, 2.7*L, 0); s.quadraticCurveTo(2.5*L, .2, 1.3*L, .75); s.lineTo(-2.2*L, .75); s.quadraticCurveTo(-2.45*L, 0, -2.2*L, -.75);
  var hull = new T.Mesh(new T.ExtrudeGeometry(s, {depth:.7, bevelEnabled:true, bevelSize:.12, bevelThickness:.12, bevelSegments:3}), mat(col, {r:.25, m:.1}));
  hull.rotation.x = -Math.PI/2; hull.position.y = -.1; hull.castShadow = true; g.add(hull);
  rbox(4.6*L, .12, 1.55, .05, mat(0x1f2d4a, {r:.4}), -.1, .2, 0, g);
  rbox(2.2*L, .7, 1.2, .3, mat(0xffffff, {r:.3}), -.5*L, 1.05, 0, g);
  rbox(1.6*L, .3, 1.24, .12, mat(0x1b2a33, {r:.1, m:.5}), -.3*L, 1.15, 0, g);
  if(big) rbox(1.2, .5, 1, .22, mat(0xffffff, {r:.3}), -.8, 1.6, 0, g);
  g.scale.setScalar(1.6);
  return g;
}
function felucca(){
  var g = new T.Group(), s = new T.Shape();
  s.moveTo(-1.8, -.5); s.lineTo(1.4, -.5); s.quadraticCurveTo(2.1, 0, 1.4, .5); s.lineTo(-1.8, .5); s.quadraticCurveTo(-2.1, 0, -1.8, -.5);
  var hull = new T.Mesh(new T.ExtrudeGeometry(s, {depth:.45, bevelEnabled:true, bevelSize:.08, bevelThickness:.08, bevelSegments:2}), mat(0x8a5a32, {r:.7}));
  hull.rotation.x = -Math.PI/2; hull.position.y = -.05; g.add(hull);
  cyl(.05, .05, 4.6, mat(0x6b4a2a), .2, 2.5, 0, g, 8);
  var sail = new T.Shape(); sail.moveTo(0, 0); sail.lineTo(3.2, .4); sail.lineTo(-.6, 4.6); sail.lineTo(0, 0);
  var sm = new T.Mesh(new T.ShapeGeometry(sail), mat(0xf7f2e6, {r:.8, ds:true})); sm.position.set(-1.2, .55, .05); sm.rotation.z = -.15; sm.castShadow = true; g.add(sm);
  g.scale.setScalar(1.6);
  return g;
}
function plane3d(col, s, tail){
  var g = new T.Group(), m = mat(col, {r:.3, m:.3}), acc = mat(0xe2b75a, {r:.4});
  var body = new T.Mesh(new T.CapsuleGeometry(.35*s, 2.6*s, 8, 16), m); body.rotation.z = Math.PI/2; g.add(body);
  var win = new T.Mesh(new T.CapsuleGeometry(.07*s, 1.9*s, 4, 8), mat(0x1b2a33, {r:.2, m:.5})); win.rotation.z = Math.PI/2; win.position.set(.1*s, .12*s, .3*s); g.add(win);
  rbox(.9*s, .08*s, 3.8*s, .04*s, m, .1*s, -.08*s, 0, g);
  rbox(.55*s, .8*s, .08*s, .03*s, tail ? acc : m, -1.45*s, .42*s, 0, g);
  rbox(.45*s, .06*s, 1.4*s, .03*s, m, -1.45*s, .06*s, 0, g);
  [-1,1].forEach(function(z){ var e = new T.Mesh(new T.CylinderGeometry(.14*s, .14*s, .5*s, 14), mat(0xc5cbd1, {r:.3, m:.6})); e.rotation.z = Math.PI/2; e.position.set(.35*s, -.25*s, z*.95*s); g.add(e); });
  g.traverse(function(o){ if(o.isMesh) o.castShadow = true; });
  return g;
}
function palm(x, z, h){
  var trunk = mat(0x8a6a44, {r:.9}), leaf = mat(0x3f8f45, {r:.7, ds:true}), g = new T.Group();
  for(var i=0;i<6;i++) cyl(.22-i*.02, .26-i*.02, h/6+.05, trunk, Math.sin(i*.25)*.25, h/12 + i*h/6, 0, g, 10);
  for(var k=0;k<7;k++){ var piv = new T.Group(), l = new T.Mesh(new T.ConeGeometry(.35, 3, 4, 1), leaf); l.scale.set(1, 1, .25); l.position.set(0, 0, 1.5); l.rotation.x = Math.PI/2 + .35; l.castShadow = true; piv.add(l); piv.rotation.y = k*0.9; piv.position.set(.3, h, 0); g.add(piv); }
  g.position.set(x, 0, z); scene.add(g);
}
function sphinx(x, z){
  /* a lion lying down, paws stretched out, a pharaoh's head with the striped nemes headdress, on a bedrock plinth */
  var st = mat(0xcfa36b, {r:.92}), st2 = mat(0xbf9259, {r:.95}), rock = mat(0xa98052, {r:1}), dark = mat(0x6b4a2c, {r:1}),
      nem = canvasTex(64, 64, function(c, w, h){ c.fillStyle = "#c9a066"; c.fillRect(0,0,w,h); c.fillStyle = "#a57c48"; for(var y=0;y<h;y+=10) c.fillRect(0,y,w,4); }),
      nm = new T.MeshStandardMaterial({map:nem, roughness:.92}), g = new T.Group();
  rbox(8.5, .9, 19, .3, rock, 0, .45, 0, g);                                      /* bedrock plinth */
  rbox(4.6, 2.9, 9.5, 1.4, st, 0, 2.3, -1.6, g);                                  /* back and belly */
  rbox(5.0, 2.5, 3.8, 1.2, st, 0, 2.05, -5.4, g);                                 /* hind quarters */
  rbox(1.3, 1.0, 3.2, .5, st2, -2.45, 1.4, -4.6, g); rbox(1.3, 1.0, 3.2, .5, st2, 2.45, 1.4, -4.6, g); /* folded hind legs */
  var tail = rbox(.45, .45, 4.6, .22, st2, 2.7, 1.15, -2.2, g); tail.rotation.y = .08;  /* tail along the right side */
  rbox(4.4, 3.8, 3.0, 1.5, st, 0, 2.85, 3.0, g);                                  /* chest and shoulders */
  rbox(1.35, 1.15, 5.2, .55, st, -1.55, 1.48, 6.0, g); rbox(1.35, 1.15, 5.2, .55, st, 1.55, 1.48, 6.0, g); /* front legs */
  [-1.55, 1.55].forEach(function(px){ rbox(1.55, .8, 1.3, .38, st2, px, 1.3, 8.9, g); for(var k=-1;k<=1;k++) rbox(.05, .4, .12, .02, dark, px+k*.38, 1.3, 9.53, g, false); }); /* paws and toes */
  rbox(2.5, 1.7, 2.0, .7, st, 0, 4.9, 3.6, g);                                    /* neck */
  rbox(3.0, 2.4, 2.5, 1.0, nm, 0, 6.6, 3.55, g);                                  /* nemes over the head */
  [-1, 1].forEach(function(sd){ var lp = rbox(.55, 2.5, 1.35, .22, nm, sd*1.2, 5.25, 4.5, g); lp.rotation.z = sd*.1; }); /* lappets falling to the chest */
  rbox(1.9, 2.3, 1.7, .6, st, 0, 6.0, 4.55, g);                                   /* face */
  rbox(2.05, .32, .5, .14, st2, 0, 7.05, 5.2, g);                                 /* headband */
  rbox(.24, .5, .24, .1, st2, 0, 7.4, 5.35, g);                                   /* cobra on the brow */
  rbox(1.5, .14, .2, .06, dark, 0, 6.6, 5.42, g, false);                          /* brow */
  [-.42, .42].forEach(function(ex){ rbox(.42, .16, .12, .05, dark, ex, 6.35, 5.43, g, false); }); /* eyes */
  rbox(.38, .62, .42, .14, st2, 0, 5.95, 5.48, g);                                /* nose */
  rbox(.8, .09, .1, .04, dark, 0, 5.45, 5.42, g, false);                          /* mouth */
  [-1, 1].forEach(function(sd){ rbox(.22, .55, .4, .1, st2, sd*1.02, 6.15, 4.5, g); }); /* ears */
  rbox(.5, .9, .4, .2, st2, 0, 4.6, 5.3, g);                                      /* chin */
  g.position.set(x, 0, z); g.rotation.y = .35; g.scale.setScalar(1.55); scene.add(g);
}

/* ---------------- the duty manager walks the floor, and walks over when you ask an agent something ---------------- */
var MW = {q:[], wait:2, visit:null};
function lanePath(from, to){
  var pts = [], sideX = function(x){ return x < 0 ? -28.5 : 29; };
  if(from.z < -3){ pts.push(new T.Vector3(sideX(from.x), 0, from.z)); pts.push(new T.Vector3(sideX(from.x), 0, AISLE)); }
  else if(Math.abs(from.z - AISLE) > .3) pts.push(new T.Vector3(from.x, 0, AISLE));
  if(to.z < -3){ pts.push(new T.Vector3(sideX(to.x), 0, AISLE)); pts.push(new T.Vector3(sideX(to.x), 0, to.z)); }
  else pts.push(new T.Vector3(to.x, 0, AISLE));
  pts.push(to.clone());
  return pts;
}
function besideSpot(id){ var s = ST[id]; return id === "rawaj" ? new T.Vector3(s.x-1.7, 0, s.z+.6) : new T.Vector3(s.x+1.7, 0, s.z+.6); }
function masterTick(t, dt){
  var m = people.master; if(!m) return;
  var u = m.userData, sp = S.playing ? S.speed : 1;
  if(MW.q.length){
    var to = MW.q[0], d = to.clone().sub(m.position); d.y = 0; var dist = d.length();
    if(dist < .08){ MW.q.shift(); if(!MW.q.length) MW.wait = MW.visit ? 1e9 : 2 + Math.random()*3; }
    else if(S.playing || MW.visit){
      var step = Math.min(dist, 2.1*(MW.visit ? 1.3 : 1)*sp*dt);
      m.position.add(d.normalize().multiplyScalar(step));
      u.yaw = angEase(u.yaw, Math.atan2(d.x, d.z), Math.min(1, dt*6)); m.rotation.y = u.yaw;
      animPerson(m, "walk", t, dt); return;
    }
  }
  var face = MW.visit && people[MW.visit] ? Math.atan2(people[MW.visit].position.x - m.position.x, people[MW.visit].position.z - m.position.z) : 0;
  u.yaw = angEase(u.yaw, face, Math.min(1, dt*3)); m.rotation.y = u.yaw;
  animPerson(m, MW.visit ? (thinking[MW.visit] ? "idle" : "talk") : "idle", t, dt);
  if(!S.playing || MW.visit) return;
  MW.wait -= dt*sp;
  if(MW.wait <= 0){
    var ids = Object.keys(ST).filter(function(k){ return k !== "master"; }), pick = ids[Math.floor(Math.random()*ids.length)];
    MW.q = lanePath(m.position, Math.random() < .25 ? new T.Vector3(ST.master.x, 0, ST.master.z) : besideSpot(pick));
  }
}
var thinking = {}, bubbles = {};
W.visit = function(id){
  var m = people.master; if(!m) return;
  if(id === "master"){ MW.visit = null; MW.q = []; MW.wait = 8; return; }
  MW.visit = id; MW.q = lanePath(m.position, besideSpot(id));
};
W.release = function(){ MW.visit = null; MW.wait = 4; };
W.think = function(id, on){ thinking[id] = !!on; refreshScreens(true); };
W.say = function(id, text){ bubbles[id] = {text:String(text||""), until:performance.now() + 10000}; };

/* ---------------- data → objects ---------------- */
function clearDyn(){
  if(dyn) scene.remove(dyn);
  dyn = new T.Group(); scene.add(dyn);
  pickables = pickables.filter(function(o){ return o.userData.pick && o.userData.pick.kind === "agent"; });
  clientObjs = []; partnerObjs = [];
}
var CAT_ICON = {Dental:"🦷", Medical:"🏥", Hotel:"🏨", Tourism:"🧭", Transport:"🚐", Marketing:"📣"};
var SKIN = [0xe6bf98, 0xc99470, 0xa86f48, 0x8a5634, 0xf0cfae], HAIR = [0x1d1612, 0x3a2618, 0x5a4030, 0x2b2b2b, 0x8a6a44];
function update(){
  if(!W.ok) return;
  var M = S.model; if(!M) return;
  clearDyn();
  var onM = mat(0x3fae6a, {r:.4}), offM = mat(0x8a6a48, {r:.5}), roofOn = mat(0x2e8b57, {r:.4}), roofOff = mat(0x6e5236, {r:.5}), winM = mat(0xdff4ff, {r:.1, e:0x9fd3ff, ei:.25}), wallN = 0;
  var leadM = new T.LineBasicMaterial({color:0xe8efe9, transparent:true, opacity:.45}), pinM = new T.MeshBasicMaterial({color:0xef6b6b, side:T.DoubleSide});
  /* partners: small buildings (green = on board, brown = not yet) with their name */
  M.partners.forEach(function(p, i){
    if(!F.pshow(p)) return;
    var c = F.cat(p.cat), key = c[0].split(" ")[0], clinic = key === "Dental" || key === "Medical", h = clinic ? .38 : key === "Hotel" ? .7 : .45;
    var g = new T.Group(), pos, onWall = !p.ll;
    if(!onWall){ var v = Tll(p.ll), o = F.ringOff(p); pos = new T.Vector3(v.x+o[0]*.55, v.y, v.z+o[1]*.55);
      if(!p.exact){ var ln = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(v.x, v.y+.02, v.z), new T.Vector3(pos.x, pos.y+.02, pos.z)]), leadM); dyn.add(ln); }
      else { var pin = new T.Mesh(new T.RingGeometry(.26, .32, 32), pinM); pin.rotation.x = -Math.PI/2; pin.position.set(pos.x, pos.y+.02, pos.z); dyn.add(pin); } }
    else { pos = new T.Vector3(ST.jisr.x-3.95, 3.5-Math.floor(wallN/8)*.75, ST.jisr.z-1.6+(wallN%8)*.65); wallN++; g.rotation.z = -Math.PI/2; }
    rbox(.42, h, .42, .08, p.onboard ? onM : offM, 0, h/2, 0, g);
    rbox(.48, .08, .48, .04, p.onboard ? roofOn : roofOff, 0, h+.04, 0, g);
    rbox(.12, .1, .02, .02, winM, 0, h*.55, .215, g, false);
    if(clinic){ var cr = mat(0xffffff, {e:0xffffff, ei:.4}); rbox(.14, .04, .02, .01, cr, 0, h+.18, 0, g, false); rbox(.04, .14, .02, .01, cr, 0, h+.18, 0, g, false); }
    g.position.copy(pos); dyn.add(g);
    g.userData.pick = {kind:"partner", i:i}; pickables.push(g);
    var lab = sprite((p.exact ? "📍 " : "")+(CAT_ICON[key]||"🏢")+" "+String(F.who(p.name)).slice(0, 26), p.onboard ? "#bff2cf" : "#f1dcc0", .42, "rgba(12,19,22,.78)");
    if(onWall) lab.position.set(pos.x+.45, pos.y, pos.z); else lab.position.set(pos.x, pos.y + h + .45, pos.z);
    dyn.add(lab);
    partnerObjs.push({p:p, i:i, g:g, lab:lab, pos:onWall ? pos.clone().add(new T.Vector3(.3, 0, 0)) : pos.clone().add(new T.Vector3(0, h, 0))});
  });
  /* travellers */
  var per = [0,0,0,0,0,0], r = rnd(5);
  M.travellers.forEach(function(t, i){
    if(S.filter && S.filter !== t.agent) return;
    var col = new T.Color(F.AG[t.agent].color).getHex(), o = {t:t, i:i, n:per[t.stage]++}, fem = r() < .5;
    o.fig = person({small:true, female:fem, dress:fem && r()<.5 ? col : null, suit:col, pants:[0x2b3540,0x3c3c3c,0x4a3b2e][i%3], skin:SKIN[i%5], hair:HAIR[(i*3)%5], hairStyle:fem ? "long" : "short"});
    o.fig.userData.pick = {kind:"trav", i:i}; dyn.add(o.fig); pickables.push(o.fig);
    o.plane = plane3d(col, .45, true); o.plane.visible = false; o.plane.userData.pick = {kind:"trav", i:i}; dyn.add(o.plane); pickables.push(o.plane);
    var rp = t.stops.filter(function(s){ return s.ll; }).map(function(s){ return Tll(s.ll, .06); });
    o.route = rp;
    var inEg = t.prog > 0.001 && t.prog < 0.999;
    if(S.routes && rp.length > 1 && (inEg || S.sel === i)){
      var gg = new T.BufferGeometry().setFromPoints(rp), dl = new T.Line(gg, new T.LineDashedMaterial({color:col, dashSize:.35, gapSize:.3, transparent:true, opacity:.8}));
      dl.computeLineDistances(); dyn.add(dl);
      var done = donePts(rp, F.inEgypt(t.prog));
      if(done.length > 1) dyn.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(done, false, "catmullrom", 0), Math.max(8, done.length*12), .07, 8), mat(col, {r:.4, e:col, ei:.5})));
    }
    clientObjs.push(o);
  });
  if(S.sel != null){ selRing = new T.Mesh(new T.TorusGeometry(.5, .05, 10, 32), mat(0xe2b75a, {e:0xe2b75a, ei:1.2})); selRing.rotation.x = Math.PI/2; dyn.add(selRing); }
  else { selRing = null; orbit.follow = false; }
  refreshScreens(true);
}
function segL(p){ var L = [], tot = 0; for(var i=1;i<p.length;i++){ var d = p[i].distanceTo(p[i-1]) || .001; L.push(d); tot += d; } return {L:L, tot:tot}; }
function posOn(p, f){ if(p.length === 1) return p[0].clone(); var s = segL(p), want = f*s.tot; for(var i=0;i<s.L.length;i++){ if(want <= s.L[i]) return p[i].clone().lerp(p[i+1], want/s.L[i]); want -= s.L[i]; } return p[p.length-1].clone(); }
function donePts(p, f){ var s = segL(p), want = f*s.tot, out = [p[0]]; for(var i=0;i<s.L.length && want>0;i++){ if(want >= s.L[i]){ out.push(p[i+1]); want -= s.L[i]; } else { out.push(posOn(p, f)); want = 0; } } return out; }

function placeClients(time, dt){
  clientObjs.forEach(function(o){
    var t = o.t, fig = o.fig, pl = o.plane, mode = "idle", sc = .55, p;
    fig.visible = true; pl.visible = false;
    if(t.prog >= 0.999 || t.stage === 5){
      p = new T.Vector3(HOME.x + (o.n%4)*.9 - 1.4, 0, HOME.z - 2.4 + Math.floor(o.n/4)*1.0); fig.rotation.y = Math.PI/2 + Math.sin(time*.2+o.i)*.4;
    } else if(t.prog <= 0.001){
      if(t.stage <= 2){ var k = Math.min(o.n, 7); p = new T.Vector3(LINE_X[t.stage] - 2.4 + k*1.05, .72, 9 + (o.n>7 ? (o.n%2?.5:-.5) : 0)); fig.rotation.y = 0; }
      else { var sx = o.n % 6, sz = Math.floor(o.n/6) % 2; p = new T.Vector3(GATE.x-3+sx*1.2, .43, GATE.z-.55+sz*1.6); fig.rotation.y = 0; mode = "sit"; }
    } else if(t.prog < 0.08 || t.prog > 0.92){
      var out = t.prog < 0.08, f = out ? t.prog/0.08 : (t.prog-0.92)/0.08, b = o.route.length ? (out ? o.route[0] : o.route[o.route.length-1]) : Tll([31.4,30.1]);
      var from = out ? DOOR : b, to = out ? b : DOOR, q = from.clone().lerp(to, f); q.y += Math.sin(Math.PI*f)*12 + Math.sin(time*2+o.i)*.15;
      var f2 = Math.min(1, f+.02), q2 = from.clone().lerp(to, f2); q2.y += Math.sin(Math.PI*f2)*12;
      fig.visible = false; pl.visible = true; pl.position.copy(q); pl.lookAt(q2); pl.rotateY(-Math.PI/2); p = q;
    } else {
      p = o.route.length ? posOn(o.route, F.inEgypt(t.prog)) : Tll([31.24,30.04]); sc = .28; fig.rotation.y = time*.4 + o.i; mode = "walk";
    }
    if(fig.visible){ fig.position.copy(p); fig.scale.setScalar(sc); animPerson(fig, mode, time, dt); }
    o.pos = p; o.h = fig.visible ? 2.1*sc : .6;
    if(selRing && S.sel === o.i){ selRing.position.set(p.x, (fig.visible ? p.y : p.y-.6) + .05, p.z); selRing.scale.setScalar(fig.visible ? sc*2 : 1.2); }
  });
}

/* ---------------- each agent's screen shows what they are working on ---------------- */
function wrap(g, text, x, y, maxW, lh, maxLines){
  var words = String(text).split(/\s+/), line = "", n = 0, i;
  for(i=0;i<words.length;i++){ var test = line ? line+" "+words[i] : words[i]; if(g.measureText(test).width > maxW && line){ g.fillText(line, x, y+n*lh); n++; line = words[i]; if(n >= maxLines-1){ line = words.slice(i).join(" "); break; } } else line = test; }
  if(line){ var cut = false; while(g.measureText(line).width > maxW && line.length > 3){ line = line.slice(0,-2); cut = true; } g.fillText(line + (cut ? "…" : ""), x, y+n*lh); }
}
function refreshScreens(all){
  var M = S.model; if(!M) return;
  Object.keys(screens).forEach(function(id){
    var sc = screens[id], a = sc.a, q = M.queues[id] || [], g = sc.tex._g, w = 512, h = 288;
    if(!all) sc.i++;
    var tok = q.reduce(function(s, x){ return s + x.len; }, 0)/4, ctx = Math.min(1, tok/F.CTX_BUDGET), dim = S.filter && S.filter !== id;
    g.fillStyle = "#0c1316"; g.fillRect(0,0,w,h);
    g.fillStyle = a.color; g.fillRect(0, 0, w, 54);
    g.fillStyle = "#0c1316"; g.font = "700 30px system-ui,Segoe UI,Arial"; g.textBaseline = "middle"; g.fillText(a.name.toUpperCase()+" · "+a.role, 18, 28);
    g.fillStyle = "#8fa5a3"; g.font = "500 22px system-ui,Segoe UI,Arial"; g.fillText(thinking[id] ? "Answering you…" : q.length ? "Working on ("+((sc.i%q.length)+1)+" of "+q.length+")" : "All clear — nothing open", 18, 84);
    g.fillStyle = "#e8efe9"; g.font = "600 27px system-ui,Segoe UI,Arial";
    if(q.length) wrap(g, q[sc.i % q.length].label, 18, 124, w-36, 34, 3);
    g.fillStyle = "#26393f"; roundRect(g, 18, 236, w-36, 16, 8); g.fill();
    g.fillStyle = ctx < .6 ? "#58c27d" : ctx < .85 ? "#e2b75a" : "#ef6b6b"; roundRect(g, 18, 236, Math.max(16, (w-36)*ctx), 16, 8); g.fill();
    g.fillStyle = "#8fa5a3"; g.font = "500 19px system-ui,Segoe UI,Arial"; g.fillText("memory "+Math.round(ctx*100)+"% · about "+Math.round(tok/1000)+"k tokens · "+q.length+" open", 18, 272);
    if(dim){ g.fillStyle = "rgba(12,19,22,.7)"; g.fillRect(0,0,w,h); }
    sc.tex.needsUpdate = true;
    var pp = people[id]; if(pp){ pp.userData.busy = q.length > 0; pp.userData.ctx = ctx; pp.userData.n = q.length; }
  });
}

/* ---------------- HTML tags: agent name cards, attention labels, speech bubbles ---------------- */
var tagEls = {}, usedTags = {}, placed = [];
function put(key, pos, html, cls, click, prio){
  var el = tagEls[key];
  if(!el){ el = tagEls[key] = document.createElement("div"); tagsEl.appendChild(el); }
  var cn = "wtag " + (cls||""); if(el.className !== cn) el.className = cn; el.onclick = click || null;
  if(el._h !== html){ el.innerHTML = html; el._h = html; el._w = 0; }
  var v = pos.clone().project(camera), w = host.clientWidth, h = host.clientHeight;
  var vis = v.z < 1 && v.x > -1.05 && v.x < 1.05 && v.y > -1.05 && v.y < 1.1;
  el.style.display = vis ? "block" : "none";
  if(vis){ var sx = (v.x+1)/2*w, sy = (1-v.y)/2*h; el.style.transform = "translate(-50%,-100%) translate("+sx.toFixed(0)+"px,"+sy.toFixed(0)+"px)"; el.style.zIndex = String(1000 - Math.round(v.z*900)); placed.push({el:el, x:sx, y:sy, p:prio||0, z:v.z}); }
  usedTags[key] = 1;
}
function attnPos(a){
  if(a.kind === "agent"){ var p = people[a.id]; return p ? p.position.clone().add(new T.Vector3(0, 2.6*p.scale.x+.45, 0)) : null; }
  if(a.kind === "trav"){ var o = clientObjs.filter(function(c){ return c.i === a.i; })[0]; return o && o.pos ? o.pos.clone().add(new T.Vector3(0, o.h+.35, 0)) : null; }
  if(a.kind === "partner"){ var q = partnerObjs.filter(function(c){ return c.i === a.i; })[0]; return q ? q.pos.clone().add(new T.Vector3(0, .9, 0)) : null; }
  return null;
}
function openAttn(a){ if(a.kind === "agent") F.showAgent(a.id); else if(a.kind === "trav") F.select(a.i, true); else F.showPartner(S.model.partners[a.i]); }
/* keep the screen calm: when labels overlap, show only the most important one */
function declutter(){
  placed.sort(function(a, b){ return b.p - a.p || a.z - b.z; });
  var kept = [];
  placed.forEach(function(t){
    var el = t.el; if(!el._w){ el._w = el.offsetWidth; el._hh = el.offsetHeight; }
    var r = {l:t.x - el._w/2 - 3, r:t.x + el._w/2 + 3, t:t.y - el._hh - 3, b:t.y + 3};
    var hit = kept.some(function(k){ return r.l < k.r && r.r > k.l && r.t < k.b && r.b > k.t; });
    if(hit && t.p < 9) el.style.display = "none"; else kept.push(r);
  });
  placed = [];
}
function tags(now){
  usedTags = {}; placed = [];
  F.AGENTS.forEach(function(a){
    var p = people[a.id]; if(!p) return;
    var ctx = p.userData.ctx || 0, cc = ctx < .6 ? "#58c27d" : ctx < .85 ? "#e2b75a" : "#ef6b6b", top = p.position.clone().add(new T.Vector3(0, 2.25*p.scale.x, 0));
    var b = bubbles[a.id];
    if(thinking[a.id]) put("b_"+a.id, top.clone().add(new T.Vector3(0, 1.6, 0)), '<span class="typing"><i></i><i></i><i></i></span>', "bub", function(){ F.showAgent(a.id); }, 9);
    else if(b && b.until > now) put("b_"+a.id, top.clone().add(new T.Vector3(0, 1.6, 0)), F.esc(b.text.length > 150 ? b.text.slice(0, 150)+"…" : b.text), "bub", function(){ F.showAgent(a.id); }, 9);
    if(W.labels) put("a_"+a.id, top.clone().add(new T.Vector3(0, .7, 0)), '<b style="color:'+a.color+'">'+a.name+'</b> <span>'+(p.userData.n||0)+' open · 💬</span><i><u style="width:'+Math.max(4, ctx*100).toFixed(0)+'%;background:'+cc+'"></u></i>', S.filter && S.filter !== a.id ? "dim" : "", function(){ F.showAgent(a.id); }, 5);
  });
  if(GUIDE.p){
    var gt = GUIDE.p.position.clone().add(new T.Vector3(0, 2.3, 0)), gs = GUIDE.stop >= 0 && GUIDE.arrived ? TOUR[GUIDE.stop].say[GUIDE.line] : "";
    if(gs) put("g_say", gt.clone().add(new T.Vector3(0, 1.5, 0)), F.esc(gs), "bub guide", function(){ nextLine(); }, 10);
    put("g_name", gt.clone().add(new T.Vector3(0, .6, 0)), GUIDE.stop >= 0 ? '<b style="color:#e2b75a">Noor</b> <span>your guide</span>' : '<b style="color:#e2b75a">Noor</b> <span>· 👋 click me for a tour</span>', "", function(){ if(GUIDE.stop >= 0) nextLine(); else W.tour(); }, 7);
  }
  if(S.sel != null){
    var o = clientObjs.filter(function(c){ return c.i === S.sel; })[0];
    if(o && o.pos) put("sel", o.pos.clone().add(new T.Vector3(0, o.h+.2, 0)), '<b>'+F.esc(F.who(o.t.name))+'</b> <span>'+F.esc(F.STAGES[o.t.stage])+'</span>', "selt", null, 9);
  }
  if(W.labels){
    var A = (S.model && S.model.attn) || [];
    A.slice(0, 10).forEach(function(a, k){
      if(S.sel != null && a.kind === "trav" && a.i === S.sel) return;
      var pos = attnPos(a); if(!pos) return;
      put("t_"+a.kind+"_"+(a.i!=null?a.i:a.id), pos.add(new T.Vector3(0, .5, 0)), '<em class="lv"></em>'+F.esc(a.text), "attn "+a.lvl, function(){ openAttn(a); }, a.lvl === "red" ? 6 : a.lvl === "amber" ? 4 : 3);
    });
  }
  Object.keys(tagEls).forEach(function(k){ if(!usedTags[k]) tagEls[k].style.display = "none"; });
  declutter();
  /* partner names fade in as you come closer */
  partnerObjs.forEach(function(q){ var d = camera.position.distanceTo(q.pos), op = W.labels ? Math.max(0, Math.min(1, (30 - d)/10)) : 0; q.lab.material.opacity = op; q.lab.visible = op > .02; });
}

/* ---------------- camera ---------------- */
function applyCam(){
  var sp = Math.sin(orbit.ph);
  camera.position.set(orbit.tx + orbit.r*sp*Math.sin(orbit.th), orbit.ty + orbit.r*Math.cos(orbit.ph), orbit.tz + orbit.r*sp*Math.cos(orbit.th));
  camera.lookAt(orbit.tx, orbit.ty, orbit.tz);
}
var VIEWS = {
  overview:{tx:2, ty:0, tz:-4, r:68, th:.38, ph:.98},
  table:   {tx:4, ty:1.5, tz:-11, r:26, th:.12, ph:.72},
  line:    {tx:-14, ty:1.2, tz:5, r:22, th:.05, ph:1.15},
  gate:    {tx:12, ty:1, tz:5, r:16, th:.3, ph:1.05},
  jisr:    {tx:-24, ty:2, tz:-12, r:16, th:.5, ph:1.05},
  rawaj:   {tx:24, ty:2, tz:-13, r:16, th:-.4, ph:1.05},
  master:  {tx:20, ty:2, tz:3, r:15, th:-.2, ph:1.1},
  giza:    {tx:-60, ty:8, tz:-95, r:95, th:.35, ph:1.25},
  airport: {tx:80, ty:4, tz:-20, r:90, th:1.15, ph:1.12},
  outside: {tx:0, ty:10, tz:-70, r:150, th:.25, ph:1.2}
};
function goView(k){ if(k === "follow"){ if(S.sel != null) W.focus("trav", S.sel); return; } if(k === "roam"){ setRoam(!W.roam); return; } if(!VIEWS[k]) return; orbit.follow = false; if(W.cine) W.setCine(false); orbit.goal = Object.assign({}, VIEWS[k]); }
W.goView = goView;
W.focus = function(kind, i){
  var pos = kind === "trav" ? (clientObjs.filter(function(c){ return c.i === i; })[0]||{}).pos : kind === "partner" ? (partnerObjs.filter(function(c){ return c.i === i; })[0]||{}).pos : kind === "agent" && people[i] ? people[i].position : null;
  if(!pos) return false;
  if(W.cine) W.setCine(false);
  orbit.follow = kind === "trav"; orbit.goal = {tx:pos.x, ty:pos.y+.8, tz:pos.z, r:kind === "partner" ? 7 : kind === "agent" ? 11 : 12, th:orbit.th, ph:Math.min(orbit.ph, 1.05)}; return true;
};
function controls(){
  var el = renderer.domElement, pts = {}, start = null, moved = 0;
  el.addEventListener("contextmenu", function(e){ e.preventDefault(); });
  el.addEventListener("pointerdown", function(e){ el.setPointerCapture(e.pointerId); pts[e.pointerId] = {x:e.clientX, y:e.clientY}; start = {pan:e.button===2 || e.shiftKey}; moved = 0; orbit.goal = null; orbit.follow = false; GUIDE.userT = performance.now(); if(W.cine) W.setCine(false); });
  el.addEventListener("pointermove", function(e){
    var p = pts[e.pointerId]; if(!p) return;
    var dx = e.clientX - p.x, dy = e.clientY - p.y, ids = Object.keys(pts);
    moved += Math.abs(dx) + Math.abs(dy);
    if(ids.length === 2){
      var o = pts[ids[0] == e.pointerId ? ids[1] : ids[0]], d0 = Math.hypot(p.x-o.x, p.y-o.y), d1 = Math.hypot(e.clientX-o.x, e.clientY-o.y);
      orbit.r = Math.max(5, Math.min(240, orbit.r * d0/Math.max(1, d1)));
    } else if(start && start.pan){
      var k = orbit.r*0.0016, c = Math.cos(orbit.th), s = Math.sin(orbit.th);
      orbit.tx -= (dx*c + dy*s)*k; orbit.tz -= (-dx*s + dy*c)*k;
    } else { orbit.th -= dx*0.006; orbit.ph = Math.max(0.18, Math.min(1.45, orbit.ph - dy*0.005)); }
    p.x = e.clientX; p.y = e.clientY;
  });
  function up(e){ var one = Object.keys(pts).length === 1; delete pts[e.pointerId]; if(one && moved < 6 && e.type === "pointerup") pick(e); start = null; }
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  el.addEventListener("wheel", function(e){ e.preventDefault(); orbit.goal = null; orbit.r = Math.max(5, Math.min(240, orbit.r * Math.pow(1.0015, e.deltaY))); }, {passive:false});
  el.addEventListener("dblclick", function(e){
    var rc = el.getBoundingClientRect(), m = new T.Vector2(((e.clientX-rc.left)/rc.width)*2-1, -((e.clientY-rc.top)/rc.height)*2+1), pt = new T.Vector3();
    ray.setFromCamera(m, camera);
    if(ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), pt) && Math.abs(pt.x) < 400 && Math.abs(pt.z) < 400) flyTo(pt.x, pt.z, Math.max(9, Math.min(orbit.r*.55, inHall(pt.x, pt.z) ? 18 : 45)));
    else { remember(); goView("overview"); }
  });
}
function pick(e){
  var rc = renderer.domElement.getBoundingClientRect(), m = new T.Vector2(((e.clientX-rc.left)/rc.width)*2-1, -((e.clientY-rc.top)/rc.height)*2+1);
  ray.setFromCamera(m, camera);
  var hit = ray.intersectObjects(pickables.filter(function(o){ return o.visible !== false; }), true)[0]; if(!hit) return;
  var o = hit.object; while(o && !(o.userData && o.userData.pick)) o = o.parent; if(!o) return;
  var pk = o.userData.pick;
  if(pk.kind === "agent") F.showAgent(pk.id);
  else if(pk.kind === "partner") F.showPartner(S.model.partners[pk.i]);
  else if(pk.kind === "trav") F.select(pk.i, true);
  else if(pk.kind === "guide"){ if(GUIDE.stop >= 0) nextLine(); else W.tour(); }
}

/* ---------------- time of day ---------------- */
function cairoHour(){ try{ return +new Intl.DateTimeFormat("en-GB", {hour:"numeric", hour12:false, timeZone:"Africa/Cairo"}).format(new Date()); }catch(e){ return new Date().getHours(); } }
function autoTod(){ var h = cairoHour(); return h >= 5 && h < 10 ? "morning" : h >= 10 && h < 16 ? "midday" : h >= 16 && h < 19 ? "sunset" : "night"; }
function setTod(k){
  todFrom = todCur ? Object.assign({}, todCur) : null; tod = k; todT = todFrom ? 0 : 1;
  var bs = document.querySelectorAll(".whud [data-tod]"); for(var i=0;i<bs.length;i++) bs[i].classList.toggle("on", bs[i].getAttribute("data-tod") === (W.todAuto ? "auto" : k));
  if(todT === 1) applyTod(TOD[k]);
}
function lerpTod(a, b, f){
  function c(x, y){ return new T.Color(x).lerp(new T.Color(y), f).getHex(); }
  function n(x, y){ return x + (y-x)*f; }
  return {top:c(a.top,b.top), hor:c(a.hor,b.hor), sun:c(a.sun,b.sun), si:n(a.si,b.si), sp:[0,1,2].map(function(i){ return n(a.sp[i], b.sp[i]); }), hemi:n(a.hemi,b.hemi), lamp:n(a.lamp,b.lamp), city:n(a.city,b.city), stars:n(a.stars,b.stars)};
}
function applyTod(p){
  todCur = p;
  var g = skyTex._g, top = "#"+new T.Color(p.top).getHexString(), hor = "#"+new T.Color(p.hor).getHexString();
  var gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, top); gr.addColorStop(.48, hor); gr.addColorStop(1, hor);
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256); skyTex.needsUpdate = true;
  scene.fog.color.set(p.hor); stars.material.opacity = p.stars;
  sun.color.set(p.sun); sun.intensity = p.si; sun.position.set(p.sp[0], p.sp[1], p.sp[2]); hemi.intensity = p.hemi; amb.intensity = .03 + p.hemi*.12;
  lamps.forEach(function(l){ l.l.intensity = p.lamp*1.1; l.m.emissiveIntensity = p.lamp > .05 ? 1.3 : 0; });
  cityMats.forEach(function(m){ m.emissiveIntensity = p.city; });
  signMats.forEach(function(m){ m.emissiveIntensity = p.lamp*.55; });
}

/* ---------------- Noor, the guide: a walking tour, one sentence at a time, then free roam ---------------- */
var TOUR = [
  {id:"door", t:"Welcome", at:[40.5, 6.2], cam:{tx:37, ty:2.6, tz:6.2, r:15, th:1.38, ph:1.22},
   say:["Welcome to Hayakkom! I'm Noor, and I'll show you around.", "Everything inside is live from your Hub: real clients, real partners, real work.", "Follow me — the factory runs day and night."]},
  {id:"zara", t:"Zara — new enquiries", at:[-21.6, 5.4], agent:"zara", hello:"Hello! I answer every new enquiry, day and night.", cam:{tx:-23, ty:1.7, tz:3.2, r:9.5, th:.32, ph:1.2},
   say:["This is Zara. Every new client starts with her: website chat, WhatsApp and email.", "Her screen shows the case she's on, and the bar shows how full her memory is."]},
  {id:"rafiq", t:"Rafiq — planning", at:[-12.6, 5.4], agent:"rafiq", hello:"Hi! I turn wishes into a day-by-day plan.", cam:{tx:-14, ty:1.7, tz:3.2, r:9.5, th:.32, ph:1.2},
   say:["Rafiq plans each trip from end to end: clinics, hotels, transfers and tours.", "Clients ride the line from one desk to the next as their trip takes shape."]},
  {id:"amin", t:"Amin — quotes and payments", at:[-3.6, 5.4], agent:"amin", hello:"Good day. Every number checked twice.", cam:{tx:-5, ty:1.7, tz:3.2, r:9.5, th:.32, ph:1.2},
   say:["Amin handles quotes and payments — our finance man, glasses and all.", "Prices are indicative, in SAR, and never include flights."]},
  {id:"gate", t:"The boarding gate", at:[16.8, 6.6], cam:{tx:12.5, ty:1.2, tz:5, r:12, th:.42, ph:1.12},
   say:["This is the boarding gate. Clients with a confirmed trip wait here.", "On their travel date they take off — and land on the Egypt table."]},
  {id:"table", t:"The Egypt table", at:[9.5, .6], cam:{tx:4, ty:1.5, tz:-9, r:21, th:.08, ph:.82},
   say:["Here is Egypt. Each small figure is a client walking their route.", "A solid line is the part they've done; dotted is still to go.", "The little buildings are partners: green ones are on board, brown ones not yet.", "Click a building or a client to see their conversation and anything waiting for your approval."]},
  {id:"jisr", t:"Jisr — partners", at:[-21.4, -11.6], agent:"jisr", hello:"Welcome! Every partner goes through me.", cam:{tx:-24.5, ty:2, tz:-12, r:11, th:.62, ph:1.12},
   say:["Jisr looks after our partners: clinics, hospitals, hotels and tourism companies.", "Partners without a city yet are pinned on his board."]},
  {id:"rawaj", t:"Rawaj — marketing", at:[21.3, -12.6], agent:"rawaj", hello:"Hey! Lights, camera, clients.", cam:{tx:24, ty:2, tz:-13, r:11, th:-.5, ph:1.12},
   say:["This is Rawaj's studio. He sells Hayakkom's marketing services to clinics and tourism companies."]},
  {id:"master", t:"Master — the duty manager", at:[16.6, 5.8], agent:"master", hello:"Everything under control.", cam:{tx:19, ty:2, tz:3, r:12, th:-.25, ph:1.15},
   say:["And this is Master, the duty manager. He walks the floor all day.", "When you ask an agent something, he walks over and stays until they answer."]},
  {id:"labels", t:"Labels that need you", at:[1, 6.4], cam:{tx:0, ty:0, tz:-4, r:58, th:.3, ph:.95},
   say:["See the coloured labels? Red means someone is waiting for our reply, or an email bounced.", "Amber means a draft is waiting for your approval. Blue means a flight is coming up.", "Press ⚠ Next issue and I'll take you through them one by one."]},
  {id:"outside", t:"Outside", at:[33.5, 6.2], cam:{tx:-55, ty:10, tz:-95, r:105, th:.42, ph:1.22},
   say:["Outside: the pyramids, the Sphinx, the Nile with its yachts and feluccas — and Cairo airport.", "Try Morning, Sunset and Night. At night the lamps come on and the factory keeps working."]},
  {id:"end", t:"Free roam", at:[40.5, 6.2], cam:{tx:30, ty:2, tz:6, r:20, th:1.1, ph:1.15},
   say:["That's the tour! Now it's yours: drag to look around, and use the arrow keys or W A S D to move.", "Click anyone to talk to them. Enjoy exploring!"]}
];
var GUIDE = {p:null, path:[], stop:-1, line:0, lineT:0, arrived:false, paused:false, userT:0}, tourEl = null;
function near(a, target){ return a + ((((target - a) % (Math.PI*2)) + Math.PI*3) % (Math.PI*2)) - Math.PI; }
function guidePath(from, to){
  var pts = [], sideX = function(x){ return x < 0 ? -28.5 : 29; }, outside = function(p){ return p.x > 31.5; };
  if(outside(from) && !outside(to)){ pts.push(new T.Vector3(30, 0, AISLE)); from = pts[0]; }
  if(!outside(from) && outside(to)){ return lanePath(from, new T.Vector3(30, 0, AISLE)).concat([to.clone()]); }
  if(outside(from) && outside(to)) return [to.clone()];
  return pts.concat(lanePath(from, to));
}
function buildGuide(){
  var g = person({female:true, skirt:true, suit:0xefe6d2, skirtC:0x1f2d4a, shirt:0x1f2d4a, scarf:0xe2b75a, hair:0x24170f, hairStyle:"long", skin:0xd2a07a, accent:0xe2b75a});
  g.position.set(40.5, 0, 6.2); g.userData.yaw = Math.PI/2; g.rotation.y = Math.PI/2; g.userData.pick = {kind:"guide"};
  scene.add(g); pickables.push(g); GUIDE.p = g;
}
function tourUI(){
  if(!tourEl){ tourEl = document.createElement("div"); tourEl.className = "wtour"; host.appendChild(tourEl);
    tourEl.addEventListener("click", function(e){ var b = e.target.closest("[data-tr]"); if(!b) return; var k = b.getAttribute("data-tr");
      if(k === "next") nextLine(); else if(k === "back") goStop(Math.max(0, GUIDE.stop - 1)); else if(k === "skip") goStop(Math.min(TOUR.length-1, GUIDE.stop + 1));
      else if(k === "pause"){ GUIDE.paused = !GUIDE.paused; tourUI(); } else if(k === "roam") endTour(true); }); }
  if(GUIDE.stop < 0){ tourEl.style.display = "none"; return; }
  var s = TOUR[GUIDE.stop];
  tourEl.style.display = "block";
  tourEl.innerHTML = '<small>Tour · '+(GUIDE.stop+1)+' of '+TOUR.length+'</small><b>'+s.t+'</b>'+
    '<span class="tdots">'+TOUR.map(function(x, i){ return '<i class="'+(i < GUIDE.stop ? "d" : i === GUIDE.stop ? "c" : "")+'"></i>'; }).join("")+'</span>'+
    '<div><button class="btn" data-tr="back" title="Previous stop">‹</button><button class="btn" data-tr="pause">'+(GUIDE.paused ? "▶" : "❚❚")+'</button><button class="btn on" data-tr="next">Next ›</button><button class="btn" data-tr="skip" title="Next stop">⏭</button><button class="btn" data-tr="roam">Free roam</button></div>';
}
function goStop(i){
  if(!GUIDE.p) return;
  GUIDE.stop = i; GUIDE.line = 0; GUIDE.lineT = 0; GUIDE.arrived = false; GUIDE.userT = 0;
  GUIDE.path = guidePath(GUIDE.p.position.clone(), new T.Vector3(TOUR[i].at[0], 0, TOUR[i].at[1]));
  if(TOUR[i].id === "outside" || TOUR[i].id === "labels") GUIDE.path = GUIDE.path.length ? GUIDE.path : [];
  tourUI();
}
function arrive(){
  GUIDE.arrived = true; GUIDE.lineT = 0;
  var s = TOUR[GUIDE.stop]; if(!s) return;
  if(s.agent && people[s.agent]){ people[s.agent].userData.waveUntil = performance.now() + 2600; setTimeout(function(){ if(GUIDE.stop >= 0 && TOUR[GUIDE.stop] === s) W.say(s.agent, s.hello); }, 400); }
  if(s.id === "end") setRoam(true);
}
function nextLine(){
  var s = TOUR[GUIDE.stop]; if(!s) return;
  if(!GUIDE.arrived){ GUIDE.p.position.copy(GUIDE.path.length ? GUIDE.path[GUIDE.path.length-1] : GUIDE.p.position); GUIDE.path = []; arrive(); return; }
  GUIDE.line++; GUIDE.lineT = 0;
  if(GUIDE.line >= s.say.length){ if(GUIDE.stop >= TOUR.length-1) endTour(true); else goStop(GUIDE.stop + 1); }
}
function endTour(roam){
  GUIDE.stop = -1; GUIDE.paused = false; host.classList.remove("touring"); tourUI();
  if(GUIDE.p && GUIDE.p.position.distanceTo(new T.Vector3(40.5, 0, 6.2)) > .5) GUIDE.path = guidePath(GUIDE.p.position.clone(), new T.Vector3(40.5, 0, 6.2));
  if(roam) setRoam(true);
}
W.tour = function(){ if(W.cine) W.setCine(false); setRoam(false); host.classList.add("touring"); goStop(0); };
W.touring = function(){ return GUIDE.stop >= 0; };
function guideTick(t, dt){
  var g = GUIDE.p; if(!g) return; var u = g.userData, now = performance.now();
  if(GUIDE.path.length){
    var to = GUIDE.path[0], d = to.clone().sub(g.position); d.y = 0; var dist = d.length();
    if(dist < .08){ GUIDE.path.shift(); if(!GUIDE.path.length && GUIDE.stop >= 0) arrive(); }
    else { g.position.add(d.normalize().multiplyScalar(Math.min(dist, 2.7*dt))); u.yaw = angEase(u.yaw, Math.atan2(d.x, d.z), Math.min(1, dt*6)); g.rotation.y = u.yaw; animPerson(g, "walk", t, dt); }
  } else {
    var face = GUIDE.stop >= 0 ? Math.atan2(camera.position.x - g.position.x, camera.position.z - g.position.z) : Math.PI/2;
    u.yaw = angEase(u.yaw, face, Math.min(1, dt*3)); g.rotation.y = u.yaw;
    animPerson(g, GUIDE.stop >= 0 ? (GUIDE.line === 0 && GUIDE.lineT < 1.3 && GUIDE.stop === 0 ? "wave" : "talk") : (u.waveUntil > now ? "wave" : "idle"), t, dt);
  }
  if(GUIDE.stop < 0) return;
  var s = TOUR[GUIDE.stop];
  if(GUIDE.arrived && !GUIDE.paused){ GUIDE.lineT += dt; var L = s.say[GUIDE.line] || ""; if(GUIDE.lineT > Math.max(3.6, L.split(" ").length*.38)) nextLine(); }
  if(now - GUIDE.userT < 4000) return;           /* you moved the camera yourself: let it be for a moment */
  if(!GUIDE.arrived && GUIDE.path.length){ var behind = u.yaw + Math.PI + .5; orbit.goal = {tx:g.position.x, ty:1.5, tz:g.position.z, r:10, th:near(orbit.th, behind), ph:1.12}; }
  else { var c = s.id === "master" && people.master ? Object.assign({}, s.cam, {tx:people.master.position.x, tz:people.master.position.z}) : s.cam; orbit.goal = Object.assign({}, c, {th:near(orbit.th, c.th)}); }
}

/* ---------------- free roam: walk around with the keyboard or the on-screen pad ---------------- */
var KEYS = {}, JOY = {x:0, y:0}, hover = false, padEl = null;
function setRoam(on){
  W.roam = on; host.classList.toggle("roaming", on);
  if(on && !padEl){
    padEl = document.createElement("div"); padEl.className = "wpad";
    padEl.innerHTML = '<span class="wroamtip">Free roam · move with the joystick or W A S D · drag the view to look around</span>'+
      '<div class="wjoy" title="Push the stick to walk"><i class="u"></i><i class="d"></i><i class="l"></i><i class="r"></i><div class="wjknob"></div></div>'+
      '<div class="wjbtns"><button class="wjb" data-k="turnL" title="Turn left">⟲</button><button class="wjb" data-k="turnR" title="Turn right">⟳</button><button class="wjb" data-k="in" title="Closer">＋</button><button class="wjb" data-k="out" title="Further">－</button></div>'+
      '<button class="wjb wjx" data-k="x" title="Stop free roam">✕</button>';
    host.appendChild(padEl);
    var joy = padEl.querySelector(".wjoy"), knob = padEl.querySelector(".wjknob"), jid = null;
    var jmove = function(e){
      var r = joy.getBoundingClientRect(), R = r.width*.34, dx = e.clientX - (r.left + r.width/2), dy = e.clientY - (r.top + r.height/2), d = Math.hypot(dx, dy);
      if(d > R){ dx *= R/d; dy *= R/d; }
      knob.style.transform = "translate("+dx.toFixed(1)+"px,"+dy.toFixed(1)+"px)"; JOY.x = dx/R; JOY.y = dy/R;
    };
    var jend = function(){ jid = null; JOY.x = JOY.y = 0; knob.style.transform = ""; joy.classList.remove("drag"); };
    joy.addEventListener("pointerdown", function(e){ e.preventDefault(); e.stopPropagation(); jid = e.pointerId; joy.setPointerCapture(e.pointerId); joy.classList.add("drag"); jmove(e); });
    joy.addEventListener("pointermove", function(e){ if(jid === e.pointerId) jmove(e); });
    joy.addEventListener("pointerup", jend); joy.addEventListener("pointercancel", jend);
    padEl.addEventListener("pointerdown", function(e){ var b = e.target.closest("[data-k]"); if(!b) return; e.preventDefault(); e.stopPropagation(); var k = b.getAttribute("data-k"); if(k === "x"){ setRoam(false); return; } KEYS[k] = 1; b.classList.add("on"); b.setPointerCapture && b.setPointerCapture(e.pointerId); });
    var up = function(e){ var b = e.target.closest && e.target.closest("[data-k]"); if(b){ KEYS[b.getAttribute("data-k")] = 0; b.classList.remove("on"); } };
    padEl.addEventListener("pointerup", up); padEl.addEventListener("pointercancel", up);
  }
  if(!on){ JOY.x = JOY.y = 0; }
  if(on){ orbit.goal = {tx:36, ty:1.8, tz:6.2, r:11, th:near(orbit.th, 1.45), ph:1.25}; orbit.follow = false; }
}
W.setRoam = setRoam;
var KEYMAP = {ArrowUp:"fwd", KeyW:"fwd", ArrowDown:"back", KeyS:"back", ArrowLeft:"left", KeyA:"left", ArrowRight:"right", KeyD:"right", KeyQ:"turnL", KeyE:"turnR", KeyR:"in", KeyF:"out"};
function keyOk(e){ var t = e.target, n = t && t.tagName; return !(n === "INPUT" || n === "TEXTAREA" || n === "SELECT" || (t && t.isContentEditable)) && (W.roam || hover); }
window.addEventListener("keydown", function(e){ var k = KEYMAP[e.code]; if(!k || !keyOk(e) || !W.ok) return; e.preventDefault(); KEYS[k] = 1; if(!W.roam) setRoam(true); });
window.addEventListener("keyup", function(e){ var k = KEYMAP[e.code]; if(k) KEYS[k] = 0; if(e.code === "Escape"){ if(W.cine) W.setCine(false); if(GUIDE.stop >= 0) endTour(false); } });
window.addEventListener("blur", function(){ KEYS = {}; });
function roamTick(dt){
  var jm = Math.hypot(JOY.x, JOY.y) > .12 ? 1 : 0;
  var f = (KEYS.fwd?1:0) - (KEYS.back?1:0) - JOY.y*jm, s = (KEYS.right?1:0) - (KEYS.left?1:0) + JOY.x*jm, tr = (KEYS.turnR?1:0) - (KEYS.turnL?1:0), z = (KEYS.out?1:0) - (KEYS["in"]?1:0);
  f = Math.max(-1, Math.min(1, f)); s = Math.max(-1, Math.min(1, s));
  if(!f && !s && !tr && !z) return;
  orbit.goal = null; orbit.follow = false; GUIDE.userT = performance.now();
  var sp = (6 + orbit.r*.35)*dt, fx = -Math.sin(orbit.th), fz = -Math.cos(orbit.th);
  orbit.tx += (fx*f + -fz*s)*sp; orbit.tz += (fz*f + fx*s)*sp;
  orbit.th -= tr*dt*1.3; orbit.r = Math.max(4, Math.min(240, orbit.r*(1 + z*dt*1.2)));
  if(orbit.r < 14) orbit.ph = ease(orbit.ph, 1.3, dt*2);
}

/* ---------------- extras: cinema, attention walk-through, ambience ---------------- */
W.setCine = function(on){ W.cine = on; host.classList.toggle("cine", on); if(on){ orbit.goal = Object.assign({}, VIEWS.overview, {r:58, th:orbit.th}); orbit.follow = false; } };
var attnI = -1;
W.nextIssue = function(){
  var A = ((S.model && S.model.attn) || []).filter(function(a){ return a.kind !== "partner" || F.pshow(S.model.partners[a.i]); }); if(!A.length) return 0;
  attnI = (attnI + 1) % A.length; var a = A[attnI];
  W.focus(a.kind, a.kind === "agent" ? a.id : a.i);
  openAttn(a); return A.length;
};
var AC = null, hum = null;
W.sound = function(on){
  try{
    if(on && !hum){
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      var len = AC.sampleRate*2, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0), last = 0;
      for(var i=0;i<len;i++){ var wv = Math.random()*2-1; last = (last + .02*wv)/1.02; d[i] = last*3.2; }
      var src = AC.createBufferSource(); src.buffer = buf; src.loop = true; var f = AC.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 420; var g = AC.createGain(); g.gain.value = .07;
      src.connect(f); f.connect(g); g.connect(AC.destination); src.start(); hum = {src:src};
    } else if(!on && hum){ hum.src.stop(); hum = null; }
  }catch(e){}
  W.soundOn = !!hum;
};
W.ping = function(){
  if(!W.soundOn || !AC) return;
  try{ var o = AC.createOscillator(), g = AC.createGain(); o.type = "sine"; o.frequency.setValueAtTime(880, AC.currentTime); o.frequency.exponentialRampToValueAtTime(1320, AC.currentTime+.12);
    g.gain.setValueAtTime(.0001, AC.currentTime); g.gain.exponentialRampToValueAtTime(.05, AC.currentTime+.02); g.gain.exponentialRampToValueAtTime(.0001, AC.currentTime+.5); o.connect(g); g.connect(AC.destination); o.start(); o.stop(AC.currentTime+.55); }catch(e){}
};

/* ---------------- loop ---------------- */
var visible = true, lastT = 0, scrAcc = 0, wallT = 0;
function frame(now){
  requestAnimationFrame(frame);
  if(!visible || document.hidden) return;
  var dt = lastT ? Math.min(.1, (now-lastT)/1000) : 0; lastT = now; wallT += dt;
  var run = S.playing;
  if(todT < 1){ todT = Math.min(1, todT + dt/1.4); applyTod(lerpTod(todFrom, TOD[tod], todT)); }
  if(W.todAuto && Math.floor(now/60000) !== W._todMin){ W._todMin = Math.floor(now/60000); var k = autoTod(); if(k !== tod) setTod(k); }
  if(run){ belt.offset.x -= dt*S.speed*.25; scrAcc += dt*S.speed; if(scrAcc > 3.5){ scrAcc = 0; refreshScreens(false); } }
  F.AGENTS.forEach(function(a){
    if(a.id === "master") return; var p = people[a.id]; if(!p) return;
    var mode = thinking[a.id] ? "think" : (bubbles[a.id] && bubbles[a.id].until > now) ? "talk" : (p.userData.busy && run) ? "work" : "idle";
    animPerson(p, mode, wallT, dt);
  });
  masterTick(wallT, dt);
  lifeTick(wallT, dt, run); guideTick(wallT, dt); roamTick(dt);
  boats.forEach(function(b, i){ if(run) b.position.x += b.userData.dir*b.userData.sp*dt*S.speed; if(b.position.x > 260) b.position.x = -260; if(b.position.x < -260) b.position.x = 260; b.position.y = Math.sin(wallT*1.3+i)*.08; b.rotation.z = Math.sin(wallT*1.1+i)*.03; });
  if(jet){ var c = (wallT % 48)/48, z, y; if(c < .25){ z = 50; y = 2.1; } else { var f = (c-.25)/.75; z = 50 - f*f*420; y = 2.1 + Math.max(0, f-.28)*f*160; } jet.position.set(92, y, z); jet.rotation.set(0, Math.PI/2, Math.max(0, Math.min(.25, (y-2.1)*.02))); jet.visible = z > -330; }
  placeClients(wallT, dt);
  if(W.cine){ orbit.th += dt*.07; }
  if(orbit.follow && S.sel != null){ var o = clientObjs.filter(function(cc){ return cc.i === S.sel; })[0]; if(o && o.pos) orbit.goal = {tx:o.pos.x, ty:o.pos.y+.5, tz:o.pos.z, r:Math.min(orbit.r, 14), th:orbit.th, ph:Math.min(orbit.ph, 1.05)}; }
  if(orbit.goal){ var g = orbit.goal, e = Math.min(1, dt*2.6); ["tx","ty","tz","r","th","ph"].forEach(function(k2){ if(!(W.cine && k2 === "th")) orbit[k2] += (g[k2]-orbit[k2])*e; }); if(!orbit.follow && !W.cine && Math.abs(g.r-orbit.r) < .05 && Math.abs(g.tx-orbit.tx) < .05 && Math.abs(g.th-orbit.th) < .005) orbit.goal = null; }
  applyCam();
  renderer.render(scene, camera);
  tags(now);
  navTick(dt, now);
}

function resize(){ var w = host.clientWidth, h = host.clientHeight; if(!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w/h; camera.updateProjectionMatrix(); }


/* ---------------- getting around: mini-map, team dock, double-click to fly, back, number keys ---------------- */
var NAV = {mode:"hall", manualUntil:0, hist:[], el:null, me:null, here:null, dock:null, ripple:null, rippleT:0};
var MAPS = {hall:{x0:-37, x1:43, z0:-27, z1:17, w:224}, world:{x0:-125, x1:115, z0:-150, z1:32, w:224}};
var PLACES = [
  ["Zara's desk", -24, 2, "hall"], ["Rafiq's desk", -15, 2, "hall"], ["Amin's desk", -6, 2, "hall"], ["Jisr's desk", -24, -13, "hall"], ["Rawaj's desk", 24, -14, "hall"],
  ["the duty manager", 20, 2, "hall"], ["the Egypt table", 4, -11, "hall"], ["the boarding gate", 12, 5, "hall"], ["the entrance", 33, 6, "hall"],
  ["the Nile", 0, -64, "world"], ["the Sphinx", -52, -92, "world"], ["the pyramids of Giza", -72, -125, "world"], ["Cairo airport", 70, -25, "world"], ["Cairo and its tower", 75, -125, "world"]];
function mk(){ return MAPS[NAV.mode]; }
function mK(m){ return m.w/(m.x1-m.x0); }
function toMap(m, x, z){ var k = mK(m); return [(x-m.x0)*k, (z-m.z0)*k]; }
function inHall(x, z){ return x > -36 && x < 42 && z > -26 && z < 16; }
function remember(){ NAV.hist.push({tx:orbit.tx, ty:orbit.ty, tz:orbit.tz, r:orbit.r, th:orbit.th, ph:orbit.ph}); if(NAV.hist.length > 30) NAV.hist.shift(); navBack(); }
function navBack(){ var b = NAV.el && NAV.el.querySelector("[data-n=back]"); if(b) b.disabled = !NAV.hist.length; }
function goBack(){ var h = NAV.hist.pop(); navBack(); if(!h) return; orbit.follow = false; if(W.cine) W.setCine(false); orbit.goal = h; }
function flyTo(x, z, r){ remember(); orbit.follow = false; if(W.cine) W.setCine(false); orbit.goal = {tx:x, ty:inHall(x, z) ? 1 : 2, tz:z, r:r, th:orbit.th, ph:Math.min(orbit.ph, 1.08)}; showRipple(x, z); }
function showRipple(x, z){
  if(!NAV.ripple){ NAV.ripple = new T.Mesh(new T.RingGeometry(.8, 1, 48), new T.MeshBasicMaterial({color:0xe2b75a, transparent:true, opacity:.9, side:T.DoubleSide, depthWrite:false})); NAV.ripple.rotation.x = -Math.PI/2; scene.add(NAV.ripple); }
  NAV.ripple.position.set(x, .06, z); NAV.ripple.visible = true; NAV.rippleT = 0;
}
function mapSvg(mode){
  var m = MAPS[mode], h = Math.round((m.z1-m.z0)*mK(m)), o = [], P = function(x, z){ return toMap(m, x, z).map(function(v){ return v.toFixed(1); }); };
  var rect = function(x0, z0, x1, z1, fill, extra){ var a = P(x0, z0), b = P(x1, z1); return '<rect x="'+a[0]+'" y="'+a[1]+'" width="'+(b[0]-a[0]).toFixed(1)+'" height="'+(b[1]-a[1]).toFixed(1)+'" fill="'+fill+'" '+(extra||"")+'/>'; };
  var txt = function(x, z, t, sz, col, anchor){ var a = P(x, z); return '<text x="'+a[0]+'" y="'+a[1]+'" font-size="'+(sz||8.5)+'" fill="'+(col||"#cfd8dc")+'" text-anchor="'+(anchor||"middle")+'">'+t+'</text>'; };
  if(mode === "hall"){
    o.push(rect(-33, -24.5, 33, 13.5, "#2a3236", 'rx="4" stroke="#8fb9d6" stroke-opacity=".55" stroke-width="1"'));
    o.push(rect(TABLE.x-11.7, TABLE.z-9.7, TABLE.x+11.7, TABLE.z+9.7, "#1f5f80", 'rx="3" data-go="table" class="hot"'));
    o.push(rect(TABLE.x-8, TABLE.z-6, TABLE.x+8, TABLE.z+6, "#d8b27a", 'rx="2" pointer-events="none"'));
    o.push(txt(TABLE.x, TABLE.z+1.5, "Egypt table", 8.5, "#3a2a14"));
    var a = P(-29, 5.6), b = P(10, 5.6); o.push('<line x1="'+a[0]+'" y1="'+a[1]+'" x2="'+b[0]+'" y2="'+b[1]+'" stroke="#e2b75a" stroke-width="2.4" stroke-dasharray="4 3" data-go="line" class="hot"/>');
    o.push(txt(-9, 10.5, "the line →", 8, "#e2b75a"));
    o.push(txt(12, 9.5, "✈ gate", 8));
    o.push(rect(31.5, 3.5, 33.5, 8.5, "#e2b75a", 'rx="1"')); o.push(txt(37.5, 2.4, "entrance", 7.5));
    Object.keys(ST).forEach(function(id){ var q = P(ST[id].x, ST[id].z), ag = F.AG[id] || {}; o.push('<g class="hot" data-agent="'+id+'"><circle cx="'+q[0]+'" cy="'+q[1]+'" r="7.5" fill="'+(ag.color||"#999")+'" stroke="#0e171b" stroke-width="1.5"/><text x="'+q[0]+'" y="'+(+q[1]+3).toFixed(1)+'" font-size="8.5" font-weight="700" fill="#0e171b" text-anchor="middle">'+String(ag.name||id).charAt(0)+'</text></g>'); });
  } else {
    o.push(rect(m.x0, -71, m.x1, -57, "#2b7fb5")); o.push(txt(-100, -62.5, "Nile", 8.5, "#d8ecf7", "start"));
    o.push(rect(86, -150, 98, 32, "#3a3f45")); o.push(rect(48, -36, 64, -8, "#6f8fa8", 'rx="3" data-go="airport" class="hot"')); o.push(txt(70, -40, "✈ Airport", 9, "#e8efe9"));
    o.push(rect(20, -150, 115, -96, "#4a4f55", 'rx="3" data-go="outside" class="hot"')); o.push(txt(68, -100.5, "Cairo", 9, "#e8efe9"));
    var tw = P(60, -120); o.push('<circle cx="'+tw[0]+'" cy="'+tw[1]+'" r="2.6" fill="#b07a4a"/>');
    [[-75,-118,15],[-40,-138,12],[-100,-142,8]].forEach(function(pq){ var c = P(pq[0], pq[1]), r = pq[2]*mK(m); o.push('<polygon class="hot" data-go="giza" points="'+c[0]+','+(c[1]-r).toFixed(1)+' '+(c[0]-r).toFixed(1)+','+(+c[1]+r*.7).toFixed(1)+' '+(+c[0]+r).toFixed(1)+','+(+c[1]+r*.7).toFixed(1)+'" fill="#d8b27a" stroke="#a5824a"/>'); });
    var sx = P(-52, -92); o.push('<circle class="hot" data-go="giza" cx="'+sx[0]+'" cy="'+sx[1]+'" r="3" fill="#cfa36b" stroke="#7a5a30"/>'); o.push(txt(-70, -94, "Giza", 9, "#f1dcc0"));
    o.push(rect(-33, -24.5, 33, 13.5, "#2a3236", 'rx="2" stroke="#e2b75a" stroke-width="1.2" data-go="overview" class="hot"')); o.push(txt(0, -2, "Hayakkom", 8.5, "#e2b75a"));
  }
  return '<svg viewBox="0 0 '+m.w+' '+h+'" width="'+m.w+'" height="'+h+'"><rect width="'+m.w+'" height="'+h+'" fill="'+(mode === "hall" ? "#162024" : "#c9a876")+'"/>'+o.join("")+
    '<g class="me" pointer-events="none"><path d="M0 0 L26 -11 A28 28 0 0 1 26 11 Z" fill="#e2b75a" opacity=".28"/><circle r="4.5" fill="#e2b75a" stroke="#fff" stroke-width="1.5"/></g></svg>';
}
function drawMapMode(mode){
  NAV.mode = mode; var box = NAV.el.querySelector(".wmapbody"); box.innerHTML = mapSvg(mode); NAV.me = box.querySelector(".me");
  NAV.el.querySelectorAll("[data-mode]").forEach(function(b){ b.classList.toggle("on", b.getAttribute("data-mode") === mode); });
}
function buildNav(){
  NAV.el = document.createElement("div"); NAV.el.className = "wmap";
  NAV.el.innerHTML = '<div class="wmaphead"><button class="wmb" data-n="back" title="Back to where you were (B)" disabled>◀</button><span class="wmhere">📍 …</span><button class="wmb" data-n="fold" title="Show or hide the map">🗺</button></div>'+
    '<div class="wmaptabs"><button data-mode="hall">Inside the hall</button><button data-mode="world">Outside</button></div><div class="wmapbody"></div>'+
    '<div class="wmapfoot">Tap the map to fly there · double-click the 3D view · keys 1–6</div>';
  host.appendChild(NAV.el);
  if(host.clientWidth < 700) NAV.el.classList.add("fold");
  drawMapMode("hall");
  NAV.el.addEventListener("click", function(e){
    var b = e.target.closest("[data-n],[data-mode],[data-go],[data-agent]");
    if(b && b.getAttribute("data-n") === "back"){ goBack(); return; }
    if(b && b.getAttribute("data-n") === "fold"){ NAV.el.classList.toggle("fold"); return; }
    if(b && b.hasAttribute("data-mode")){ NAV.manualUntil = performance.now() + 15000; drawMapMode(b.getAttribute("data-mode")); return; }
    if(b && b.hasAttribute("data-agent")){ var id = b.getAttribute("data-agent"); remember(); W.focus("agent", id); F.showAgent(id); return; }
    if(b && b.hasAttribute("data-go")){ remember(); goView(b.getAttribute("data-go")); return; }
    var svg = e.target.closest("svg"); if(!svg) return;
    var rc = svg.getBoundingClientRect(), m = mk(), k = mK(m) * rc.width/m.w, x = m.x0 + (e.clientX-rc.left)/k, z = m.z0 + (e.clientY-rc.top)/k;
    flyTo(x, z, inHall(x, z) ? 14 : 40);
  });
  /* the team dock: one tap flies to an agent and opens their chat */
  NAV.dock = document.createElement("div"); NAV.dock.className = "wdock";
  NAV.dock.innerHTML = F.AGENTS.map(function(a){ return '<button class="wdk" data-agent="'+a.id+'" title="'+a.name+' — '+a.role+'" style="--c:'+a.color+'"><b>'+a.name.charAt(0)+'</b><span>'+a.name+'</span><i></i></button>'; }).join("");
  host.appendChild(NAV.dock);
  /* turn left / right: tap = a quarter-turn step, press and hold = keep turning */
  ["L", "R"].forEach(function(sd){
    var b = document.createElement("button"); b.className = "wside wside" + sd; b.type = "button";
    b.title = sd === "L" ? "Turn left — tap, or press and hold" : "Turn right — tap, or press and hold";
    b.innerHTML = sd === "L" ? '<span>‹</span><small>Turn left</small>' : '<span>›</span><small>Turn right</small>';
    var k = sd === "L" ? "turnL" : "turnR", t0 = 0, held = null;
    b.addEventListener("pointerdown", function(e){ e.preventDefault(); e.stopPropagation(); t0 = performance.now(); b.setPointerCapture && b.setPointerCapture(e.pointerId); b.classList.add("on");
      held = setTimeout(function(){ orbit.goal = null; orbit.follow = false; KEYS[k] = 1; }, 220); });
    var end = function(){ if(!t0) return; clearTimeout(held); b.classList.remove("on");
      if(!KEYS[k]){ remember(); orbit.follow = false; if(W.cine) W.setCine(false); var g = orbit.goal || {tx:orbit.tx, ty:orbit.ty, tz:orbit.tz, r:orbit.r, th:orbit.th, ph:orbit.ph}; orbit.goal = Object.assign({}, g, {th:g.th + (sd === "L" ? Math.PI/4 : -Math.PI/4)}); }
      KEYS[k] = 0; t0 = 0; };
    b.addEventListener("pointerup", end); b.addEventListener("pointercancel", end);
    host.appendChild(b);
  });
  NAV.dock.addEventListener("click", function(e){ var b = e.target.closest("[data-agent]"); if(!b) return; var id = b.getAttribute("data-agent"); remember(); W.focus("agent", id); F.showAgent(id); });
}
var navAcc = 0;
function navTick(dt, now){
  if(NAV.ripple && NAV.ripple.visible){ NAV.rippleT += dt; var f = NAV.rippleT/1.1; NAV.ripple.scale.setScalar(1 + f*5); NAV.ripple.material.opacity = .9*(1-f); if(f >= 1) NAV.ripple.visible = false; }
  if(!NAV.el) return;
  var want = inHall(orbit.tx, orbit.tz) && orbit.r < 75 ? "hall" : "world";
  if(want !== NAV.mode && now > NAV.manualUntil) drawMapMode(want);
  var m = mk(), q = toMap(m, orbit.tx, orbit.tz), ang = Math.atan2(-Math.cos(orbit.th), -Math.sin(orbit.th))*180/Math.PI;
  q[0] = Math.max(4, Math.min(m.w-4, q[0])); q[1] = Math.max(4, Math.min((m.z1-m.z0)*mK(m)-4, q[1]));
  if(NAV.me) NAV.me.setAttribute("transform", "translate("+q[0].toFixed(1)+","+q[1].toFixed(1)+") rotate("+ang.toFixed(1)+")");
  navAcc += dt; if(navAcc < .4) return; navAcc = 0;
  var best = null, bd = 1e9; PLACES.forEach(function(p){ var d = Math.hypot(p[1]-orbit.tx, p[2]-orbit.tz); if(d < bd){ bd = d; best = p; } });
  var here = !best ? "" : orbit.r > 110 ? "Bird's-eye view" : orbit.r > 60 ? (bd < 45 ? "Above " + best[0] : "Bird's-eye view") : (bd < (best[3] === "hall" ? 6 : 25) ? "At " : "Near ") + best[0];
  var hs = NAV.el.querySelector(".wmhere"); if(hs.textContent !== "📍 " + here) hs.textContent = "📍 " + here;
  if(NAV.dock) F.AGENTS.forEach(function(a){ var b = NAV.dock.querySelector('[data-agent="'+a.id+'"] i'), n = people[a.id] && people[a.id].userData.n || 0; if(b && b.textContent !== (n ? String(n) : "")) b.textContent = n ? String(n) : ""; });
}
var NUMKEYS = {Digit1:"overview", Digit2:"line", Digit3:"table", Digit4:"giza", Digit5:"airport", Digit6:"outside"};
window.addEventListener("keydown", function(e){
  if(!W.ok || !keyOk(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  if(NUMKEYS[e.code]){ e.preventDefault(); remember(); goView(NUMKEYS[e.code]); }
  else if(e.code === "KeyB"){ e.preventDefault(); goBack(); }
});

W.init = function(api){
  F = api; S = api.S; host = document.getElementById("world"); tagsEl = document.getElementById("wtags");
  if(!host) return;
  var ok = !!T; try{ var c = document.createElement("canvas"); ok = ok && !!(c.getContext("webgl2") || c.getContext("webgl")); }catch(e){ ok = false; }
  if(!ok){ host.innerHTML = '<p class="wmsg">The 3D view needs WebGL, which this browser has turned off. The map and the panels below still work.</p>'; return; }
  renderer = new T.WebGLRenderer({antialias:true, preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  host.insertBefore(renderer.domElement, host.firstChild);
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(45, 1, .1, 1600);
  ray = new T.Raycaster();
  buildWorld(); controls(); buildNav();
  W.ok = true;
  resize(); if(window.ResizeObserver) new ResizeObserver(resize).observe(host); else window.addEventListener("resize", resize);
  host.addEventListener("pointerenter", function(){ hover = true; }); host.addEventListener("pointerleave", function(){ hover = false; });
  if(window.IntersectionObserver) new IntersectionObserver(function(es){ visible = es[0].isIntersecting; }).observe(host);
  var bs = document.querySelectorAll(".whud [data-tod]"); for(var i=0;i<bs.length;i++) bs[i].onclick = function(){ var k = this.getAttribute("data-tod"); W.todAuto = k === "auto"; setTod(W.todAuto ? autoTod() : k); };
  var vs = document.querySelectorAll(".whud [data-view]"); for(var j=0;j<vs.length;j++) vs[j].onclick = function(){ var k = this.getAttribute("data-view"); if(k !== "roam") remember(); goView(k); };
  if(W.labels == null) W.labels = true;
  W.todAuto = true; setTod(autoTod());
  update(); applyCam();
  requestAnimationFrame(frame);
};
W.update = update;
W.shot = function(cb){
  renderer.render(scene, camera);
  var src = renderer.domElement, c = document.createElement("canvas"); c.width = src.width; c.height = src.height;
  var g = c.getContext("2d"); g.drawImage(src, 0, 0);
  var img = LOGO.tex && LOGO.tex.image, w = Math.round(c.width*.16), h = img ? Math.round(w*img.height/img.width) : 0, pad = Math.round(w*.08);
  if(img){ g.fillStyle = "rgba(247,241,227,.92)"; roundRect(g, pad, pad, w+pad*2, h+pad*2, pad); g.fill(); try{ g.drawImage(img, pad*2, pad*2, w, h); }catch(e){} }
  g.font = Math.round(c.width*.011)+"px system-ui, sans-serif"; g.fillStyle = "rgba(255,255,255,.85)"; g.textAlign = "right";
  g.fillText("Hayakkom Factory · "+new Date().toLocaleString(), c.width-pad, c.height-pad);
  c.toBlob(cb);
};
})();
