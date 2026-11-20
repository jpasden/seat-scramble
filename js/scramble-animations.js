(function(root){
  const modes=[['down-up','Down-up'],['spin-out','Spin Out'],['ping-pong','Ping Pong'],['zig-zag','Zig Zag'],['explosion','Explosion'],['whirlwind','Whirlwind'],['stack-deal','Stack and Deal'],['teleport','Teleport'],['orbit','Orbit'],['rainfall','Rainfall'],['paper-airplanes','Paper Airplanes'],['fireflies','Fireflies'],['constellations','Constellations'],['serpent','Serpent']];
  const normalize=value=>value==='dandelion'?'spin-out':value==='wave'?'teleport':value==='random'||modes.some(([id])=>id===value)?value:'random';
  function choose(value,previous,random=Math.random){
    const mode=normalize(value);
    if(mode!=='random')return mode;
    const choices=modes.map(([id])=>id).filter(id=>id!==previous);
    return choices[Math.floor(random()*choices.length)];
  }
  function teleportTiming(index,count){
    const step=index/Math.max(1,count-1);
    return {out:.03+step*.25,hidden:.1+step*.25,arrive:.55+step*.25,visible:.63+step*.25,duration:1800};
  }
  function plan(mode,from,to,index=0,count=1,random=Math.random){
    const phase=index/Math.max(count,1)*Math.PI*2,rand=()=>random();
    const point=(x,y,extra={})=>({x:Math.max(72,Math.min(1128,x)),y:Math.max(35,Math.min(765,y)),...extra});
    let middle=[],duration=1500,finalRotation=0;
    switch(mode){
      case 'serpent':{
        // Every segment follows the same head trajectory with a time delay.
        // Keep the whole body moving as one snake until the shared burst.
        const segment=index/Math.max(1,count-1);
        const trail=t=>({x:600+445*Math.sin(t*1.7),y:400+285*Math.sin(t*2.6+.5)});
        for(let i=0;i<=80;i++){
          const t=.12+i/80*.68,angle=phase+(Math.min(t,.43)-.12)*Math.PI*5;
          const ring={x:600+220*Math.cos(angle),y:400+220*Math.sin(angle)};
          const clock=(t-.43)*19-segment*1.65,body=trail(clock);
          const blend=Math.max(0,Math.min(1,(t-.3)/.13)),smooth=blend*blend*(3-2*blend);
          const next=trail(clock+.015),tilt=Math.atan2(next.y-body.y,next.x-body.x)*180/Math.PI;
          // Upright cards tilt with the body's motion without flipping over.
          middle.push(point(ring.x+(body.x-ring.x)*smooth,ring.y+(body.y-ring.y)*smooth,
            {offset:t,scale:.58,rotate:Math.sin(tilt*Math.PI/180)*22*smooth,zIndex:50+count-index}));
        }
        const end=middle.at(-1),burst=phase+rand()*.4;
        middle.push(point(end.x+Math.cos(burst)*155,end.y+Math.sin(burst)*120,
          {offset:.855,scale:.8,rotate:(index%2?1:-1)*30,zIndex:80,easing:'cubic-bezier(.12,.75,.2,1)'}));
        middle.push({...to,offset:.98,scale:1,rotate:0});
        duration=3000;break;
      }
      case 'paper-airplanes':{
        middle=[{...from,offset:.025,opacity:0},{...from,offset:.15,opacity:0}];
        const start=phase+rand(),turns=2+rand()*.7,rx=330+rand()*140,ry=210+rand()*90;
        const smooth=t=>t*t*(3-2*t);
        for(let i=0;i<=120;i++){
          const u=i/120,angle=start+u*Math.PI*2*turns;
          const orbit={x:600+Math.cos(angle)*rx,y:400+Math.sin(angle)*ry};
          const enter=smooth(Math.min(1,u/.16)),leave=smooth(Math.max(0,(u-.76)/.24));
          const x=from.x+(orbit.x-from.x)*enter,y=from.y+(orbit.y-from.y)*enter;
          middle.push(point(x+(to.x-x)*leave,y+(to.y-y)*leave,{offset:.16+u*.62,opacity:0}));
        }
        // Unwrap the heading so crossing +/-180 degrees never spins a plane
        // backwards. Level out while parked, before opening the wings.
        let heading=0;
        for(let i=2;i<middle.length-1;i++){
          const p=middle[i],next=middle[i+1];let angle=Math.atan2(next.y-p.y,next.x-p.x)*180/Math.PI;
          while(angle-heading>180)angle-=360;while(angle-heading< -180)angle+=360;
          p.rotate=heading=angle;
        }
        middle.at(-1).rotate=heading;
        const level=Math.round(heading/360)*360;
        finalRotation=level;
        middle.push({...to,offset:.85,opacity:0,rotate:level},
          {...to,offset:.94,opacity:0,rotate:level});
        duration=4200;break;
      }
      case 'fireflies':{
        const start=rand()*Math.PI*2,speed=1.3+rand()*.6,vertical=rand()*Math.PI*2;
        middle=[{...from,offset:.08,opacity:0}];
        for(let i=0;i<=70;i++){
          const u=i/70,t=u*Math.PI*2*speed;
          const wander={x:600+470*Math.sin(start+t),y:400+300*Math.sin(vertical+t*1.37)};
          const enter=Math.min(1,u/.12),leave=Math.max(0,(u-.8)/.2),ease=leave*leave*(3-2*leave);
          const x=from.x+(wander.x-from.x)*enter,y=from.y+(wander.y-from.y)*enter;
          middle.push(point(x+(to.x-x)*ease,y+(to.y-y)*ease,{offset:.12+u*.76,opacity:0}));
        }
        middle.push({...to,offset:.97,opacity:1});duration=3000;break;
      }
      case 'constellations':{
        // Independent random anchors make a fresh irregular star map each time.
        const anchor=point(120+rand()*960,90+rand()*620);
        middle=[{...from,offset:.1,opacity:0},{...anchor,offset:.35,opacity:0},
          {...anchor,offset:.65,opacity:0},{...to,offset:.9,opacity:0},
          {...to,offset:.98,opacity:1}];duration=2800;break;
      }
      case 'spin-out':{
        const lag=.02+rand()*.09,turns=12+Math.floor(rand()*7),direction=rand()<.5?-1:1;
        const wobblePhase=rand()*Math.PI*2,loops=1.5+rand(),ax=170+rand()*110,ay=100+rand()*80;
        finalRotation=direction*turns*360;duration=2700+rand()*300;
        // Integrate spin speed: accelerate, spin at full speed, then brake.
        // End on whole turns so removing the animation cannot unwind the card.
        const acceleration=.18,braking=.22,area=1-(acceleration+braking)/2;
        for(let i=1;i<=60;i++){
          const t=i/61,u=Math.max(0,(t-lag)/(1-lag));
          let angle,speed;
          if(u<acceleration){angle=u*u/(2*acceleration);speed=u/acceleration;}
          else if(u<=1-braking){angle=u-acceleration/2;speed=1;}
          else{angle=area-(1-u)*(1-u)/(2*braking);speed=(1-u)/braking;}
          const travel=Math.max(0,(u-.16)/.84),smooth=travel*travel*(3-2*travel),envelope=Math.sin(Math.PI*travel)**2;
          const x=from.x+(to.x-from.x)*smooth+Math.sin(wobblePhase+travel*Math.PI*2*loops)*ax*envelope;
          const y=from.y+(to.y-from.y)*smooth+Math.cos(wobblePhase+travel*Math.PI*2*loops)*ay*envelope;
          middle.push(point(x,y,{offset:t,rotate:finalRotation*angle/area,filter:`blur(${(speed*3.5).toFixed(2)}px)`,scale:1-.12*speed,zIndex:20+index%10,easing:'linear'}));
        }
        break;
      }
      case 'ping-pong':{
        const vertical=rand()<.35,bounces=3+Math.floor(rand()*4),startSide=rand()<.5?0:1;
        const lengths=Array.from({length:bounces},()=>.4+rand()),total=lengths.reduce((a,b)=>a+b,0);let time=.06;
        middle=lengths.map((length,i)=>{
          time+=length/total*.78;
          return point(vertical?100+rand()*1000:((i+startSide)%2?1100:100),vertical?((i+startSide)%2?740:60):70+rand()*660,
            {offset:time,rotate:(rand()-.5)*70,easing:'linear'});
        });duration=1600+rand()*1200;break;
      }
      case 'zig-zag':{
        const lane=index%3,release=.3+.5*index/Math.max(1,count-1);
        const route=t=>({x:100+1000*t,y:400+(lane-1)*55+Math.sin(t*Math.PI*5)*235});
        for(let i=0;i<=12;i++){
          const time=.12+i*.055;if(time>=release)break;
          const p=route((time-.12)/.72);
          middle.push(point(p.x,p.y,{offset:time,zIndex:10+(index+i*7)%Math.max(count,1),easing:'linear'}));
        }
        const p=route((release-.12)/.72);
        middle.push(point(p.x,p.y,{offset:release,zIndex:70,easing:'cubic-bezier(.1,.8,.2,1)'}));
        middle.push(point(p.x+(to.x-p.x)*.65+(rand()-.5)*120,p.y+(to.y-p.y)*.65+(index%2?110:-110),{offset:release+.09,rotate:index%2?18:-18,zIndex:70}));
        duration=1900;break;
      }
      case 'explosion':{
        const angle=phase+(rand()-.5)*.3;
        middle=[point(600,400,{scale:.3,offset:.18,easing:'cubic-bezier(.05,.9,.1,1)'}),
          point(600+Math.cos(angle)*750,400+Math.sin(angle)*500,{scale:1.2,rotate:(rand()-.5)*240,offset:.29,easing:'ease-out'}),
          point(600+Math.cos(angle)*540,400+Math.sin(angle)*340,{scale:.9,rotate:(rand()-.5)*80,offset:.58})];duration=1800;break;
      }
      case 'whirlwind':
        middle=Array.from({length:28},(_,i)=>{
          const t=i/27,angle=phase+t*Math.PI*7,radius=1-t*.88;
          return point(600+Math.sin(t*5)*80+Math.cos(angle)*490*radius,180+t*350+Math.sin(angle)*120*radius,
            {rotate:t*1080+index*17,scale:1-t*.45,zIndex:20+Math.round((Math.sin(angle)+1)*15),easing:'linear'});
        });duration=2300;break;
      case 'stack-deal':{
        const release=.35+.35*index/Math.max(1,count-1);
        middle=[point(600+(index%4)*3,400+(index%4)*3,{scale:.8,offset:.2}),point(600+(index%4)*3,400+(index%4)*3,{scale:.8,offset:release}),{...to,offset:Math.min(.96,release+.25)}];duration=2000;break;
      }
      case 'teleport':{
        const timing=teleportTiming(index,count);duration=timing.duration;
        middle=[{...from,opacity:1,scale:1,offset:timing.out},
          {...from,opacity:0,scale:.04,offset:timing.hidden},
          {...to,opacity:0,scale:.04,offset:.46},
          {...to,opacity:0,scale:.04,offset:timing.arrive},
          {...to,opacity:1,scale:1,offset:timing.visible}];break;
      }
      case 'orbit':{
        const lane=index%3,rx=300+lane*80,ry=155+lane*55;
        // Complete an orbit, then peel off on the destination's side of the
        // ellipse. A short tangent curve eases into the seat without a finale
        // of straight cross-room flights.
        const landingAngle=Math.atan2((to.y-400)/ry,(to.x-600)/rx);
        const extra=(landingAngle-phase+Math.PI*4)%(Math.PI*2),travel=Math.PI*2+extra;
        middle=Array.from({length:48},(_,i)=>{
          const angle=phase+i*travel/47;
          return point(600+Math.cos(angle)*rx,400+Math.sin(angle)*ry,{offset:.08+i/47*.66,rotate:0,scale:1,zIndex:20+Math.round((Math.sin(angle)+1)*10),easing:'linear'});
        });
        const start=middle.at(-1),dx=-Math.sin(landingAngle)*rx,dy=Math.cos(landingAngle)*ry,length=Math.hypot(dx,dy);
        const control=point(start.x+dx/length*65,start.y+dy/length*65);
        for(let i=1;i<=12;i++){
          const u=i/13,t=1-(1-u)**3,v=1-t;
          middle.push(point(v*v*v*start.x+3*v*v*t*control.x+(3*v*t*t+t*t*t)*to.x,
            v*v*v*start.y+3*v*v*t*control.y+(3*v*t*t+t*t*t)*to.y,
            {offset:.74+u*.26,rotate:0,scale:1,zIndex:20,easing:'linear'}));
        }
        duration=2900;break;
      }
      case 'rainfall':{
        const drift=(rand()-.5)*75,top=Math.min(35,to.y),appear=.18+rand()*.12;
        const rainPoint=(x,y,extra)=>({...point(x,y,extra),y});
        middle=[{...from,opacity:0,offset:.1},rainPoint(to.x+drift,top,{opacity:0,offset:appear}),
          rainPoint(to.x+drift*.8,top+(to.y-top)*.08,{opacity:1,offset:appear+.08,rotate:-3}),
          rainPoint(to.x-drift*.25,top+(to.y-top)*.45,{opacity:1,offset:.63,rotate:2}),
          rainPoint(to.x+drift*.1,top+(to.y-top)*.82,{opacity:1,offset:.85,rotate:-1})];duration=2400+rand()*600;break;
      }
      default:
        middle=[point(72+rand()*1056,35),point(rand()>.5?72:1128,150+rand()*500),point(72+rand()*1056,765)];duration=1100+rand()*400;
    }
    return {points:[{...from,offset:0,opacity:1,zIndex:10},...middle,{...to,offset:1,opacity:1,zIndex:10,rotate:finalRotation,filter:'blur(0px)'}],duration,easing:['serpent','paper-airplanes','fireflies','constellations','spin-out','ping-pong','zig-zag','orbit','whirlwind','teleport'].includes(mode)?'linear':'ease-in-out'};
  }
  function keyframes(points,target,box){
    return points.map(p=>({transform:`translate(calc(-50% + ${(p.x-target.x)/1200*box.width}px), calc(-50% + ${(p.y-target.y)/800*box.height}px)) rotate(${p.rotate||0}deg) scale(${p.scale??1})`,...Object.fromEntries(['offset','opacity','zIndex','easing','filter'].filter(key=>p[key]!==undefined).map(key=>[key,p[key]]))}));
  }
  const api={teleportTiming,modes,normalize,choose,plan,keyframes};if(typeof module!=='undefined')module.exports=api;else root.ScrambleAnimations=api;
})(globalThis);
