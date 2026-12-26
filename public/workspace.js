import {sites,accents,accessories,worldSize} from './world.js';

const locations=['Top left','Top right','Bottom left','Bottom right'];

// Preview and shared map use the same pixel coordinates and artwork.
function decorate(ctx,world,{spot,color,item,name}){
    const [x,y]=sites[world].points[spot];
    const side=x<worldSize(world).width/2?1:-1;
    const tint=accents[color], dark='#222339', paper='#ffefd5';
    ctx.save();
    ctx.translate(x,y);
    function box(x,y,w,h,fill){
        ctx.fillStyle=fill;
        ctx.fillRect(x,y,w,h);
    }
    if(world==='Office'){
        const screenY=spot<8?-98:-80;
        box(-21,screenY,45,19,'#162435');
        box(-18,screenY+4,21,2,tint);
        box(-18,screenY+9,34,2,tint);
        box(-18,screenY+14,13,2,tint);
        box(-20,8,40,3,tint);
    }else if(world==='Cafe'){
        // Place the accessory on a small mat beside the flowers.
        box(-side*44-11,-53,22,12,dark);
        box(-side*44-10,-52,20,10,tint);
    }else{
        const beach=world==='Seaside';
        box(-42,-46,84,54,dark);
        box(-40,-44,80,50,beach?tint:'#995331');
        if(beach){
            for(let i=-34;i<40;i+=12) box(i,-44,3,50,paper);
        }else{
            box(-40,-40,80,14,'#ecb67c');
            for(let i=-40;i<40;i+=10) box(i,-52,10,12,i%20?tint:paper);
        }
        box(-17,-12,34,17,dark);
        box(-15,-11,30,13,tint);
    }
    const offset=world==='Office'?38:world==='Cafe'?-side*44:side*29;
    ctx.save();
    ctx.translate(offset,world==='Office'?(spot<8?-53:-40):world==='Cafe'?-46:-32);
    box(-9,0,18,3,'#39243877');
    if(item==='Plant'){
        box(-6,-7,12,9,dark);box(-5,-6,10,7,tint);
        box(-2,-19,5,12,'#21604f');box(-9,-15,8,6,'#41975e');
        box(2,-17,7,7,'#69bc59');box(-7,-15,5,2,'#baf17d');
    }else if(item==='Coffee'){
        box(4,-10,6,8,dark);box(5,-8,3,4,paper);
        box(-7,-12,14,13,dark);box(-6,-11,12,11,tint);
        box(-5,-10,10,3,'#713938');box(-3,-18,2,4,paper);box(1,-20,2,5,paper);
    }else if(item==='Books'){
        for(let i=0;i<3;i++){
            const left=i===1?-7:-9, top=-5*i-5;
            box(left-1,top-1,19,7,dark);
            box(left,top,17,5,[tint,'#4859a0','#c94b46'][i]);
            box(left+3,top+1,14,3,paper);
            box(left+1,top+1,1,2,'#ffce76');
        }
    }else{
        box(-2,-17,4,17,dark);box(-7,-2,14,4,dark);
        box(-5,-20,10,5,tint);box(-8,-16,16,6,tint);box(-6,-10,12,2,'#fff3a9');
    }
    ctx.restore();
    ctx.font='bold 9px monospace';
    const text=name||'Workspace';
    const w=Math.ceil(ctx.measureText(text).width)+10;
    const tx=side*(world==='Office'?0:27);
    const ty=world==='Office'?(spot<8?-123:-106):-81;
    box(tx-w/2,ty,w,14,dark);
    box(tx-w/2,ty+13,w,2,tint);
    ctx.textAlign='center';
    ctx.fillStyle=paper;
    ctx.fillText(text,tx,ty+10);
    ctx.restore();
}

export function workspacePanel(scene,socket){
    const trigger=document.createElement('button');
    trigger.id='workspace-toggle';
    trigger.textContent='My Workspace';
    trigger.hidden=true;
    const panel=document.createElement('dialog');
    panel.id='workspace';
    panel.setAttribute('aria-labelledby','workspace-title');
    panel.innerHTML=`
        <header><h2 id="workspace-title">My Workspace</h2><button type="button" aria-label="Close">×</button></header>
        <canvas width="224" height="154" aria-label="Workspace preview"></canvas>
        <form>
          <label>Workspace name<input name="title" maxlength="16" placeholder="My corner" autocomplete="off"></label>
          <label>Location<select name="spot"></select></label>
          <fieldset><legend>Accent color</legend>
            ${Object.entries(accents).map(([key,value])=>`<label title="${key}"><input type="radio" name="color" value="${key}" aria-label="${key}"><span style="background:${value}"></span></label>`).join('')}
          </fieldset>
          <fieldset><legend>Accessory</legend>
            ${accessories.map(key=>`<label><input type="radio" name="item" value="${key}"><span>${key}</span></label>`).join('')}
          </fieldset>
          <p role="status"></p>
          <footer><button type="button" id="release">Release</button><button id="apply">Save & sit</button></footer>
        </form>`;
    document.body.append(trigger,panel);
    const form=panel.querySelector('form');
    const fields=form.elements;
    const status=panel.querySelector('p');
    const preview=panel.querySelector('canvas').getContext('2d');
    const {width,height}=worldSize('Office');
    const layer=scene.textures.createCanvas('workspaces',width,height);
    const overlay=scene.add.image(0,0,'workspaces').setOrigin(0).setDepth(1);
    let world,entries=[],busy=false;
    const mine=()=>entries.find(e=>e.id===socket.id);
    const storageKey=()=>'syncarena.setup.'+world;
    const read=()=>({name:fields.title.value.trim(),spot:Number(fields.spot.value),
        color:fields.color.value,item:fields.namedItem('item').value});
    function previewSetup(){
        const draft=read();
        const [x,y]=sites[world].points[draft.spot];
        const left=Math.max(0,Math.min(worldSize(world).width-224,x-112));
        preview.save();
        preview.clearRect(0,0,224,154);
        preview.translate(-left,(world==='Office'?136:103)-y);
        preview.drawImage(scene.textures.get(world).getSourceImage(),0,0);
        decorate(preview,world,draft);
        preview.restore();
    }
    function refresh(){
        const current=mine();
        const previous=fields.spot.value;
        fields.spot.replaceChildren();
        for(const [index,title] of (sites[world].names||locations).entries()){
            const owner=entries.find(e=>e.spot===index);
            const occupied=owner && owner.id!==socket.id;
            const opt=new Option(sites[world].type+' · '+title+(occupied?' (taken)':owner?' (yours)':''),index);
            opt.disabled=!!occupied;
            fields.spot.add(opt);
        }
        const options=[...fields.spot.options];
        const free=options.find(o=>!o.disabled);
        fields.spot.value=options.find(o=>!o.disabled && o.value===previous)?.value ?? free?.value ?? '0';
        fields.release.hidden=!current;
        fields.apply.disabled=!free || busy;
        fields.release.disabled=busy;
        status.textContent=free?'Your spot stays yours until you release it or leave the room.':'All spots are taken.';
        previewSetup();
    }
    function sync(data){
        entries=data;
        layer.context.clearRect(0,0,width,height);
        for(const entry of entries) decorate(layer.context,world,entry);
        layer.refresh();
        if(panel.open) refresh();
    }
    trigger.onclick=()=>{
        let saved;
        try{ saved=JSON.parse(localStorage.getItem(storageKey())); }catch{}
        const setup=mine()||saved||{};
        fields.title.value=String(setup.name||'').slice(0,16);
        fields.color.value=Object.hasOwn(accents,setup.color)?setup.color:'Mint';
        fields.namedItem('item').value=accessories.includes(setup.item)?setup.item:'Plant';
        fields.spot.replaceChildren();
        refresh();
        if(fields.spot.options[setup.spot]?.disabled===false) fields.spot.value=setup.spot;
        previewSetup();
        panel.showModal();
    };
    panel.querySelector('header button').onclick=()=>panel.close();
    form.oninput=previewSetup;
    function send(draft){
        if(busy) return;
        busy=true;
        fields.apply.disabled=fields.release.disabled=true;
        socket.timeout(4000).emit('workspace',draft,(timeout,error)=>{
            busy=false;
            refresh();
            if(timeout || error){
                status.textContent=error||'Connection interrupted. Try again.';
                return;
            }
            if(draft){
                try{ localStorage.setItem(storageKey(),JSON.stringify(draft)); }catch{}
            }
            panel.close();
        });
    }
    form.onsubmit=e=>{e.preventDefault();send(read());};
    fields.release.onclick=()=>send(null);
    socket.on('workspaces',sync);
    return {
        join(name,data){world=name;sync(data);trigger.hidden=false;},
        close(){panel.close();trigger.hidden=true;sync([]);},
        setVisible(visible){
            if(!visible) panel.close();
            trigger.hidden=!visible;
            overlay.visible=visible;
        },
        get open(){return panel.open;}
    };
}
