// Adapted from 2026-july-game/src/render.js drawBombBlob and
// src/game.js spawnBombExplosionRings/spawnBombSmoke: coarse pixel blobs,
// the same three color bands, staggered expansion, and rising gray smoke.
(function(root){
  function blob(ctx,cx,cy,r,alpha){
    const block=8,colors=['255,250,210','255,170,40','220,60,30'];
    if(r<4)return;
    for(let y=Math.floor((cy-r)/block)*block;y<cy+r;y+=block)for(let x=Math.floor((cx-r)/block)*block;x<cx+r;x+=block){
      const f=Math.hypot(x+block/2-cx,y+block/2-cy)/r;if(f>1)continue;
      ctx.fillStyle=`rgba(${colors[f<.4?0:f<.75?1:2]},${alpha})`;ctx.fillRect(x,y,block,block);
    }
  }
  function start(board){
    const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=800;canvas.className='scramble-blast';canvas.setAttribute('aria-hidden','true');
    const ctx=canvas.getContext('2d');if(!ctx)return {finished:Promise.resolve(),cancel(){}};
    board.append(canvas);
    const blasts=Array.from({length:30},()=>{
      const angle=Math.random()*Math.PI*2,r=70+Math.random()*110,d=Math.sqrt(Math.random())*(300-r*.5);
      return {x:600+Math.cos(angle)*d,y:400+Math.sin(angle)*d*.75,r,delay:Math.random()*150,life:350+Math.random()*400};
    });
    const smoke=Array.from({length:42},()=>({x:600+(Math.random()-.5)*330,y:400+(Math.random()-.5)*210,vx:(Math.random()-.5)*130,vy:60+Math.random()*180,r:15+Math.random()*38}));
    const sparks=Array.from({length:64},()=>({angle:Math.random()*Math.PI*2,speed:300+Math.random()*380}));
    let frame,timer,done=false,resolve;
    const finished=new Promise(r=>resolve=r),begin=performance.now();
    function cancel(){if(done)return;done=true;cancelAnimationFrame(frame);clearTimeout(timer);canvas.remove();resolve();}
    function draw(now){
      if(done)return;
      const elapsed=now-begin-324;ctx.clearRect(0,0,1200,800);
      if(elapsed>=0){
        const seconds=elapsed/1000;
        for(const p of smoke){const alpha=Math.max(0,.4*(1-seconds/1.35));ctx.fillStyle=`rgba(94,99,103,${alpha})`;ctx.beginPath();ctx.arc(p.x+p.vx*seconds,p.y-p.vy*seconds,p.r*(1+seconds),0,Math.PI*2);ctx.fill();}
        // An expanding pressure ring and hot debris make the initial impact sharp.
        if(elapsed<450){ctx.strokeStyle=`rgba(255,189,50,${1-elapsed/450})`;ctx.lineWidth=12*(1-elapsed/450);ctx.beginPath();ctx.ellipse(600,400,30+elapsed*1.2,20+elapsed*.72,0,0,Math.PI*2);ctx.stroke();}
        for(const b of blasts){const t=(elapsed-b.delay)/b.life;if(t>=0&&t<1)blob(ctx,b.x,b.y,b.r*Math.sin(t*Math.PI*.5),.95*(1-t));}
        if(elapsed<900)for(const s of sparks){const d=s.speed*seconds;ctx.fillStyle=`rgba(255,145,25,${1-elapsed/900})`;ctx.fillRect(600+Math.cos(s.angle)*d,400+Math.sin(s.angle)*d*.65+seconds*seconds*70,7,7);}
      }
      if(now-begin>=1750)cancel();else frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);timer=setTimeout(cancel,1800);
    return {finished,cancel};
  }
  root.ScrambleExplosion={start};
})(globalThis);
