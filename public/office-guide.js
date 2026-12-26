import {officeAreas,officeArea,inConversation,officeSize} from './office.js';

export function officeGuide(scene){
    const scope=document.querySelector('#chat-scope');
    scope.hidden=false;
    const trigger=document.createElement('button');
    trigger.id='floor-plan';
    trigger.title='Open floor map (M)';
    trigger.innerHTML='<span></span> <kbd>M</kbd>';
    const dialog=document.createElement('dialog');
    dialog.id='office-map';
    dialog.setAttribute('aria-labelledby','map-title');
    dialog.innerHTML=`
        <header><h2 id="map-title">Office floor map</h2><button aria-label="Close map">×</button></header>
        <div class="floor"><img src="/public/office.png" alt="Office floor plan"></div>
        <footer><span>Choose a room to walk there. Move manually to stop.</span>
        <span class="key">● You</span><span>● Teammates</span></footer>`;
    document.body.append(trigger,dialog);
    const floor=dialog.querySelector('.floor');
    const pins=new Map();
    const place=(el,x,y)=>{
        el.style.left=(100*x/officeSize.width)+'%';
        el.style.top=(100*y/officeSize.height)+'%';
    };
    for(const {name,label} of officeAreas){
        const button=document.createElement('button');
        button.textContent=name;
        place(button,...label);
        button.onclick=()=>{
            scene.socket.timeout(4000).emit('walkTo',name,(timeout,error)=>{
                if(error || timeout){
                    dialog.querySelector('footer span').textContent=error||'Try again once connected.';
                    return;
                }
                dialog.close();
            });
        };
        floor.append(button);
    }
    const update=()=>{
        const me=scene.myPlayer.target;
        const area=officeArea(me);
        const peers=[...scene.players.values()];
        const count=peers.filter(p=>inConversation(me,p.target)).length;
        const caption=area+' · Map';
        if(trigger.firstChild.textContent!==caption) trigger.firstChild.textContent=caption;
        const audience=area+' · '+count+' nearby';
        if(scope.options[1].text!==audience) scope.options[1].text=audience;
        if(!dialog.open) return;
        const people=[scene.myPlayer,...peers];
        for(const [player,pin] of pins){
            if(!people.includes(player)){
                pin.remove();
                pins.delete(player);
            }
        }
        for(const player of people){
            if(!pins.has(player)){
                const pin=document.createElement('i');
                pin.title=player===scene.myPlayer?'You':player.displayName;
                if(player===scene.myPlayer) pin.className='you';
                pins.set(player,pin);
                floor.append(pin);
            }
            place(pins.get(player),player.x,player.y);
        }
    };
    function toggle(){
        if(dialog.open) return dialog.close();
        dialog.querySelector('footer span').textContent='Choose a room to walk there. Move manually to stop.';
        if(document.querySelector('dialog[open]')) return;
        dialog.showModal();
        update();
    }
    function shortcut(e){
        if(e.code==='KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey &&
            !e.target.matches('input,textarea,select')) toggle();
    }
    trigger.onclick=toggle;
    dialog.querySelector('header button').onclick=toggle;
    window.addEventListener('keydown',shortcut);
    update();
    return {
        update,
        destroy(){
            scope.value='everyone';
            scope.hidden=true;
            trigger.remove();
            dialog.remove();
            window.removeEventListener('keydown',shortcut);
        }
    };
}
