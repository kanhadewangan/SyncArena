import {expect,test} from 'vitest';
import {advance,createWalkers,positions} from './movement.js';
import {traffic,createSignal,signalState,updateSignal,drive,enforceCrossing} from './traffic.js';
import {poseAt,direction} from '../public/motion.js';

test('lights stop both lanes before WALK and release them after clearance',()=>{
    const cars=traffic(),signal=createSignal();
    let walks=0;
    for(let i=0;i<1200;i++){
        updateSignal(signal,cars,1/30);
        const state=signalState(signal);
        drive(cars,[],1/30,state);
        if(state.walk){
            walks++;
            expect(state.light).toBe('red');
            expect(cars.every(car=>car.x<=289 || car.x>=431)).toBe(true);
        }
    }
    expect(walks).toBeGreaterThan(300);
    expect(signalState(signal).light).toBe('green');
});

test('tickets are charged once per visit with a grace period and a zero floor',()=>{
    const p={x:365,y:178,coins:15};
    expect(enforceCrossing(p,{walk:true})).toBeUndefined();
    expect(enforceCrossing(p,{finish:true})).toBeUndefined();
    p.x=250;
    expect(enforceCrossing(p,{walk:true})).toMatchObject({coins:5,amount:10});
    expect(enforceCrossing(p,{})).toBeUndefined();
    p.y=307;
    enforceCrossing(p,{});
    p.y=255;p.x=360;
    expect(enforceCrossing(p,{})).toMatchObject({coins:0,amount:5});
});

test('street wraps and restaurant transitions keep other visitors outside',()=>{
    const a={id:1,x:689,y:310,coins:100},b={id:2,x:220,y:298,coins:100};
    const room={world:'Roadside',players:new Map([[1,a],[2,b]]),inputs:new Map(),
        signal:createSignal(),cars:traffic(),walkers:createWalkers('Roadside'),dining:createWalkers('Restaurant')};
    function step(dx,dy){
        room.inputs.set(1,{dx,dy,time:0});
        advance(room,0);
    }
    step(1,0);
    expect(a.x).toBe(30);
    step(-1,0);
    expect(a.x).toBe(690);
    Object.assign(a,{x:376,y:144});
    step(0,-1);
    expect(positions(room).players[0].inside).toBe(true);
    expect(b.inside).toBeFalsy();
    expect(a.y).toBe(373);
    for(let i=0;i<10;i++) step(0,1);
    expect(a.inside).toBe(false);
    expect(a.y).toBeLessThan(164);
    expect(a.coins).toBe(100);
});

test('directional motion uses four timed poses',()=>{
    expect([direction(-1,0),direction(1,0),direction(0,-1),direction(0,1)]).toEqual(['left','right','away','forward']);
    expect([0,140,280,420,560].map(t=>poseAt('walking-away',t))).toEqual([0,1,2,3,0]);
});

test('crosswalk stays accessible to the player arriving on the sidewalk',()=>{
    const player={id:1,x:376,y:318,coins:100};
    const room={world:'Roadside',players:new Map([[1,player]]),inputs:new Map(),
        signal:createSignal(),cars:traffic(),walkers:createWalkers('Roadside'),dining:createWalkers('Restaurant')};
    const tickets=[];
    for(let i=0;i<1400;i++){
        const signal=signalState(room.signal);
        if(signal.walk && !player.inside) room.inputs.set(1,{dx:0,dy:-1,time:i*33});
        advance(room,i*33,(id,ticket)=>tickets.push(ticket));
    }
    expect(player.inside).toBe(true);
    expect(player.coins).toBe(100);
    expect(tickets).toEqual([]);
});
