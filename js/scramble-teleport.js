// Adapted from 2026-july-game/src/render.js: drawTeleportBall and
// drawTeleportStretch. Warm yellow-white spheres shrink into upward beams;
// arrival reverses the beam and expands the sphere at the destination.
(function(root){
  const color='255,244,194',out=t=>1-(1-t)**3,inside=t=>t**3;
  function ball(ctx,x,y,r,alpha){
    if(r<=0||alpha<=0)return;
    ctx.save();ctx.globalAlpha=alpha;
    const glow=ctx.createRadialGradient(x,y,r*.3,x,y,r*1.6);
    glow.addColorStop(0,`rgba(${color},1)`);glow.addColorStop(.5,`rgba(${color},.65)`);glow.addColorStop(1,`rgba(${color},0)`);
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x,y,r*1.6,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=`rgb(${color})`;ctx.beginPath();ctx.arc(x,y,r*.55,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function beam(ctx,anchor,t,arrival){
    const travel=anchor.y+90,lead=out(Math.min(1,t*2)),trail=inside(Math.max(0,t*2-1));
    const a=arrival?anchor.y-travel*(1-lead):anchor.y-travel*lead;
    const b=arrival?anchor.y-travel*(1-trail):anchor.y-travel*trail;
    ctx.save();ctx.fillStyle=`rgba(${color},.8)`;ctx.shadowColor=`rgb(${color})`;ctx.shadowBlur=14;
    ctx.fillRect(anchor.x-3,Math.min(a,b),6,Math.abs(a-b));
    for(const y of [a,b]){ctx.beginPath();ctx.arc(anchor.x,y,3,0,Math.PI*2);ctx.fill();}
    // Small warm sparks trail the capsule, matching the game's particle stream.
    for(let i=0;i<8;i++){const f=i/8;ctx.globalAlpha=(1-f)*.6;ctx.fillRect(anchor.x+Math.sin(i*8)*12,a+(b-a)*f,3,3);}
    ctx.restore();
  }
  function start(board,motions){
    const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=800;canvas.className='scramble-teleport';canvas.setAttribute('aria-hidden','true');
    const ctx=canvas.getContext('2d');if(!ctx)return {finished:Promise.resolve(),cancel(){}};
    board.append(canvas);
    const cues=motions.map((motion,index)=>({...motion,...root.ScrambleAnimations.teleportTiming(index,motions.length)}));
    let frame,timer,done=false,resolve;const begin=performance.now(),finished=new Promise(r=>resolve=r);
    function cancel(){if(done)return;done=true;cancelAnimationFrame(frame);clearTimeout(timer);canvas.remove();resolve();}
    function draw(now){
      if(done)return;
      const time=(now-begin)/1800;ctx.clearRect(0,0,1200,800);
      for(const cue of cues){
        if(time>=cue.out&&time<cue.hidden){
          const t=(time-cue.out)/(cue.hidden-cue.out);
          ball(ctx,cue.from.x,cue.from.y,t<.35?72*out(t/.35):72+(3-72)*inside((t-.35)/.65),Math.min(1,t*5));
        }else if(time>=cue.hidden&&time<cue.hidden+.07)beam(ctx,cue.from,(time-cue.hidden)/.07,false);
        if(time>=cue.arrive-.07&&time<cue.arrive)beam(ctx,cue.target,(time-cue.arrive+.07)/.07,true);
        else if(time>=cue.arrive&&time<cue.visible+.04){
          const t=(time-cue.arrive)/(cue.visible+.04-cue.arrive);
          ball(ctx,cue.target.x,cue.target.y,3+69*out(Math.min(1,t*2)),1-t);
        }
      }
      if(time>=1)cancel();else frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);timer=setTimeout(cancel,1850);
    return {finished,cancel};
  }
  root.ScrambleTeleport={start};
})(globalThis);
