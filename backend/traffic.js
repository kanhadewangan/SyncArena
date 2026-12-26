import {width,crossing,roadFine} from '../public/world.js';

const margin=70;
const loop=width+2*margin;

export function traffic(){
    return [110,540,665,235].map((x,i)=>({
        x,y:i<2?191:248,dir:i<2?1:-1,speed:90,braking:false
    }));
}

export function clearOfCars(cars,x,y){
    return !cars?.some(car=>Math.abs(x-car.x)<50 && Math.abs(y-10-car.y)<29);
}

export function drive(cars,pedestrians,dt,signal){
    for(const car of cars){
        let gap=Infinity;
        if(signal && signal.light!=='green'){
            const line=car.dir===1?crossing.left-44:crossing.right+44;
            const distance=(line-car.x)*car.dir;
            if(distance>=0) gap=distance;
        }
        for(const other of cars){
            if(car===other || car.dir!==other.dir) continue;
            gap=Math.min(gap,((other.x-car.x)*car.dir+loop)%loop-85);
        }
        for(const p of pedestrians){
            if(Math.abs(p.y-10-car.y)>=34) continue;
            const ahead=(p.x-car.x)*car.dir;
            if(ahead>0) gap=Math.min(gap,ahead-62);
        }
        const cruise=car.dir===1?103:92;
        const limit=Math.sqrt(2*170*Math.max(0,gap));
        car.speed=Math.min(cruise,car.speed+90*dt,limit);
        car.braking=limit<cruise;
        car.x+=car.dir*Math.min(car.speed*dt,Math.max(0,gap));
        if(car.x>width+margin) car.x-=loop;
        if(car.x< -margin) car.x+=loop;
    }
}

// Stop vehicles before the stripes, then allow those already crossing to clear.
const phases=[
    {light:'green',duration:7},
    {light:'yellow',duration:2},
    {light:'red',duration:1},
    {light:'red',duration:6,walk:true},
    {light:'red',duration:2,finish:true}
];

export function createSignal(){
    return {index:0,remaining:phases[0].duration};
}

export function signalState(signal){
    const {light,walk,finish}=phases[signal.index];
    // WAIT spans green, yellow and the all-red clearance interval.
    const remaining=phases.slice(signal.index+1,3).reduce((s,p)=>s+p.duration,signal.remaining);
    return {light,walk:!!walk,finish:!!finish,seconds:Math.ceil(remaining)};
}

export function updateSignal(signal,cars,dt){
    signal.remaining-=dt;
    if(signal.remaining>1e-8) return;
    const next=(signal.index+1)%phases.length;
    if(phases[next].walk && cars.some(c=>c.x>crossing.left-37 && c.x<crossing.right+37)){
        signal.remaining=0.25;
        return;
    }
    signal.index=next;
    signal.remaining=phases[next].duration;
}

function inRoad(y){
    return y>=crossing.top && y<=crossing.bottom;
}

export function mayWalk(bot,y,signal){
    // Wait far enough behind the curb to keep both traffic lanes clear.
    const waitingZone=v=>v>crossing.top-11 && v<crossing.bottom+13;
    return signal.walk || waitingZone(bot.y) || !waitingZone(y);
}

// A legal entry gets the full clearance period. A single visit to the road
// can generate only one ticket, even when a player stops moving.
export function enforceCrossing(player,signal){
    if(!inRoad(player.y)){
        delete player.crossing;
        return;
    }
    if(player.crossing==='fined') return;
    let reason;
    if(player.x<crossing.left || player.x>crossing.right) reason='Outside the crosswalk';
    else if(!signal.walk && !player.crossing) reason='Crossed on WAIT';
    else if(!signal.walk && !signal.finish) reason='Stayed on the road';
    if(!reason){
        player.crossing='walking';
        return;
    }
    player.crossing='fined';
    const amount=Math.min(player.coins,roadFine);
    player.coins-=amount;
    return {reason,amount,coins:player.coins};
}
