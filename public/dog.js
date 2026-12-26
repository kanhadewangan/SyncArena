// A side-view pixel sprite with independent feet, tail and a loose lead.
const coat=[
    '           ##    ',
    '         ##bb##  ',
    '        #bbboob# ',
    '        #bbbo#o# ',
    '  #######bbooww##',
    ' #ooooooo#orwww##',
    '#ooobboooo#rr##  ',
    '#ooobbooooww#    ',
    ' #owwwwwwww#     ',
    '  #########      '
];

export function companion(scene,walker,color){
    const ginger=color==='ginger';
    const colors={'#':'#372438',o:ginger?'#eb9143':'#fff1ca',
        b:ginger?'#9e4627':'#654739',w:'#fffbe7',r:ginger?'#48e0ed':'#ec5e76'};
    const tex=scene.textures.createCanvas(color,17,10);
    coat.forEach((row,y)=>[...row].forEach((code,x)=>{
        if(!colors[code]) return;
        tex.context.fillStyle=colors[code];
        tex.context.fillRect(x,y,1,1);
    }));
    tex.refresh();
    const leash=scene.add.graphics();
    const shadow=scene.add.ellipse(0,0,24,6,0x252139,0.32);
    const tail=scene.add.rectangle(-10,-8,4,11,ginger?0xe98d3b:0xfff0cc).setOrigin(0.5,1).setStrokeStyle(1,0x372438);
    const legs=[-8,-4,4,7].map(x=>scene.add.rectangle(x,-2,4,6,0xfff4d9).setStrokeStyle(1,0x372438));
    const body=scene.add.image(0,-11,color).setScale(1.6);
    const pet=scene.add.container(0,0,[shadow,tail,...legs,body]).setVisible(false);
    const heart=scene.add.text(0,0,'♥',{font:'bold 20px Arial',color:'#ff526f',stroke:'#fff',strokeThickness:2})
        .setOrigin(0.5).setResolution(2).setDepth(500).setVisible(false);
    let greeted=-Infinity;
    return {
        name:ginger?'Biscuit':'Maple',
        greet(time){greeted=time;},
        hide(){heart.setVisible(false);pet.setVisible(false);leash.clear();},
        update(time,blend){
            const target=walker.target.dog;
            if(!target) return;
            if(!pet.visible) pet.setPosition(target.x,target.y).setVisible(true);
            const dx=target.x-pet.x,dy=target.y-pet.y;
            const moving=Math.hypot(dx,dy)>0.01;
            if(Math.abs(dx)>0.02) pet.scaleX=Math.sign(dx);
            pet.setPosition(pet.x+dx*blend,pet.y+dy*blend).setDepth(pet.y);
            const age=(time-greeted)/1600;
            const happy=age>=0 && age<1;
            heart.setVisible(happy);
            if(happy){
                heart.setPosition(pet.x,pet.y-26-age*22).setAlpha(Math.min(1,(1-age)*4));
                pet.scaleY=1+0.14*Math.sin(age*6*Math.PI);
            }else pet.scaleY=1;
            tail.rotation=-0.7+0.38*Math.sin(time/(happy?34:95));
            body.y=-11-(moving?Math.abs(Math.sin(time/105))*1.6:0);
            legs.forEach((leg,i)=>{
                leg.rotation=moving?0.5*Math.sin(time/105+i*Math.PI):0;
            });
            const x=walker.x+Math.sign(pet.x-walker.x)*10,y=walker.y-10;
            const end=pet.x+pet.scaleX*5;
            leash.clear().setDepth(Math.min(walker.y,pet.y)-1);
            leash.lineStyle(1.5,0x51303d).beginPath().moveTo(x,y);
            for(let i=1;i<=8;i++){
                const f=i/8;
                leash.lineTo(x+(end-x)*f,y+(pet.y-11-y)*f+18*f*(1-f));
            }
            leash.strokePath();
        }
    };
}
