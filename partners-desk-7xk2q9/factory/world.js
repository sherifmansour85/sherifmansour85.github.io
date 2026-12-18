/* Hayakkom Factory: the 3D world (three.js r149, MIT, in three.min.js next to this file).
   A factory hall with windows onto Cairo. The agents are robots at their stations, clients ride the line
   Enquiry → Planning → Quote → Boarding gate, fly to the Egypt table and move along their routes, partners stand on
   the table as buildings. The main page (index.html) owns the data; it calls HK3D.init(api) once and HK3D.update()
   whenever the data, the filter or the selection changes. */
(function(){
"use strict";
var W = window.HK3D = { ok:false };
var T = window.THREE;
var F, S, scene, camera, renderer, host, tagsEl, ray, sun, hemi, amb, dyn, sel = null;
var robots = {}, clientObjs = [], pickables = [], lamps = [], cityMats = [], belt = null, masterPath = [], screens = {};
var orbit = { tx:2, ty:0, tz:-4, r:66, th:0.38, ph:0.98, goal:null, follow:false };
var TABLE = { x:4, z:-11, top:1.25 };
var ST = {
  zara:  {x:-24, z:2,   label:"ENQUIRY"},
  rafiq: {x:-15, z:2,   label:"PLANNING"},
  amin:  {x:-6,  z:2,   label:"QUOTE & PAYMENT"},
  jisr:  {x:-24, z:-13, label:"PARTNERS"},
  rawaj: {x:24,  z:-14, label:"MARKETING"},
  master:{x:20,  z:2,   label:"DUTY MANAGER"}
};
var LINE_X = [-24, -15, -6];          /* where clients wait on the belt for stages 0–2 */
var GATE = {x:12, z:5};               /* boarding gate seats */
var HOME = {x:28, z:6};               /* back home: by the exit door */
var DOOR = new T.Vector3(32, 3.5, 6); /* planes leave the hall here */
var TOD = {
  morning:{sky:0xa9cde6, sun:0xffd7a3, si:.85, sp:[-70,40,40],  hemi:.5,  lamp:0,   city:0,   fog:[140,360]},
  midday: {sky:0x8ec8f2, sun:0xffffff, si:1.0, sp:[15,90,25],   hemi:.55, lamp:0,   city:0,   fog:[160,400]},
  sunset: {sky:0xd9825a, sun:0xff8a3d, si:.8,  sp:[90,18,-30],  hemi:.32, lamp:.5,  city:.4,  fog:[110,300]},
  night:  {sky:0x070d22, sun:0x6f86d6, si:.12, sp:[-30,60,-40], hemi:.08, lamp:1,   city:1,   fog:[70,240]}
};
var tod = null, todFrom = null, todT = 1;

function rnd(seed){ return function(){ seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function std(c, o){ var m = new T.MeshStandardMaterial({color:c, roughness:(o&&o.r!=null)?o.r:.7, metalness:(o&&o.m)||0}); if(o&&o.e){ m.emissive = new T.Color(o.e); m.emissiveIntensity = o.ei==null?1:o.ei; } if(o&&o.t){ m.transparent = true; m.opacity = o.t; } return m; }
function box(w,h,d,mat,x,y,z,parent){ var m = new T.Mesh(new T.BoxGeometry(w,h,d), mat); m.position.set(x||0,y||0,z||0); m.castShadow = m.receiveShadow = true; (parent||scene).add(m); return m; }
function cyl(rt,rb,h,mat,x,y,z,parent,seg){ var m = new T.Mesh(new T.CylinderGeometry(rt,rb,h,seg||20), mat); m.position.set(x||0,y||0,z||0); m.castShadow = m.receiveShadow = true; (parent||scene).add(m); return m; }
function canvasTex(w, h, draw){ var c = document.createElement("canvas"); c.width = w; c.height = h; var g = c.getContext("2d"); draw(g, w, h); var t = new T.CanvasTexture(c); t.anisotropy = 4; t._c = c; t._g = g; return t; }
function textPlane(text, w, h, col, bg, size){
  var tex = canvasTex(1024, Math.round(1024*h/w), function(g, cw, ch){ if(bg){ g.fillStyle = bg; g.fillRect(0,0,cw,ch); } g.fillStyle = col; g.font = "700 "+(size||Math.round(ch*0.55))+"px system-ui,Segoe UI,Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, cw/2, ch/2); });
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({map:tex, transparent:!bg}));
}
function sprite(text, col, scale){
  var tex = canvasTex(512, 128, function(g){ g.font = "600 54px system-ui,Segoe UI,Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 10; g.strokeStyle = "rgba(10,16,20,.85)"; g.strokeText(text, 256, 64); g.fillStyle = col; g.fillText(text, 256, 64); });
  var s = new T.Sprite(new T.SpriteMaterial({map:tex, depthWrite:false})); s.scale.set(4*(scale||1), 1*(scale||1), 1); return s;
}
function Tll(ll, up){ return new T.Vector3(TABLE.x + (ll[0]-30.95)*1.7, TABLE.top + 0.5 + (up||0), TABLE.z - (ll[1]-26.8)*1.7); }

/* ---------------- the hall, the city outside, the table ---------------- */
function buildWorld(){
  scene.fog = new T.Fog(0x8ec8f2, 160, 400);
  hemi = new T.HemisphereLight(0xdfefff, 0x5a4a30, .85); scene.add(hemi);
  amb = new T.AmbientLight(0xffffff, .08); scene.add(amb);
  sun = new T.DirectionalLight(0xffffff, 1.9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  var sc = sun.shadow.camera; sc.left = -50; sc.right = 50; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 260; sun.shadow.bias = -0.0006;
  scene.add(sun); scene.add(sun.target); sun.target.position.set(0,0,-5);

  /* outside: sand, the Nile, the pyramids, Cairo Tower and the skyline, a parking lot and our aircraft */
  var ground = new T.Mesh(new T.PlaneGeometry(900, 900), std(0xb8955f, {r:1})); ground.rotation.x = -Math.PI/2; ground.position.y = -0.06; ground.receiveShadow = true; scene.add(ground);
  var nile = new T.Mesh(new T.PlaneGeometry(16, 600), std(0x2f86c0, {r:.25, m:.1})); nile.rotation.x = -Math.PI/2; nile.rotation.z = 0.5; nile.position.set(10, -0.02, -110); scene.add(nile);
  [[-58,-125,22,30],[-30,-140,17,24],[-78,-150,9,13]].forEach(function(p){ var m = new T.Mesh(new T.ConeGeometry(p[2], p[3], 4), std(0xd9b47a, {r:.95})); m.rotation.y = Math.PI/4; m.position.set(p[0], p[3]/2, p[1]); m.castShadow = true; scene.add(m); });
  var cityTex = canvasTex(64, 128, function(g, w, h){ g.fillStyle = "#000"; g.fillRect(0,0,w,h); var r = rnd(7); for(var y=6;y<h;y+=12) for(var x=4;x<w;x+=10) if(r()<0.55){ g.fillStyle = r()<.5?"#ffd27a":"#fff2c4"; g.fillRect(x,y,6,7); } });
  cityTex.wrapS = cityTex.wrapT = T.RepeatWrapping;
  var r = rnd(42);
  for(var i=0;i<46;i++){
    var w = 6 + r()*10, h = 8 + r()*34, d = 6 + r()*8, x = -5 + r()*150, z = -95 - r()*80;
    var m = std([0xb9ae9c,0x9c9488,0xcfc4ae,0x8f8a84][i%4], {r:.85, e:0xffffff, ei:0}); m.emissiveMap = cityTex; cityMats.push(m);
    box(w, h, d, m, x, h/2, z).castShadow = false;
  }
  var tower = std(0xb07a4a, {r:.7}); cyl(1.2, 2.2, 44, tower, 42, 22, -118); cyl(3.2, 2.4, 3.5, std(0x6f8f7a), 42, 45.5, -118); cyl(.25, .25, 6, tower, 42, 50, -118, null, 8);
  var asphalt = new T.Mesh(new T.PlaneGeometry(22, 16), std(0x3b3f44, {r:1})); asphalt.rotation.x = -Math.PI/2; asphalt.position.set(46, -0.03, -14); asphalt.receiveShadow = true; scene.add(asphalt);
  [0xd94f4f, 0xf2f2f2, 0x3d6fd9, 0x2bb3a8].forEach(function(c, k){ var cx = 39 + k*4.6, carM = std(c, {r:.35, m:.4}); box(2.2, .9, 4, carM, cx, .55, -14); box(1.9, .7, 2.1, std(0x1b2a33, {r:.2, m:.3}), cx, 1.3, -14.3); });
  var plane = makePlane(0xf4f6f8, 3.2); plane.position.set(48, 2.2, 8); plane.rotation.y = -Math.PI/2; scene.add(plane);
  var tail = textPlane("HAYAKKOM", 5, 1, "#e2b75a"); tail.position.set(47.2, 3.2, 8.01); scene.add(tail);

  /* the hall */
  var floor = new T.Mesh(new T.PlaneGeometry(66, 38), std(0x2b3236, {r:.9})); floor.rotation.x = -Math.PI/2; floor.position.set(0, 0, -5.5); floor.receiveShadow = true; scene.add(floor);
  var grid = new T.GridHelper(66, 33, 0x51606a, 0x3a454c); grid.position.set(0, 0.01, -5.5); grid.material.transparent = true; grid.material.opacity = .35; scene.add(grid);
  var lane = new T.Mesh(new T.PlaneGeometry(60, .18), std(0xe2b75a, {r:.6})); lane.rotation.x = -Math.PI/2; lane.position.set(0, .02, 6.9); scene.add(lane);
  var wallM = std(0x46525a, {r:.8}), glass = std(0x9fd3ff, {r:.05, m:.2, t:.12});
  glass.depthWrite = false;
  /* back wall with windows */
  box(64.6, 1.2, .4, wallM, 0, .6, -23); box(64.6, 1.2, .4, wallM, 0, 8.4, -23);
  for(var px=-32; px<=32; px+=8) box(.6, 9, .6, wallM, px, 4.5, -23);
  var gb = new T.Mesh(new T.PlaneGeometry(64, 6.6), glass); gb.position.set(0, 4.8, -23); scene.add(gb);
  /* left wall with windows */
  box(.4, 1.2, 36, wallM, -32, .6, -5); box(.4, 1.2, 36, wallM, -32, 8.4, -5);
  for(var pz=-23; pz<=13; pz+=6) box(.6, 9, .6, wallM, -32, 4.5, pz);
  var gl = new T.Mesh(new T.PlaneGeometry(36, 6.6), glass); gl.rotation.y = Math.PI/2; gl.position.set(-32, 4.8, -5); scene.add(gl);
  /* right side: a low wall and the exit door home */
  box(.4, 1.2, 27, wallM, 32, .6, -9.5); box(.4, 1.2, 4.5, wallM, 32, .6, 10.8);
  box(.5, 4, .5, wallM, 32, 2, 4); box(.5, 4, .5, wallM, 32, 2, 8.4); box(.5, .5, 4.9, wallM, 32, 4.2, 6.2);
  var ex = textPlane("HOME ✓", 4, .9, "#ffffff", "#2e9b5f"); ex.position.set(31.7, 5, 6.2); ex.rotation.y = -Math.PI/2; scene.add(ex);
  var sign = textPlane("HAYAKKOM FACTORY · EGYPT OPERATIONS", 24, 1.3, "#e2b75a", "#14202a"); sign.position.set(0, 8.4, -22.7); scene.add(sign);
  /* ceiling lamps: they light up in the evening */
  for(var lx=-20; lx<=20; lx+=20) for(var lz=-14; lz<=4; lz+=18){
    var pl = new T.PointLight(0xffe2b0, 0, 40, 1.6); pl.position.set(lx, 9, lz); scene.add(pl);
    var lm = std(0x333333, {e:0xffe2b0, ei:0}); var bulb = cyl(.5, .9, .35, lm, lx, 9.6, lz); bulb.castShadow = false; lamps.push({l:pl, m:lm});
  }

  /* the conveyor: clients ride it from Enquiry to the boarding gate */
  box(58, .7, 2.2, std(0x1f2629, {r:.6, m:.3}), -1, .35, 9);
  var stripes = canvasTex(128, 32, function(g, w, h){ g.fillStyle = "#2a3236"; g.fillRect(0,0,w,h); g.fillStyle = "#3f4a50"; for(var x=0;x<w;x+=32) g.fillRect(x,0,14,h); });
  stripes.wrapS = T.RepeatWrapping; stripes.repeat.set(30, 1); belt = stripes;
  var top = new T.Mesh(new T.PlaneGeometry(58, 1.9), new T.MeshStandardMaterial({map:stripes, roughness:.8})); top.rotation.x = -Math.PI/2; top.position.set(-1, .71, 9); top.receiveShadow = true; scene.add(top);
  [["ENQUIRY",-24],["PLANNING",-15],["QUOTE",-6],["BOARDING",12],["IN EGYPT ↑",21],["HOME →",28]].forEach(function(s){ var t = textPlane(s[0], 5, .8, "#e2b75a"); t.rotation.x = -Math.PI/2; t.position.set(s[1], .03, 11); scene.add(t); });

  /* boarding gate: seats and a sign */
  var seatM = std(0x2b5f8a, {r:.5});
  for(var sx=0; sx<6; sx++) for(var sz=0; sz<2; sz++){ box(.9, .5, .9, seatM, GATE.x-3+sx*1.2, .45, GATE.z-.6+sz*1.6); box(.9, .8, .15, seatM, GATE.x-3+sx*1.2, .9, GATE.z-1.05+sz*1.6); }
  box(.25, 4, .25, wallM, GATE.x-4, 2, GATE.z-2); box(.25, 4, .25, wallM, GATE.x+4, 2, GATE.z-2);
  var gs = textPlane("GATE · BOARDING ✈", 8, 1, "#1b1408", "#e2b75a"); gs.position.set(GATE.x, 4.2, GATE.z-2); scene.add(gs);

  /* the Egypt table */
  box(23.5, TABLE.top, 19.5, std(0x5b4128, {r:.7}), TABLE.x, TABLE.top/2, TABLE.z);
  var sea = new T.Mesh(new T.PlaneGeometry(23, 19), std(0x1f5f80, {r:.3, m:.1})); sea.rotation.x = -Math.PI/2; sea.position.set(TABLE.x, TABLE.top+.02, TABLE.z); sea.receiveShadow = true; scene.add(sea);
  var shp = new T.Shape(F.EGYPT.map(function(ll){ var v = Tll(ll); return new T.Vector2(v.x, -v.z); }));
  var land = new T.Mesh(new T.ExtrudeGeometry(shp, {depth:.5, bevelEnabled:true, bevelSize:.06, bevelThickness:.06, bevelSegments:1}), std(0xd6b77c, {r:.95}));
  land.rotation.x = -Math.PI/2; land.position.y = TABLE.top; land.castShadow = land.receiveShadow = true; scene.add(land);
  var lake = new T.Shape(F.LAKE.map(function(ll){ var v = Tll(ll); return new T.Vector2(v.x, -v.z); }));
  var lk = new T.Mesh(new T.ShapeGeometry(lake), std(0x2f86c0, {r:.2})); lk.rotation.x = -Math.PI/2; lk.position.y = TABLE.top+.53; scene.add(lk);
  [F.NILE, F.ROSETTA, F.DAMIETTA].forEach(function(n){ var c = new T.CatmullRomCurve3(n.map(function(ll){ return Tll(ll, .04); })); scene.add(new T.Mesh(new T.TubeGeometry(c, 60, .09, 6), std(0x2f86c0, {r:.2, e:0x1a5f99, ei:.4}))); });
  Object.keys(F.CITIES).forEach(function(c){
    var p = Tll(F.CITIES[c]); cyl(.08, .08, .25, std(0xffffff, {e:0xffffff, ei:.4}), p.x, p.y+.12, p.z, null, 8);
    if(F.MINOR && F.MINOR[c]) return;
    var s = sprite(c, "#ffffff", .55); s.position.set(p.x, p.y+.75, p.z); scene.add(s);
  });
  var tl = textPlane("EGYPT — partners and travellers", 10, .8, "#e2b75a"); tl.rotation.x = -Math.PI/2; tl.position.set(TABLE.x, .02, TABLE.z+10.6); scene.add(tl);

  /* stations: a desk and a big screen for each agent */
  F.AGENTS.forEach(function(a){
    var s = ST[a.id]; if(!s) return;
    var rb = makeRobot(a); rb.position.set(s.x, 0, s.z); scene.add(rb); robots[a.id] = rb;
    pickables.push(rb);
    if(a.id !== "master"){
      box(3, .12, 1.3, std(0x6b5a45, {r:.6}), s.x, 1.05, s.z+1.5); [-1.3,1.3].forEach(function(dx){ box(.12, 1, 1.1, std(0x3a3a3a), s.x+dx, .5, s.z+1.5); });
    } else {
      box(1.4, 1.1, 1, std(0x3a3a3a), s.x, .55, s.z+1.4); /* the duty manager's podium */
    }
    var tex = canvasTex(512, 288, function(){}), scr = new T.Mesh(new T.PlaneGeometry(3.6, 2.03), new T.MeshBasicMaterial({map:tex}));
    scr.position.set(s.x, 5.3, s.z-.9); scene.add(scr); box(3.8, 2.2, .12, std(0x111618, {r:.4}), s.x, 5.3, s.z-.98); box(.15, 4.2, .15, std(0x2a3236), s.x, 2.1, s.z-1.05);
    screens[a.id] = {tex:tex, a:a, i:0};
    var fl = textPlane(s.label, 5, .7, a.color); fl.rotation.x = -Math.PI/2; fl.position.set(s.x, .03, s.z+3); scene.add(fl);
  });
  /* Rawaj's studio: a ring light and a camera on a tripod */
  var rw = ST.rawaj, ring = new T.Mesh(new T.TorusGeometry(.8, .08, 8, 32), std(0xffffff, {e:0xffffff, ei:1})); ring.position.set(rw.x+3, 2.4, rw.z+2); ring.rotation.y = -0.6; scene.add(ring);
  cyl(.04, .04, 2.2, std(0x222222), rw.x+3, 1.1, rw.z+2); box(.6, .4, .5, std(0x222222), rw.x-3, 1.9, rw.z+2.5); cyl(.04, .04, 1.8, std(0x222222), rw.x-3, .9, rw.z+2.5);
  /* Jisr's partner wall: partners without a city are pinned here */
  box(.3, 3.4, 6, std(0x2f3a40), ST.jisr.x-4.2, 2.4, ST.jisr.z+1);
  /* the duty manager walks a round past every station */
  masterPath = [[20,0],[14,7],[-6,7],[-15,7],[-24,7],[-28,0],[-26,-9],[-20,-3],[-10,0],[16,0],[22,-9],[20,0]].map(function(p){ return new T.Vector3(p[0], 0, p[1]); });
}

function makePlane(col, s){
  var g = new T.Group(), m = std(col, {r:.35, m:.3}), acc = std(0xe2b75a, {r:.4});
  var body = new T.Mesh(new T.CapsuleGeometry(.35*s, 2.6*s, 6, 12), m); body.rotation.z = Math.PI/2; g.add(body);
  var wing = new T.Mesh(new T.BoxGeometry(.9*s, .08*s, 3.6*s), m); wing.position.x = .1*s; g.add(wing);
  var tailF = new T.Mesh(new T.BoxGeometry(.5*s, .8*s, .08*s), acc); tailF.position.set(-1.45*s, .4*s, 0); g.add(tailF);
  var tailW = new T.Mesh(new T.BoxGeometry(.45*s, .06*s, 1.3*s), m); tailW.position.set(-1.45*s, .05*s, 0); g.add(tailW);
  g.traverse(function(o){ if(o.isMesh){ o.castShadow = true; } });
  return g;
}

function makeRobot(a){
  var g = new T.Group(), col = new T.Color(a.color), mat = std(col, {r:.4, m:.35}), dark = std(0x1a2226, {r:.5});
  cyl(.55, .7, .35, dark, 0, .18, 0, g);
  box(1.3, 1.4, .9, mat, 0, 1.15, 0, g);
  var chest = box(.5, .25, .05, std(0x0d1416, {e:0x7ff3e6, ei:.6}), 0, 1.35, .46, g); chest.castShadow = false;
  box(1.1, .8, .9, mat, 0, 2.3, 0, g);
  box(.92, .42, .06, dark, 0, 2.32, .46, g);
  var eyeM = std(0x7ff3e6, {e:0x7ff3e6, ei:1.4});
  var e1 = new T.Mesh(new T.SphereGeometry(.09, 12, 8), eyeM); e1.position.set(-.2, 2.33, .5); g.add(e1);
  var e2 = e1.clone(); e2.position.x = .2; g.add(e2);
  cyl(.03, .03, .45, dark, 0, 2.92, 0, g, 6);
  var ledM = std(0x8fa5a3, {e:0x58c27d, ei:0}); var led = new T.Mesh(new T.SphereGeometry(.12, 12, 8), ledM); led.position.y = 3.2; g.add(led);
  function arm(x){ var p = new T.Group(); p.position.set(x, 1.7, 0); g.add(p); box(.26, .95, .26, mat, 0, -.45, 0, p); box(.3, .2, .3, dark, 0, -.95, 0, p); return p; }
  var aL = arm(-.8), aR = arm(.8);
  if(a.id === "master"){ var clip = box(.5, .65, .05, std(0xf2efe6), 0, -.9, .3, aR); clip.rotation.x = -0.4; }
  g.userData = {pick:{kind:"agent", id:a.id}, aL:aL, aR:aR, led:ledM, eyes:eyeM, a:a};
  return g;
}

function makeClient(col){
  var g = new T.Group(), m = std(col, {r:.5});
  var body = new T.Mesh(new T.CapsuleGeometry(.24, .5, 4, 10), m); body.position.y = .6; body.castShadow = true; g.add(body);
  var head = new T.Mesh(new T.SphereGeometry(.21, 14, 10), std(0xe6bf98, {r:.6})); head.position.y = 1.24; head.castShadow = true; g.add(head);
  var bag = new T.Mesh(new T.BoxGeometry(.28, .34, .14), std(0x2a2f33, {r:.5})); bag.position.set(.34, .32, 0); bag.castShadow = true; g.add(bag);
  return g;
}

/* ---------------- data → objects ---------------- */
function clearDyn(){
  if(dyn){ scene.remove(dyn); dyn.traverse(function(o){ if(o.geometry) o.geometry.dispose(); if(o.material && o.material.map) o.material.map.dispose(); }); }
  dyn = new T.Group(); scene.add(dyn);
  pickables = pickables.filter(function(o){ return o.userData.pick && o.userData.pick.kind === "agent"; });
  clientObjs = [];
}
var CAT_H = {Hotel:1.1, Medical:.95, Dental:.8, Tourism:.65, Transport:.5};
function update(){
  if(!W.ok) return;
  var M = S.model; if(!M) return;
  clearDyn();
  /* partners: buildings on the table, or cards on Jisr's wall when no city is known */
  var wallN = 0;
  M.partners.forEach(function(p, i){
    if(!S.partners) return;
    if(S.filter && S.filter !== p.agent) return;
    var c = F.cat(p.cat), hgt = CAT_H[c[0].split(" ")[0]] || .55, m;
    if(p.ll){
      var v = Tll(p.ll), a = i*2.39, rr = .25 + (i%4)*.18;
      m = box(.42, hgt, .42, std(c[1], {r:.5}), v.x+Math.cos(a)*rr, v.y+hgt/2, v.z+Math.sin(a)*rr, dyn);
    } else {
      m = box(.12, .55, .55, std(c[1], {r:.5}), ST.jisr.x-4.0, 3.6-Math.floor(wallN/8)*.7, ST.jisr.z-1.6+(wallN%8)*.65, dyn); wallN++;
    }
    m.userData.pick = {kind:"partner", i:i}; pickables.push(m);
  });
  /* travellers */
  var per = [0,0,0,0,0,0];
  M.travellers.forEach(function(t, i){
    if(S.filter && S.filter !== t.agent) return;
    var col = F.AG[t.agent].color, o = {t:t, i:i, n:per[t.stage]++};
    o.fig = makeClient(col); o.fig.userData.pick = {kind:"trav", i:i}; dyn.add(o.fig); pickables.push(o.fig);
    o.plane = makePlane(new T.Color(col).getHex(), .45); o.plane.visible = false; o.plane.userData.pick = {kind:"trav", i:i}; dyn.add(o.plane); pickables.push(o.plane);
    var rp = t.stops.filter(function(s){ return s.ll; }).map(function(s){ return Tll(s.ll, .06); });
    o.route = rp;
    var inEg = t.prog > 0.001 && t.prog < 0.999;
    if(S.routes && rp.length > 1 && (inEg || S.sel === i)){
      var g = new T.BufferGeometry().setFromPoints(rp), dl = new T.Line(g, new T.LineDashedMaterial({color:col, dashSize:.35, gapSize:.3, transparent:true, opacity:.8}));
      dl.computeLineDistances(); dyn.add(dl);
      var done = donePts(rp, F.inEgypt(t.prog));
      if(done.length > 1) dyn.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(done, false, "catmullrom", 0), Math.max(8, done.length*12), .07, 6), std(col, {r:.4, e:col, ei:.5})));
    }
    clientObjs.push(o);
  });
  if(S.sel != null){
    sel = new T.Mesh(new T.TorusGeometry(.6, .07, 8, 28), std(0xe2b75a, {e:0xe2b75a, ei:1.2})); sel.rotation.x = Math.PI/2; dyn.add(sel);
  } else { sel = null; orbit.follow = false; }
  refreshScreens(true);
}
function segL(p){ var L = [], tot = 0; for(var i=1;i<p.length;i++){ var d = p[i].distanceTo(p[i-1]) || .001; L.push(d); tot += d; } return {L:L, tot:tot}; }
function posOn(p, f){ if(p.length === 1) return p[0].clone(); var s = segL(p), want = f*s.tot; for(var i=0;i<s.L.length;i++){ if(want <= s.L[i]) return p[i].clone().lerp(p[i+1], want/s.L[i]); want -= s.L[i]; } return p[p.length-1].clone(); }
function donePts(p, f){ var s = segL(p), want = f*s.tot, out = [p[0]]; for(var i=0;i<s.L.length && want>0;i++){ if(want >= s.L[i]){ out.push(p[i+1]); want -= s.L[i]; } else { out.push(posOn(p, f)); want = 0; } } return out; }

/* where each client is right now */
function placeClients(time){
  clientObjs.forEach(function(o){
    var t = o.t, fig = o.fig, pl = o.plane, bob = Math.abs(Math.sin(time*3 + o.i))*.06;
    fig.visible = true; pl.visible = false; fig.scale.setScalar(1);
    var p = null;
    if(t.prog >= 0.999 || t.stage === 5){                        /* back home: by the exit door */
      p = new T.Vector3(HOME.x + (o.n%4)*1.1 - 1.6, 0, HOME.z - 2.5 + Math.floor(o.n/4)*1.2);
      fig.rotation.y = Math.PI/2;
    } else if(t.prog <= 0.001){
      if(t.stage <= 2){                                           /* on the belt by their desk */
        var k = Math.min(o.n, 7); p = new T.Vector3(LINE_X[t.stage] - 2.4 + k*1.05 + (o.n>7 ? .2 : 0), .72 + bob, 9 + (o.n>7 ? (o.n%2?.5:-.5) : 0));
        fig.rotation.y = Math.PI/2;
      } else {                                                    /* ready to board: in a gate seat */
        var sx = o.n % 6, sz = Math.floor(o.n/6) % 2; p = new T.Vector3(GATE.x-3+sx*1.2, .55, GATE.z-.6+sz*1.6); fig.rotation.y = 0;
      }
    } else if(t.prog < 0.08 || t.prog > 0.92){                    /* flying */
      var out = t.prog < 0.08, f = out ? t.prog/0.08 : (t.prog-0.92)/0.08, a = DOOR, b = o.route.length ? (out ? o.route[0] : o.route[o.route.length-1]) : Tll([31.4,30.1]);
      var from = out ? a : b, to = out ? b : a, q = from.clone().lerp(to, f); q.y += Math.sin(Math.PI*f)*12 + Math.sin(time*2+o.i)*.15;
      var q2 = from.clone().lerp(to, Math.min(1, f+.02)); q2.y += Math.sin(Math.PI*Math.min(1, f+.02))*12;
      fig.visible = false; pl.visible = true; pl.position.copy(q); pl.lookAt(q2); pl.rotateY(-Math.PI/2); p = q;
    } else {                                                      /* in Egypt: on the table, on their route */
      p = o.route.length ? posOn(o.route, F.inEgypt(t.prog)) : Tll([31.24,30.04]); p.y += bob*.5; fig.scale.setScalar(.72);
      fig.rotation.y = time*.6 + o.i;
    }
    if(fig.visible) fig.position.copy(p);
    o.pos = p;
    if(sel && S.sel === o.i){ sel.position.set(p.x, (fig.visible ? p.y : p.y-.6) + .05, p.z); sel.scale.setScalar(fig.visible ? fig.scale.x*1.3 : 1); }
  });
}

/* each robot's big screen shows what it is working on */
function wrap(g, text, x, y, maxW, lh, maxLines){
  var words = String(text).split(/\s+/), line = "", n = 0;
  for(var i=0;i<words.length;i++){ var test = line ? line+" "+words[i] : words[i]; if(g.measureText(test).width > maxW && line){ g.fillText(line, x, y+n*lh); n++; line = words[i]; if(n >= maxLines-1){ line = words.slice(i).join(" "); break; } } else line = test; }
  if(line){ while(g.measureText(line).width > maxW && line.length > 3) line = line.slice(0,-2); if(n >= maxLines-1 && i < words.length) line = line.replace(/.{0,2}$/, "…"); g.fillText(line, x, y+n*lh); }
}
function refreshScreens(all){
  var M = S.model; if(!M) return;
  Object.keys(screens).forEach(function(id){
    var sc = screens[id], a = sc.a, q = M.queues[id] || [], g = sc.tex._g, w = 512, h = 288;
    if(!all) sc.i++;
    var tok = q.reduce(function(s, x){ return s + x.len; }, 0)/4, ctx = Math.min(1, tok/F.CTX_BUDGET), dim = S.filter && S.filter !== id;
    g.fillStyle = "#0c1316"; g.fillRect(0,0,w,h);
    g.fillStyle = a.color; g.fillRect(0,0,w,54);
    g.fillStyle = "#0c1316"; g.font = "700 30px system-ui,Segoe UI,Arial"; g.textBaseline = "middle"; g.fillText(a.name.toUpperCase()+" · "+a.role, 18, 28);
    g.fillStyle = "#8fa5a3"; g.font = "500 22px system-ui,Segoe UI,Arial"; g.fillText(q.length ? "Working on ("+((sc.i%q.length)+1)+" of "+q.length+")" : "All clear — nothing open", 18, 84);
    g.fillStyle = "#e8efe9"; g.font = "600 27px system-ui,Segoe UI,Arial";
    if(q.length) wrap(g, q[sc.i % q.length].label, 18, 124, w-36, 34, 3);
    g.fillStyle = "#26393f"; g.fillRect(18, 236, w-36, 16);
    g.fillStyle = ctx < .6 ? "#58c27d" : ctx < .85 ? "#e2b75a" : "#ef6b6b"; g.fillRect(18, 236, Math.max(6, (w-36)*ctx), 16);
    g.fillStyle = "#8fa5a3"; g.font = "500 19px system-ui,Segoe UI,Arial"; g.fillText("memory "+Math.round(ctx*100)+"% · about "+Math.round(tok/1000)+"k tokens · "+q.length+" open", 18, 272);
    if(dim){ g.fillStyle = "rgba(12,19,22,.7)"; g.fillRect(0,0,w,h); }
    sc.tex.needsUpdate = true;
    var r = robots[id]; if(r){ r.userData.busy = q.length > 0; r.userData.led.emissiveIntensity = q.length ? 1.6 : 0; r.userData.led.color.set(q.length ? 0x58c27d : 0x8fa5a3); r.userData.ctx = ctx; r.userData.n = q.length; }
  });
}

/* ---------------- HTML name tags over robots and the selected client ---------------- */
var tagEls = {};
function tags(){
  var w = host.clientWidth, h = host.clientHeight, v = new T.Vector3();
  function put(key, pos, html, cls, click){
    var el = tagEls[key];
    if(!el){ el = tagEls[key] = document.createElement("div"); el.className = "wtag "+(cls||""); tagsEl.appendChild(el); if(click) el.onclick = click; }
    if(el._h !== html){ el.innerHTML = html; el._h = html; }
    v.copy(pos).project(camera);
    var vis = v.z < 1 && v.x > -1.1 && v.x < 1.1 && v.y > -1.1 && v.y < 1.1;
    el.style.display = vis ? "block" : "none";
    if(vis) el.style.transform = "translate(-50%,-100%) translate("+((v.x+1)/2*w).toFixed(0)+"px,"+((1-v.y)/2*h).toFixed(0)+"px)";
  }
  F.AGENTS.forEach(function(a){
    var r = robots[a.id]; if(!r) return;
    var ctx = r.userData.ctx || 0, cc = ctx < .6 ? "#58c27d" : ctx < .85 ? "#e2b75a" : "#ef6b6b";
    put("a_"+a.id, r.position.clone().add(new T.Vector3(0, 3.7, 0)), '<b style="color:'+a.color+'">'+a.name+'</b> <span>'+(r.userData.n||0)+' open</span><i><u style="width:'+Math.max(4, ctx*100).toFixed(0)+'%;background:'+cc+'"></u></i>', S.filter && S.filter !== a.id ? "dim" : "", function(){ F.showAgent(a.id); });
  });
  var shown = {};
  if(S.sel != null){
    var o = clientObjs.filter(function(c){ return c.i === S.sel; })[0];
    if(o && o.pos){ shown.s = 1; var t = o.t; put("sel", o.pos.clone().add(new T.Vector3(0, o.fig.visible ? 1.6*o.fig.scale.x+.3 : .9, 0)), '<b>'+F.esc(F.who(t.name))+'</b> <span>'+F.esc(F.STAGES[t.stage])+'</span>', "selt"); }
  }
  if(!shown.s && tagEls.sel) tagEls.sel.style.display = "none";
}

/* ---------------- camera: drag to turn, right-drag or shift-drag to move, wheel or pinch to zoom ---------------- */
function applyCam(){
  var sp = Math.sin(orbit.ph);
  camera.position.set(orbit.tx + orbit.r*sp*Math.sin(orbit.th), orbit.ty + orbit.r*Math.cos(orbit.ph), orbit.tz + orbit.r*sp*Math.cos(orbit.th));
  camera.lookAt(orbit.tx, orbit.ty, orbit.tz);
}
var VIEWS = {
  overview:{tx:2, ty:0, tz:-4, r:66, th:.38, ph:.98},
  table:   {tx:4, ty:1.5, tz:-11, r:26, th:.12, ph:.72},
  line:    {tx:-12, ty:1, tz:5, r:30, th:.05, ph:1.12},
  outside: {tx:10, ty:8, tz:-60, r:95, th:.02, ph:1.28}
};
function goView(k){ orbit.follow = false; orbit.goal = Object.assign({}, VIEWS[k]); }
function controls(){
  var el = renderer.domElement, pts = {}, start = null, moved = 0;
  el.addEventListener("contextmenu", function(e){ e.preventDefault(); });
  el.addEventListener("pointerdown", function(e){ el.setPointerCapture(e.pointerId); pts[e.pointerId] = {x:e.clientX, y:e.clientY}; start = {x:e.clientX, y:e.clientY, pan:e.button===2 || e.shiftKey}; moved = 0; orbit.goal = null; });
  el.addEventListener("pointermove", function(e){
    var p = pts[e.pointerId]; if(!p) return;
    var dx = e.clientX - p.x, dy = e.clientY - p.y, ids = Object.keys(pts);
    moved += Math.abs(dx) + Math.abs(dy);
    if(ids.length === 2){
      var o = pts[ids[0] == e.pointerId ? ids[1] : ids[0]], d0 = Math.hypot(p.x-o.x, p.y-o.y), d1 = Math.hypot(e.clientX-o.x, e.clientY-o.y);
      orbit.r = Math.max(10, Math.min(140, orbit.r * d0/Math.max(1, d1)));
    } else if(start && start.pan){
      var k = orbit.r*0.0016, c = Math.cos(orbit.th), s = Math.sin(orbit.th);
      orbit.tx -= (dx*c + dy*s)*k; orbit.tz -= (-dx*s + dy*c)*k; orbit.follow = false;
    } else {
      orbit.th -= dx*0.006; orbit.ph = Math.max(0.18, Math.min(1.45, orbit.ph - dy*0.005));
    }
    p.x = e.clientX; p.y = e.clientY;
  });
  function up(e){
    var wasOne = Object.keys(pts).length === 1; delete pts[e.pointerId];
    if(wasOne && moved < 6 && e.type === "pointerup") pick(e);
    start = null;
  }
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  el.addEventListener("wheel", function(e){ e.preventDefault(); orbit.goal = null; orbit.r = Math.max(10, Math.min(140, orbit.r * Math.pow(1.0015, e.deltaY))); }, {passive:false});
  el.addEventListener("dblclick", function(){ goView("overview"); });
}
function pick(e){
  var rc = renderer.domElement.getBoundingClientRect(), m = new T.Vector2(((e.clientX-rc.left)/rc.width)*2-1, -((e.clientY-rc.top)/rc.height)*2+1);
  ray.setFromCamera(m, camera);
  var hit = ray.intersectObjects(pickables.filter(function(o){ return o.visible !== false; }), true)[0]; if(!hit) return;
  var o = hit.object; while(o && !(o.userData && o.userData.pick)) o = o.parent; if(!o) return;
  var pk = o.userData.pick;
  if(pk.kind === "agent") F.showAgent(pk.id);
  else if(pk.kind === "partner") F.showPartner(S.model.partners[pk.i]);
  else if(pk.kind === "trav"){ F.select(pk.i); if(S.sel === pk.i){ orbit.follow = true; orbit.goal = null; } }
}

/* ---------------- time of day ---------------- */
function cairoHour(){ try{ return +new Intl.DateTimeFormat("en-GB", {hour:"numeric", hour12:false, timeZone:"Africa/Cairo"}).format(new Date()); }catch(e){ return new Date().getHours(); } }
function autoTod(){ var h = cairoHour(); return h >= 5 && h < 10 ? "morning" : h >= 10 && h < 16 ? "midday" : h >= 16 && h < 19 ? "sunset" : "night"; }
function setTod(k){
  todFrom = tod ? snap() : null; tod = k; todT = todFrom ? 0 : 1;
  var bs = host.querySelectorAll("[data-tod]"); for(var i=0;i<bs.length;i++) bs[i].classList.toggle("on", bs[i].getAttribute("data-tod") === (W.todAuto ? "auto" : k));
  if(todT === 1) applyTod(TOD[k]);
}
function snap(){ return {sky:scene.background.getHex(), sun:sun.color.getHex(), si:sun.intensity, sp:[sun.position.x, sun.position.y, sun.position.z], hemi:hemi.intensity, lamp:lamps[0].l.intensity/1.1, city:cityMats[0].emissiveIntensity, fog:[scene.fog.near, scene.fog.far]}; }
function lerpTod(a, b, f){
  var ca = new T.Color(a.sky), cb = new T.Color(b.sky), sa = new T.Color(a.sun), sb = new T.Color(b.sun);
  return {sky:ca.lerp(cb, f).getHex(), sun:sa.lerp(sb, f).getHex(), si:a.si+(b.si-a.si)*f, sp:[0,1,2].map(function(i){ return a.sp[i]+(b.sp[i]-a.sp[i])*f; }), hemi:a.hemi+(b.hemi-a.hemi)*f, lamp:a.lamp+(b.lamp-a.lamp)*f, city:a.city+(b.city-a.city)*f, fog:[a.fog[0]+(b.fog[0]-a.fog[0])*f, a.fog[1]+(b.fog[1]-a.fog[1])*f]};
}
function applyTod(p){
  scene.background.set(p.sky); scene.fog.color.set(p.sky); scene.fog.near = p.fog[0]; scene.fog.far = p.fog[1];
  sun.color.set(p.sun); sun.intensity = p.si; sun.position.set(p.sp[0], p.sp[1], p.sp[2]); hemi.intensity = p.hemi;
  amb.intensity = .03 + p.hemi*.12;
  lamps.forEach(function(l){ l.l.intensity = p.lamp*1.1; l.m.emissiveIntensity = p.lamp > .05 ? 1.2 : 0; });
  cityMats.forEach(function(m){ m.emissiveIntensity = p.city; });
}

/* ---------------- loop ---------------- */
var visible = true, lastT = 0, scrAcc = 0, mT = 0;
function frame(now){
  requestAnimationFrame(frame);
  if(!visible || document.hidden) return;
  var dt = lastT ? Math.min(.1, (now-lastT)/1000) : 0; lastT = now;
  var run = S.playing, time = S.t;
  if(todT < 1){ todT = Math.min(1, todT + dt/1.4); applyTod(lerpTod(todFrom, TOD[tod], todT)); }
  if(W.todAuto && Math.floor(now/60000) !== W._todMin){ W._todMin = Math.floor(now/60000); var k = autoTod(); if(k !== tod) setTod(k); }
  if(run){
    belt.offset.x -= dt*S.speed*.25;
    scrAcc += dt*S.speed; if(scrAcc > 3){ scrAcc = 0; refreshScreens(false); }
    mT += dt*S.speed*.035;
  }
  Object.keys(robots).forEach(function(id){
    var r = robots[id], u = r.userData, busy = u.busy && run;
    u.aL.rotation.x = busy ? -0.9 + Math.sin(time*9 + id.length)*.25 : -0.1;
    u.aR.rotation.x = busy ? -0.9 + Math.cos(time*9 + id.length)*.25 : -0.1;
    r.children[0].parent.position.y = busy ? Math.abs(Math.sin(time*4))*.05 : 0;
    u.eyes.emissiveIntensity = 1.1 + Math.sin(time*3)*.3;
  });
  /* the duty manager walks the floor */
  var mr = robots.master; if(mr && masterPath.length){
    var segs = masterPath.length-1, f = (mT % 1)*segs, i = Math.floor(f), k = f - i, a = masterPath[i], b = masterPath[i+1];
    var pause = Math.min(1, Math.max(0, (k-.15)/.7)); mr.position.lerpVectors(a, b, pause);
    mr.rotation.y = Math.atan2(b.x-a.x, b.z-a.z); mr.position.y = run && pause > 0 && pause < 1 ? Math.abs(Math.sin(time*7))*.08 : 0;
    if(pause <= 0 || pause >= 1) mr.rotation.y = 0;
  }
  placeClients(time);
  if(orbit.follow && S.sel != null){ var o = clientObjs.filter(function(c){ return c.i === S.sel; })[0]; if(o && o.pos){ orbit.goal = {tx:o.pos.x, ty:o.pos.y, tz:o.pos.z, r:Math.min(orbit.r, 22), th:orbit.th, ph:Math.min(orbit.ph, 1.05)}; } }
  if(orbit.goal){ var g = orbit.goal, e = Math.min(1, dt*3); ["tx","ty","tz","r","th","ph"].forEach(function(k2){ orbit[k2] += (g[k2]-orbit[k2])*e; }); if(!orbit.follow && Math.abs(g.r-orbit.r) < .05 && Math.abs(g.tx-orbit.tx) < .05) orbit.goal = null; }
  applyCam();
  renderer.render(scene, camera);
  tags();
}

function resize(){ var w = host.clientWidth, h = host.clientHeight; if(!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w/h; camera.updateProjectionMatrix(); }

W.init = function(api){
  F = api; S = api.S; host = document.getElementById("world"); tagsEl = document.getElementById("wtags");
  if(!host) return;
  var ok = !!T; try{ var c = document.createElement("canvas"); ok = ok && !!(c.getContext("webgl2") || c.getContext("webgl")); }catch(e){ ok = false; }
  if(!ok){ host.innerHTML = '<p class="wmsg">The 3D view needs WebGL, which this browser has turned off. The map and the panels below still work.</p>'; return; }
  renderer = new T.WebGLRenderer({antialias:true, preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  host.insertBefore(renderer.domElement, host.firstChild);
  scene = new T.Scene(); scene.background = new T.Color(0x8ec8f2);
  camera = new T.PerspectiveCamera(45, 1, .1, 900);
  ray = new T.Raycaster();
  buildWorld(); controls();
  W.ok = true;
  resize(); if(window.ResizeObserver) new ResizeObserver(resize).observe(host); else window.addEventListener("resize", resize);
  if(window.IntersectionObserver) new IntersectionObserver(function(es){ visible = es[0].isIntersecting; }).observe(host);
  var bs = host.querySelectorAll("[data-tod]"); for(var i=0;i<bs.length;i++) bs[i].onclick = function(){ var k = this.getAttribute("data-tod"); W.todAuto = k === "auto"; setTod(W.todAuto ? autoTod() : k); };
  var vs = host.querySelectorAll("[data-view]"); for(var j=0;j<vs.length;j++) vs[j].onclick = function(){ var k = this.getAttribute("data-view"); if(k === "follow"){ if(S.sel == null){ alert("Click a client first (on the belt, at the gate or on the table)."); return; } orbit.follow = true; } else goView(k); };
  var shot = document.getElementById("wshot"); if(shot) shot.onclick = function(){ renderer.render(scene, camera); renderer.domElement.toBlob(function(b){ F.save(b, "Hayakkom-Factory-3D-"+new Date().toISOString().slice(0,10)+".png"); }); };
  W.todAuto = true; setTod(autoTod());
  update(); applyCam();
  requestAnimationFrame(frame);
};
W.update = update;
})();
