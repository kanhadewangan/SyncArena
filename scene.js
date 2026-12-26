import {officeGuide} from './public/office-guide.js';
import {nearbySeat} from './public/office.js';
import {worldSize} from './public/world.js';
import {waveDuration} from './public/motion.js';
import {companion} from './public/dog.js';
import {street} from './public/street.js';
import {atCounter,nearbyDog} from './public/world.js';
import {createCafe} from './public/cafe.js';
import {bindChat} from './public/chat.js';
import {workspacePanel} from './public/workspace.js';
import {createControls} from './public/controls.js';
import { actor, paintTown } from './public/art.js';
import { width, height, bots, worlds } from './public/world.js';

let socket = null;
// Socket will be initialized in initializeWithRoom()

export class Scene extends Phaser.Scene {
    constructor() {
        super({ key: "Scene" });
        
        // Multiplayer variables
        this.players = new Map();
        this.myPlayerId = null;
        this.myPlayer = null;
        this.roomName = null;
        
        this.lastDirection={dx:0,dy:0,time:0};

        // WebRTC state
        this.localStream = null;
        this.peerConnections = new Map(); // peerId -> RTCPeerConnection
        this.remoteVideoElements = new Map(); // peerId -> <video>
        this.videoControlsCreated = false;
        
        // Prevent duplicate listeners
        this.chatListenerSetup = false;
    }

    preload(){
        this.load.image('office-plan','public/office.png');
        this.load.image('Restaurant','public/restaurant.png');
        this.load.image('atlas','public/worlds.png');
    }

    create() {
        for(const world of worlds){
            const preview = paintTown(this,world);
            const input = document.querySelector('input[value="'+world+'"]');
            input.after(preview);
        }
        this.worldName = 'Seaside';
        this.map = this.add.image(0,0,this.worldName).setOrigin(0);
        const camera = this.cameras.main;
        camera.setBounds(0,0,width,height).centerOn(width/2,height/2);
        const resize = size => {
            const mapSize=worldSize(this.worldName);
            camera.setBounds(0,0,mapSize.width,mapSize.height);
            camera.setZoom(Math.max(1.3,size.width/mapSize.width,size.height/mapSize.height));
        };
        this.resizeCamera=resize;
        resize(this.scale);
        this.scale.on('resize',resize);
        // Phaser's cursor preset captures Space globally, including in text fields.
        const {UP,DOWN,LEFT,RIGHT}=Phaser.Input.Keyboard.KeyCodes;
        this.keys=this.input.keyboard.addKeys({up:UP,down:DOWN,left:LEFT,right:RIGHT},false);
        this.wasd = this.input.keyboard.addKeys('W,A,S,D',false);
        this.walkers = bots.map(({name,route},i) =>
            actor(this,{x:route[0][0],y:route[0][1],slot:20+i},name+' · BOT',false,true));


        this.dogs=bots.flatMap((bot,i)=>bot.dog?[companion(this,this.walkers[i],bot.dog)]:[]);

        // Wait for room selection before connecting
        if (window.selectedRoom) {
            // Room already selected (e.g., page was fast)
            this.initializeWithRoom(window.selectedRoom);
        } else {
            // Wait for room selection event
            window.addEventListener('roomSelected', (e) => {
                this.initializeWithRoom(e.detail.room);
            }, { once: true });
        }

    }

    initializeWithRoom(roomName) {
        this.roomName = roomName;
        socket = io({
            reconnection: true,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
            reconnectionAttempts: 5
        });

        // Make socket available globally for other methods
        this.socket = socket;

        this.cafe=createCafe(this,socket);
        this.cafe.setWorld(null);
        this.controls=createControls(()=>{
            if(this.myPlayer && atCounter(this.worldName,this.myPlayer.target)) return this.cafe.show();
            if(this.myPlayer) socket.emit('action');
        });
        socket.on('pet',({id,index,unlocked,inside})=>{
            if(Boolean(inside)!==(this.worldName==='Restaurant')) return;
            this.dogs[index].greet(this.time.now);
            if(unlocked && id===this.myPlayerId) this.showNotification('Both pups love you! Paw badge earned for this visit.','join');
        });
        socket.on('wave',id=>{
            const actor=id===this.myPlayerId ? this.myPlayer : this.players.get(id);
            if(actor) actor.waveUntil=this.time.now+waveDuration;
        });
        this.workspace=workspacePanel(this,socket);
        this.setupSocketListeners();
        this.setupChat();

        // Add video call controls and signaling
        this.createVideoControls();
        this.setupWebRTCSignaling();

        socket.on('connect_error', () => {
            document.querySelector('#connection').textContent = 'Reconnecting…';
        });
    }

    // Simple on-screen notification
    showNotification(text, type = 'info') {
        const color = type === 'join' ? '#4caf50' : (type === 'leave' ? '#f44336' : '#2196f3');
        const notif = document.createElement('div');
        notif.textContent = text;
        notif.style.cssText = 'position:fixed;top:95px;left:50%;transform:translateX(-50%);padding:6px 10px;color:white;font:14px monospace;background:'+color;
        document.body.appendChild(notif);
        setTimeout(()=>notif.remove(),2200);
    }

    // Setup chat system
    setupChat() {
        // Prevent duplicate setup
        if (this.chatListenerSetup) return;
        
        const chatInput = document.getElementById('chat-input');
        const chatSend = document.getElementById('chat-send');
        const chatMessages = document.getElementById('chat-messages');
        const chatToggle = document.getElementById('chat-toggle');
        const chatClose = document.getElementById('chat-close');
        const chatSidebar = document.getElementById('chat-sidebar');
        
        if (!chatInput || !chatSend || !chatMessages || !chatToggle || !chatClose || !chatSidebar) {
            return;
        }

        // Toggle chat sidebar
        chatToggle.addEventListener('click', () => {
            chatSidebar.classList.toggle('open');
            chatToggle.classList.toggle('active');
            
            if (chatSidebar.classList.contains('open')) {
                setTimeout(() => chatInput.focus(), 100);
            }
        });

        // Close chat sidebar
        chatClose.addEventListener('click', () => {
            chatSidebar.classList.remove('open');
            chatToggle.classList.remove('active');
        });

        bindChat(chatInput,chatSend,socket,document.getElementById('chat-scope'));

        // Listen for incoming chat messages - ONLY ONCE
        if (socket) {
            this.chatListenerSetup = true;
            socket.on('chatMessage', (data) => {
                this.addChatMessage(data);
                
                if (!chatSidebar.classList.contains('open')) {
                    this.showChatNotification();
                }
            });
        }
    }

    // Add a chat message to the UI
    addChatMessage(data) {
        const chatMessages = document.getElementById('chat-messages');
        const videoChatMessages = document.getElementById('video-chat-messages');
        
        // Create message element
        const createMessageEl = (container, isVideoChat = false) => {
            if (!container) return;

            const messageDiv = document.createElement('div');
            messageDiv.className = 'chat-message';
            messageDiv.style.cssText = isVideoChat 
                ? 'margin-bottom:4px;word-wrap:break-word;' 
                : '';
            
            if (data.playerId === this.myPlayerId) {
                messageDiv.classList.add('own-message');
                if (isVideoChat) messageDiv.style.color = '#39ff8b';
            }

            const playerName = document.createElement('span');
            playerName.className = 'player-name';
            playerName.textContent = (data.area?'['+data.area+'] ':'')+data.playerName+': ';
            playerName.style.cssText = isVideoChat ? 'color:#ff2d2d;' : '';

            const messageText = document.createElement('span');
            messageText.className = 'message-text';
            messageText.textContent = data.message;

            messageDiv.appendChild(playerName);
            messageDiv.appendChild(messageText);
            container.appendChild(messageDiv);

            container.scrollTop = container.scrollHeight;

            // Keep only last messages
            const maxMessages = isVideoChat ? 20 : 50;
            while (container.children.length > maxMessages) {
                container.removeChild(container.firstChild);
            }
        };

        createMessageEl(chatMessages, false);
        createMessageEl(videoChatMessages, true);
    }

    // Add system message to chat
    addSystemMessage(text, type = 'info') {
        const chatMessages = document.getElementById('chat-messages');
        const videoChatMessages = document.getElementById('video-chat-messages');

        const createSystemEl = (container, isVideoChat = false) => {
            if (!container) return;

            const messageDiv = document.createElement('div');
            messageDiv.className = 'chat-message system-message';
            messageDiv.textContent = text;
            messageDiv.style.cssText = isVideoChat 
                ? 'color:#556;font-style:italic;margin-bottom:4px;' 
                : '';

            container.appendChild(messageDiv);
            container.scrollTop = container.scrollHeight;

            const maxMessages = isVideoChat ? 20 : 50;
            while (container.children.length > maxMessages) {
                container.removeChild(container.firstChild);
            }
        };

        createSystemEl(chatMessages, false);
        createSystemEl(videoChatMessages, true);
    }

    // Update player count display
    updatePlayerCount(count) {
        const playerCountElement = document.getElementById('player-count-number');
        if (playerCountElement) {
            playerCountElement.textContent = count;
        }
    }

    // Show chat notification (when chat is closed and new message arrives)
    showChatNotification() {
        const chatToggle = document.getElementById('chat-toggle');
        if (chatToggle && !chatToggle.classList.contains('active')) {
            // Add pulse animation
            chatToggle.style.animation = 'pulse 0.5s ease-in-out 3';
            setTimeout(() => {
                chatToggle.style.animation = '';
            }, 1500);
        }
    }

    setupSocketListeners() {
        if (!socket) return;

        const status = document.querySelector('#connection');
        socket.on("connect", () => socket.emit("joinRoom", {room:this.roomName, world:window.selectedWorld,name:window.playerName}));
        socket.on("disconnect", () => {
            this.cafe.setWorld(null);
            this.dogs.forEach(dog=>dog.hide());
            this.exitSign?.destroy();
            this.street?.destroy();
            this.street=null;
            this.guide?.destroy();
            this.guide=null;
            this.workspace.close();
            this.cameras.main.stopFollow();
            this.myPlayer?.destroy();
            this.myPlayer = null;
            document.body.classList.remove('near-lower-desk');
            this.players.forEach(p => p.destroy());
            this.players.clear();
            this.updatePlayerCount(0);
            status.textContent = 'Disconnected';
        });
        socket.on('ticket',ticket=>{
            this.coins=ticket.coins;
            this.street?.ticket(ticket);
        });
        socket.on("playerJoined", data => {
            this.waitForRelease=false;
            this.myPlayerId = data.playerId;
            this.worldName = window.selectedWorld = data.world;
            const size=worldSize(data.world);
            this.map.setTexture(data.world).setDisplaySize(size.width,size.height);
            this.resizeCamera(this.scale);
            this.coins=data.playerData.coins;
            if(data.cars) this.street=street(this,data.cars,data.signal,data.playerData.coins);
            this.workspace.join(data.world,data.setups);
            this.cafe.setWorld(data.world);
            this.walkers.forEach((bot,i)=>{
                bot.target=data.bots[i];
                bot.setPosition(bot.target.x,bot.target.y);
            });
            this.myPlayer = actor(this,data.playerData,data.playerData.name,true);
            this.myPlayer.target=data.playerData;
            if(data.world==='Office') this.guide=officeGuide(this);
            this.cameras.main.startFollow(this.myPlayer,true);
            for(const peer of data.allPlayers) this.addOtherPlayer(peer);
            this.updatePlayerCount(data.allPlayers.length);
            status.textContent = data.roomName+' · '+(data.world==='Cafe'?'Café':data.world);
        });

        // Global announce (join/leave)
        socket.on("announce", (info) => {
            if(info.playerId!==this.myPlayerId) this.showNotification(info.message, info.type);
            this.addSystemMessage(info.message, info.type);
        });

        // When a new player joins
        socket.on("newPlayer", (playerData) => {
            this.addOtherPlayer(playerData);
            this.updatePlayerCount(this.players.size + 1);
            console.log(`New player joined: ${playerData.id.substr(0,6)}, Total other players: ${this.players.size}`);
        });

        socket.on("roomError",message=>{
            status.textContent=message;
            this.showNotification(message,'leave');
        });
        socket.on("positions", data => {
            const me=data.players.find(p=>p.id===this.myPlayerId);
            if(!me || !this.myPlayer) return;
            const inside=!!me.inside;
            const changed=inside!==(this.worldName==='Restaurant');
            if(changed){
                this.waitForRelease=true;
                this.worldName=inside?'Restaurant':'Roadside';
                this.map.setTexture(this.worldName).setDisplaySize(width,height);
                this.workspace.setVisible(!inside);
                this.dogs.forEach(d=>d.hide());
                if(inside){
                    this.street.destroy();
                    this.street=null;
                    this.exitSign=this.add.text(360,408,'↓ Street',{
                        font:'bold 11px monospace',color:'#fff1b9',backgroundColor:'#561b19',padding:{x:5,y:3}
                    }).setOrigin(0.5).setResolution(3).setDepth(450);
                }else{
                    this.exitSign?.destroy();
                    this.exitSign=null;
                    this.street=street(this,data.cars,data.signal,this.coins);
                }
                status.textContent=this.roomName+' · '+this.worldName;
                this.cameras.main.flash(230,255,217,155);
            }
            for(const target of data.players){
                const peer=target.id===this.myPlayerId ? this.myPlayer : this.players.get(target.id);
                if(!peer) continue;
                const visible=!!target.inside===inside;
                if(changed || !peer.visible || Math.abs(peer.x-target.x)>width/2)
                    peer.setPosition(target.x,target.y);
                peer.visible=visible;
                peer.target=target;
            }
            this.guide?.update();
            this.street?.sync(data.cars,data.signal);
            const walkers=inside?data.dining:data.bots;
            this.walkers.forEach((bot,i)=>{
                bot.target=walkers[i];
                if(changed) bot.setPosition(bot.target.x,bot.target.y);
            });
        });
        socket.on("playerLeft", id => {
            this.players.get(id)?.destroy();
            this.players.delete(id);
            if(this.peerConnections.has(id)) this.removeRemoteVideo(id);
            this.updatePlayerCount(this.players.size+1);
        });
    }

    addOtherPlayer(data) {
        if(data.id===this.myPlayerId || this.players.has(data.id)) return;
        const peer = actor(this,data,data.name);
        peer.visible=!!data.inside===(this.worldName==='Restaurant');
        peer.displayName=data.name;
        peer.target = data;
        this.players.set(data.id,peer);
    }

    // --- Video Call UI ---
    createVideoControls() {
        if (this.videoControlsCreated) return;
        this.videoControlsCreated = true;

        // Compact control buttons
        const controls = document.createElement('div');
        controls.id = 'video-controls';
        controls.style.cssText = 'position:fixed;top:50px;left:50%;transform:translateX(-50%);z-index:10000;display:flex;gap:10px;';
        document.body.appendChild(controls);

        const startBtn = document.createElement('button');
        startBtn.id = 'start-call';
        startBtn.className = 'room-btn primary';
        startBtn.textContent = '📹 Call';
        startBtn.style.cssText = 'font-size:8px;padding:6px 10px;';
        controls.appendChild(startBtn);

        const hangupBtn = document.createElement('button');
        hangupBtn.id = 'hangup-call';
        hangupBtn.className = 'room-btn secondary';
        hangupBtn.textContent = '📵 End';
        hangupBtn.style.cssText = 'font-size:8px;padding:6px 10px;';
        hangupBtn.disabled = true;
        controls.appendChild(hangupBtn);

        // Video panel with minimize functionality
        const videoPanel = document.createElement('div');
        videoPanel.id = 'video-panel';
        videoPanel.style.cssText = `
            position: fixed;
            bottom: 10px;
            left: 10px;
            z-index: 9998;
            background: rgba(8,16,28,0.95);
            border: 2px solid #1a2a3a;
            box-shadow: 4px 4px 0 rgba(0,0,0,0.5);
            border-radius: 8px;
            padding: 12px;
            display: none;
            flex-direction: column;
            gap: 10px;
            width: 320px;
            max-height: 400px;
            font-family: 'Press Start 2P', monospace;
            transition: all 0.3s ease;
        `;
        videoPanel.dataset.minimized = false;
        document.body.appendChild(videoPanel);

        // Header with minimize button
        const panelHeader = document.createElement('div');
        panelHeader.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding-bottom:8px;border-bottom:2px solid #1a2a3a;cursor:move;';
        
        const headerTitle = document.createElement('span');
        headerTitle.style.cssText = 'color:#ff2d2d;font-size:10px;';
        headerTitle.textContent = '📹 Video Call';
        
        const headerControls = document.createElement('div');
        headerControls.style.cssText = 'display:flex;gap:6px;';
        
        const minimizeBtn = document.createElement('button');
        minimizeBtn.style.cssText = 'background:transparent;border:none;color:#ff2d2d;cursor:pointer;font-size:12px;padding:0;width:20px;height:20px;';
        minimizeBtn.textContent = '−';
        minimizeBtn.title = 'Minimize';
        
        const closeBtn = document.createElement('button');
        closeBtn.style.cssText = 'background:transparent;border:none;color:#ff2d2d;cursor:pointer;font-size:12px;padding:0;width:20px;height:20px;';
        closeBtn.textContent = '✕';
        closeBtn.title = 'Close';
        
        headerControls.appendChild(minimizeBtn);
        headerControls.appendChild(closeBtn);
        panelHeader.appendChild(headerTitle);
        panelHeader.appendChild(headerControls);
        videoPanel.appendChild(panelHeader);

        // Local preview container (muted to prevent echo)
        const localWrapper = document.createElement('div');
        localWrapper.style.cssText = `
            display:flex;
            align-items:center;
            gap:8px;
            background: rgba(0,0,0,0.35);
            border: 2px solid #1a2a3a;
            border-radius: 4px;
            padding: 6px;
        `;

        const localLabel = document.createElement('span');
        localLabel.textContent = 'You';
        localLabel.style.cssText = 'color:#9fb0c8;font-size:9px;min-width:34px;';
        localWrapper.appendChild(localLabel);

        const localVideo = document.createElement('video');
        localVideo.id = 'localVideo';
        localVideo.autoplay = true;
        localVideo.muted = true;
        localVideo.playsInline = true;
        localVideo.style.cssText = 'width:120px;height:90px;object-fit:cover;border:2px solid #1a2a3a;background:#0a0a0a;border-radius:4px;';
        localWrapper.appendChild(localVideo);

        videoPanel.appendChild(localWrapper);

        // Video container with auto-grid
        const videoContainer = document.createElement('div');
        videoContainer.id = 'videos';
        videoContainer.style.cssText = `
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
            gap: 8px;
            flex: 1;
            overflow-y: auto;
            min-height: 100px;
            max-height: 200px;
            background: rgba(0,0,0,0.4);
            border: 2px solid #1a2a3a;
            border-radius: 4px;
            padding: 6px;
        `;
        videoPanel.appendChild(videoContainer);

        // Chat messages area
        const videoChatMessages = document.createElement('div');
        videoChatMessages.id = 'video-chat-messages';
        videoChatMessages.style.cssText = `
            flex: 1;
            min-height: 80px;
            max-height: 120px;
            overflow-y: auto;
            background: rgba(0,0,0,0.4);
            border: 2px solid #1a2a3a;
            border-radius: 4px;
            padding: 8px;
            font-size: 8px;
            color: #8a9ab0;
        `;
        videoPanel.appendChild(videoChatMessages);

        // Chat input container
        const videoChatInputContainer = document.createElement('div');
        videoChatInputContainer.style.cssText = 'display:flex;gap:6px;';
        videoPanel.appendChild(videoChatInputContainer);

        const videoChatInput = document.createElement('input');
        videoChatInput.id = 'video-chat-input';
        videoChatInput.type = 'text';
        videoChatInput.placeholder = 'Type a message...';
        videoChatInput.style.cssText = `
            flex: 1;
            padding: 6px 8px;
            background: #0a1018;
            border: 2px solid #1a2a3a;
            color: #ccc;
            font-family: 'Press Start 2P', monospace;
            font-size: 7px;
            border-radius: 4px;
        `;
        videoChatInputContainer.appendChild(videoChatInput);

        const videoChatSend = document.createElement('button');
        videoChatSend.id = 'video-chat-send';
        videoChatSend.textContent = '➤';
        videoChatSend.style.cssText = `
            padding: 6px 10px;
            background: linear-gradient(180deg,#e04040,#a01818);
            border: 2px solid #601010;
            color: #fff;
            cursor: pointer;
            border-radius: 4px;
            font-size: 10px;
        `;
        videoChatInputContainer.appendChild(videoChatSend);

        // Minimize functionality
        minimizeBtn.addEventListener('click', () => {
            const isMinimized = videoPanel.dataset.minimized === 'true';
            if (isMinimized) {
                videoPanel.dataset.minimized = false;
                videoPanel.style.height = 'auto';
                videoPanel.style.maxHeight = '400px';
                minimizeBtn.textContent = '−';
            } else {
                videoPanel.dataset.minimized = true;
                videoPanel.style.height = 'auto';
                videoPanel.style.maxHeight = '35px';
                minimizeBtn.textContent = '+';
            }
        });

        // Close video panel
        closeBtn.addEventListener('click', () => {
            videoPanel.style.display = 'none';
            const hangupBtn = document.getElementById('hangup-call');
            const startBtn = document.getElementById('start-call');
            if (hangupBtn) hangupBtn.disabled = true;
            if (startBtn) startBtn.disabled = false;
        });

        // Draggable functionality
        let isDragging = false;
        let dragOffsetX = 0;
        let dragOffsetY = 0;

        panelHeader.addEventListener('mousedown', (e) => {
            isDragging = true;
            dragOffsetX = e.clientX - videoPanel.offsetLeft;
            dragOffsetY = e.clientY - videoPanel.offsetTop;
        });

        document.addEventListener('mousemove', (e) => {
            if (isDragging) {
                videoPanel.style.left = (e.clientX - dragOffsetX) + 'px';
                videoPanel.style.bottom = 'auto';
                videoPanel.style.top = (e.clientY - dragOffsetY) + 'px';
            }
        });

        document.addEventListener('mouseup', () => {
            isDragging = false;
        });

        // Event handlers
        bindChat(videoChatInput,videoChatSend,this.socket);

        startBtn.addEventListener('click', async () => {
            startBtn.disabled = true;
            hangupBtn.disabled = false;
            videoPanel.style.display = 'flex';
            videoPanel.dataset.minimized = false;
            minimizeBtn.textContent = '−';
            videoPanel.style.maxHeight = '400px';
            await this.startVideoCall();
            
            // Notify other players about the call
            if (this.socket && this.socket.connected) {
                console.log('Emitting videoCallStarted event');
                this.socket.emit('videoCallStarted');
            } else {
                console.warn('Socket not connected, cannot emit videoCallStarted');
            }
        });

        hangupBtn.addEventListener('click', () => {
            this.endVideoCall();
            hangupBtn.disabled = true;
            startBtn.disabled = false;
            videoPanel.style.display = 'none';
            
            // Notify other players that we ended the call
            if (this.socket && this.socket.connected) {
                this.socket.emit('videoCallEnded');
            }
        });
    }

    // Show call invite notification
    showCallInvite(data) {
        console.log('showCallInvite called with:', data);
        
        // Remove existing invite if any
        const existingInvite = document.getElementById('call-invite');
        if (existingInvite) existingInvite.remove();

        const invite = document.createElement('div');
        invite.id = 'call-invite';
        invite.style.cssText = `
            position: fixed;
            top: 100px;
            left: 50%;
            transform: translateX(-50%);
            z-index: 10001;
            background: linear-gradient(180deg, rgba(10,20,35,0.98), rgba(5,12,22,0.99));
            border: 3px solid #ff4d4d;
            box-shadow: 0 0 20px rgba(255,77,77,0.4), 6px 6px 0 #000;
            border-radius: 8px;
            padding: 16px 24px;
            font-family: 'Press Start 2P', monospace;
            text-align: center;
            animation: slideDown 0.3s ease-out;
        `;

        invite.innerHTML = `
            <style>
                @keyframes slideDown {
                    from { transform: translateX(-50%) translateY(-20px); opacity: 0; }
                    to { transform: translateX(-50%) translateY(0); opacity: 1; }
                }
                @keyframes pulse-glow {
                    0%, 100% { box-shadow: 0 0 10px rgba(255,77,77,0.4); }
                    50% { box-shadow: 0 0 25px rgba(255,77,77,0.7); }
                }
                #call-invite { animation: slideDown 0.3s ease-out, pulse-glow 2s infinite; }
            </style>
            <div style="color:#ff4d4d;font-size:12px;margin-bottom:10px;">📹 Video Call</div>
            <div style="color:#9fb0c8;font-size:9px;margin-bottom:14px;">
                <span class="caller-name" style="color:#fff;"></span> started a video call
            </div>
            <div style="display:flex;gap:10px;justify-content:center;">
                <button id="join-call-btn" style="
                    padding: 8px 16px;
                    background: linear-gradient(180deg,#4caf50,#2e7d32);
                    border: 2px solid #1b5e20;
                    color: #fff;
                    font-family: 'Press Start 2P', monospace;
                    font-size: 9px;
                    cursor: pointer;
                    border-radius: 4px;
                    box-shadow: 3px 3px 0 #000;
                ">✓ Join</button>
                <button id="decline-call-btn" style="
                    padding: 8px 16px;
                    background: linear-gradient(180deg,#2b3b5a,#111827);
                    border: 2px solid #071228;
                    color: #9fb0c8;
                    font-family: 'Press Start 2P', monospace;
                    font-size: 9px;
                    cursor: pointer;
                    border-radius: 4px;
                    box-shadow: 3px 3px 0 #000;
                ">✕ Later</button>
            </div>
        `;

        invite.querySelector('.caller-name').textContent=data.playerName;
        document.body.appendChild(invite);

        // Play notification sound (optional beep)
        this.playNotificationSound();

        // Join button handler
        document.getElementById('join-call-btn').addEventListener('click', async () => {
            invite.remove();
            const startBtn = document.getElementById('start-call');
            const hangupBtn = document.getElementById('hangup-call');
            const videoPanel = document.getElementById('video-panel');
            
            if (startBtn) startBtn.disabled = true;
            if (hangupBtn) hangupBtn.disabled = false;
            if (videoPanel) {
                videoPanel.style.display = 'flex';
                videoPanel.dataset.minimized = false;
            }
            await this.startVideoCall();
        });

        // Decline button handler
        document.getElementById('decline-call-btn').addEventListener('click', () => {
            invite.remove();
        });

        // Auto-dismiss after 15 seconds
        setTimeout(() => {
            if (document.getElementById('call-invite')) {
                invite.remove();
            }
        }, 15000);
    }

    // Play a subtle notification sound
    playNotificationSound() {
        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
            oscillator.frequency.setValueAtTime(1000, audioContext.currentTime + 0.1);
            oscillator.frequency.setValueAtTime(800, audioContext.currentTime + 0.2);
            
            gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
            
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.3);
        } catch (e) {
            // Audio not supported or blocked
        }
    }

    // --- WebRTC Methods ---
    async startVideoCall() {
        try {
            this.localStream = await this.getLocalMediaStream();
            
            const localVideo = document.getElementById('localVideo');
            if (localVideo && this.localStream) {
                localVideo.srcObject = this.localStream;
            }

            if (!this.localStream) {
                this.addSystemMessage('No camera/mic — view-only mode', 'info');
            }

            // Create offers for all existing players
            const peerIds = Array.from(this.players.keys());
            for (const peerId of peerIds) {
                await this.createAndSendOffer(peerId);
            }

            this.addSystemMessage('Video call started', 'info');
        } catch (err) {
            console.error('startVideoCall error:', err);
            this.addSystemMessage('Video call failed: ' + err.message, 'info');
        }
    }

    async getLocalMediaStream() {
        if (!navigator.mediaDevices?.getUserMedia) {
            console.warn('getUserMedia not available');
            return null;
        }

        // Check available devices
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const hasVideo = devices.some(d => d.kind === 'videoinput');
            const hasAudio = devices.some(d => d.kind === 'audioinput');

            if (hasVideo && hasAudio) {
                try { return await navigator.mediaDevices.getUserMedia({ video: true, audio: true }); } catch (e) {}
            }
            if (hasAudio) {
                try { return await navigator.mediaDevices.getUserMedia({ video: false, audio: true }); } catch (e) {}
            }
            if (hasVideo) {
                try { return await navigator.mediaDevices.getUserMedia({ video: true, audio: false }); } catch (e) {}
            }
        } catch (e) {
            console.warn('Device enumeration failed:', e);
        }

        return null;
    }

    async createAndSendOffer(targetPeerId) {
        const config = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
        const pc = new RTCPeerConnection(config);
        this.peerConnections.set(targetPeerId, pc);

        if (this.localStream) {
            this.localStream.getTracks().forEach(track => pc.addTrack(track, this.localStream));
        }

        pc.ontrack = (evt) => {
            this.attachRemoteStream(targetPeerId, evt.streams[0]);
        };

        pc.onicecandidate = (event) => {
            if (event.candidate && this.socket) {
                this.socket.emit('webrtc-ice-candidate', {
                    target: targetPeerId,
                    candidate: event.candidate,
                    from: this.socket.id
                });
            }
        };

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        if (this.socket) {
            this.socket.emit('webrtc-offer', {
                target: targetPeerId,
                offer: pc.localDescription,
                from: this.socket.id
            });
        }
    }

    attachRemoteStream(peerId, stream) {
        const id = `remote_${peerId}`;
        const wrapperId = `wrapper_${peerId}`;
        let wrapper = document.getElementById(wrapperId);
        
        if (!wrapper) {
            const container = document.getElementById('videos');
            if (!container) return;

            // Create wrapper with name label
            wrapper = document.createElement('div');
            wrapper.id = wrapperId;
            wrapper.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px;';
            
            // Player name label
            const nameLabel = document.createElement('span');
            nameLabel.className = 'video-name-label';
            nameLabel.textContent = this.players.get(peerId)?.displayName || 'Guest';
            nameLabel.style.cssText = 'color:#ff2d2d;font-size:8px;text-shadow:1px 1px 0 #000;';
            wrapper.appendChild(nameLabel);

            // Video element
            const video = document.createElement('video');
            video.id = id;
            video.autoplay = true;
            video.playsInline = true;
            video.style.cssText = 'width:140px;height:105px;object-fit:cover;border:2px solid #1a2a3a;background:#0a0a0a;border-radius:4px;';
            wrapper.appendChild(video);
            
            container.appendChild(wrapper);
            this.remoteVideoElements.set(id, video);
        }

        const video = this.remoteVideoElements.get(id);
        if (video) {
            video.srcObject = stream;
        }
    }

    // Remove a specific remote player's video
    removeRemoteVideo(peerId) {
        const videoId = `remote_${peerId}`;
        const wrapperId = `wrapper_${peerId}`;
        const wrapper = document.getElementById(wrapperId);
        if (wrapper) {
            try {
                wrapper.remove();
            } catch (e) {}
        }
        const video = this.remoteVideoElements.get(videoId);
        if (video) {
            try {
                video.srcObject = null;
            } catch (e) {}
            this.remoteVideoElements.delete(videoId);
        }
        
        // Close peer connection for this player
        const pc = this.peerConnections.get(peerId);
        if (pc) {
            try { pc.close(); } catch (e) {}
            this.peerConnections.delete(peerId);
        }
        
        this.addSystemMessage(`A player left the video call`, 'info');
    }

    endVideoCall() {
        // Close all peer connections
        this.peerConnections.forEach(pc => { try { pc.close(); } catch (e) {} });
        this.peerConnections.clear();

        // Remove remote videos
        this.remoteVideoElements.forEach(v => { try { v.remove(); } catch (e) {} });
        this.remoteVideoElements.clear();

        // Stop local stream
        if (this.localStream) {
            this.localStream.getTracks().forEach(t => t.stop());
            this.localStream = null;
        }

        const localVideo = document.getElementById('localVideo');
        if (localVideo) localVideo.srcObject = null;

        // Hide video panel
        const videoPanel = document.getElementById('video-panel');
        if (videoPanel) videoPanel.style.display = 'none';

        this.addSystemMessage('Video call ended', 'info');
    }

    // --- WebRTC Signaling Handlers ---
    setupWebRTCSignaling() {
        if (!this.socket) return;

        // Listen for video call invites
        this.socket.on('videoCallInvite', (data) => {
            console.log('Received videoCallInvite:', data);
            this.showCallInvite(data);
        });
        
        // Listen for video call ended - remove that player's video
        this.socket.on('videoCallEnded', (data) => {
            console.log('Player ended video call:', data.from);
            this.removeRemoteVideo(data.from);
        });
        
        console.log('WebRTC signaling listeners set up');

        this.socket.on('webrtc-offer', async ({ offer, from }) => {
            try {
                const config = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
                const pc = new RTCPeerConnection(config);
                this.peerConnections.set(from, pc);

                // Get local stream if not already
                if (!this.localStream) {
                    this.localStream = await this.getLocalMediaStream();
                    const localVideo = document.getElementById('localVideo');
                    if (localVideo && this.localStream) localVideo.srcObject = this.localStream;
                }

                if (this.localStream) {
                    this.localStream.getTracks().forEach(track => pc.addTrack(track, this.localStream));
                }

                pc.ontrack = (evt) => this.attachRemoteStream(from, evt.streams[0]);

                pc.onicecandidate = (event) => {
                    if (event.candidate && this.socket) {
                        this.socket.emit('webrtc-ice-candidate', {
                            target: from,
                            candidate: event.candidate,
                            from: this.socket.id
                        });
                    }
                };

                await pc.setRemoteDescription(new RTCSessionDescription(offer));
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);

                this.socket.emit('webrtc-answer', {
                    target: from,
                    answer: pc.localDescription,
                    from: this.socket.id
                });

                // Enable hangup button since we're now in a call
                const hangupBtn = document.getElementById('hangup-call');
                const startBtn = document.getElementById('start-call');
                if (hangupBtn) hangupBtn.disabled = false;
                if (startBtn) startBtn.disabled = true;

            } catch (err) {
                console.error('Error handling offer:', err);
            }
        });

        this.socket.on('webrtc-answer', async ({ answer, from }) => {
            const pc = this.peerConnections.get(from);
            if (pc) {
                try {
                    await pc.setRemoteDescription(new RTCSessionDescription(answer));
                } catch (err) {
                    console.error('Error setting answer:', err);
                }
            }
        });

        this.socket.on('webrtc-ice-candidate', async ({ candidate, from }) => {
            const pc = this.peerConnections.get(from);
            if (pc && candidate) {
                try {
                    await pc.addIceCandidate(new RTCIceCandidate(candidate));
                } catch (err) {
                    console.warn('Error adding ICE candidate:', err);
                }
            }
        });
    }

    update(time,delta) {
        const player=this.myPlayer;
        if(!player) return;
        const blend=Math.min(1,delta/32);
        this.street?.update(time,delta,blend);
        const humans=[player,...this.players.values()].filter(p=>p.visible);
        for(const peer of [...humans,...this.walkers]){
            peer.walk(Phaser.Math.Linear(peer.x,peer.target.x,blend),
                Phaser.Math.Linear(peer.y,peer.target.y,blend),time);
        }
        for(const bot of this.walkers){
            const nearPost=this.street && ((bot.y<192 && Math.abs(bot.x-307)<48) ||
                (bot.y>263 && Math.abs(bot.x-415)<46));
            bot.nameTag.visible=!nearPost && !humans.some(p=>Math.abs(p.y-bot.y)<34 &&
                Math.abs(p.x-bot.x)<(p.nameTag.width+bot.nameTag.width)/2+8);
        }
        this.dogs.forEach(dog=>dog.update(time,blend));
        const nearDesk=Boolean(player.target.seated && player.target.y>(this.guide?810:340));
        document.body.classList.toggle('near-lower-desk',nearDesk);
        const {button}=this.controls;
        const dog=nearbyDog(player.target,this.walkers.map(w=>w.target));
        const action=atCounter(this.worldName,player.target)?'Coffee':player.target.seated?'Stand':
            this.guide && nearbySeat(player.target)?'Sit':dog>=0?'Pet '+this.dogs[dog].name:'Wave';
        if(button.textContent!==action+' [E]') button.textContent=action+' [E]';
        let dx=0, dy=0;
        if(!document.querySelector('dialog[open]') && !document.activeElement.matches('input,textarea')){
            const {up,down,left,right}=this.keys;
            const {W,A,S,D}=this.wasd;
            dx=(right.isDown||D.isDown)-(left.isDown||A.isDown);
            dy=(down.isDown||S.isDown)-(up.isDown||W.isDown);
            if(this.controls.dx || this.controls.dy){
                dx=this.controls.dx;
                dy=this.controls.dy;
            }
            const pointer=this.input.activePointer;
            if(pointer.isDown && pointer.downElement===this.game.canvas){
                const goal=this.cameras.main.getWorldPoint(pointer.x,pointer.y);
                if(Math.hypot(goal.x-player.x,goal.y-player.y)>5){
                    dx=goal.x-player.x;
                    dy=goal.y-player.y;
                }
            }
        }
        // A held key or tap should not carry someone straight back into traffic.
        if(this.waitForRelease){
            this.waitForRelease=!!(dx || dy);
            dx=dy=0;
        }
        const length=Math.hypot(dx,dy)||1;
        dx/=length;
        dy/=length;
        const last=this.lastDirection;
        if(dx!==last.dx || dy!==last.dy || ((dx || dy) && time-last.time>120)){
            socket.emit('direction',{dx,dy});
            this.lastDirection={dx,dy,time};
        }
    }
}
