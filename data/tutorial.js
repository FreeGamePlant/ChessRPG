import * as THREE from "three";
import { createMakemakeWorldModel } from "./characters/makemake.js";
import { createJokerPawnWorldModel } from "./characters/jokerPawn.js";

export function createChessTutorial(){
  const overlay=document.querySelector("#dialogue-overlay");
  const speaker=document.querySelector("#dialogue-speaker");
  const text=document.querySelector("#dialogue-text");
  const next=document.querySelector("#dialogue-next");
  const portrait=document.querySelector("#dialogue-portrait-model");
  let queue=[],index=0,after=null,active=false,stage="idle",playerName="Jogador";
  function clearFocus(){document.querySelectorAll(".tutorial-focus").forEach(e=>e.classList.remove("tutorial-focus"));window.chessTutorialArrow?.(false)}
  function focus(selector){clearFocus();const el=document.querySelector(selector);if(el)el.classList.add("tutorial-focus");if(selector==="#phase-dialog")window.chessTutorialArrow?.(true)}
  function portraitFor(name){
    if(portrait._cleanup)portrait._cleanup();portrait.innerHTML="";
    const scene=new THREE.Scene();scene.background=new THREE.Color("#273548");
    const camera=new THREE.PerspectiveCamera(35,1,.1,30);camera.position.set(0,1.5,5);camera.lookAt(0,1.15,0);
    const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setSize(100,112);portrait.appendChild(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xffffff,0x555566,2));
    const light=new THREE.DirectionalLight(0xffdfae,2.4);light.position.set(-3,5,4);scene.add(light);
    const model=name==="Makemake"?createMakemakeWorldModel(THREE,{scale:.9}):createJokerPawnWorldModel(THREE,{scale:.95});
    scene.add(model);let frame=0;
    const draw=()=>{frame=requestAnimationFrame(draw);model.userData.updateAnimation?.(performance.now()/1000);renderer.render(scene,camera)};draw();
    portrait._cleanup=()=>{cancelAnimationFrame(frame);renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove()};
  }
  function show(lines,onDone=null){
    queue=lines;index=0;after=onDone;active=true;overlay.hidden=false;render();
  }
  function render(){
    const line=queue[index];if(!line){finish();return}
    speaker.textContent=line[0];text.textContent=line[1];next.textContent=index===queue.length-1?"Continuar ▶":"Próximo ▶";portraitFor(line[0]);
  }
  function finish(){overlay.hidden=true;active=false;const callback=after;after=null;callback?.()}
  next.addEventListener("click",()=>{if(!active)return;if(index<queue.length-1){index++;render()}else finish()});
  return {
    start(){
      stage="intro";
      show([
        ["Joker Pawn","Oi? Onde estamos?"],
        ["Makemake","Não importa isso, a questão é, o que devemos fazer agora"],
        ["Joker Pawn","Certo, vejo que temos um mapa aqui"],
        ["Makemake","Percebi"],
        ["Joker Pawn","E 10 GCCs"],
        ["Makemake","Não, a gente não tá rico"],
        ["Joker Pawn","Eu pensar que sim (⁠っ⁠˘̩⁠╭⁠╮⁠˘̩⁠)⁠っ"],
        ["Makemake","Bom, precisamos abrir o arsenal"]
      ],()=>{stage="open-arsenal";focus("#arsenal-open")});
    },
    arsenalOpened(){
      if(stage!=="open-arsenal")return;
      stage="buy-pawn";
      show([["Joker Pawn","Que bonito!"],["Makemake","Isso não importa, temos que recrutar o nosso primeiro aliado, gaste 10 GCCs comprando o primeiro peão."]],()=>focus('#arsenal-cards [data-recruit="pawn"]'));
    },
    pieceRecruited(){
      if(stage!=="buy-pawn")return;
      stage="close-arsenal";
      show([
        ["Makemake","Isso! Agora podemos ir para a primeira fase."],
        ["Joker Pawn","AEEEE, mas o que são aquelas sombras?"],
        ["Makemake","Peças ainda não desbloqueadas, esqueça disso por enquanto."],
        ["Joker Pawn","Eu ficar curioso ಥ⁠_⁠ಥ"],
        ["Makemake","Vai ficar mesmo"],
        ["Makemake","Agora temos que fechar este menu"]
      ],()=>focus("#arsenal-panel [data-close-panel]"));
    },
    arsenalClosed(){
      if(stage!=="close-arsenal")return;
      stage="name";
      show([["Makemake","Perfeito! Finalmente algo que você consegue fazer"],["Joker Pawn","Mas só fechei o Arsenal"],["Makemake","Mentira, que fechou foi essa pessoa, inclusive, qual o seu nome?"]],()=>{
        const value=window.prompt("Como devemos chamar você? (máximo de 20 caracteres)","");
        playerName=(value||"Jogador").trim().slice(0,20)||"Jogador";
        stage="phase";
        show([["Makemake","Belo nome, "+playerName+"!"],["Joker Pawn",playerName+", obrigado por ajudar!"],["Makemake","Ok, agora precisamos ir para a primeira fase"]],()=>focus("#phase-dialog"));
      });
    },
    phaseEntered(){
      clearFocus();stage="side";
      show([["Makemake","Escolha o seu método de jogo, Brancas ou Pretas"]]);
    },
    sideChosen(){
      if(stage!=="side")return;
      stage="position";
      show([["Makemake","Pronto, agora vamos posicionar o nosso peão recém recrutado!"],["Joker Pawn","Hmmmm, como?"],["Makemake","Só selecionar a carta ali no inventário"],["Makemake","Posicione em algum lugar da sua metade do tabuleiro"]]);
    },
    beforeBattle(onDone){
      if(stage!=="position"){onDone?.();return;}
      show([["Joker Pawn","Começamos já?"],["Makemake","Sim, aperte para iniciar agora, "+playerName]],onDone);
    },
    isActive(){return active}
  };
}
