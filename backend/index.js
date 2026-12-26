import {routeTo} from './office-route.js';
import {inConversation,officeArea} from '../public/office.js';
import {traffic,createSignal,signalState} from './traffic.js';
import {validateMessage} from '../public/chat.js';
import {advance,sitTogether,createWalkers,pedestrians,positions,tickMs,customize,setups} from './movement.js';
import { spawn, startingCoins, worlds, menu, atCounter, nearbyDog } from '../public/world.js';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';

const app = express();
const root = fileURLToPath(new URL('../', import.meta.url));
app.use('/public', express.static(path.join(root, 'public')));
for (const file of ['index.html','main.js','scene.js','styles.css']) {
    app.get('/' + file, (_, res) => res.sendFile(path.join(root, file)));
}
app.get('/', (_, res) => res.sendFile(path.join(root, 'index.html')));
app.get('/phaser.js', (_, res) => res.sendFile(path.join(root, 'node_modules/phaser/dist/phaser.min.js')));
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: [
      'https://syncarena.onrender.com',
      'http://localhost:3000',
      'http://localhost:8000',
      'http://127.0.0.1:5500'
    ],
    credentials: true,
    methods: ['GET', 'POST']
  },
  transports: ["websocket", "polling"],
  pingTimeout: 60000,
  pingInterval: 25000
});




const rooms = new Map();
setInterval(()=>{
    for(const [name,room] of rooms){
        advance(room,Date.now(),(id,ticket)=>io.sockets.sockets.get(id)?.emit('ticket',ticket));
        io.to(name).volatile.emit('positions',positions(room));
    }
},tickMs).unref();

function getOrCreateRoom(roomName, world) {
    if (!rooms.has(roomName)) {
        if(!worlds.includes(world)) world='Seaside';
        rooms.set(roomName, {
            world,
            cars:world==='Roadside'?traffic():undefined,
            signal:world==='Roadside'?createSignal():undefined,
            dining:world==='Roadside'?createWalkers('Restaurant'):undefined,
            walkers:createWalkers(world),
            routes:new Map(),
            inputs:new Map(),
            players: new Map()
        });
    }
    return rooms.get(roomName);
}

io.on("connection", (socket) => {
    console.log(`Socket ${socket.id.substr(0,6)} connected from ${socket.handshake.address}`);
    
    let currentRoom = null;
    let displayName;

    // Handle room join
    socket.on("joinRoom", (data) => {
        if (currentRoom) return;
        const roomName = typeof data?.room === 'string' && data.room || 'default-room';
        const room=getOrCreateRoom(roomName,data?.world);
        const {players:roomPlayers,world,walkers}=room;
        const start=spawn([...roomPlayers.values(),...pedestrians(walkers)],world);
        if(!start) return socket.emit('roomError','Room full. Choose another room.');
        currentRoom=roomName;
        socket.join(roomName);
        const raw=typeof data?.name==='string'?data.name:'';
        const base=Array.from(raw.replace(/[\p{Cc}\p{Cf}]/gu,'').trim()).slice(0,16).join('') || 'Guest '+(start.slot+1);
        const taken=new Set([...roomPlayers.values()].map(p=>p.name.toLowerCase()));
        displayName=base;
        for(let n=2;taken.has(displayName.toLowerCase());n++) displayName=base+' '+n;
        const newPlayer={id:socket.id,...start,name:displayName,room:roomName};

        if(room.signal) newPlayer.coins=startingCoins;
        // Add player to room
        roomPlayers.set(socket.id, newPlayer);
        
        // Send the new player their initial data
        socket.emit("playerJoined", {
            playerId: socket.id,
            playerData: newPlayer,
            cars:room.cars,
            signal:room.signal && signalState(room.signal),
            bots: positions(room).bots,
            setups: setups(room),
            world,
            allPlayers: Array.from(roomPlayers.values()),
            roomName: roomName
        });
        
        console.log(`Sent playerJoined to ${socket.id.substr(0,6)}, room: ${roomName}, total players: ${roomPlayers.size}`);
        
        // Tell all OTHER players in the same room about the new player
        socket.to(roomName).emit("newPlayer", newPlayer);
        
        // Announce to everyone in the room
        io.in(roomName).emit("announce", {
            type: "join",
            playerId: socket.id,
            message: `${displayName} joined the room`
        });
        

    });
    
    socket.on('workspace',(setup,reply)=>{
        const room=rooms.get(currentRoom);
        if(!room || typeof reply!=='function') return;
        const player=room.players.get(socket.id);
        room.routes.delete(socket.id);
        if(player.inside) return reply('Return to the street to edit your stall.');
        if(setup===null){
            delete player.setup;
            player.seated=false;
            player.leaving=true;
        }else{
            const error=customize(room,socket.id,setup);
            if(error) return reply(error);
        }
        io.to(currentRoom).emit('workspaces',setups(room));
        reply(null);
    });

    socket.on('walkTo',(name,reply)=>{
        const room=rooms.get(currentRoom);
        if(room?.world!=='Office' || typeof name!=='string' || typeof reply!=='function') return;
        const player=room.players.get(socket.id);
        const path=routeTo(player,name,[...room.players.values(),...pedestrians(room.walkers)]);
        if(!path) return reply('That route is blocked. Try again in a moment.');
        room.inputs.delete(player.id);
        room.routes.set(player.id,{name,path});
        player.released=true;
        reply(null);
    });

    socket.on("direction", data => {
        if(!currentRoom || !Number.isFinite(data?.dx) || !Number.isFinite(data.dy)) return;
        if(Math.abs(data.dx)>1 || Math.abs(data.dy)>1) return;
        const room=rooms.get(currentRoom);
        if(!data.dx && !data.dy) room.players.get(socket.id).released=true;
        else room.routes.delete(socket.id);
        room.inputs.set(socket.id,{dx:data.dx,dy:data.dy,time:Date.now()});
    });

    socket.on('coffee',(index,reply)=>{
        const room=rooms.get(currentRoom);
        const player=room?.players.get(socket.id);
        if(!player || typeof reply!=='function') return;
        if(!atCounter(room.world,player)) return reply('Walk up to the café counter.');
        if(index===null){
            delete player.drink;
            return reply(null);
        }
        if(!Number.isInteger(index) || !menu[index]) return reply('Choose a drink.');
        if(player.drink) return reply('Finish your drink first.');
        player.drink=menu[index].name;
        reply(null);
    });

    socket.on('action',()=>{
        const player=rooms.get(currentRoom)?.players.get(socket.id);
        if(!player) return;
        rooms.get(currentRoom).routes.delete(player.id);
        if(player.seated){
            player.seated=false;
            player.leaving=true;
        }else{
            const room=rooms.get(currentRoom);
            if(sitTogether(room,player)) return;
            const walkers=player.inside?room.dining:room.walkers;
            const index=nearbyDog(player,walkers);
            if(index<0) return io.to(currentRoom).emit('wave',socket.id);
            const bot=walkers[index];
            if(bot.pauseUntil>Date.now()) return;
            bot.pauseUntil=Date.now()+1600;
            const before=player.friends||0;
            player.friends=before|(1<<index);
            io.to(currentRoom).emit('pet',{id:socket.id,index,inside:player.inside,unlocked:before!==3 && player.friends===3});
        }
    });

    // Handle chat messages
    socket.on("chatMessage", (value,ack) => {
        const reply=typeof ack==='function'?ack:()=>{};
        if(!currentRoom) return reply({error:'Join a room before sending.'});
        const room=rooms.get(currentRoom);
        const local=value?.scope==='nearby';
        if(local && room.world!=='Office') return reply({error:'Nearby chat is only available in the office.'});
        const {message,error}=validateMessage(local?value.message:value);
        if(error) return reply({error});

        const chatData = {
            playerId: socket.id,
            playerName: displayName,
            message,
            timestamp: Date.now()
        };
        
        if(local){
            const sender=room.players.get(socket.id);
            chatData.area=officeArea(sender);
            const listeners=[...room.players.values()].filter(peer=>inConversation(sender,peer));
            if(listeners.length===1) return reply({error:'Nobody nearby yet. Move closer or choose Everyone.'});
            for(const peer of listeners) io.sockets.sockets.get(peer.id)?.emit('chatMessage',chatData);
        }else io.in(currentRoom).emit("chatMessage", chatData);
        reply({ok:true});
    });
    
    // Get room status
    socket.on("getRoomStatus", () => {
        if (!currentRoom) {
            socket.emit("roomStatus", { error: "Not in a room" });
            return;
        }
        
        const roomInfo = io.sockets.adapter.rooms.get(currentRoom);
        const playersInRoom = roomInfo ? roomInfo.size : 0;
        const roomPlayers = rooms.get(currentRoom)?.players;
        
        socket.emit("roomStatus", {
            roomName: currentRoom,
            playersInRoom: playersInRoom,
            totalPlayersTracked: roomPlayers ? roomPlayers.size : 0,
            playersList: roomPlayers ? Array.from(roomPlayers.values(),p=>p.name) : []
        });
    });
    
    // Handle player disconnect
    socket.on("disconnect", () => {
        console.log(`Socket ${socket.id.substr(0,6)} disconnected`);
        
        if (currentRoom) {
            const roomPlayers = rooms.get(currentRoom)?.players;
            if (roomPlayers) {
                const customized=roomPlayers.get(socket.id)?.setup;
                roomPlayers.delete(socket.id);
                if(customized) io.to(currentRoom).emit('workspaces',setups(rooms.get(currentRoom)));
                rooms.get(currentRoom).routes.delete(socket.id);
                rooms.get(currentRoom).inputs.delete(socket.id);
                
                // Clean up empty rooms
                if (roomPlayers.size === 0) {
                    rooms.delete(currentRoom);
                    console.log(`Room ${currentRoom} deleted (empty)`);
                }
            }
            
            socket.to(currentRoom).emit("playerLeft", socket.id);

            io.in(currentRoom).emit("announce", {
                type: "leave",
                playerId: socket.id,
                message: `${displayName} left the room`
            });
        }
    });
    
    // --- WebRTC Signaling ---
    // Handle video call start notification
    socket.on('videoCallStarted', () => {
        console.log(`Player ${socket.id.substr(0,6)} started video call in room: ${currentRoom}`);
        if (currentRoom) {
            const roomInfo = io.sockets.adapter.rooms.get(currentRoom);
            const playersInRoom = roomInfo ? roomInfo.size : 0;
            console.log(`Broadcasting videoCallInvite to ${playersInRoom - 1} other players in room ${currentRoom}`);
            
            socket.to(currentRoom).emit('videoCallInvite', {
                from: socket.id,
                playerName: displayName,
                timestamp: Date.now()
            });
        }
    });
    
    // Handle video call end notification
    socket.on('videoCallEnded', () => {
        console.log(`Player ${socket.id.substr(0,6)} ended video call in room: ${currentRoom}`);
        if (currentRoom) {
            socket.to(currentRoom).emit('videoCallEnded', {
                from: socket.id,
                playerName: displayName
            });
        }
    });

    socket.on('webrtc-offer', (payload) => {
        // payload: { target, offer, from }
        if (payload && payload.target) {
            io.to(payload.target).emit('webrtc-offer', { offer: payload.offer, from: payload.from });
        } else if (currentRoom) {
            socket.to(currentRoom).emit('webrtc-offer', { offer: payload.offer, from: payload.from });
        }
    });

    socket.on('webrtc-answer', (payload) => {
        // payload: { target, answer, from }
        if (payload && payload.target) {
            io.to(payload.target).emit('webrtc-answer', { answer: payload.answer, from: payload.from });
        }
    });

    socket.on('webrtc-ice-candidate', (payload) => {
        // payload: { target, candidate, from }
        if (payload && payload.target) {
            io.to(payload.target).emit('webrtc-ice-candidate', { candidate: payload.candidate, from: payload.from });
        }
    });
});




app.get("/status", (req, res) => {
    res.json({ status: "ok", activeRooms: rooms.size });
})

// Connection error logging
io.engine.on('connection_error', (err) => {
    console.error('Engine connection_error:', err);
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Multiplayer server listening on *:${PORT}`);
});