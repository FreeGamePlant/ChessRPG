import * as THREE from "three";
import { act1Map, phase1Config } from "./data/regions/the-glommy-fog/acts/act1/index.js";
import { createStandardChessPieceModel } from "./data/models/standardChessPiece.js";
import { createMakemakeBattleModel } from "./data/characters/makemake.js";
import { createJokerPawnBattleModel } from "./data/characters/jokerPawn.js";
import { createChessTutorial } from "./data/tutorial.js";

const panels = {
  main: document.querySelector("#main-menu"),
  start: document.querySelector("#start-panel"),
  settings: document.querySelector("#settings-panel"),
};
const status = document.querySelector("#screen-status");
const tutorial = createChessTutorial();
let introStarted = false;
let worldInitialized = false;
let worldCleanup = null;

function showPanel(name) {
  for (const [panelName, panel] of Object.entries(panels)) panel.hidden = panelName !== name;
  const activePanel = panels[name];
  activePanel?.querySelector("button")?.focus();
  if (name === "start") {
    status.textContent = "Mapa de exploração: Região The Glommy Fog, Ato 1.";
    if (!worldInitialized) {
      worldCleanup = createWorldMap();
      worldInitialized = true;
    } else {
      worldCleanup?.resize();
    }
    if (!introStarted) { introStarted = true; setTimeout(() => tutorial.start(), 250); }
  } else if (name === "settings") {
    status.textContent = "As configurações serão adicionadas posteriormente.";
  } else {
    status.textContent = "Menu principal.";
  }
}

function createWorldMap() {
  const host = document.querySelector("#world-scene");
  const viewport = document.querySelector("#world-viewport");
  const loading = document.querySelector("#world-loading");
  const dialog = document.querySelector("#phase-dialog");
  const title = document.querySelector("#phase-title");
  const description = document.querySelector("#phase-description");
  const selection = document.querySelector("#world-selection");
  const enter = document.querySelector("#phase-enter");
  const close = document.querySelector("#phase-close");
  if (!host || !viewport) return null;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#000000");
  const camera = new THREE.PerspectiveCamera(43, 1, .1, 120);
  camera.position.set(0, 18, 20);
  camera.lookAt(0, 0, 0);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  host.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffd7a1, 0x29212a, 1.05));
  const sun = new THREE.DirectionalLight("#ffb66d", 2.35 * act1Map.lighting.strengthPercent / 65);
  const angle = act1Map.lighting.angleDegrees * Math.PI / 180;
  sun.position.set(Math.cos(angle) * 18, 20, Math.sin(angle) * 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -20; sun.shadow.camera.right = 20;
  sun.shadow.camera.top = 20; sun.shadow.camera.bottom = -20;
  scene.add(sun, new THREE.AmbientLight("#e99a62", .28));
  const coolFill = new THREE.DirectionalLight("#8da9c9", .38);
  coolFill.position.set(-12, 9, -10);
  scene.add(coolFill);

  const ground = new THREE.Group();
  const scenery = new THREE.Group();
  const phaseMeshes = [];
  scene.add(ground, scenery);
  const material = (color, roughness = .88, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const tileMaterial = (color) => material(color, 1);
  const centerX = (x) => x - act1Map.width / 2 + .5;
  const centerZ = (y) => y - act1Map.height / 2 + .5;
  const isDark = (x,y) => (x+y)%2===1;
  const addMesh = (parent, geometry, mat, x,y,z) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(x,y,z); mesh.castShadow = true; mesh.receiveShadow = true;
    parent.add(mesh); return mesh;
  };

  for (let y=0; y<act1Map.height; y++) for (let x=0; x<act1Map.width; x++) {
    addMesh(ground, new THREE.BoxGeometry(.99,.22,.99), tileMaterial(isDark(x,y)?act1Map.floor.primary:act1Map.floor.secondary), centerX(x),-.13,centerZ(y));
  }
  addMesh(ground, new THREE.BoxGeometry(act1Map.width,.22,act1Map.height), material("#252b35"),0,-.36,0);

  // Atmosfera externa: muralha de nuvens na borda e céu cósmico em pixel art.
  const atmosphere = new THREE.Group();
  scene.add(atmosphere);

  const cloudMaterial = new THREE.MeshStandardMaterial({
    color: "#d8e0e8",
    roughness: 1,
    transparent: true,
    opacity: .9,
    depthWrite: false
  });
  const cloudShadowMaterial = new THREE.MeshStandardMaterial({
    color: "#8999ad",
    roughness: 1,
    transparent: true,
    opacity: .48,
    depthWrite: false
  });
  const cloudGeometry = new THREE.SphereGeometry(1, 10, 8);
  function cloudPuff(x, y, z, sx, sy, sz, shadow = false) {
    const puff = new THREE.Mesh(cloudGeometry, shadow ? cloudShadowMaterial : cloudMaterial);
    puff.position.set(x, y, z);
    puff.scale.set(sx, sy, sz);
    atmosphere.add(puff);
  }

  // Nuvens densas contornam o mapa sem cobrir o interior do tabuleiro.
  const edgeX = act1Map.width / 2 + .12;
  const edgeZ = act1Map.height / 2 + .12;
  for (let side = 0; side < 4; side++) {
    const horizontal = side < 2;
    const length = horizontal ? act1Map.width + 1.5 : act1Map.height + 1.5;
    const steps = Math.ceil(length / .72);
    for (let i = 0; i <= steps; i++) {
      const t = -length / 2 + length * i / steps;
      const wobble = Math.sin(i * 1.73 + side * 2.1) * .22;
      const x = horizontal ? t : (side === 2 ? -edgeX : edgeX) + wobble;
      const z = horizontal ? (side === 0 ? -edgeZ : edgeZ) + wobble : t;
      const scale = .62 + (Math.sin(i * 2.37 + side) + 1) * .2;
      cloudPuff(x, .48 + (i % 3) * .12, z, scale, .48 + scale * .16, scale * 1.12, true);
      cloudPuff(x + wobble * .45, .76 + (i % 4) * .1, z - wobble * .35, scale * .82, .55 + scale * .2, scale, false);
      if (i % 2 === 0) {
        cloudPuff(x - .18, 1.12 + (i % 3) * .07, z + .12, scale * .66, .43, scale * .72, false);
      }
    }
  }
  // Reforço volumétrico nos quatro cantos da muralha.
  for (const x of [-edgeX, edgeX]) for (const z of [-edgeZ, edgeZ]) {
    for (let i = 0; i < 5; i++) {
      cloudPuff(x + Math.cos(i * 1.25) * .48, .55 + i * .17, z + Math.sin(i * 1.25) * .48,
        .72 - i * .045, .52, .72 - i * .045, i < 2);
    }
  }

  // Estrelas quadradas espalhadas pelo céu; o exterior continua preto puro.
  const starColors = ["#ffffff", "#b8d5ff", "#e5caff", "#ffe4aa", "#83baff"];
  let seed = 73129;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 900; i++) {
    const x = (random() - .5) * 100;
    const z = (random() - .5) * 100;
    const central = Math.hypot(x, z) < 20;
    const horizonBand = Math.abs(z) > 34;
    const y = central ? 22 + random() * 28 : horizonBand ? 8 + random() * 12 : 13 + random() * 34;
    const size = .035 + random() * .075;
    const star = new THREE.Mesh(
      new THREE.BoxGeometry(size, size, size),
      new THREE.MeshBasicMaterial({ color: starColors[Math.floor(random() * starColors.length)] })
    );
    star.position.set(x, y, z);
    atmosphere.add(star);
  }

  // Pequenas galáxias em espiral, compostas por blocos quadrados luminosos.
  function pixelGalaxy(cx, cy, cz, radius, arms, tint) {
    const palette = [tint, "#c9b8ff", "#8ba9ff", "#fff0c9"];
    for (let i = 0; i < 150; i++) {
      const arm = i % arms;
      const progress = random();
      const angle = arm * Math.PI * 2 / arms + progress * Math.PI * 2.25;
      const spread = .18 + progress * radius;
      const x = cx + Math.cos(angle) * spread + (random() - .5) * .75;
      const y = cy + (random() - .5) * (1.3 + progress * 1.8);
      const z = cz + Math.sin(angle) * spread + (random() - .5) * .75;
      const size = .055 + random() * .11;
      const pixel = new THREE.Mesh(
        new THREE.BoxGeometry(size, size, size),
        new THREE.MeshBasicMaterial({ color: palette[Math.floor(random() * palette.length)] })
      );
      pixel.position.set(x, y, z);
      atmosphere.add(pixel);
    }
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(.42, .22, .42),
      new THREE.MeshBasicMaterial({ color: tint })
    );
    core.position.set(cx, cy, cz);
    atmosphere.add(core);
  }
  pixelGalaxy(-27, 29, -25, 3.8, 3, "#d9a7ff");
  pixelGalaxy(25, 34, -30, 4.6, 4, "#83c7ff");
  pixelGalaxy(-31, 24, 28, 3.2, 3, "#ffca91");
  pixelGalaxy(30, 27, 25, 2.7, 2, "#a6b5ff");

  function buildObject(o) {
    const group = new THREE.Group();
    group.position.set(centerX(o.x),0,centerZ(o.y));
    group.userData.mapObject = o;
    const wood=material("#806044"), stone=material("#737d88"), gold=material("#d3a849");
    const add=(geo,mat,x=0,y=0,z=0)=>addMesh(group,geo,mat,x,y,z);
    switch(o.kind) {
      case "road":
        add(new THREE.BoxGeometry(.98,.035,.98),material(isDark(o.x,o.y)?"#70452b":"#b98250"),0,.015,0); break;
      case "lake":
        add(new THREE.BoxGeometry(.98,.035,.98),material(isDark(o.x,o.y)?"#12466f":"#328fc0",.28,{metalness:.08}),0,.015,0); break;
      case "mountain":
        add(new THREE.ConeGeometry(.48,1.35,5),stone,0,.65,0);
        add(new THREE.ConeGeometry(.19,.35,5),material("#d8dde0"),0,1.18,0); break;
      case "lamp":
        add(new THREE.CylinderGeometry(.035,.055,.78,8),wood,0,.39,0);
        add(new THREE.BoxGeometry(.32,.09,.25),wood,0,.79,0);
        add(new THREE.SphereGeometry(.09,12,10),material("#ffe2a0",.55,{emissive:"#000000",emissiveIntensity:0}),0,.68,0); break;
      case "locked-gate": {
        const darkWood=material("#493326"),iron=material("#3f4a55",.38,{metalness:.78}),ironEdge=material("#89939b",.32,{metalness:.82});
        // Heavy stone feet and timber pillars frame the barred doorway.
        for(const x of [-.43,.43]){
          add(new THREE.BoxGeometry(.22,.2,.24),stone,x,.1,0);
          add(new THREE.BoxGeometry(.15,.78,.16),wood,x,.55,0);
          add(new THREE.BoxGeometry(.21,.1,.22),darkWood,x,.96,0);
          add(new THREE.ConeGeometry(.12,.2,4),gold,x,1.11,0).rotation.y=Math.PI/4;
        }
        add(new THREE.BoxGeometry(1,.17,.2),darkWood,0,1.02,0);
        add(new THREE.BoxGeometry(.96,.09,.16),wood,0,.91,0);
        add(new THREE.BoxGeometry(.82,.1,.2),darkWood,0,.09,0);
        for(let x=-.3;x<=.301;x+=.15){
          add(new THREE.CylinderGeometry(.035,.045,.72,8),iron,x,.49,0);
          add(new THREE.SphereGeometry(.055,10,8),ironEdge,x,.87,0);
        }
        // Reinforced crossbars and a prominent central lock.
        add(new THREE.BoxGeometry(.72,.075,.12),iron,0,.29,-.025);
        add(new THREE.BoxGeometry(.72,.075,.12),iron,0,.69,-.025);
        add(new THREE.BoxGeometry(.2,.24,.1),gold,0,.49,-.105);
        add(new THREE.TorusGeometry(.065,.018,8,16,Math.PI),ironEdge,0,.64,-.12).rotation.z=Math.PI;
        add(new THREE.BoxGeometry(.045,.105,.025),material("#2b2420"),0,.48,-.163);
        add(new THREE.SphereGeometry(.022,8,8),gold,0,.445,-.18);
        break;
      }
      default: {
        const colors={"phase-easy":"#6dbb79","phase-medium":"#72a9d7","phase-hard":"#d98243","phase-special":"#b78ce5","phase-sub-boss":"#c58a58","phase-boss":"#d65d5d"};
        const color=colors[o.kind]||"#d5ae42";
        add(new THREE.CylinderGeometry(.36,.42,.15,24),material("#303744"),0,.08,0);
        const marker=add(new THREE.CylinderGeometry(.26,.26,.14,24),material(color),0,.2,0);
        add(new THREE.SphereGeometry(.12,16,12),material("#f4e6c4"),0,.36,0);
        marker.userData.phaseObject=o; phaseMeshes.push(marker);
        group.userData.phaseObject=o;
      }
    }
    scenery.add(group);
  }
  act1Map.objects.forEach(buildObject);
  const firstPhase=act1Map.objects.find(o=>o.id==="phase-easy-0");
  const tutorialArrow=new THREE.Group();tutorialArrow.visible=false;
  const arrowGold=new THREE.MeshStandardMaterial({color:0xffd52e,emissive:0xffb900,emissiveIntensity:1.5,metalness:.25,roughness:.3});
  const arrowShaft=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.62,8),arrowGold);arrowShaft.position.y=.48;tutorialArrow.add(arrowShaft);
  const arrowHead=new THREE.Mesh(new THREE.ConeGeometry(.24,.48,8),arrowGold);arrowHead.position.y=1.02;arrowHead.rotation.z=Math.PI;tutorialArrow.add(arrowHead);
  tutorialArrow.position.set(centerX(firstPhase.x),1.5,centerZ(firstPhase.y));scene.add(tutorialArrow);
  window.chessTutorialArrow=(visible)=>{tutorialArrow.visible=Boolean(visible)};

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let yaw=0, pitch=.78, distance=18.5, target=new THREE.Vector3(0,0,0), drag=null;
  function updateCamera() {
    pitch=Math.max(.25,Math.min(1.35,pitch));
    camera.position.set(target.x+distance*Math.sin(pitch)*Math.sin(yaw),target.y+distance*Math.cos(pitch),target.z+distance*Math.sin(pitch)*Math.cos(yaw));
    camera.lookAt(target);
  }
  updateCamera();

  function resize() {
    const w=viewport.clientWidth,h=viewport.clientHeight;
    if(!w||!h)return;
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
  }
  const observer=new ResizeObserver(resize);observer.observe(viewport);resize();
  let frame=0;
  function animate(){frame=requestAnimationFrame(animate);if(tutorialArrow.visible)tutorialArrow.position.y=1.5+Math.sin(performance.now()*.004)*.18;renderer.render(scene,camera)}
  animate();
  loading.hidden=true;

  function selectPhase(o) {
    const isPlayable = o.id === "phase-easy-0";
    enter.disabled=!isPlayable; enter.textContent=isPlayable?"Jogar":"Bloqueada";
    title.textContent=o.name;
    const kind=o.kind==="phase-easy"?"Fase fácil":o.kind==="phase-medium"?"Fase média":o.kind==="phase-hard"?"Fase difícil":"Fase especial";
    description.textContent=kind+" · The Glommy Fog · Ato 1"+(isPlayable?" · Disponível":" · Esta fase ainda não foi desbloqueada");
    selection.textContent="Selecionada: "+o.name;
    enter.dataset.phaseId=o.id;
    dialog.hidden=false;
  }
  function pointerPosition(e) {
    const r=renderer.domElement.getBoundingClientRect();
    pointer.x=((e.clientX-r.left)/r.width)*2-1;
    pointer.y=-((e.clientY-r.top)/r.height)*2+1;
    raycaster.setFromCamera(pointer,camera);
  }
  const canvas=renderer.domElement;
  canvas.addEventListener("pointerdown",e=>{drag={x:e.clientX,y:e.clientY,moved:false,button:e.button};canvas.setPointerCapture(e.pointerId)});
  canvas.addEventListener("pointermove",e=>{
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.abs(dx)+Math.abs(dy)>2)drag.moved=true;
    // The camera orbits the map's fixed center; panning is intentionally disabled.
    yaw-=dx*.006;
    pitch-=dy*.006;
    drag.x=e.clientX;drag.y=e.clientY;updateCamera();
  });
  canvas.addEventListener("pointerup",e=>{
    if(!drag)return;const moved=drag.moved,button=drag.button;drag=null;
    if(moved||button===2)return;
    pointerPosition(e);
    const hit=raycaster.intersectObjects(phaseMeshes,false).find(h=>h.object.userData.phaseObject);
    if(hit)selectPhase(hit.object.userData.phaseObject);
  });
  canvas.addEventListener("contextmenu",e=>e.preventDefault());
  canvas.addEventListener("wheel",e=>{e.preventDefault()},{passive:false});
  close.addEventListener("click",()=>{dialog.hidden=true;selection.textContent="Selecione uma fase no mapa"});
  enter.addEventListener("click",()=>{const o=act1Map.objects.find(item=>item.id===enter.dataset.phaseId);if(o?.id==="phase-easy-0")startPhaseOne();});
  const onResize=()=>resize();
  return {resize:onResize,destroy(){cancelAnimationFrame(frame);observer.disconnect();renderer.dispose();canvas.remove();}};
}


const gameState = {
  gcc: 10,
  inventory: [],
  color: "white",
  deployed: [],
  selectedPiece: null,
  board: [],
  turn: "player",
  busy: false,
  finished: false
};
const inventoryPanel=document.querySelector("#inventory-panel");
const arsenalPanel=document.querySelector("#arsenal-panel");
const battleScreen=document.querySelector("#battle-screen");
const battleContent=document.querySelector("#battle-content");
const battleStatus=document.querySelector("#battle-status");
const symbolFor={pawn:"♟",rook:"♜",knight:"♞",bishop:"♝",queen:"♛",king:"♚"};
const pieceName={pawn:"Peão",rook:"Torre",knight:"Cavalo",bishop:"Bispo",queen:"Dama",king:"Rei"};
function closeGamePanels(){inventoryPanel.hidden=true;arsenalPanel.hidden=true}
function mountPiecePreviews(root){
  root.querySelectorAll('[data-model-preview]').forEach(host=>{
    const type=host.dataset.modelPreview;
    const scene=new THREE.Scene();scene.background=new THREE.Color('#1a2432');
    const camera=new THREE.PerspectiveCamera(36,1,.1,30);camera.position.set(3.2,2.7,4.6);camera.lookAt(0,.9,0);
    const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.25));renderer.setSize(112,112);
    host.appendChild(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xffffff,0x4c5360,2));
    const light=new THREE.DirectionalLight(0xffe0ae,2.6);light.position.set(-3,5,4);scene.add(light);
    const model=createStandardChessPieceModel(THREE,type==='knight'?'horse':type,{primaryColor:0xe8e1d1,accentColor:0xc8bfae});
    model.scale.setScalar(.68);scene.add(model);
    renderer.render(scene,camera);
    host._cleanup=()=>{renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove()};
  });
}
function renderInventory(){
  document.querySelectorAll("#inventory-cards [data-model-preview]").forEach(el=>el._cleanup?.());
  document.querySelector("#inventory-gcc").textContent="GCCs: "+gameState.gcc;
  document.querySelector("#inventory-cards").innerHTML=gameState.inventory.map(p=>`<article class="piece-card"><div class="piece-view"><div data-model-preview="${p.type}"></div></div><h3>${pieceName[p.type]} · Nível ${p.level}</h3><p>XP: ${p.xp} · Maestria disponível: ${p.masteryPoints}</p><p>Vidas: ${p.lives} · Velocidade: ${p.speedSeconds}s/casa · Reciprocidade: ${p.reciprocity}x</p><div class="card-actions"><button data-mastery="${p.id}">Maestrias</button></div></article>`).join("");
  mountPiecePreviews(document.querySelector('#inventory-cards'));
}
let arsenalPreviewCleanup=null;
function mountArsenalPreviews(root){
  arsenalPreviewCleanup?.();
  const hosts=[...root.querySelectorAll("[data-model-preview]")];
  if(!hosts.length)return;
  root.style.position="relative";
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  renderer.setClearColor(0x000000,0);
  renderer.autoClear=false;
  renderer.domElement.className="arsenal-preview-canvas";
  renderer.domElement.style.cssText="position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none";
  root.appendChild(renderer.domElement);
  const views=hosts.map(host=>{
    const type=host.dataset.modelPreview,locked=host.dataset.locked==="true";
    const scene=new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff,0x333b49,1.8));
    const light=new THREE.DirectionalLight(0xffe0ae,2.5);light.position.set(-3,5,4);scene.add(light);
    const camera=new THREE.PerspectiveCamera(36,1,.1,30);camera.position.set(3.2,2.7,4.6);camera.lookAt(0,.9,0);
    const model=createStandardChessPieceModel(THREE,type==="knight"?"horse":type,{primaryColor:locked?0x05070b:0xe8e1d1,accentColor:locked?0x000000:0xc8bfae});
    if(locked)model.traverse(node=>{if(node.isMesh){const black=new THREE.MeshStandardMaterial({color:0x000000,roughness:1,metalness:0});node.material=black;node.castShadow=false;}});
    model.scale.setScalar(.68);scene.add(model);
    return {host,scene,camera};
  });
  function draw(){
    const rect=root.getBoundingClientRect(),w=Math.max(1,Math.floor(rect.width)),h=Math.max(1,Math.floor(rect.height));
    renderer.setSize(w,h,false);renderer.setScissorTest(true);renderer.clear();
    for(const view of views){
      const r=view.host.getBoundingClientRect(),x=Math.floor(r.left-rect.left),y=Math.floor(r.top-rect.top),vw=Math.max(1,Math.floor(r.width)),vh=Math.max(1,Math.floor(r.height));
      view.camera.aspect=vw/vh;view.camera.updateProjectionMatrix();
      renderer.setViewport(x,h-y-vh,vw,vh);renderer.setScissor(x,h-y-vh,vw,vh);renderer.render(view.scene,view.camera);
    }
    renderer.setScissorTest(false);
  }
  draw();
  const observer=new ResizeObserver(draw);observer.observe(root);
  arsenalPreviewCleanup=()=>{observer.disconnect();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();arsenalPreviewCleanup=null};
}
function renderArsenal(){
  arsenalPreviewCleanup?.();
  document.querySelector("#arsenal-gcc").textContent="GCCs: "+gameState.gcc;
  const types=["pawn","knight","bishop","rook","queen"];
  document.querySelector("#arsenal-cards").innerHTML=types.map((type,i)=>`<article class="piece-card"><div class="piece-view"><div data-model-preview="${type}" data-locked="${i===0?"false":"true"}" aria-label="${i===0?"Peão desbloqueado":"Silhueta 3D bloqueada"}"></div></div><h3>${i?"???":"Peão"}</h3><p>${i?"Informações bloqueadas":"Movimentação: 1 casa para frente (2 no primeiro movimento)."}</p><p>${i?"Descrição oculta":"Ataque: 1 casa na diagonal para frente."}</p><p>${i?"Vidas: ??? · Velocidade: ???":"Vidas iniciais: 3 · Velocidade: 10s por casa"}</p><button class="battle-button" data-recruit="${type}" ${i||gameState.gcc<phase1Config.recruit.pawnCost?"disabled":""}>${i?"Bloqueado":"Recrutar · 10 GCCs"}</button></article>`).join("");
  mountArsenalPreviews(document.querySelector("#arsenal-cards"));
}
document.querySelector("#inventory-open").addEventListener("click",()=>{closeGamePanels();renderInventory();inventoryPanel.hidden=false});
document.querySelector("#arsenal-open").addEventListener("click",()=>{closeGamePanels();renderArsenal();arsenalPanel.hidden=false;tutorial.arsenalOpened()});
document.querySelectorAll("[data-close-panel]").forEach(b=>b.addEventListener("click",()=>{const wasArsenal=!arsenalPanel.hidden;closeGamePanels();if(wasArsenal)tutorial.arsenalClosed()}));
document.querySelector("#inventory-cards").addEventListener("click",e=>{
  const button=e.target.closest("[data-mastery]");if(!button)return;
  const p=gameState.inventory.find(x=>x.id===button.dataset.mastery);if(!p)return;
  const modal=document.createElement("div");modal.className="mastery-modal";
  modal.innerHTML=`<div class="mastery-card"><button class="panel-close" data-mastery-close>×</button><div class="piece-view"><div data-model-preview="${p.type}"></div></div><h3>Maestrias do Peão</h3><p>Pontos disponíveis: ${p.masteryPoints}</p><div class="mastery-options"><button data-upgrade="vidas">+1 vida</button><button data-upgrade="velocidade">Mais velocidade (-1s/casa)</button><button data-upgrade="reciprocidade">+1x reciprocidade</button></div></div>`;
  inventoryPanel.appendChild(modal);
  modal.addEventListener("click",ev=>{
    if(ev.target.closest("[data-mastery-close]")){modal.remove();return}
    const up=ev.target.closest("[data-upgrade]");if(!up||p.masteryPoints<1)return;
    if(up.dataset.upgrade==="vidas")p.lives++;
    if(up.dataset.upgrade==="velocidade")p.speedSeconds=Math.max(1,p.speedSeconds-1);
    if(up.dataset.upgrade==="reciprocidade")p.reciprocity++;
    p.masteryPoints--;modal.remove();renderInventory();
  });
});
document.querySelector("#arsenal-cards").addEventListener("click",e=>{
  const b=e.target.closest("[data-recruit]");if(!b||b.disabled||b.dataset.recruit!=="pawn")return;
  gameState.gcc-=phase1Config.recruit.pawnCost;
  gameState.inventory.push({id:"player-pawn-"+Date.now(),type:"pawn",level:1,xp:0,masteryPoints:0,lives:3,speedSeconds:10,reciprocity:1});
  renderArsenal();
  tutorial.pieceRecruited();
});
function startPhaseOne(){
  closeGamePanels();
  document.querySelector("#phase-dialog").hidden=true;
  battleScreen.hidden=false;
  gameState.deployed=[];gameState.selectedPiece=null;gameState.finished=false;gameState.busy=false;
  tutorial.phaseEntered();
  battleContent.innerHTML='<h3>Escolha seu lado</h3><p>As peças mudarão de cor e suas regras de movimento seguirão o xadrez tradicional.</p><div class="color-choice"><button data-color="white">Jogar de brancas</button><button data-color="black">Jogar de pretas</button></div>';
}
battleContent.addEventListener("click",e=>{
  const color=e.target.closest("[data-color]");if(color){gameState.color=color.dataset.color;renderDeployment();tutorial.sideChosen();return}
  const start=e.target.closest("#begin-battle");if(start){tutorial.beforeBattle(beginBattle);return}
  const tile=e.target.closest("[data-tile]");if(tile)handleBattleTile(Number(tile.dataset.x),Number(tile.dataset.y));
});
document.querySelector("#battle-back").addEventListener("click",()=>{activeBattle3DCleanup?.();activeBattle3DCleanup=null;battleScreen.hidden=true;gameState.busy=false});
function playerRows(){return gameState.color==="white"?[3,4]:[0,1]}
function renderDeployment(){
  gameState.board=Array.from({length:5},()=>Array(5).fill(null));
  const enemy=phase1Config.rounds[0].enemies[0];
  gameState.board[enemy.y][enemy.x]={id:enemy.id,type:enemy.type,side:"enemy",lives:enemy.lives};
  battleContent.innerHTML='<h3>Posicione suas peças</h3><p>Selecione uma peça do inventário e depois escolha uma casa da sua metade. É obrigatório posicionar pelo menos uma peça. Dica: fique na linha mais próxima do centro e ao lado do inimigo para tentar capturá-lo.</p><div class="setup-row" id="deployment-pieces"></div><div class="battle-board" id="deployment-board"></div><p id="deployment-count">Peças posicionadas: 0</p><button class="battle-button" id="begin-battle" disabled>Começar batalha</button>';
  renderDeploymentPieces();renderDeploymentBoard();
}
function renderDeploymentPieces(){
  const host=document.querySelector("#deployment-pieces");
  host.innerHTML=gameState.inventory.map(p=>`<button data-deploy="${p.id}" ${gameState.deployed.some(d=>d.id===p.id)?"disabled":""}>${pieceName[p.type]} · Nv. ${p.level}</button>`).join("");
  host.onclick=e=>{const b=e.target.closest("[data-deploy]");if(!b)return;gameState.selectedPiece=gameState.inventory.find(p=>p.id===b.dataset.deploy);renderDeploymentPieces()};
}
let activeBattle3DCleanup=null;
function renderBattle3D(host){
  activeBattle3DCleanup?.();
  host._battle3dCleanup?.();

  const scene=new THREE.Scene();
  scene.background=new THREE.Color("#000000");
  scene.fog=new THREE.FogExp2(0x10151b,.018);
  const camera=new THREE.PerspectiveCamera(48,1,.1,180);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.08;
  host.prepend(renderer.domElement);
  renderer.domElement.className="battle-3d-canvas";

  scene.add(new THREE.HemisphereLight(0xc5d2e0,0x30343a,1.45));
  const key=new THREE.DirectionalLight(0xffd39a,2.65);
  key.position.set(-7,12,7);key.castShadow=true;key.shadow.mapSize.set(2048,2048);
  key.shadow.camera.left=-12;key.shadow.camera.right=12;key.shadow.camera.top=12;key.shadow.camera.bottom=-12;
  scene.add(key);
  const coldFill=new THREE.DirectionalLight(0x8da9c8,.8);coldFill.position.set(8,7,-8);scene.add(coldFill);
  scene.add(new THREE.AmbientLight(0x9aa7b8,.42));

  const environment=new THREE.Group();scene.add(environment);
  const groundMat=new THREE.MeshStandardMaterial({color:0x666b70,roughness:1});
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(180,180),groundMat);
  ground.rotation.x=-Math.PI/2;ground.position.y=-.42;ground.receiveShadow=true;environment.add(ground);

  const board=new THREE.Group();scene.add(board);
  for(let y=0;y<5;y++)for(let x=0;x<5;x++){
    const tile=new THREE.Mesh(
      new THREE.BoxGeometry(.98,.16,.98),
      new THREE.MeshStandardMaterial({color:(x+y)%2?0x526274:0xd8c9a6,roughness:.92})
    );
    tile.position.set(x-2,0,y-2);tile.receiveShadow=true;tile.castShadow=true;board.add(tile);
  }
  const plinth=new THREE.Mesh(new THREE.BoxGeometry(5.28,.3,5.28),new THREE.MeshStandardMaterial({color:0x302b27,roughness:.9}));
  plinth.position.y=-.22;plinth.receiveShadow=true;plinth.castShadow=true;board.add(plinth);

  // Montanhas baixas e rochosas formam o anel externo da arena.
  const rockMat=new THREE.MeshStandardMaterial({color:0x454b51,roughness:1});
  const rockLight=new THREE.MeshStandardMaterial({color:0x747b80,roughness:1});
  const mountainSpots=[
    [-8,-6,1.8],[-5.8,-8.2,1.35],[-1.8,-8.8,1.7],[3.2,-8.4,1.5],[7.4,-6.5,2],
    [8.5,-2.4,1.55],[8.2,3.2,1.9],[6.4,7.1,1.55],[2.2,8.5,1.7],[-2.8,8.2,1.9],
    [-7.1,6.3,1.7],[-8.6,1.8,1.45],[-9.5,-2.4,1.2]
  ];
  mountainSpots.forEach(([x,z,h],i)=>{
    const mountain=new THREE.Group();
    const base=new THREE.Mesh(new THREE.ConeGeometry(.95+((i%3)*.16),h,5),rockMat);
    base.position.y=h/2-.4;base.rotation.y=i*.37;base.castShadow=true;base.receiveShadow=true;mountain.add(base);
    const ridge=new THREE.Mesh(new THREE.ConeGeometry(.36,h*.32,5),rockLight);
    ridge.position.set(.08,h*.58-.4,.04);ridge.rotation.y=i*.37+.4;ridge.castShadow=true;mountain.add(ridge);
    mountain.position.set(x,-.38,z);environment.add(mountain);
  });

  // Pequenas casas medievais espalhadas pelo terreno cinzento.
  const houseWood=new THREE.MeshStandardMaterial({color:0x554235,roughness:1});
  const houseRoof=new THREE.MeshStandardMaterial({color:0x302b31,roughness:1});
  const houseStone=new THREE.MeshStandardMaterial({color:0x777b7d,roughness:1});
  const houseSpots=[[-7.2,-3.7],[-6.6,4.4],[6.8,-4.1],[7.1,4.5],[-3.8,8.1],[4.1,-8.1]];
  houseSpots.forEach(([x,z],i)=>{
    const house=new THREE.Group();
    const body=new THREE.Mesh(new THREE.BoxGeometry(1.15,.9,.95),houseWood);body.position.y=.05;body.castShadow=true;body.receiveShadow=true;house.add(body);
    const roof=new THREE.Mesh(new THREE.ConeGeometry(.92,.72,4),houseRoof);roof.position.y=.86;roof.rotation.y=Math.PI/4;roof.castShadow=true;house.add(roof);
    const door=new THREE.Mesh(new THREE.BoxGeometry(.2,.48,.035),houseStone);door.position.set(0,-.16,.49);house.add(door);
    const windowMat=new THREE.MeshStandardMaterial({color:0xd6a85e,emissive:0x5b3511,emissiveIntensity:.45});
    for(const wx of [-.34,.34]){const win=new THREE.Mesh(new THREE.BoxGeometry(.16,.17,.04),windowMat);win.position.set(wx,.18,.49);house.add(win);}
    house.position.set(x,-.38,z);house.rotation.y=(i%2)*Math.PI/2;environment.add(house);
  });

  // Neblina baixa e volumétrica contornando a arena, sem encobrir o tabuleiro.
  const fogGroup=new THREE.Group();scene.add(fogGroup);
  const fogPuffs=[];
  const fogMat=new THREE.MeshStandardMaterial({color:0xb7c1ca,transparent:true,opacity:.105,roughness:1,depthWrite:false});
  const fogShadow=new THREE.MeshStandardMaterial({color:0x65717e,transparent:true,opacity:.13,roughness:1,depthWrite:false});
  const puffGeo=new THREE.SphereGeometry(1,10,8);
  const fogRing=[
    [-5.0,-4.0],[-3.1,-5.2],[0,-5.35],[3.4,-5.0],[5.1,-3.2],[5.35,0],
    [5.1,3.2],[3.2,5.25],[0,5.4],[-3.4,5.1],[-5.2,3.2],[-5.4,0]
  ];
  fogRing.forEach(([x,z],i)=>{
    for(let layer=0;layer<3;layer++){
      const puff=new THREE.Mesh(puffGeo,layer===0?fogShadow:fogMat);
      const angle=(i/ fogRing.length)*Math.PI*2;
      puff.position.set(x+Math.cos(angle)*layer*.24,-.12+layer*.22,z+Math.sin(angle)*layer*.24);
      const scale=.75+(i%4)*.16+layer*.12;
      puff.scale.set(scale,.28+layer*.09,scale*1.15);
      fogGroup.add(puff);fogPuffs.push({mesh:puff,phase:i*.7+layer*.9,baseX:puff.position.x});
    }
  });
  const fogPositions=[];
  let fogSeed=43127;
  const fogRandom=()=>{fogSeed=(fogSeed*16807)%2147483647;return(fogSeed-1)/2147483646};
  for(let i=0;i<520;i++){
    const angle=fogRandom()*Math.PI*2;
    const radius=5.1+fogRandom()*3.2;
    fogPositions.push(Math.cos(angle)*radius,-.05+fogRandom()*1.15,Math.sin(angle)*radius);
  }
  const fogGeometry=new THREE.BufferGeometry();
  fogGeometry.setAttribute("position",new THREE.Float32BufferAttribute(fogPositions,3));
  const fogParticles=new THREE.Points(fogGeometry,new THREE.PointsMaterial({color:0xc0cad3,size:.34,transparent:true,opacity:.2,depthWrite:false,sizeAttenuation:true}));
  fogGroup.add(fogParticles);

  const modelTypes={pawn:"pawn",knight:"horse",bishop:"bishop",rook:"rook",queen:"queen"};
  for(let y=0;y<5;y++)for(let x=0;x<5;x++){
    const p=gameState.board[y]?.[x];if(!p)continue;
    const isLight=p.side==="player"?gameState.color==="white":gameState.color!=="white";
    const model=createStandardChessPieceModel(THREE,modelTypes[p.type]||"pawn",{primaryColor:isLight?0xf0e8d8:0x24262b,accentColor:isLight?0xb9a987:0x090a0d});
    model.scale.setScalar(.72);model.position.set(x-2,.09,y-2);model.rotation.y=isLight?0:Math.PI;board.add(model);
  }

  // Os dois companheiros permanecem juntos, na retaguarda do lado do jogador.
  const playerAtNorth=gameState.color==="black";
  const companionZ=playerAtNorth?-4.25:4.25;
  const facing=playerAtNorth?0:Math.PI;
  const makemake=createMakemakeBattleModel(THREE,{scale:.78,aura:10});
  makemake.position.set(-1.05,-.37,companionZ);makemake.rotation.y=facing;scene.add(makemake);
  const joker=createJokerPawnBattleModel(THREE,{scale:.78});
  joker.position.set(1.05,-.37,companionZ);joker.rotation.y=facing;scene.add(joker);

  let yaw=.12,pitch=.68,distance=13.8,drag=null;
  const update=()=>{
    pitch=Math.max(.22,Math.min(1.35,pitch));
    camera.position.set(distance*Math.sin(pitch)*Math.sin(yaw),distance*Math.cos(pitch)+1.0,distance*Math.sin(pitch)*Math.cos(yaw));
    camera.lookAt(0,.05,0);
  };
  update();
  const resize=()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false)};
  const observer=new ResizeObserver(resize);observer.observe(host);resize();
  let frame=0;
  const draw=()=>{
    frame=requestAnimationFrame(draw);
    const t=performance.now()/1000;
    makemake.traverse(object=>object.userData.updateAnimation?.(t,10));
    joker.traverse(object=>object.userData.updateAnimation?.(t));
    fogPuffs.forEach(({mesh,phase,baseX})=>{mesh.position.y=-.12+Math.sin(t*.42+phase)*.12;mesh.position.x=baseX+Math.sin(t*.18+phase)*.12});
    fogParticles.rotation.y=Math.sin(t*.08)*.025;
    renderer.render(scene,camera);
  };
  draw();

  let orbitMoved=false,suppressOrbitClick=false;
  const onPointerDown=e=>{drag={x:e.clientX,y:e.clientY};orbitMoved=false};
  const onPointerMove=e=>{
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.abs(dx)+Math.abs(dy)>3)orbitMoved=true;
    yaw-=dx*.006;pitch-=dy*.006;drag={x:e.clientX,y:e.clientY};update();
  };
  const onPointerUp=()=>{suppressOrbitClick=orbitMoved;drag=null;if(orbitMoved)setTimeout(()=>{suppressOrbitClick=false},0)};
  const onClick=e=>{if(suppressOrbitClick){e.stopPropagation();e.preventDefault()}};
  const onWheel=e=>{e.preventDefault();distance=Math.max(9,Math.min(21,distance+e.deltaY*.012));update()};
  host.addEventListener("pointerdown",onPointerDown);
  host.addEventListener("pointermove",onPointerMove);
  host.addEventListener("pointerup",onPointerUp);
  host.addEventListener("pointerleave",onPointerUp);
  host.addEventListener("click",onClick,true);
  host.addEventListener("wheel",onWheel,{passive:false});
  host._battle3dCleanup=()=>{
    cancelAnimationFrame(frame);observer.disconnect();
    host.removeEventListener("pointerdown",onPointerDown);
    host.removeEventListener("pointermove",onPointerMove);
    host.removeEventListener("pointerup",onPointerUp);
    host.removeEventListener("pointerleave",onPointerUp);
    host.removeEventListener("click",onClick,true);
    host.removeEventListener("wheel",onWheel);
    renderer.dispose();renderer.domElement.remove();
  };
  activeBattle3DCleanup=host._battle3dCleanup;
}

function renderDeploymentBoard(){
  const host=document.querySelector("#deployment-board");if(!host)return;
  host.innerHTML="";
  for(let y=0;y<5;y++)for(let x=0;x<5;x++){
    const cell=document.createElement("button");cell.className="battle-tile "+((x+y)%2?"dark":"");
    if(playerRows().includes(y))cell.classList.add("player-zone");
    cell.dataset.tile="1";cell.dataset.x=x;cell.dataset.y=y;host.appendChild(cell);
  }
  renderBattle3D(host);
  document.querySelector("#deployment-count").textContent="Peças posicionadas: "+gameState.deployed.length;
  document.querySelector("#begin-battle").disabled=gameState.deployed.length<1;
}
function handleBattleTile(x,y){
  if(gameState.finished||gameState.busy)return;
  if(!document.querySelector("#deployment-board"))return;
  if(!gameState.selectedPiece){battleStatus.textContent="Selecione primeiro uma peça do inventário.";return}
  if(!playerRows().includes(y)||gameState.board[y][x]){battleStatus.textContent="Escolha uma casa livre na sua metade.";return}
  const p=gameState.selectedPiece;
  gameState.board[y][x]={id:p.id,type:p.type,side:"player",lives:p.lives,source:p};
  gameState.deployed.push(p);gameState.selectedPiece=null;
  renderDeploymentPieces();renderDeploymentBoard();
}
function beginBattle(){
  if(!gameState.deployed.length)return;
  gameState.turn="player";
  renderLiveBoard("Sua vez: selecione seu peão e depois a casa de destino.");
}
function renderLiveBoard(message){
  battleContent.innerHTML='<h3>Rodada 1</h3><p id="battle-instruction">'+message+'</p><div class="battle-board" id="live-board"></div><p id="battle-reward"></p>';
  const host=document.querySelector("#live-board");
  for(let y=0;y<5;y++)for(let x=0;x<5;x++){
    const cell=document.createElement("button");cell.className="battle-tile "+((x+y)%2?"dark":"");cell.dataset.x=x;cell.dataset.y=y;host.appendChild(cell);
  }
  renderBattle3D(host);
}
let chosenUnit=null;
function handleLiveTile(x,y){
  const p=gameState.board[y][x];
  if(gameState.turn!=="player"||gameState.busy||gameState.finished)return;
  if(p?.side==="player"){chosenUnit={x,y,p};document.querySelector("#battle-instruction").textContent="Peão selecionado. Escolha uma casa válida.";return}
  if(!chosenUnit)return;
  const dx=x-chosenUnit.x,forward=gameState.color==="white"?-1:1,dy=y-chosenUnit.y;
  const target=gameState.board[y][x];
  const validForward=dx===0&&dy===forward&&!target;
  const validDouble=dx===0&&dy===2*forward&&!target&&chosenUnit.y===(gameState.color==="white"?4:0)&&!gameState.board[chosenUnit.y+forward][x];
  const validCapture=Math.abs(dx)===1&&dy===forward&&target?.side==="enemy";
  if(!validForward&&!validDouble&&!validCapture){document.querySelector("#battle-instruction").textContent="Movimento inválido para um peão.";return}
  const steps=Math.abs(dy);
  gameState.busy=true;gameState.turn="enemy";
  const from={...chosenUnit};chosenUnit=null;
  const direction=Math.sign(dy);
  let step=0,currentY=from.y,currentX=from.x;
  document.querySelector("#battle-instruction").textContent="O peão avançará uma casa a cada "+from.p.speedSeconds+" segundos.";
  function advanceOneTile(){
    setTimeout(()=>{
      step++;
      const nextY=from.y+direction*step;
      const nextX=validCapture?x:from.x;
      gameState.board[currentY][currentX]=null;
      if(step===steps){
        if(validCapture){
          gameState.board[nextY][nextX]=from.p;
          const source=from.p.source;source.xp+=phase1Config.rewards.xp;
          if(source.xp>=100){source.level++;source.xp-=100;source.masteryPoints++}
          gameState.gcc+=phase1Config.rewards.gcc*source.reciprocity;
          const rewardText="Peão inimigo eliminado! +"+(phase1Config.rewards.gcc*source.reciprocity)+" GCCs e +10 XP.";
          gameState.finished=true;gameState.busy=false;
          gameState.jumpingId=from.p.id;renderLiveBoard("Vitória! Todas as peças adversárias foram eliminadas.");gameState.jumpingId=null;
          document.querySelector("#battle-reward").textContent=rewardText;
          document.querySelector("#battle-status").textContent="Vitória";
          return;
        }
        gameState.board[nextY][nextX]=from.p;
        gameState.jumpingId=from.p.id;renderLiveBoard("Turno do adversário...");gameState.jumpingId=null;
        setTimeout(enemyTurn,10000);
        return;
      }
      gameState.board[nextY][nextX]=from.p;
      currentY=nextY;currentX=nextX;
      gameState.jumpingId=from.p.id;renderLiveBoard("Movimento: casa "+step+" de "+steps+".");gameState.jumpingId=null;
      advanceOneTile();
    },from.p.speedSeconds*1000);
  }
  advanceOneTile();
}
battleContent.addEventListener("click",e=>{const tile=e.target.closest("#live-board [data-x]");if(tile)handleLiveTile(Number(tile.dataset.x),Number(tile.dataset.y))});
function enemyTurn(){
  if(gameState.finished)return;
  let enemy=null,player=null;
  for(let y=0;y<5;y++)for(let x=0;x<5;x++){const p=gameState.board[y][x];if(p?.side==="enemy")enemy={x,y,p};if(p?.side==="player")player={x,y,p}}
  if(!enemy||!player){gameState.finished=true;return}
  const forward=gameState.color==="white"?1:-1;
  if(Math.abs(player.x-enemy.x)===1&&player.y-enemy.y===forward){
    gameState.board[player.y][player.x]=null;gameState.finished=true;gameState.busy=false;
    renderLiveBoard("Sua peça foi capturada. Fim da batalha.");document.querySelector("#battle-status").textContent="Derrota";return;
  }
  const ny=enemy.y+forward;
  if(ny>=0&&ny<5&&!gameState.board[ny][enemy.x]){gameState.board[enemy.y][enemy.x]=null;gameState.board[ny][enemy.x]=enemy.p}
  gameState.turn="player";gameState.busy=false;gameState.jumpingId=enemy.p.id;renderLiveBoard("Sua vez: selecione seu peão e depois a casa de destino.");gameState.jumpingId=null;
}

document.addEventListener("click", event => {
  const button=event.target.closest("button[data-action]");
  if(!button)return;
  if(button.dataset.action==="start")showPanel("start");
  else if(button.dataset.action==="settings")showPanel("settings");
  else if(button.dataset.action==="back")showPanel("main");
});
document.addEventListener("keydown",event=>{if(event.key==="Escape"){if(!panels.start.hidden){document.querySelector("#phase-dialog").hidden=true;showPanel("main")}else if(!panels.settings.hidden)showPanel("main")}});
