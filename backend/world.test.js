import {test,expect} from 'vitest';
import {bots,walkable,spawn,patrol,worlds,botRoute} from '../public/world.js';

test('each join gets an available slot and clear ground',()=>{
    const players=[];
    for(let i=0;i<30;i++){
        const player=spawn(players);
        expect(walkable(player.x,player.y)).toBe(true);
        expect(players.some(p=>p.x===player.x && p.y===player.y)).toBe(false);
        players.push(player);
    }
    players.splice(3,1);
    expect(spawn(players).slot).toBe(3);
});

test.each(worlds)('%s patrol loops stay on land and clear of obstacles',(world)=>{
    for(const bot of bots){        const route=botRoute(bot,world);
        let previous=patrol(route,0);
        for(let i=1;i<=300;i++){
            const {x,y}=patrol(route,i/10);
            expect(walkable(x,y,world)).toBe(true);
            expect(Math.hypot(x-previous.x,y-previous.y)).toBeLessThanOrEqual(2.401);
            previous={x,y};
        }
    }
});

test('water, buildings, pond and invalid positions block movement',()=>{
    for(const point of [[0,0],[620,315],[151,105],[90,85],[NaN,200],[200,null]])
        expect(walkable(...point)).toBe(false);
});
