import {routeTo} from './office-route.js';
import {nearbySeat} from '../public/office.js';
import {bots,botRoute,sites,accents,accessories,patrol,walkable,restaurantDoor} from '../public/world.js';

import {clearOfCars,drive,signalState,updateSignal,mayWalk,enforceCrossing} from './traffic.js';

export const tickMs=1000/30;

export function createWalkers(world){
    return bots.map(bot=>{
        const route=botRoute(bot,world);
        const dog=bot.dog?{pet:true,...patrol(route,-1.5)}:undefined;
        return {route,seconds:0,...patrol(route,0),dog};
    });
}

export function pedestrians(walkers){
    return walkers.flatMap(bot=>bot.dog?[bot,bot.dog]:[bot]);
}

function changeArea(player,area,entering){
    const arrival=entering?[[360,373],[313,355],[407,355],[360,325]]:
        [[373,151],[416,150],[458,150],[284,150],[536,150]];
    const free=arrival.find(([x,y])=>available(player,x,y,area.actors,area.world));
    if(!free) return;
    [player.x,player.y]=free;
    player.inside=entering;
    player.leaving=false;
    player.seated=false;
    area.actors.push(player);
}

function available(actor,x,y,actors,world){
    return walkable(x,y,world) && actors.every(other=>other===actor ||
        other===actor.dog || other.dog===actor ||
        Math.abs(other.x-x)>=(actor.pet||other.pet?26:36) ||
        Math.abs(other.y-y)>=(actor.pet||other.pet?25:38));
}

// Only directions come from clients. One room tick resolves all competing moves.
export function advance(room,now,onTicket){
    if(room.signal) updateSignal(room.signal,room.cars,tickMs/1000);
    const signal=room.signal && signalState(room.signal);
    const {players,inputs}=room;
    const outside={world:room.world,walkers:room.walkers,cars:room.cars,signal,actors:pedestrians(room.walkers)};
    const dining=room.dining && {world:'Restaurant',walkers:room.dining,actors:pedestrians(room.dining)};
    const location=player=>player.inside?dining:outside;
    for(const p of players.values()) location(p).actors.push(p);
    for(const player of players.values()){
        const route=room.routes?.get(player.id);
        let input=inputs.get(player.id);
        if(route){
            const next=route.path[0];
            if(!next){
                room.routes.delete(player.id);
                continue;
            }
            input={dx:next[0]-player.x,dy:next[1]-player.y,time:now};
        }
        if(!input || now-input.time>400) continue;
        const {dx,dy}=input;
        const length=Math.hypot(dx,dy);
        if(!length){
            player.released=true;
            if(route) route.path.shift();
            continue;
        }
        if(player.seated){
            if(!player.released) continue;
            player.seated=false;
            player.leaving=true;
        }
        const {actors,world,cars}=location(player);
        const canMove=(x,y)=>clearOfCars(cars,x,y) && available(player,x,y,actors,world);
        const speed=world==='Office'?175:110;
        const step=Math.min(route?1:Infinity,speed*tickMs/1000/length);
        const prevX=player.x, prevY=player.y;
        let x=player.x+dx*step;
        const y=player.y+dy*step;
        if(world==='Roadside' && (x<30 || x>690)) x=x<30?690:30;
        if(canMove(x,player.y)) player.x=x;
        if(canMove(player.x,y)) player.y=y;
        if(route){
            if(Math.hypot(player.x-route.path[0][0],player.y-route.path[0][1])<0.01) route.path.shift();
            if(player.x===prevX && player.y===prevY){
                if(!route.blockedAt) route.blockedAt=now;
                if(now-route.blockedAt>500){
                    const path=routeTo(player,route.name,actors);
                    if(path) room.routes.set(player.id,{name:route.name,path});
                    else room.routes.delete(player.id);
                }
            }else route.blockedAt=null;
            continue;
        }
        if(dining && Math.abs(player.x-restaurantDoor.x)<=restaurantDoor.halfWidth){
            const entering=!player.inside && dy<0 && player.y<=restaurantDoor.entry;
            const exiting=player.inside && dy>0 && player.y>=restaurantDoor.exit;
            if(entering || exiting){
                const oldArea=location(player);
                changeArea(player,entering?dining:outside,entering);
                if(location(player)!==oldArea){
                    actors.splice(actors.indexOf(player),1);
                    inputs.delete(player.id);
                    continue;
                }
            }
        }
        const desk=sites[world].points.find(([u,v],i)=>{
            if(Math.hypot(player.x-u,player.y-v)>=24) return false;
            if(world==='Restaurant' || player.setup?.spot===i) return true;
            return (world==='Office' || world==='Cafe') && !actors.some(p=>p.setup?.spot===i);
        });
        if(!desk) player.leaving=false;
        else if(!player.leaving && available(player,...desk,actors,world)){
            [player.x,player.y]=desk;
            player.seated=true;
            player.released=false;
        }
    }
    if(signal){
        for(const player of players.values()){
            if(player.inside) continue;
            const ticket=enforceCrossing(player,signal);
            if(ticket) onTicket?.(player.id,ticket);
        }
    }
    advanceWalkers(outside,now);
    if(dining) advanceWalkers(dining,now);
    if(room.cars) drive(room.cars,outside.actors,tickMs/1000,signal);
}

function advanceWalkers({actors,walkers,world,cars,signal},now){
    const canMove=(actor,x,y)=>clearOfCars(cars,x,y) && available(actor,x,y,actors,world);
    for(const bot of walkers){
        if(bot.pauseUntil>now) continue;
        const seconds=bot.seconds+tickMs/1000;
        const {x,y}=patrol(bot.route,seconds);
        if(signal && !mayWalk(bot,y,signal)) continue;
        if(!canMove(bot,x,y)) continue;
        if(bot.dog){
            const next=patrol(bot.route,seconds-1.5);
            if(!canMove(bot.dog,next.x,next.y)) continue;
            Object.assign(bot.dog,next);
        }
        Object.assign(bot,{seconds,x,y});
    }

}

export function positions(room){
    return {
        players:Array.from(room.players.values(),({id,x,y,seated,drink,friends,inside})=>({id,x,y,seated,drink,friends,inside})),
        cars:room.cars,
        signal:room.signal && signalState(room.signal),
        dining:room.dining?.map(({x,y,dog})=>({x,y,dog})),
        bots:room.walkers.map(({x,y,dog})=>({x,y,dog}))
    };
}

export function sitTogether(room,player){
    if(room.world!=='Office' || player.seated) return false;
    const seat=nearbySeat(player);
    if(!seat || !available(player,...seat,[...room.players.values(),...pedestrians(room.walkers)],room.world)) return false;
    [player.x,player.y]=seat;
    Object.assign(player,{seated:true,released:true,leaving:false});
    room.inputs.delete(player.id);
    return true;
}

export function customize(room,id,setup){
    const player=room.players.get(id);
    const {spot,color,item,name}=setup??{};
    if(!player || !Number.isInteger(spot) || !sites[room.world].points[spot] ||
        typeof color!=='string' || !Object.hasOwn(accents,color) ||
        !accessories.includes(item) || typeof name!=='string' || name.trim().length>16)
        return 'Check your setup and try again.';
    for(const other of room.players.values()){
        if(other!==player && other.setup?.spot===spot) return 'Someone already claimed this spot.';
    }
    const [x,y]=sites[room.world].points[spot];
    if(!available(player,x,y,[...room.players.values(),...pedestrians(room.walkers)].filter(p=>!p.inside),room.world))
        return 'Someone is here. Choose another spot or wait for them to move.';
    player.setup={spot,color,item,name:name.trim() || 'Workspace'};
    Object.assign(player,{x,y,seated:true,leaving:false,released:true});
    room.inputs.delete(id);
    return null;
}

export function setups(room){
    return [...room.players.values()].filter(p=>p.setup).map(p=>({id:p.id,...p.setup}));
}
