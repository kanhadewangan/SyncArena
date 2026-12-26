import {test,expect} from 'vitest';
import {advance,createWalkers,positions} from './movement.js';
import {desks} from '../public/world.js';

function simulation(...characters){
    const room={world:'Office',walkers:[],inputs:new Map(),
        players:new Map(characters.map((p,i)=>[i,{...p,id:i}]))};
    function move(id,dx,dy,count){
        room.inputs.set(id,{dx,dy,time:0});
        for(let i=0;i<count;i++) advance(room,0);
    }
    return {room,move};
}

test('opposing players stop side by side and can walk away',()=>{
    const {room,move}=simulation({x:690,y:250},{x:790,y:250});
    move(0,1,0,0);
    move(1,-1,0,100);
    const [a,b]=positions(room).players;
    expect(b.x-a.x).toBeGreaterThanOrEqual(36);
    expect(b.x-a.x).toBeLessThan(42);
    move(1,0,1,20);
    expect(room.players.get(1).y).toBeGreaterThan(260);
});

test.each(desks)('desk %i,%i seats only one player until they move again',(x,y)=>{
    const side=x<790?1:-1;
    const {room,move}=simulation({x:x+side*50,y},{x:x+side*100,y});
    move(0,-side,0,50);
    move(1,-side,0,50);
    expect(positions(room).players[0]).toMatchObject({x,y,seated:true});
    expect(Math.abs(room.players.get(1).x-x)).toBeGreaterThanOrEqual(36);
    move(0,0,0,1);
    move(0,0,1,2);
    expect(room.players.get(0).seated).toBe(false);
});

test('bots wait for a player to clear their path',()=>{
    const {room,move}=simulation({x:365,y:465});
    room.walkers=createWalkers(room.world);
    move(0,0,0,80);
    expect(room.walkers[0].x).toBeLessThanOrEqual(329);
    move(0,0,1,50);
    expect(room.walkers[0].x).toBeGreaterThan(329);
});

import {customize,setups} from './movement.js';
import {worlds} from '../public/world.js';

test.each(worlds)('%s allows exclusive, editable workspace claims',world=>{
    const {room}=simulation({x:300,y:200},{x:400,y:200});
    room.world=world;
    room.walkers=createWalkers(world);
    const setup={name:'Studio',color:'Rose',item:'Books',spot:0};
    for(let spot=0;spot<4;spot++){
        expect(customize(room,0,{...setup,spot})).toBeNull();
        expect(room.players.get(0).seated).toBe(true);
        expect(customize(room,1,{...setup,spot})).toBeTruthy();
        expect(setups(room)).toEqual([{id:0,...setup,spot}]);
    }
    expect(customize(room,1,{...setup,color:'Bad'})).toBeTruthy();
    expect(customize(room,1,{...setup,spot:-1})).toBeTruthy();
});

test.each(worlds)('both dogs follow their walkers in %s',world=>{
    const {room}=simulation();
    room.world=world;
    room.walkers=createWalkers(world);
    for(let tick=0;tick<600;tick++){
        advance(room,tick*33);
        for(const {dog,x,y} of room.walkers.slice(0,2)){
            expect(Math.hypot(x-dog.x,y-dog.y)).toBeLessThanOrEqual(36.001);
        }
    }
    for(const bot of room.walkers) expect(bot.seconds).toBeCloseTo(20);
});
