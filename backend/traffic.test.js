import {test,expect} from 'vitest';
import {traffic,drive,clearOfCars} from './traffic.js';
import {spawn} from '../public/world.js';

test('cars yield in both lanes and move on after a crossing clears',()=>{
    const cars=traffic();
    const people=[{x:360,y:201},{x:360,y:258}];
    for(let i=0;i<600;i++){
        drive(cars,people,1/30);
        for(const p of people) expect(clearOfCars(cars,p.x,p.y)).toBe(true);
    }
    expect(cars.every(car=>car.braking)).toBe(true);
    const start=cars.map(car=>car.x);
    for(let i=0;i<30;i++) drive(cars,[],1/30);
    cars.forEach((car,i)=>expect((car.x-start[i])*car.dir).toBeGreaterThan(0));
});

test('new arrivals stay on the sidewalk',()=>{
    const players=[];
    for(let i=0;i<15;i++){
        const p=spawn(players,'Roadside');
        expect(p.y<160 || p.y>288).toBe(true);
        players.push(p);
    }
});
