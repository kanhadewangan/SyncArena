import {desks,deskNames,officeSize,officeObstacles,arrivals,officeRoutes} from './office.js';
export {desks};
export function worldSize(world){
    return world==='Office'?officeSize:{width,height};
}

// World coordinates are measured at the native pixel-art resolution.
export const width = 720, height = 450;
// Chair positions and object footprints in atlas coordinates.

export const officer={x:498,y:149,name:'Officer Dev'};
const obstacles = {
    Office: officeObstacles,
    Cafe: [[74,116,64,44],[650,116,64,44],[350,97,175,30],
           [74,351,64,43],[650,351,64,43]],
    Roadside: [[officer.x,officer.y,25,14]],
    Seaside: [[89,85,112,40],[638,85,112,40],[644,302,83,43],[55,330,38,22]]
};
const bounds = {
    Office:[130,946], Cafe:[101,424], Roadside:[124,333], Seaside:[74,376]
};
export const worlds = Object.keys(obstacles);
// Restaurant is an interior of Roadside, not a separate lobby choice.
obstacles.Restaurant=[
    [96,169,65,39],[624,169,65,39],[96,305,65,39],[624,305,65,39],
    [360,124,196,38],[132,389,185,21],[588,389,185,21]
];
bounds.Restaurant=[132,421];
export const restaurantDoor={x:360,halfWidth:34,entry:142,exit:405};

export function walkable(x,y,world='Seaside') {
    return Number.isFinite(x) && Number.isFinite(y) &&
        x >= 30 && x <= (world==='Office'?officeSize.width-30:690) && y >= bounds[world][0] && y <= bounds[world][1] &&
        !obstacles[world].some(([cx,cy,w,h]) => Math.abs(x-cx)<w && Math.abs(y-cy)<h);
}

export function spawn(players,world='Seaside') {
    const taken = new Set(players.map(p => p.slot));
    let slot = 0;
    while (taken.has(slot)) slot++;
    // Keep arriving players off the active lanes.
    const candidates = world==='Office'?[...arrivals]:world==='Roadside'?[[376,318],[265,318],[160,318],[105,318]]:[[360,233],[313,233],[407,233],[360,283],[313,283],[407,283]];
    const size=worldSize(world);
    for (let y=world==='Roadside'?145:110; y<size.height-50; y+=48)
        for (let x=90; x<size.width-65; x+=48)
            if (walkable(x,y,world) && (world!=='Roadside' || y<160 || y>288)) candidates.push([x,y]);
    const point = candidates.find(([x,y]) => players.every(p =>
        Math.abs(x-p.x)>=42 || Math.abs(y-p.y)>=44));
    return point && {slot,x:point[0],y:point[1]};
}

export function botRoute(bot,world) {
    if(world==='Office') return officeRoutes[bots.indexOf(bot)];
    if(world==='Restaurant') return bot.dining;
    return world==='Roadside' ? bot.sidewalk : bot.route;
}
export const bots = [
    {name:'Pip', dog:'ginger', dining:[[192,187],[192,264],[266,264],[266,187]], sidewalk:[[112,150],[281,150],[281,130],[112,130]], route:[[151,185],[151,226],[282,226],[282,185]]},
    {name:'Fern', dog:'cream', dining:[[527,186],[527,260],[445,260],[445,186]], sidewalk:[[570,297],[440,297],[440,327],[570,327]], route:[[566,226],[449,226],[449,253],[566,253]]},
    {name:'Mochi', dining:[[310,227],[388,227],[388,292],[310,292]], sidewalk:[[330,145],[330,314],[334,314],[334,145]], route:[[360,337],[360,303],[279,303],[279,337]]}
];

// Sample a closed patrol by distance so late joiners see the same walkers.
export function patrol(route, seconds) {
    const lengths = route.map(([x,y],i) => {
        const [u,v] = route[(i+1)%route.length];
        return Math.hypot(u-x,v-y);
    });
    const perimeter=lengths.reduce((a,b)=>a+b);
    let distance = (seconds * 24 % perimeter + perimeter) % perimeter;
    for (const [i,length] of lengths.entries()) {
        if (distance < length) {
            const [x,y] = route[i], [u,v] = route[(i+1)%route.length];
            return {x:x+(u-x)*distance/length, y:y+(v-y)*distance/length};
        }
        distance -= length;
    }
}

export const sites={
    Restaurant:{type:'Table',points:[[123,210],[597,210],[123,346],[597,346]]},
    Office:{type:'Desk',points:desks,names:deskNames},
    Cafe:{type:'Café table',points:[[99,161],[620,161],[99,395],[620,395]]},
    Roadside:{type:'Sidewalk stall',points:[[53,154],[665,154],[53,327],[665,327]]},
    Seaside:{type:'Beach blanket',points:[[244,135],[476,135],[165,369],[495,369]]}
};
export const accents={Mint:'#72e5bf',Sky:'#68c9ff',Honey:'#ffca65',Rose:'#ff8b99',Lilac:'#bd9cff'};
export const accessories=['Plant','Coffee','Books','Lamp'];

export const menu=[
    {name:'Espresso',price:80},
    {name:'Latte',price:120},
    {name:'Mocha',price:150}
];

export function atCounter(world,player){
    return world==='Cafe' && Math.abs(player.x-380)<=90 && player.y>=127 && player.y<=179;
}

export function nearbyDog(player,walkers){
    let closest=57,index=-1;
    walkers.forEach(({dog},i)=>{
        if(!dog) return;
        const distance=Math.hypot(player.x-dog.x,player.y-dog.y);
        if(distance<closest){closest=distance;index=i;}
    });
    return index;
}

// The stripe and curb edges match the Roadside artwork.
export const crossing={left:326,right:394,top:164,bottom:280};
export const startingCoins=100;
export const roadFine=10;
