import {test,expect} from 'vitest';
import {desks,walkable,spawn} from '../public/world.js';
import {advance,createWalkers,customize,sitTogether,pedestrians} from './movement.js';
import {routeTo} from './office-route.js';
import {destinations,officeArea,commonSeats,inConversation} from '../public/office.js';

function office(){
    const player={id:1,...spawn([],'Office')};
    const room={world:'Office',walkers:createWalkers('Office'),players:new Map([[1,player]]),
        inputs:new Map(),routes:new Map()};
    return {player,room};
}

test.each(Object.keys(destinations))('walk to %s from reception through doors',name=>{
    const {player,room}=office();
    const path=routeTo(player,name);
    expect(path).not.toBeNull();
    room.routes.set(1,{name,path});
    for(let i=0;i<600 && room.routes.has(1);i++){
        advance(room,i*33);
        expect(walkable(player.x,player.y,'Office')).toBe(true);
    }
    expect(officeArea(player)).toBe(name);
    expect(room.routes.size).toBe(0);
});

test('every workstation can be reserved, reached and vacated',()=>{
    const {room,player}=office();
    for(const [spot,[x,y]] of desks.entries()){
        expect(customize(room,1,{spot,color:'Sky',name:'My desk',item:'Coffee'})).toBeNull();
        expect([player.x,player.y]).toEqual([x,y]);
        expect(routeTo(player,'Reception')).not.toBeNull();
    }
});

test('meeting chairs and lounge seats are accessible',()=>{
    const {room,player}=office();
    for(const [x,y] of commonSeats){
        Object.assign(player,{x,y:y+5,seated:false});
        expect(sitTogether(room,player)).toBe(true);
        expect(player).toMatchObject({x,y,seated:true});
    }
});

test('local chat follows walls, enclosed areas and nearby desks',()=>{
    expect(inConversation({x:341,y:306},{x:90,y:303})).toBe(true);
    expect(inConversation({x:340,y:308},{x:343,y:390})).toBe(false);
    expect(inConversation({x:536,y:412},{x:683,y:412})).toBe(true);
    expect(inConversation({x:536,y:412},{x:1061,y:581})).toBe(false);
});

test('map routes from all rooms and seats allow for pedestrian traffic',()=>{
    for(const [x,y] of [...Object.values(destinations),...desks,...commonSeats]){
        for(const name of Object.keys(destinations)){
            const {room,player}=office();
            Object.assign(player,{x,y,seated:true,released:true});
            const path=routeTo(player,name,pedestrians(room.walkers));
            expect(path).not.toBeNull();
            room.routes.set(player.id,{name,path});
            for(let i=0;i<1000 && room.routes.has(player.id);i++) advance(room,i*33);
            expect(room.routes.size).toBe(0);
            expect(officeArea(player)).toBe(name);
        }
    }
});
