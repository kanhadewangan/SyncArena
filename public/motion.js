import {timings} from './timings.js';

export const waveDuration=timings.waving.reduce((a,b)=>a+b);

export function poseAt(state,elapsed){
    const frames=timings[state];
    let t=elapsed%frames.reduce((a,b)=>a+b);
    for(let i=0;i<frames.length;i++){
        t-=frames[i];
        if(t<0) return i;
    }
    return 0;
}

export function direction(dx,dy){
    if(Math.abs(dx)>Math.abs(dy)) return dx<0?'left':'right';
    return dy<0?'away':'forward';
}

const rear=[
    '     ######     ',
    '   ##hhhhhh##   ',
    '  #hhhHhhhhhh#  ',
    ' #hhHHhhhhhhhh# ',
    ' #hhhhhhhhhhhh# ',
    ' #hhhhhhhhhhhh# ',
    ' #hhhhhhhhhhhh# ',
    ' #shhhhhhhhhhs# ',
    '  #shhhhhhhhs#  ',
    '   ##hhhhhh##   '
];

const side=[
    '     ######     ',
    '   ##hhhhhh##   ',
    '  #hhhHhhhhhh#  ',
    '  #hhHHhhhhhh#  ',
    ' #hhhhhhhhhhhh# ',
    ' #hhhhhhhhsss#  ',
    ' #hhhhhhs#ss#s# ',
    ' #hhhhhss#ss#s# ',
    '  #hhhhssppss#  ',
    '   ##hhsssss#   '
];

// Build each shared palette once. Feet use the same baseline for every view.
export function motionFrames(scene,key,colors,front){
    for(const view of ['forward','away','right']){
        for(let pose=0;pose<4;pose++){
            const tex=scene.textures.createCanvas(key+'-'+view+pose,18,18);
            const ctx=tex.context;
            function box(x,y,w,h,code){
                ctx.fillStyle=colors[code];
                ctx.fillRect(x,y,w,h);
            }
            const stride=[-1,0,1,0][pose];
            const profile=view==='right';
            const rise=pose===1?1:0;
            const head=profile?side:view==='away'?rear:front;
            for(let y=0;y<10;y++){
                [...head[y]].forEach((code,x)=>{
                    if(colors[code]) box(x+1,y+2-rise,1,1,code);
                });
            }
            const torso=profile?5:4;
            box(torso,12-rise,18-2*torso,4+rise,'#');
            box(torso+1,12-rise,16-2*torso,3+rise,'c');
            box(torso+2,12-rise,14-2*torso,1,'w');
            for(const sign of [-1,1]){
                const forward=sign*stride;
                const footX=profile?7+forward*3:sign<0?5:9;
                const footY=!profile && forward===1?15:16;
                box(footX,footY,4,2,'#');
                box(footX+1,footY,2,1,'b');
                if(!profile || sign===1){
                    const x=profile?7-forward*3:sign<0?2:12;
                    const y=profile?12-rise:12+Math.min(0,forward);
                    box(x,y,4,4,'#');
                    box(x+1,y,2,2,'c');
                    box(x+1,y+2,2,1,'s');
                }
            }
            tex.refresh();
        }
    }
    const blink=scene.textures.createCanvas(key+'-blink',16,16);
    blink.context.drawImage(scene.textures.get(key).getSourceImage(),0,0);
    for(const x of [5,10]){
        blink.context.fillStyle=colors.s;
        blink.context.fillRect(x,6,1,2);
        blink.context.fillStyle=colors['#'];
        blink.context.fillRect(x-1,7,2,1);
    }
    blink.refresh();
}
