const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(process.argv[2]||require('path').join(__dirname,'index.html'),'utf8').match(/<script>([\s\S]*)<\/script>/)[1];
const deaths=[], lifeLoss=[]; // time of each life lost after stationary point
for(let seed=1;seed<=400;seed++){
  const el=()=>({textContent:'',style:{},addEventListener(){},querySelector(){return el()},querySelectorAll(){return[]},getContext(){return new Proxy({},{get:(t,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true})},getBoundingClientRect(){return{left:0}},insertBefore(){}, appendChild(){},remove(){}});
  const els={};const ctx={document:{getElementById:id=>els[id]||(els[id]=el()),createElement:()=>el()},localStorage:{getItem(){return 0},setItem(){}},innerWidth:480,innerHeight:760,addEventListener(){},requestAnimationFrame(){},Math:Object.create(Math),location:{search:''},URLSearchParams};
  vm.createContext(ctx);
  vm.runInContext(code+';globalThis.__g={reset,step,get ice(){return ice},get tabs(){return tabs},get score(){return score},get lives(){return lives},get running(){return running},set running(v){running=v},keys,get W(){return W}}',ctx);
  const g=ctx.__g; g.reset(seed); g.running=true; let f=0, tStat=null, lostAfter=0, prevL=5;
  while(g.running && f<30*1200){
    const P=g.ice; const good=g.tabs.filter(t=>!t.crash&&t.y<P.y).sort((a,b)=>b.y-a.y)[0];
    let target=good?good.x+good.w/2:g.W/2;
    const danger=g.tabs.filter(t=>t.crash&&t.y>P.y-200&&t.y<P.y+P.h&&Math.abs((t.x+t.w/2)-target)<(t.w/2+P.w/2+10));
    if(danger.length){const d=danger[0];target=(d.x+d.w/2)<g.W/2?d.x+d.w+P.w/2+20:d.x-P.w/2-20;}
    const diff=target-P.x;g.keys.ArrowLeft=diff<-8;g.keys.ArrowRight=diff>8;g.step(1/30);f++;
    if(tStat===null && g.score>=60){tStat=f/30;}
    if(g.lives<prevL){ if(tStat!==null) lostAfter++; prevL=g.lives; }
  }
  deaths.push({seed,t:f/30,tStat,score:g.score,lostAfter,livesAtStat:null});
}
const reached=deaths.filter(d=>d.tStat!==null);
const T=reached.reduce((a,d)=>a+(d.t-d.tStat),0), L=reached.reduce((a,d)=>a+d.lostAfter,0);
console.log(`runs 400; reached score 60 (difficulty stops rising): ${reached.length}`);
console.log(`after that point: ${L} lives lost in ${T.toFixed(0)} s of play -> 1 life per ${(T/L).toFixed(1)} s (constant hazard if stationary)`);
// survival curve of total time
const ts=deaths.map(d=>d.t).sort((a,b)=>a-b);
for(const x of [60,120,180,240,300,360,420,480]){const S=ts.filter(t=>t>x).length/ts.length;console.log(`S(${x}s)=${S.toFixed(3)}  ln=${S?Math.log(S).toFixed(2):'-'}`);}
// check exponential: lives lost after stat point per seed — gaps between losses
