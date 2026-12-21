// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 Dr. Msallam Alhamada
(() => {
  const [id, side, delay] = PARAMS;
  const state = window.ankiPad ||= {};
  if(state.enabled && state.id===id && state.side===side)return;
  clearTimeout(state.timer);
  Object.assign(state, {id,side,enabled:true,first:0,sent:false,start:null,readyAt:performance.now()+(side==="answer"?300:0)});
  if (state.installed) return;
  state.installed=true;
  const excluded = e => e.target.closest?.('a,button,input,textarea,select,audio,video,[contenteditable=true],[role=button]');
  function send(action) {
    if (!state.enabled || state.sent) return;
    state.sent=true;
    clearTimeout(state.timer);
    pycmd('ankiPad:'+state.id+':'+state.side+':'+action);
  }
  document.addEventListener('click',e=>{
    if (!state.enabled || performance.now()<state.readyAt) return;
    if(e.button!==0 || excluded(e) || getSelection()?.toString() || performance.now()<(state.ignore||0))return;
    if(state.side==='question'){
      state.revealed=performance.now();send('show');return;
    }
    const now=performance.now();
    if(e.detail>1 && !state.first && now-state.revealed<delay)return;
    if(state.first && now-state.first<=delay){send('right');return}
    state.first=now;clearTimeout(state.timer);
    state.timer=setTimeout(()=>send('left'),delay);
  });
  document.addEventListener('pointerdown',e=>{
    if (!state.enabled || performance.now()<state.readyAt) return;
    state.start=!excluded(e)&&e.button===0?[e.clientX,e.clientY]:null;
  });
  document.addEventListener('pointerup',e=>{
    if (!state.enabled || performance.now()<state.readyAt) return;
    if(!state.start || excluded(e) || getSelection()?.toString()){state.start=null;return;}
    const dx=e.clientX-state.start[0],dy=e.clientY-state.start[1];state.start=null;
    if(state.side==='question' ? Math.hypot(dx,dy)>55 : Math.abs(dx)>55 && Math.abs(dx)>1.7*Math.abs(dy)){
      state.ignore=performance.now()+350;
      send(state.side==='question'?'show':dx>0?'right':'left');
    }
  });
  document.addEventListener('wheel',e=>{
    if (!state.enabled || performance.now()<state.readyAt) return;
    if(e.ctrlKey || excluded(e) || !(e.deltaX || e.deltaY))return;
    const now=performance.now();
    if(state.wheelTime===undefined || now-state.wheelTime>250){
      state.travelX=0;state.travelY=0;state.used=false;
    }
    state.wheelTime=now;
    if(state.used)return;
    const question=state.side==='question';
    if(!question && Math.abs(e.deltaX)<1.5*Math.abs(e.deltaY))return;
    e.preventDefault();
    const scale=e.deltaMode===1?16:e.deltaMode===2?innerHeight:1;
    state.travelX+=e.deltaX*scale;state.travelY+=e.deltaY*scale;
    if((question?Math.hypot(state.travelX,state.travelY):Math.abs(state.travelX))>=48){
      state.used=true;
      send(question?'show':state.travelX<0?'right':'left');
    }
  },{passive:false});
})();
