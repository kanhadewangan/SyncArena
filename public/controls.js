export function createControls(action){
    const controls=document.createElement('div');
    controls.id='game-controls';
    controls.innerHTML='<button type="button" id="action"></button><div id="stick" aria-label="Drag to move"><i></i></div>';
    document.body.append(controls);
    const button=controls.querySelector('button');
    const stick=controls.querySelector('#stick');
    const knob=stick.firstChild;
    const input={dx:0,dy:0,button};
    button.onclick=action;
    window.addEventListener('keydown',event=>{
        if(!document.querySelector('dialog[open]') && event.code==='KeyE' && !event.repeat && !event.target.matches('input,textarea')) action();
    });
    function drag(event){
        if(!stick.hasPointerCapture(event.pointerId)) return;
        const rect=stick.getBoundingClientRect();
        const dx=event.clientX-rect.left-rect.width/2;
        const dy=event.clientY-rect.top-rect.height/2;
        const length=Math.hypot(dx,dy);
        input.dx=length>6?dx/length:0;
        input.dy=length>6?dy/length:0;
        const reach=Math.min(28,length);
        knob.style.transform='translate('+input.dx*reach+'px,'+input.dy*reach+'px)';
    }
    stick.onpointerdown=event=>{
        stick.setPointerCapture(event.pointerId);
        drag(event);
    };
    stick.onpointermove=drag;
    stick.onlostpointercapture=()=>{
        input.dx=input.dy=0;
        knob.style.transform='';
    };
    return input;
}
