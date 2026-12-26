// All coordinates are in the native office.png floor plan. Each chair is
// anchored at the caster base, the same point used for standing characters.
export const officeSize={width:1586,height:992};
export const desks=[
    [536,412],[683,412],[912,412],[1061,412],
    [536,581],[683,581],[912,581],[1061,581],
    [574,191],[995,191]
];
export const deskNames=[
    'West · A1','West · A2','East · A3','East · A4',
    'West · B1','West · B2','East · B3','East · B4',
    'Window · C1','Window · C2'
];

export const commonSeats=[
    [146,303],[206,303],[265,303],[324,303],
    [182,911],[1275,286],[1320,286],[1364,286],
    [1320,838],[1370,838],[1420,838]
];

export function nearbySeat(player){
    return commonSeats.find(([x,y])=>Math.hypot(x-player.x,y-player.y)<33);
}

export const arrivals=[[740,885],[804,885],[670,885],[745,825],[812,825],[672,825]];

export const officeRoutes=[
    [[311,465],[408,465],[408,555],[311,555]],
    [[1195,455],[1288,455],[1288,560],[1195,560]],
    [[772,316],[772,557],[820,557],[820,316]]
];

// Solid rectangles include clearance for a character's feet. Gaps between
// wall segments are doors, including both passages into reception.
const walls=[
    [0,318,312,380],[367,318,450,380],[429,0,453,374],
    [1123,0,1148,375],[1135,321,1214,379],[1265,321,1365,379],
    [1315,370,1364,526],[1355,409,1586,430],
    [0,367,260,525],[1360,431,1586,544],
    [0,628,245,679],[285,628,335,992],[320,657,663,686],
    [868,657,1110,686],[1154,658,1192,992],[1180,628,1255,679],[1291,628,1586,679],
    [326,680,639,801],[876,680,1162,800]
];
const furniture=[
    // Boardroom, projection screen and cupboards
    [0,0,430,155],[25,155,83,211],[94,161,371,272],[384,155,430,277],
    // Window desks and bookcase
    [450,0,1130,131],[450,130,678,171],[678,130,890,192],[903,130,1130,171],
    // Kitchen, island, bistro tables and fridge
    [1140,0,1586,200],[1225,198,1404,258],[1413,222,1586,410],
    // Workstations
    ...desks.slice(0,8).map(([x,y])=>[x-74,y-94,x+67,y-30]),
    // Huddle room and reception
    [0,680,241,715],[0,690,76,878],[103,795,263,877],
    [0,880,85,980],[333,843,454,973],[444,917,578,992],
    [643,931,655,992],[868,774,1107,865],[1106,778,1140,828],
    [813,931,834,992],[896,916,1163,992],
    // Lounge plants, sofa and coffee table
    [1180,686,1258,817],[1293,749,1474,803],[1463,785,1560,942],
    [1223,855,1306,921],[1310,854,1452,918]
];

export const officeObstacles=[...walls,...furniture].map(([x1,y1,x2,y2])=>
    [(x1+x2)/2,(y1+y2)/2,(x2-x1)/2,(y2-y1)/2]);

export const officeAreas=[
    {name:'Boardroom',label:[232,105],contains:(x,y)=>x<445 && y<373},
    {name:'Kitchen',label:[1340,126],contains:(x,y)=>x>1135 && (y<373 || x>1350 && y<419)},
    {name:'Huddle room',label:[176,731],contains:(x,y)=>x<320 && y>648},
    {name:'Lounge',label:[1380,718],contains:(x,y)=>x>1172 && y>649},
    {name:'Reception',label:[759,770],contains:(x,y)=>y>668},
    {name:'Window desks',label:[790,95],contains:(x,y)=>y<256},
    {name:'Team desks',label:[796,450],contains:(x,y)=>x>385 && x<1190 && y<620}
];
export function officeArea({x,y}){
    return officeAreas.find(area=>area.contains(x,y))?.name || 'Hallway';
}

export function inConversation(sender,peer){
    const area=officeArea(sender);
    if(area!==officeArea(peer)) return false;
    return ['Boardroom','Huddle room','Lounge','Kitchen'].includes(area) ||
        Math.hypot(sender.x-peer.x,sender.y-peer.y)<=185;
}

// Walking destinations in each area's circulation space.
export const destinations={
    'Boardroom':[185,296],
    'Kitchen':[1201,290],
    'Huddle room':[236,908],
    'Lounge':[1228,841],
    'Reception':[764,874],
    'Window desks':[737,221],
    'Team desks':[797,450]
};
