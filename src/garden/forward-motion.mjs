// Browsers | Only consume a forward gesture begun over the active garden.
// The page stays native on the way back, under pinch zoom and after the rings.
export function forwardMotion(section,duration,canAdvance,canLand){
  let credit=0,swipe=null,lastWheel=-Infinity,lastPush=-Infinity;
  const cover=section.previousElementSibling;
  const root=document.documentElement;
  const zoomed=()=>(window.visualViewport?.scale??1)>1.02;
  let snapTimer=0,moved=false;
  function unsnap(){
    clearTimeout(snapTimer);
    root.removeAttribute('data-garden-approach');
  }
  function reset(){
    credit=0;
  }
  // Spend the requested extra camera time over several frames instead of
  // teleporting the lens. Wind, petals and reflections still follow real time.
  function advance(seconds){
    const extra=Math.min(credit*(1-Math.exp(-seconds*6)),seconds*3.5);
    credit-=extra;
    return seconds+extra;
  }

  function push(distance){
    if(distance<=0||!canAdvance())return;
    credit=Math.min(duration,credit+distance*16/Math.max(360,section.clientHeight));

  }
  function begin(e){
    unsnap();
    swipe=null;
    moved=e.touches.length!==1;
    if(moved||zoomed())return;
    const p=e.touches[0];
    const top=section.getBoundingClientRect().top;
    // Starting on the visible edge of the shot can precede the playback
    // observer by a frame. Allow the finger to bring it into view even then.
    const landing=top>6&&canLand();
    // Setting a CSS snap point within the browser's proximity radius would
    // itself cause a jump. Only incoming flings from farther away need it.
    const approach=e.currentTarget===cover&&top>innerHeight*.4&&landing;
    const active=!approach&&top>=-3&&(landing||(e.currentTarget===section&&canAdvance()));
    swipe={x:p.clientX,y:p.clientY,start:p.clientY,held:false,
      approach,active};
  }
  function move(e){
    if(!swipe)return;
    if(e.touches.length!==1||zoomed()){unsnap();swipe=null;return;}
    const p=e.touches[0],dx=Math.abs(p.clientX-swipe.x),dy=swipe.y-p.clientY;
    if(swipe.native){
      if(dy<-10){unsnap();swipe=null;}
      else if(dy>0)swipe.y=p.clientY;
      return;
    }
    if(!swipe.held){
      if(Math.max(Math.abs(dy),dx)<7)return;
      moved=true;
      if(dx>Math.abs(dy)*1.25){swipe=null;return;}
      if(dy<0){reset();unsnap();swipe=null;return;}
      if(swipe.approach){
        // Let the browser decelerate the incoming fling. Do not reposition the
        // document under a finger or snap back after the guest passed the shot.
        root.setAttribute('data-garden-approach','');
        swipe.native=true;
        swipe.y=p.clientY;
        return;
      }
      if(!swipe.active||!e.cancelable){swipe=null;return;}
      swipe.held=true;
    }
    if(!e.cancelable){swipe=null;return;}
    e.preventDefault();
    // Once touchmove has been cancelled the browser cannot resume native
    // panning until lift. Follow a deliberate reversal for this contact only.
    if(!swipe.back&&dy<0){
      if(dy>-10)return;
      swipe.back=true;
      reset();
    }
    // Use only the part of the gesture left after bringing the garden into
    // view for acceleration. A partly visible shot never teleports to the top.
    const gap=Math.max(0,section.getBoundingClientRect().top);
    const travel=Math.min(dy,gap);
    if(travel)window.scrollBy({top:travel,behavior:'instant'});
    if(!swipe.back)push(dy-travel);
    swipe.y=p.clientY;
  }
  function end(e){
    const p=e.changedTouches[0];
    if(swipe&&p&&Math.hypot(p.clientY-swipe.start,p.clientX-swipe.x)>=9)moved=true;
    swipe=null;
    if(e.type==='touchcancel')unsnap();
    else if(root.hasAttribute('data-garden-approach'))snapTimer=setTimeout(unsnap,1600);
  }
  function wheel(e){
    if(e.ctrlKey||!e.cancelable||e.deltaY<=0||Math.abs(e.deltaX)>e.deltaY){
      if(!e.ctrlKey&&e.deltaY<0)reset();
      lastWheel=-Infinity;return;
    }
    const now=performance.now();
    // A trackpad's last decaying deltas belong to the same gesture.
    const unit=e.deltaMode===1?16:e.deltaMode===2?innerHeight:1;
    const distance=e.deltaY*unit;
    const top=section.getBoundingClientRect().top;
    if(!canAdvance()||zoomed()||top < -6||top>distance){
      if(now-lastWheel<135&&now-lastPush<340){e.preventDefault();lastWheel=now;}
      return;
    }
    lastPush=lastWheel=now;
    e.preventDefault();
    if(top>0)window.scrollBy({top,behavior:'instant'});
    push(distance-Math.max(0,top));
  }
  const bindings=[[section,'wheel',wheel,false],[document,'scrollend',unsnap,true],
    [window,'pagehide',unsnap,true],[window,'hashchange',unsnap,true]];
  for(const el of [section,cover]){
    if(el)bindings.push([el,'touchstart',begin,true],[el,'touchmove',move,false],
      [el,'touchend',end,true],[el,'touchcancel',end,true]);
  }
  for(const [el,type,fn,passive] of bindings)el.addEventListener(type,fn,{passive});
  return {advance,reset,wasSwipe:()=>moved,dispose(){
    reset();
    unsnap();
    for(const [el,type,fn] of bindings)el.removeEventListener(type,fn);
  }};
}
