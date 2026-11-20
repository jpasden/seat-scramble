// Decorative companions follow the same linear timeline as the name cards.
(function(root){
  const modes=['paper-airplanes','fireflies','constellations'];
  function sample(points,t){
    let a=points[0],b=points.at(-1);
    for(let i=1;i<points.length;i++){b=points[i];if(t<=b.offset)break;a=b;}
    const u=Math.max(0,Math.min(1,(t-a.offset)/(b.offset-a.offset||1)));
    return Object.fromEntries(['x','y','opacity','rotate'].map(k=>[k,(a[k]??(k==='opacity'?1:0))+((b[k]??(k==='opacity'?1:0))-(a[k]??(k==='opacity'?1:0)))*u]));
  }
  function start(board,motions,mode){
    const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=800;
    canvas.className='scramble-fantasy';canvas.setAttribute('aria-hidden','true');
    const ctx=canvas.getContext('2d');if(!ctx||!motions.length)return {finished:Promise.resolve(),cancel(){}};
    board.append(canvas);
    const colors=motions.map(m=>m.el?getComputedStyle(m.el).backgroundColor:'#c5e5dc');
    // Each star joins its two nearest neighbors; no forced circular loop.
    const anchors=motions.map(m=>sample(m.plan.points,.5)),edges=[];
    if(mode==='constellations')anchors.forEach((p,i)=>{
      anchors.map((q,j)=>({j,d:Math.hypot(p.x-q.x,p.y-q.y)})).filter(q=>q.j!==i)
        .sort((a,b)=>a.d-b.d).slice(0,2).forEach(({j})=>{
          if(!edges.some(e=>e[0]===j&&e[1]===i))edges.push([i,j]);
        });
    });
    const duration=Math.max(...motions.map(m=>m.plan.duration));
    let frame,timer,done=false,resolve;const begin=performance.now(),finished=new Promise(r=>resolve=r);
    function cancel(){if(done)return;done=true;cancelAnimationFrame(frame);clearTimeout(timer);canvas.remove();resolve();}
    function circle(x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);}
    function draw(now){
      if(done)return;
      ctx.clearRect(0,0,1200,800);
      const samples=motions.map(m=>sample(m.plan.points,Math.min(1,(now-begin)/m.plan.duration)));
      const t=(now-begin)/duration;
      if(mode==='constellations'&&t>.28&&t<.75){
        ctx.save();ctx.globalAlpha=Math.min(1,(t-.28)*8,(.75-t)*8)*.65;ctx.strokeStyle='#7995db';ctx.lineWidth=2;
        ctx.beginPath();edges.forEach(([i,j])=>{ctx.moveTo(samples[i].x,samples[i].y);ctx.lineTo(samples[j].x,samples[j].y);});ctx.stroke();ctx.restore();
      }
      samples.forEach((p,i)=>{
        const motion=motions[i],local=Math.min(1,(now-begin)/motion.plan.duration),alpha=1-p.opacity;
        ctx.save();ctx.translate(p.x,p.y);
        ctx.globalAlpha=alpha;
        if(mode==='paper-airplanes'){
          ctx.rotate(p.rotate*Math.PI/180);
          // Settle and level first; then open the wings, followed by the
          // folded corners, with zero-speed endpoints at each end.
          const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
          const fold=local<.15?smooth((local-.025)/.125):local>.85?1-smooth((local-.85)/.09):1;
          const corners=Math.min(1,fold*2),wings=Math.max(0,fold*2-1);
          const mix=(a,b,t)=>a+(b-a)*t;
          const nose=72,tail=mix(-72,-48,wings),half=mix(27,24,wings);
          const shoulder=mix(72,-36,corners),notch=mix(-72,-22,wings);
          ctx.fillStyle=colors[i];ctx.strokeStyle='#47788d';ctx.lineWidth=1.5;
          function panel(sign){
            ctx.beginPath();ctx.moveTo(nose,0);ctx.lineTo(shoulder,sign*half);
            ctx.lineTo(tail,sign*half);ctx.lineTo(notch,0);ctx.closePath();ctx.fill();
            // Stroke only the outer edges; draw the center crease once below.
            ctx.beginPath();ctx.moveTo(nose,0);ctx.lineTo(shoulder,sign*half);
            ctx.lineTo(tail,sign*half);ctx.lineTo(notch,0);ctx.stroke();
          }
          panel(-1);panel(1);
          // Moving shaded flaps make the fold readable rather than a fade
          // between a card and an unrelated airplane icon.
          if(corners>0&&corners<1){
            for(const sign of [-1,1]){
              ctx.beginPath();ctx.moveTo(nose,0);ctx.lineTo(shoulder,sign*half);
              ctx.lineTo(mix(72,0,corners),sign*half*(1-corners));ctx.closePath();
              ctx.fillStyle='rgba(35,61,82,.18)';ctx.fill();
            }
          }
          // The card/name opacity rises during the final crossfade, while
          // this single crease fades with the complementary canvas opacity.
          ctx.beginPath();ctx.moveTo(notch,0);ctx.lineTo(nose,0);ctx.stroke();
        }else{
            const star=mode==='constellations',r=star?9:5+Math.sin(local*31+i)*1.5;
            ctx.shadowColor=star?'#749bff':'#e4cc38';ctx.shadowBlur=star?16:23;ctx.fillStyle=star?'#7695e8':'#b6a40b';
            if(star){ctx.beginPath();for(let j=0;j<10;j++){const a=j*Math.PI/5-Math.PI/2,rad=j%2?r*.4:r;ctx.lineTo(Math.cos(a)*rad,Math.sin(a)*rad);}ctx.closePath();}else circle(0,0,r);
            ctx.fill();ctx.fillStyle='#fffbd5';circle(0,0,2);ctx.fill();
        }
        ctx.restore();
      });
      if(t>=1)cancel();else frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);timer=setTimeout(cancel,duration+80);return {finished,cancel};
  }
  root.ScrambleFantasy={modes,sample,start};
})(globalThis);
