import {direction,motionFrames,poseAt,waveDuration} from './motion.js';
import {nearbySeat} from './office.js';
import {width,height,worldSize} from './world.js';

export function paintTown(scene,world){
    const index=['Office','Cafe','Roadside','Seaside'].indexOf(world);
    const atlas=scene.textures.get('atlas').getSourceImage();
    const size=worldSize(world);
    const texture=scene.textures.createCanvas(world,size.width,size.height);
    if(world==='Office') texture.context.drawImage(scene.textures.get('office-plan').getSourceImage(),0,0);
    else texture.context.drawImage(atlas, (index%2)*793+2, Math.floor(index/2)*496+2,
        789,492,0,0,width,height);
    texture.refresh();
    const preview=document.createElement('canvas');
    preview.width=320;
    preview.height=160;
    preview.getContext('2d').drawImage(texture.getSourceImage(),0,0,320,160);
    return preview;
}

const sprite = [
    '     ######     ',
    '   ##hhhhhh##   ',
    '  #hhHhhhhhhh#  ',
    ' #hhHHhhhhhhhh# ',
    ' #hhhhhhhhhhhh# ',
    ' #hhssssssshhh# ',
    ' #hss#ssss#ssh# ',
    ' #hss#ssss#ssh# ',
    '  #sppsssspps#  ',
    '   ##ssssss##   ',
    '  #ccwwwwwwcc#  ',
    '  #cccccwcccc#  ',
    '  #sscccwccss#  ',
    '   ##cccccc##   ',
    '    #bb##bb#    ',
    '    ###  ###    '
];

export function actor(scene,{x,y,slot},label,local=false,bot=false){
    const key='walker'+slot;
    const hair=['#653735','#272943','#b94f34','#67438a','#338586'][slot%5];
    if(!scene.textures.exists(key)){
        const colors={
            '#':'#292338', h:hair,
            H:'#ffffff66',s:['#ffcc99','#c17e57','#ffe1af'][slot%3],
            p:'#ec8574',w:'#fff5dc',b:'#574458',c:'hsl('+slot*137.5+',78%,57%)'
        };
        const tex=scene.textures.createCanvas(key,16,16);
        sprite.forEach((line,j)=>[...line].forEach((pixel,i)=>{
            if(colors[pixel]){
                tex.context.fillStyle=colors[pixel];
                tex.context.fillRect(i,j,1,1);
            }
        }));
        tex.refresh();
        motionFrames(scene,key,colors,sprite);
        // Back view facing the keyboard. Mirror for the desks on the right.
        const seatedRows=[
            '    #######     ',
            '   #hhHHhhh#    ',
            '  #hhHHhhhhh#   ',
            ' #hhhhhhhhhhh#  ',
            ' #hhhhhhhhhhh#  ',
            ' #hhhhhhhhhhh#  ',
            ' #shhhhhhhhhh#  ',
            '  #shhhhhhhh#   ',
            '   ##hhhhh##    ',
            '   #c#www#cc#   ',
            '  #cccccccccc#  ',
            '  #cccccccccc#  ',
            '   #cccccccc#   ',
            '    ########    '
        ];
        for(const phase of [0,1]){
            const work=scene.textures.createCanvas(key+'-work'+phase,16,16);
            const ctx=work.context;
            for(const [i,x] of [0,12].entries()){
                const y=i===phase?6:7;
                ctx.fillStyle=colors['#'];
                ctx.fillRect(x,y,4,6);
                ctx.fillStyle=colors.s;
                ctx.fillRect(x+1,y+1,2,2);
                ctx.fillStyle=colors.c;
                ctx.fillRect(x+1,y+3,2,2);
            }
            seatedRows.forEach((line,y)=>[...line].forEach((pixel,x)=>{
                if(colors[pixel]){
                    ctx.fillStyle=colors[pixel];
                    ctx.fillRect(x,y,1,1);
                }
            }));
            work.refresh();
        }
    }
    const shadow=scene.add.ellipse(0,0,28,7,0x243439,0.32);
    if(local) shadow.setStrokeStyle(1,0xffffff);
    const body=scene.add.image(0,-16,key).setScale(2);
    const tag=scene.add.text(0,-42,label,{
        font:'bold 10px monospace', color:local?'#192437':bot?'#ffe291':'#ffffff',
        backgroundColor:local?'#fff7cc':'#202538df',padding:{x:4,y:2}
    }).setOrigin(0.5).setResolution(3);
    const arm=scene.add.rectangle(15,-15,5,15,0x292338).setOrigin(0.5,1);
    const palm=scene.add.rectangle(15,-30,7,7,0xffcc99).setStrokeStyle(1,0x292338);
    // Reveal the painted chair over the avatar's lower back at the exact map pixels.
    const backrest=scene.add.image(0,0,'Office').setOrigin(0).setVisible(false);
    const cup=scene.add.text(11,-20,'☕',{fontSize:'13px'}).setResolution(3);
    const group=scene.add.container(x,y,[shadow,body,backrest,arm,palm,cup,tag]).setDepth(y);
    group.nameTag=tag;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    let facing='forward', lastStep=-Infinity;
    group.walk=(u,v,time)=>{
        const moving=Math.hypot(u-group.x,v-group.y)>0.01;
        if(moving){
            facing=direction(u-group.x,v-group.y);
            lastStep=time;
        }
        const seated=Boolean(group.target?.seated);
        cup.visible=!!group.target?.drink;
        cup.setPosition(seated && scene.worldName==='Cafe'?(group.target.x<width/2?-24:16):12,seated?-37:-20);
        const badge=group.target?.friends===3;
        if(group.badge!==badge || group.seated!==seated || (seated && group.seatX!==group.target.x) || (seated && group.seatY!==group.target.y)){
            group.seatX=group.target?.x;
            group.seatY=group.target?.y;
            group.badge=badge;
            group.seated=seated;
            shadow.visible=!seated;
            const office=scene.worldName==='Office';
            const working=seated && office && !nearbySeat(group.target);
            backrest.visible=working;
            if(working){
                const {x,y}=group.target;
                backrest.setPosition(-x,-y).setCrop(x-18,y-34,36,36);
            }
            const activity=working?' · Typing':seated && !office?' · Sitting':'';
            tag.setText((badge?'🐾 ':'')+label+activity);
            // Put the status on the open floor toward the center of the room.
            const left=group.target?.x<width/2;
            tag.setPosition(seated && !office?(left?102:-102):0,seated?(office?14:-31):-42);
            const space=seated && !working?54:120;
            tag.setScale(office?Math.min(1,space/tag.width):1);

        }
        const walking=time-lastStep<70;
        const waving=!seated && time<group.waveUntil;
        const clock=time+slot*379;
        let frame=key;
        body.flipX=false;
        body.y=-16;
        if(seated){
            const typing=backrest.visible && !reduced.matches;
            frame=key+'-work'+(typing?poseAt('typing',clock)%2:0);
        }else if(walking && !waving){
            const phase=reduced.matches?3:poseAt('walking-'+facing,time);
            body.flipX=facing==='left';
            frame=key+'-'+(body.flipX?'right':facing)+phase;
            body.y=-18;
        }else if(!reduced.matches && !waving){
            const idle=poseAt('idle',clock);
            if(idle===2 && clock%4080<770) frame=key+'-blink';
            if(idle===1) body.y=-17;
        }
        if(body.texture.key!==frame) body.setTexture(frame);
        arm.visible=palm.visible=waving;
        if(waving){
            const elapsed=waveDuration+time-group.waveUntil;
            const phase=poseAt('waving',elapsed);
            arm.rotation=reduced.matches?0.5:[1.2,0.3,0.8,1.1][phase]+0.22*Math.sin(elapsed/55);
            palm.setPosition(15+15*Math.sin(arm.rotation),-15-15*Math.cos(arm.rotation));
        }
        if(seated){
            body.flipX=group.target.x>width/2;
            body.x=body.flipX?3:-3;
            if(scene.worldName==='Office'){
                body.flipX=false;
                body.x=0;
                body.y=backrest.visible?-48:-36;
                if(group.target.y===838) body.setTexture(key);
            }else if(scene.worldName==='Cafe'){
                body.x=body.flipX?-1:1;
                body.y=-28;
            }else body.y=-33;
            u=group.target.x;
            v=group.target.y;
        }else body.x=0;
        group.setPosition(u,v).setDepth(v);
    };
    return group;
}

