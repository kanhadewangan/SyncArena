import {actor} from './art.js';
import {atCounter,menu} from './world.js';

export function createCafe(scene,socket){
    const barista=actor(scene,{x:380,y:86,slot:13},'Mia · Barista',false,true);
    barista.walk(380,86,0);
    barista.add(scene.add.rectangle(0,-6,15,12,0x245846));
    barista.add(scene.add.rectangle(0,-8,6,3,0xffe5b0));
    const board=scene.add.container(159,33).setDepth(2);
    board.add(scene.add.rectangle(0,0,94,54,0x214d40).setStrokeStyle(3,0x875032));
    function chalk(x,y,text,color,origin){
        board.add(scene.add.text(x,y,text,{font:'bold 9px monospace',color}).setResolution(3).setOrigin(origin,0.5));
    }
    chalk(0,-19,'COFFEE','#ffe1a4',0.5);
    menu.forEach(({name,price},i)=>{
        chalk(-41,i*11-6,name,'#fff9e4',0);
        chalk(41,i*11-6,'₹'+price,'#ffe1a4',1);
    });
    const panel=document.createElement('dialog');
    panel.id='coffee-order';
    panel.innerHTML=`<button aria-label="Close menu">×</button><h2>Mia’s café</h2>
        <p></p><div></div><small>In-game prices only · No payment</small>`;
    document.body.append(panel);
    const status=panel.querySelector('p');
    const choices=panel.querySelector('div');
    panel.querySelector('button').onclick=()=>panel.close();
    function show(){
        if(!scene.myPlayer || panel.open) return;
        const player=scene.myPlayer.target;
        const near=atCounter(scene.worldName,player);
        status.textContent=near?(player.drink?'Enjoying your '+player.drink+'?':'What can I make for you?'):'Walk up to Mia at the counter to order.';
        choices.replaceChildren();
        for(const [index,drink] of menu.entries()){
            const button=document.createElement('button');
            button.textContent=drink.name+'     ₹'+drink.price;
            button.disabled=!near || !!player.drink;
            button.onclick=()=>order(index);
            choices.append(button);
        }
        if(near && player.drink){
            const finish=document.createElement('button');
            finish.textContent='Finish '+player.drink;
            finish.onclick=()=>order(null);
            choices.append(finish);
        }
        panel.showModal();
    }
    function order(index){
        socket.timeout(4000).emit('coffee',index,(timeout,error)=>{
            if(timeout || error){
                status.textContent=error||'Connection interrupted.';
                return;
            }
            panel.close();
            scene.showNotification(index===null?'Mia · See you soon!':'Mia · Your '+menu[index].name+' is ready!');
        });
    }
    function tap(pointer){
        if(pointer.downElement===scene.game.canvas) show();
    }
    board.setSize(94,54).setInteractive({useHandCursor:true}).on('pointerdown',tap);
    barista.setSize(46,64).setInteractive({useHandCursor:true}).on('pointerdown',tap);
    return {
        show,
        setWorld(world){
            const active=world==='Cafe';
            board.setVisible(active);
            barista.setVisible(active);
            board.input.enabled=barista.input.enabled=active;
            document.body.classList.toggle('in-cafe',active);
            panel.close();
        }
    };
}
