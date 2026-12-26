import {crossingView} from './crossing.js';
import {width} from './world.js';

const paints=[
    ['#b42a3c','#ec5150','#ff9580'],
    ['#c58629','#ffbf3c','#ffe38c'],
    ['#226888','#39b5ba','#99efe0'],
    ['#696891','#a297ca','#e1d8ff']
];

function vehicle(scene,car,index){
    const [shade,paint,shine]=paints[index];
    const key='street-car-'+index;
    if(!scene.textures.exists(key)){
        const texture=scene.textures.createCanvas(key,74,38);
        const c=texture.context;
        function box(x,y,w,h,color){
            c.fillStyle=color;
            c.fillRect(x,y,w,h);
        }
        const ink='#222137';
        box(4,6,66,29,'#130f2d66');
        box(9,4,56,33,'#130f2d44');
        for(const x of [12,52]){
            box(x,0,12,36,ink);
            box(x+2,1,7,34,'#424255');
        }
        box(3,6,68,24,ink);
        box(6,3,61,30,ink);
        box(5,7,64,22,shade);
        box(7,5,59,25,paint);
        box(9,5,54,2,shine);
        box(13,6,41,24,shade);
        box(16,6,35,23,ink);
        box(12,9,44,17,ink);
        box(14,11,40,13,'#447191');
        box(15,11,38,4,'#7fbbcf');
        box(20,7,25,21,ink);
        box(22,8,21,19,paint);
        box(22,8,21,2,shine);
        box(23,25,19,2,shade);
        if(index===1){
            box(28,13,10,9,ink);
            box(29,14,8,6,'#fffbe1');
        }
        for(const y of [2,30]){
            box(47,y,5,4,ink);
            box(48,y,3,2,paint);
        }
        for(const y of [8,23]){
            box(4,y,4,5,'#902339');
            box(65,y,4,5,'#fff3be');
            box(58,y,6,2,shine);
        }
        box(3,15,3,6,'#d2cfbf');
        texture.refresh();
    }
    const body=scene.add.image(0,0,key);
    const brakes=[-8,7].map(y=>scene.add.rectangle(-31,y,4,5,0xff443f));
    const sprite=scene.add.container(car.x,car.y,[body,...brakes]).setDepth(car.y+12);
    sprite.scaleX=car.dir;
    return {sprite,brakes};
}

export function street(scene,initial,signal,coins){
    const crossing=crossingView(scene,signal,coins);
    const entrance=scene.add.text(360,84,'RESTAURANT',{
        font:'bold 10px monospace',color:'#ffe5a2',backgroundColor:'#792720',padding:{x:6,y:3}
    }).setOrigin(0.5).setResolution(3).setDepth(3);
    const arrow=scene.add.text(360,123,'▲',{font:'bold 14px monospace',color:'#ffeb9c',stroke:'#792720',strokeThickness:3})
        .setOrigin(0.5).setResolution(3).setDepth(4);
    const cars=initial.map((car,i)=>vehicle(scene,car,i));
    let targets=initial;
    const random=(lo,hi)=>lo+Math.random()*(hi-lo);
    const blossoms=scene.add.graphics().setDepth(480);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    function reset(p){
        // Lift off at tree crowns or enter from the upwind edge.
        const tree=Math.random()<0.7;
        p.x=tree?Phaser.Utils.Array.GetRandom([79,222,490,646])+random(-55,55):-8;
        p.y=tree?random(325,387):random(100,360);
        p.lift=tree?random(35,95):0;
        p.phase=random(0,6.28);
        p.speed=random(0.55,1.4);
        p.size=random(1.6,3.6);
        p.age=0;
        return p;
    }
    const petals=Array.from({length:reduced?18:108},()=>{
        const p=reset({});
        p.x=random(0,width);
        p.y=random(100,380);
        p.lift=0;
        return p;
    });
    return {
        sync(next,state){targets=next;crossing.sync(state);},
        ticket:crossing.ticket,
        update(time,delta,blend){
            crossing.update(time);
            arrow.y=122+3*Math.sin(time/280);
            cars.forEach(({sprite,brakes},i)=>{
                const target=targets[i];
                const dx=target.x-sprite.x;
                sprite.x=Math.abs(dx)>width/2?target.x:sprite.x+dx*blend;
                for(const light of brakes) light.visible=target.braking;
            });
            const t=time/1000, dt=Math.min(delta,60)/1000*(reduced?0.3:1);
            const gust=0.5+0.5*Math.sin(t*1.4+Math.sin(t*0.7));
            blossoms.clear();
            for(const p of petals){
                p.age+=dt;
                const sway=t*2.6+p.phase+p.x/65;
                p.x+=dt*(32+gust*68+12*Math.sin(sway))*p.speed;
                p.y+=dt*(10+14*Math.cos(sway)-p.lift-18*gust);
                p.lift*=Math.exp(-dt*0.48);
                if(p.x>width+8 || p.y<22 || p.y>442) reset(p);
                const w=p.size*(0.3+Math.abs(Math.sin(sway)));
                const alpha=Math.min(1,p.age*3)*0.9;
                blossoms.fillStyle(0xd45b89,alpha);
                blossoms.fillTriangle(p.x-w,p.y,p.x+w,p.y-1,p.x,p.y+p.size);
                blossoms.fillStyle(p.phase>3?0xffcee0:0xffeff4,alpha);
                blossoms.fillTriangle(p.x-w,p.y,p.x+w,p.y-2,p.x,p.y+p.size-1);
            }
        },
        destroy(){
            cars.forEach(({sprite})=>sprite.destroy());
            arrow.destroy();
            entrance.destroy();
            crossing.destroy();
            blossoms.destroy();
        }
    };
}
