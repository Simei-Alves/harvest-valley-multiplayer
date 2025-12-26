
import { GameEngine } from './GameEngine';
import { RemotePlayer } from '../types';

// Declare PeerJS types since we are loading via CDN
declare const Peer: any;

type PacketType = 'JOIN' | 'UPDATE' | 'WORLD_STATE' | 'CHAT';

interface Packet {
    type: PacketType;
    payload: any;
    senderId?: string;
}

// HARDCODED ROOM ID - This acts as the "Server" address
// Everyone tries to claim this ID first. If taken, they connect to it.
const FIXED_SERVER_ID = "harvest-valley-rpg-master-v1";

export class NetworkManager {
    private engine: GameEngine;
    private peer: any; // PeerJS instance
    private connections: any[] = []; // For Host: list of client connections
    private hostConnection: any = null; // For Client: connection to host
    
    private myPeerId: string = '';
    private isHost: boolean = false;
    private username: string = "Guest";
    private updateInterval: any;

    constructor(engine: GameEngine) {
        this.engine = engine;
    }

    public async initialize(username: string): Promise<string> {
        this.username = username;
        this.engine.player.name = username;

        return new Promise((resolve, reject) => {
            console.log("Network: Attempting to become Host...");
            
            // 1. Try to initialize as the Master Server
            this.peer = new Peer(FIXED_SERVER_ID, { debug: 1 });

            // SUCCESS: We successfully claimed the Server ID. We are the Host.
            this.peer.on('open', (id: string) => {
                this.myPeerId = id;
                this.isHost = true;
                this.engine.player.id = id;
                this.setupHost();
                this.startStateLoop();
                console.log("Network: I am the HOST (Server).");
                resolve(id);
            });

            // ERROR: The ID is likely taken. We are a Client.
            this.peer.on('error', (err: any) => {
                if (err.type === 'unavailable-id') {
                    console.log("Network: Server exists. Switching to Client mode...");
                    // Destroy the failed attempt
                    this.peer.destroy();
                    // Initialize as a random client
                    this.initializeAsClient().then(resolve).catch(reject);
                } else {
                    console.error("PeerJS Error:", err);
                    this.engine.addChatMessage({
                        id: 'sys-err', sender: 'System', text: 'Network Error: ' + err.type, timestamp: Date.now(), isSystem: true
                    });
                    reject(err);
                }
            });
        });
    }

    private initializeAsClient(): Promise<string> {
        return new Promise((resolve, reject) => {
            // Create a random ID for the client
            this.peer = new Peer(undefined, { debug: 1 });

            this.peer.on('open', (id: string) => {
                this.myPeerId = id;
                this.isHost = false;
                this.engine.player.id = id;
                
                // Automatically connect to the fixed server ID
                this.connectToHost(FIXED_SERVER_ID);
                this.startStateLoop();
                resolve(id);
            });

            this.peer.on('error', (err: any) => {
                console.error("Client Peer Error:", err);
                reject(err);
            });
        });
    }

    // --- HOST LOGIC ---

    private setupHost() {
        this.engine.addChatMessage({
            id: 'sys-host', sender: 'System', text: `You are the Host! Don't close this tab or others will disconnect.`, timestamp: Date.now(), isSystem: true
        });

        this.peer.on('connection', (conn: any) => {
            console.log("Network: New player connected:", conn.peer);
            this.connections.push(conn);

            conn.on('data', (data: Packet) => {
                this.handleDataAsHost(data, conn.peer);
            });

            conn.on('close', () => {
                console.log("Network: Client disconnected:", conn.peer);
                this.connections = this.connections.filter(c => c.peer !== conn.peer);
                this.engine.removeRemotePlayer(conn.peer);
            });
        });
    }

    private handleDataAsHost(packet: Packet, senderId: string) {
        if (packet.type === 'UPDATE') {
            // Client sent their state
            const playerData = packet.payload;
            // Update local engine view of this remote player
            this.engine.updateRemotePlayer({
                ...playerData,
                id: senderId, // Ensure ID matches connection
                lastUpdate: Date.now()
            });
        }
        else if (packet.type === 'CHAT') {
             // Broadcast chat to everyone (including self)
             const chatMsg = packet.payload;
             this.engine.addChatMessage(chatMsg); // Local display
             this.broadcast({ type: 'CHAT', payload: chatMsg, senderId: senderId }); // Relay
        }
    }

    private broadcast(packet: Packet) {
        this.connections.forEach(conn => {
            if (packet.senderId !== conn.peer) {
                conn.send(packet);
            }
        });
    }

    // --- CLIENT LOGIC ---

    private connectToHost(hostId: string) {
        console.log(`Network: Connecting to server ${hostId}...`);
        this.hostConnection = this.peer.connect(hostId);

        this.hostConnection.on('open', () => {
            console.log("Network: Connected to Server!");
            this.engine.addChatMessage({
                id: 'sys-conn', sender: 'System', text: 'Joined the World.', timestamp: Date.now(), isSystem: true
            });
        });

        this.hostConnection.on('data', (data: Packet) => {
            this.handleDataAsClient(data);
        });

        this.hostConnection.on('close', () => {
            console.log("Network: Disconnected from Host.");
            this.engine.addChatMessage({
                id: 'sys-dis', sender: 'System', text: 'Lost connection to server. Please refresh.', timestamp: Date.now(), isSystem: true
            });
            // Clean up world
            this.engine.remotePlayers.clear();
        });

        this.hostConnection.on('error', (err: any) => {
             console.error("Connection Error:", err);
             this.engine.addChatMessage({
                id: 'sys-err-conn', sender: 'System', text: 'Could not reach server. It might be full or down.', timestamp: Date.now(), isSystem: true
            });
        });
    }

    private handleDataAsClient(packet: Packet) {
        if (packet.type === 'WORLD_STATE') {
            // Host sent all players
            const allPlayers = packet.payload;
            
            // Mark current players to detect disconnects (basic gc)
            const currentIds = new Set();

            allPlayers.forEach((p: any) => {
                if (p.id === this.myPeerId) return; // Ignore self
                currentIds.add(p.id);
                this.engine.updateRemotePlayer({
                    ...p,
                    lastUpdate: Date.now()
                });
            });

            // Optional: Cleanup players not in packet (if we wanted strict sync)
        } 
        else if (packet.type === 'CHAT') {
            this.engine.addChatMessage(packet.payload);
        }
    }

    // --- SHARED LOOP ---

    private startStateLoop() {
        // Run at 15-20 TPS
        this.updateInterval = setInterval(() => {
            if (this.isHost) {
                // 1. Gather all data (Self + All Remotes)
                const worldState: RemotePlayer[] = [];
                
                // Add Host (Self)
                worldState.push({
                    ...this.engine.player,
                    id: this.myPeerId,
                    lastUpdate: Date.now()
                } as RemotePlayer);

                // Add all known clients
                this.engine.remotePlayers.forEach(rp => {
                    worldState.push(rp);
                });

                // 2. Broadcast to all clients
                this.connections.forEach(conn => {
                    if (conn.open) {
                        conn.send({
                            type: 'WORLD_STATE',
                            payload: worldState
                        });
                    }
                });

            } else {
                // CLIENT
                if (this.hostConnection && this.hostConnection.open) {
                    // Send my state to host
                    this.hostConnection.send({
                        type: 'UPDATE',
                        payload: {
                            ...this.engine.player,
                            id: this.myPeerId
                        }
                    });
                }
            }
        }, 50);
    }

    public sendChat(text: string) {
        const msg = {
            id: `msg-${Date.now()}-${this.myPeerId}`,
            sender: this.username,
            text: text,
            timestamp: Date.now()
        };

        if (this.isHost) {
            // Display locally
            this.engine.addChatMessage(msg);
            // Broadcast to all clients
            this.broadcast({ type: 'CHAT', payload: msg, senderId: this.myPeerId });
        } else {
            // Send to host
            this.engine.addChatMessage(msg);
            if (this.hostConnection && this.hostConnection.open) {
                this.hostConnection.send({ type: 'CHAT', payload: msg });
            }
        }
    }

    public disconnect() {
        if (this.updateInterval) clearInterval(this.updateInterval);
        if (this.peer) this.peer.destroy();
    }
}
