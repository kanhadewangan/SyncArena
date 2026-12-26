import {crossing,officer,roadFine} from './world.js';

function signalPost(scene,x,y){
    const housing=scene.add.graphics();
    housing.fillStyle(0x191929).fillRect(-5,-4,10,4).fillRect(-2,-20,4,18);
    housing.fillStyle(0x8893a3).fillRect(-1,-20,1,16);
    housing.fillStyle(0x171928).fillRoundedRect(-8,-53,16,39,3);
    housing.lineStyle(1,0xf8ba56).strokeRoundedRect(-8,-53,16,39,3);
    const lamps=['red','yellow','green'].map((name,i)=>{
        const color=[0xff4b49,0xffcf48,0x53f697][i];
        const bulb=scene.add.circle(0,-45+12*i,4.5,color);
        const glow=scene.add.circle(0,-45+12*i,7,color,0.22);
        return {name,bulb,glow};
    });
    const display=scene.add.text(0,-64,'',{
        font:'bold 10px monospace',padding:{x:4,y:2},backgroundColor:'#15182a'
    }).setOrigin(0.5).setResolution(3);
    const post=scene.add.container(x,y,[housing,...lamps.flatMap(l=>[l.glow,l.bulb]),display]).setDepth(y-1);
    return {
        set(signal){
            for(const {name,bulb,glow} of lamps){
                glow.visible=signal.light===name;
                bulb.alpha=glow.visible?1:0.2;
            }
            display.setText(signal.walk?'WALK':signal.finish?'CLEAR':'WAIT');
            display.setColor(signal.walk?'#7effb0':signal.finish?'#ffda78':'#ff897e');
        },
        destroy(){post.destroy();}
    };
}

function police(scene){
    const ink=0x161a35,blue=0x38579d,gold=0xffcf57,skin=0xf4b58c;
    const art=scene.add.graphics();
    const box=(x,y,w,h,color)=>art.fillStyle(color).fillRect(x,y,w,h);
    art.fillStyle(ink,0.32).fillEllipse(0,0,30,7);
    box(-10,-17,20,14,ink);
    box(-8,-16,16,10,blue);
    box(-2,-16,4,7,ink);
    box(4,-15,3,4,gold);
    box(-2,-6,4,2,gold);
    for(const x of [-10,3]){
        box(x,-4,7,5,ink);
        box(x+1,-4,5,2,blue);
    }
    box(-13,-16,5,9,ink);
    box(-12,-15,4,5,blue);
    box(-12,-10,4,4,skin);
    box(-12,-31,24,15,ink);
    box(-10,-29,20,11,skin);
    box(-8,-26,16,2,ink);
    box(-8,-25,6,4,ink);
    box(2,-25,6,4,ink);
    box(-3,-20,6,2,0x713d43);
    box(-14,-36,28,7,ink);
    box(-10,-39,20,11,ink);
    box(-12,-35,24,4,blue);
    box(-8,-37,16,4,blue);
    box(-11,-31,22,1,gold);
    box(-3,-36,6,4,gold);
    box(-2,-32,4,1,gold);
    const baton=scene.add.graphics();
    baton.fillStyle(ink).fillRect(-3,-20,6,22);
    baton.fillStyle(0xff5748).fillRect(-2,-19,4,11);
    baton.fillStyle(0xffefc7).fillRect(-2,-15,4,3);
    baton.fillStyle(skin).fillRect(-3,-6,6,6);
    baton.setPosition(11,-11);
    const tag=scene.add.text(0,-51,officer.name,{
        font:'bold 10px monospace',color:'#ffe39a',backgroundColor:'#161a35',padding:{x:4,y:2}
    }).setResolution(3).setOrigin(0.5);
    const group=scene.add.container(officer.x,officer.y,[art,baton,tag]).setDepth(officer.y);
    return {group,baton,tag};
}

export function crossingView(scene,initial,coins){
    const posts=[signalPost(scene,crossing.left-19,crossing.top-4),
        signalPost(scene,crossing.right+21,crossing.bottom+19)];
    const {group,baton,tag}=police(scene);
    const hud=document.createElement('aside');
    hud.id='road-status';
    hud.innerHTML='<strong></strong><b></b><div role="status"></div>';
    document.body.append(hud);
    const [instruction,wallet,message]=hud.children;
    wallet.textContent=coins+' coins';
    message.textContent='Cross on the stripes during WALK. Fine · '+roadFine+' coins.';
    let signal,timeout;
    function sync(next){
        if(signal?.light===next.light && signal.seconds===next.seconds &&
            signal.walk===next.walk && signal.finish===next.finish) return;
        signal=next;
        posts.forEach(post=>post.set(signal));
        const word=signal.walk?'WALK':signal.finish?'FINISH CROSSING':'WAIT';
        instruction.textContent=word+' · '+signal.seconds+'s';
        instruction.style.color=signal.walk?'#82fabc':signal.finish?'#ffdd78':'#ff9087';
    }
    sync(initial);
    return {
        sync,
        update(time){
            baton.rotation=hud.classList.contains('ticket')?0.25+0.3*Math.sin(time/85):
                signal.walk?1.45:0.5+Math.sin(time/420)*0.08;
        },
        ticket({reason,amount,coins}){
            clearTimeout(timeout);
            hud.classList.add('ticket');
            tag.setText('Ticket!');
            wallet.textContent=coins+' coins';
            const notice=officer.name+' · '+reason+' · '+(amount?'-'+amount+' coins':'Warning');
            message.textContent=notice;
            scene.addSystemMessage(notice,'info');
            timeout=setTimeout(()=>{
                tag.setText(officer.name);
                hud.classList.remove('ticket');
                message.textContent='Cross on the stripes during WALK. Fine · '+roadFine+' coins.';
            },3800);
        },
        destroy(){
            clearTimeout(timeout);
            posts.forEach(post=>post.destroy());
            group.destroy();
            hud.remove();
        }
    };
}
