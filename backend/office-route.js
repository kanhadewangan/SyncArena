import {desks,officeSize,destinations} from '../public/office.js';
import {walkable} from '../public/world.js';

// Cache the static floor at 10px intervals. Include a small clearance around
// walls so that the swept path between consecutive nodes stays on the floor.
const step=10;
const cols=Math.ceil(officeSize.width/step);
const count=cols*Math.ceil(officeSize.height/step);
const point=i=>[i%cols*step,Math.floor(i/cols)*step];
const index=(x,y)=>Math.round(y/step)*cols+Math.round(x/step);
const floor=new Uint8Array(count);
for(let i=0;i<count;i++){
    const [x,y]=point(i);
    floor[i]=[[-3,-3],[-3,3],[3,-3],[3,3]].every(([dx,dy])=>walkable(x+dx,y+dy,'Office')) &&
        !desks.some(([u,v])=>Math.hypot(x-u,y-v)<25);
}

export function routeTo(player,name,others=[]){
    if(!Object.hasOwn(destinations,name)) return null;
    const [tx,ty]=destinations[name];
    const available=floor.slice();
    // A seated player starts inside the chair clearance. Open just that
    // chair's approach so the route can reach the aisle.
    for(const [x,y] of desks){
        if(Math.hypot(player.x-x,player.y-y)>32) continue;
        for(let u=x-30;u<=x+30;u+=10){
            for(let v=y-10;v<=y+30;v+=10){
                const node=index(u,v);
                if(walkable(...point(node),'Office')) available[node]=1;
            }
        }
    }
    for(const other of others){
        if(player===other) continue;
        const w=other.pet?26:36,h=other.pet?25:38;
        const top=Math.ceil((other.y-h)/step)*step;
        const left=Math.ceil((other.x-w)/step)*step;
        for(let y=top;y<other.y+h;y+=step){
            for(let x=left;x<other.x+w;x+=step) available[index(x,y)]=0;
        }
    }
    const start=index(player.x,player.y);
    const previous=new Int32Array(count).fill(-1);
    const queue=[start];
    previous[start]=start;
    for(let head=0;head<queue.length;head++){
        const i=queue[head];
        const [x,y]=point(i);
        if(Math.hypot(tx-x,ty-y)<=34){
            const path=[];
            for(let node=i;node!==start;node=previous[node]) path.push(point(node));
            return path.reverse();
        }
        for(const offset of [-1,1,-cols,cols]){
            const next=i+offset;
            if(!available[next] || previous[next]!==-1) continue;
            previous[next]=i;
            queue.push(next);
        }
    }
    return null;
}
