
import React, { useEffect, useRef, useState } from 'react';
import { assetManager } from './services/AssetManager';
import { TileRenderer } from './services/TileRenderer';
import { GameEngine } from './services/GameEngine';
import { NetworkManager } from './services/NetworkManager'; // New Service
import { VirtualJoystick } from './components/VirtualJoystick';
import { Toolbar } from './components/Toolbar';
import { Inventory } from './components/Inventory';
import { InteractionDebugger } from './components/InteractionDebugger';
import { LoginScreen } from './components/LoginScreen'; // New Component
import { ChatOverlay } from './components/ChatOverlay'; // New Component
import { ToolType, MapDataRaw, InventoryItem, PlayerState, FishingState, Direction, ChatMessage } from './types';
import { UI_ASSETS_PATH } from './constants';

// --- HELPER COMPONENT FOR 9-SLICE FRAME ---
const PixelFrame: React.FC<{ children?: React.ReactNode; scale?: number }> = ({ children, scale = 3 }) => {
    // Spritesheet mapping based on user request (1-based index)
    // Row 1: 0px | Row 2: 16px | Row 3: 32px
    // Col 1: 0px | Col 2: 16px | Col 3: 32px
    const src = `${UI_ASSETS_PATH}Inventory/Slots.png`;
    const TS = 16; // Tile Size
    
    // Grid parts configuration [dx, dy, sx, sy]
    const parts = [
        // Row 1
        { id: 'tl', x: 0, y: 0, sx: 0, sy: 0 },
        { id: 'tm', x: 1, y: 0, sx: 16, sy: 0 },
        { id: 'tr', x: 2, y: 0, sx: 32, sy: 0 },
        // Row 2
        { id: 'ml', x: 0, y: 1, sx: 0, sy: 16 },
        { id: 'mm', x: 1, y: 1, sx: 16, sy: 16 }, // Center
        { id: 'mr', x: 2, y: 1, sx: 32, sy: 16 },
        // Row 3
        { id: 'bl', x: 0, y: 2, sx: 0, sy: 32 },
        { id: 'bm', x: 1, y: 2, sx: 16, sy: 32 },
        { id: 'br', x: 2, y: 2, sx: 32, sy: 32 },
    ];

    return (
        <div style={{ position: 'relative', width: TS * scale * 3, height: TS * scale * 3 }}>
            {/* FRAME LAYER: Rendered at 1x then scaled up to ensure pixel perfection */}
            <div style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: TS * 3,
                height: TS * 3,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
                pointerEvents: 'none'
            }}>
                {parts.map(p => (
                    <div
                        key={p.id}
                        style={{
                            position: 'absolute',
                            left: p.x * TS,
                            top: p.y * TS,
                            width: TS,
                            height: TS,
                            backgroundImage: `url('${src}')`,
                            backgroundPosition: `-${p.sx}px -${p.sy}px`,
                            backgroundSize: '224px 288px', // Original size, no scaling here
                            imageRendering: 'pixelated',
                            backgroundRepeat: 'no-repeat'
                        }}
                    />
                ))}
            </div>
            
            {/* CONTENT LAYER: Positioned physically to match the scaled middle tile */}
            <div style={{
                position: 'absolute',
                top: TS * scale,
                left: TS * scale,
                width: TS * scale,
                height: TS * scale,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 10
            }}>
                {children}
            </div>
        </div>
    );
};


const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Login State
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState('');

  const [selectedTool, setSelectedTool] = useState<ToolType>(ToolType.Hand);
  const [showInventory, setShowInventory] = useState(false);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [money, setMoney] = useState(0); // Player Currency (Miris)
  
  // Selected Inventory Slot Index
  const [selectedSlotIndex, setSelectedSlotIndex] = useState<number | null>(null);

  // Chat State
  const [showChat, setShowChat] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  // New State for Fish Deposit Button
  const [showFishButton, setShowFishButton] = useState(false);
  const showFishButtonRef = useRef(false);

  // State for Sell Button (Shop)
  const [showSellButton, setShowSellButton] = useState(false);
  const showSellButtonRef = useRef(false);

  // State for Action Button Label (USE vs GRAB vs DROP)
  const [actionButtonText, setActionButtonText] = useState("USE");
  const actionButtonTextRef = useRef("USE");

  const [debugMode, setDebugMode] = useState(false);
  
  // Interaction Debugger State
  const [showTargetDebugger, setShowTargetDebugger] = useState(false);
  
  // Debug Player Pos
  const [playerPos, setPlayerPos] = useState({ x: 0, y: 0 });

  // Finalized Ladder Bounds
  const [ladderBounds] = useState({ x: 0.4, y: 0.5, w: 0.2, h: 1 });
  
  // Finalized HUD Config
  const [hudConfig] = useState({ mt: 0, pr: 8 });

  // Finalized UI Positions
  const [invPos] = useState({ x: -156, y: 4 });
  const [activeItemPos] = useState({ x: 35, y: 8 });

  const engineRef = useRef<GameEngine | null>(null);
  const networkRef = useRef<NetworkManager | null>(null);
  const rendererRef = useRef<TileRenderer | null>(null);
  const requestRef = useRef<number>(0);
  
  const joystickVectorRef = useRef({ x: 0, y: 0 });
  const keysPressedRef = useRef<Set<string>>(new Set());
  
  const selectedToolRef = useRef<ToolType>(ToolType.Hand);
  const previousTimeRef = useRef<number>(0);
  const debugModeRef = useRef(false);
  const isChatOpenRef = useRef(false); // Ref for loop access

  // Hooked State for UI overlay
  const [isHooked, setIsHooked] = useState(false);

  useEffect(() => {
    debugModeRef.current = debugMode;
  }, [debugMode]);
  
  useEffect(() => {
      isChatOpenRef.current = showChat;
  }, [showChat]);

  useEffect(() => {
      // Sync ladder bounds with engine when changed
      if (engineRef.current) {
          engineRef.current.ladderBounds = ladderBounds;
      }
  }, [ladderBounds]);

  useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
          // If Chat is open, ignore game controls
          if (isChatOpenRef.current) return;

          // Toggle Chat with ENTER
          if (e.key === 'Enter') {
              e.preventDefault();
              setShowChat(true);
              return;
          }

          keysPressedRef.current.add(e.key.toLowerCase());
          
          // Toggle Debugger with Key 'O'
          if (e.key.toLowerCase() === 'o') {
              setShowTargetDebugger(prev => !prev);
          }
      };
      const handleKeyUp = (e: KeyboardEvent) => {
          // If Chat is open, ignore game controls
          if (isChatOpenRef.current) return;

          keysPressedRef.current.delete(e.key.toLowerCase());
      };

      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('keyup', handleKeyUp);
      
      return () => {
          window.removeEventListener('keydown', handleKeyDown);
          window.removeEventListener('keyup', handleKeyUp);
      };
  }, []);

  const handleLogin = async (name: string) => {
      setUsername(name);
      
      if (networkRef.current) {
          try {
             // Initialize Auto-Host/Client logic
             await networkRef.current.initialize(name);
             setIsLoggedIn(true);
          } catch (e) {
              alert("Failed to connect: " + e);
              setIsLoggedIn(false); // Reset on failure
          }
      }
  };

  const handleChatSend = (text: string) => {
      if (networkRef.current) {
          networkRef.current.sendChat(text);
      }
  };

  useEffect(() => {
    const initGame = async () => {
      let mapData: MapDataRaw;

      try {
        console.log("Loading project.json...");
        const response = await fetch('/assets/world/project.json');
        
        if (!response.ok) {
            throw new Error(`Failed to load project.json: ${response.status} ${response.statusText}`);
        }
        
        mapData = await response.json();
        console.log("Successfully loaded map data.");

      } catch (err: any) {
        console.error("Critical Error loading map:", err);
        setError(err.message || "Failed to load game data");
        setLoading(false);
        return;
      }

      try {
        await assetManager.loadMapAssets(mapData);
      } catch (assetErr) {
        console.error("Error loading assets:", assetErr);
      }
      
      engineRef.current = new GameEngine(mapData);
      engineRef.current.ladderBounds = ladderBounds; // Init bounds
      networkRef.current = new NetworkManager(engineRef.current);
      setMoney(engineRef.current.money);

      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) {
          rendererRef.current = new TileRenderer(ctx, mapData, assetManager);
          
          const resize = () => {
            if (canvasRef.current && rendererRef.current) {
                canvasRef.current.width = window.innerWidth;
                canvasRef.current.height = window.innerHeight;
                rendererRef.current.resize(window.innerWidth, window.innerHeight);
            }
          };
          window.addEventListener('resize', resize);
          resize();
        }
      }

      setLoading(false);
      requestRef.current = requestAnimationFrame(gameLoop);
    };

    initGame();

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  const gameLoop = (time: number) => {
    if (engineRef.current && rendererRef.current) {
        // ... (placeholder for initialization loop, logic moved to gameLoopRef below)
    }
    requestRef.current = requestAnimationFrame(gameLoop);
  };
  
  const selectedSlotIndexRef = useRef<number | null>(null);
  
  useEffect(() => {
      selectedSlotIndexRef.current = selectedSlotIndex;
  }, [selectedSlotIndex]);

  // Redefine Game Loop to use refs properly
  const gameLoopRef = useRef<(time: number) => void>(null);
  gameLoopRef.current = (time: number) => {
       if (engineRef.current && rendererRef.current) {
          if (previousTimeRef.current === 0) previousTimeRef.current = time;
          const dt = Math.min(time - previousTimeRef.current, 50);
          previousTimeRef.current = time;

          // Input Logic (Disable if Chat is Open)
          let dx = 0, dy = 0;
          if (!isChatOpenRef.current && isLoggedIn) {
              if (keysPressedRef.current.has('w')) dy -= 1;
              if (keysPressedRef.current.has('s')) dy += 1;
              if (keysPressedRef.current.has('a')) dx -= 1;
              if (keysPressedRef.current.has('d')) dx += 1;
              if (dx || dy) { const l = Math.sqrt(dx*dx+dy*dy); dx/=l; dy/=l; }
              if (joystickVectorRef.current.x || joystickVectorRef.current.y) { dx=joystickVectorRef.current.x; dy=joystickVectorRef.current.y; }
          }

          engineRef.current.update(dt, {x:dx, y:dy});
          
          if ((engineRef.current.player.state === PlayerState.Swim || engineRef.current.player.state === PlayerState.SwimIdle) 
              && selectedToolRef.current !== ToolType.None) {
              setSelectedTool(ToolType.None);
          }

          // Resolve Active Item
          let activeItem = undefined;
          if (selectedSlotIndexRef.current !== null && engineRef.current.inventory[selectedSlotIndexRef.current]) {
              activeItem = engineRef.current.inventory[selectedSlotIndexRef.current];
          }
          
          // Check for Targeting Crate to show Fish Button
          const targetCrate = engineRef.current.targetCrate;
          const isTargetingCrate = !!targetCrate;
          
          if (isTargetingCrate !== showFishButtonRef.current) {
              showFishButtonRef.current = isTargetingCrate;
              setShowFishButton(isTargetingCrate);
          }

          // Check for Shop Proximity to show Sell Button
          const isNearShop = engineRef.current.isNearShop;
          if (isNearShop !== showSellButtonRef.current) {
              showSellButtonRef.current = isNearShop;
              setShowSellButton(isNearShop);
          }
          
          // Check Crate Interaction to update Action Button Label
          const isCarryingCrate = !!engineRef.current.player.carriedItem && engineRef.current.player.carriedItem.includes('crate');
          let newActionText = "USE";
          
          if (isCarryingCrate) {
              newActionText = "DROP";
          } else if (isTargetingCrate) {
              newActionText = "GRAB";
          }
          
          if (newActionText !== actionButtonTextRef.current) {
              actionButtonTextRef.current = newActionText;
              setActionButtonText(newActionText);
          }

          // Get shared interaction target to ensure selector box matches logic
          const interactionTarget = engineRef.current.interactionTarget;

          rendererRef.current.render(
              { x: 0, y: 0 },
              engineRef.current.farmingState,
              engineRef.current.player,
              engineRef.current.effects,
              engineRef.current.drops,
              selectedToolRef.current,
              time,
              debugModeRef.current,
              engineRef.current.particles,
              ladderBounds,
              engineRef.current.ladderTiles,
              engineRef.current.swimmableTiles,
              engineRef.current.fishCrates,
              activeItem, // PASS ACTIVE ITEM
              interactionTarget, // PASS TARGET FOR SELECTOR BOX
              targetCrate, // PASS FOUND CRATE FOR DEBUG VISUALIZATION
              engineRef.current.chickens, // PASS CHICKENS
              engineRef.current.remotePlayers // PASS REMOTE PLAYERS
          );

           if (engineRef.current.inventory !== inventoryItems) setInventoryItems([...engineRef.current.inventory]);
           if (engineRef.current.money !== money) setMoney(engineRef.current.money);
           if ((engineRef.current.player.fishingState === FishingState.Hooked) !== isHooked) setIsHooked(engineRef.current.player.fishingState === FishingState.Hooked);
           
           // Sync chat if changed
           if (engineRef.current.chatMessages !== chatMessages) setChatMessages([...engineRef.current.chatMessages]);

           // Update debug stats
           if (showTargetDebugger) {
              setPlayerPos({ x: engineRef.current.player.x, y: engineRef.current.player.y });
           }
       }
       requestRef.current = requestAnimationFrame((t) => gameLoopRef.current && gameLoopRef.current(t));
  }

  // Kick off loop
  useEffect(() => {
      if (!loading && engineRef.current) {
          requestRef.current = requestAnimationFrame((t) => gameLoopRef.current && gameLoopRef.current(t));
      }
      return () => { if(requestRef.current) cancelAnimationFrame(requestRef.current); };
  }, [loading]);


  const handleJoystickMove = (vector: { x: number; y: number }) => {
    joystickVectorRef.current = vector;
  };

  const handleActionPress = () => {
    if (!isLoggedIn) return;
    // Determine currently selected item based on slot index
    let selectedItem = undefined;
    if (selectedSlotIndex !== null && engineRef.current) {
        selectedItem = engineRef.current.inventory[selectedSlotIndex];
    }

    engineRef.current?.performAction(selectedToolRef.current, selectedItem);
    
    // Immediate UI update for Hooked state to make it snappy
    if (engineRef.current?.player.fishingState !== FishingState.Hooked) {
        setIsHooked(false);
    }
  };
  
  const handleFishPress = () => {
      engineRef.current?.depositFish();
  };

  const handleSellPress = () => {
      engineRef.current?.sellFish();
  };

  useEffect(() => {
    selectedToolRef.current = selectedTool;
    if (engineRef.current) {
        engineRef.current.setTool(selectedTool);
    }
  }, [selectedTool]);

  // Derived active item for HUD
  const activeItem = (selectedSlotIndex !== null && inventoryItems[selectedSlotIndex]) ? inventoryItems[selectedSlotIndex] : null;

  // Determine font size based on money length
  const getMoneyFontSize = () => {
      const len = money.toString().length;
      if (len <= 4) return '8px';
      if (len <= 6) return '6px';
      return '5px';
  };

  if (error) {
      return (
        <div className="relative w-full h-screen bg-slate-900 flex items-center justify-center">
            <div className="bg-red-900/50 border border-red-500 p-6 rounded-lg max-w-md text-center">
                <h2 className="text-red-400 text-xl font-bold mb-2">Game Error</h2>
                <p className="text-red-200 mb-4">{error}</p>
                <p className="text-slate-400 text-sm">Please ensure /assets/world/project.json exists.</p>
            </div>
        </div>
      );
  }

  // Get UI asset source or fallback
  const uiImgSrc = assetManager.getImage('ui_general')?.src || `${UI_ASSETS_PATH}0.2.png`;
  const hudImgSrc = assetManager.getImage('ui_hud')?.src || `${UI_ASSETS_PATH}HUD.png`;
  // HUD Icon logic
  const getHudIconStyle = () => {
      if (!activeItem) return {};
      if (activeItem.id === 'sunflower_seed') return {
          backgroundImage: `url('/assets/Farm Crops/Summer Crops.png')`,
          backgroundPosition: '0px -48px'
      };
      if (activeItem.id.startsWith('fish_')) return {
          backgroundImage: `url('/assets/Josh/Fishing/Fish.png')`,
          backgroundPosition: `-${activeItem.srcX * 16}px 0px`
      };
      if (activeItem.id === 'crate' || activeItem.id === 'crate_full') return {
          backgroundImage: `url('/assets/Josh/Pick Up Itens/Idle Box.png')`,
          backgroundPosition: `0px 0px`,
          width: 64, height: 64, // 64x64 source
          transform: 'scale(0.35)' // Scale to fit 16x16 box (roughly 1/3)
      };
      return {
          backgroundImage: `url('/assets/Icons/Weapons/14.png')`,
          backgroundPosition: `-${activeItem.srcX * 16}px -${activeItem.srcY * 16}px`
      };
  };


  return (
    <div className="relative w-full h-screen bg-slate-900 overflow-hidden">
      <canvas 
        ref={canvasRef} 
        className="block w-full h-full"
      />
      
      {/* LOGIN SCREEN */}
      {!isLoggedIn && !loading && (
          <LoginScreen onLogin={handleLogin} />
      )}

      {/* CHAT OVERLAY - ALWAYS RENDERED TO SHOW LOG */}
      {isLoggedIn && (
          <ChatOverlay 
            isOpen={showChat} 
            messages={chatMessages} 
            onSend={handleChatSend} 
            onClose={() => setShowChat(false)}
          />
      )}
      
      {/* INTERACTION DEBUGGER */}
      <InteractionDebugger 
        isOpen={showTargetDebugger}
        onClose={() => setShowTargetDebugger(false)}
        playerDirection={engineRef.current?.player.direction || Direction.Down}
        playerPos={playerPos}
      />
      
      {/* TOGGLE DEBUGGER BUTTON (Top Left) */}
      <div className="absolute top-4 left-4 pointer-events-auto z-40">
          <button 
            onClick={() => setShowTargetDebugger(prev => !prev)}
            className="bg-black/50 text-green-400 border border-green-500 text-[10px] px-2 py-1 rounded hover:bg-black/80 font-mono"
          >
            TARGET DEBUG
          </button>
      </div>

      {/* HOOKED ALERT OVERLAY */}
      {isHooked && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-40">
              <h1 
                className="text-white font-bold text-4xl drop-shadow-[0_4px_0_rgba(0,0,0,1)] animate-pulse"
                style={{ fontFamily: 'serif', letterSpacing: '2px', textShadow: '2px 2px 0 #000' }}
              >
                HOOKED!
              </h1>
          </div>
      )}

      <Inventory 
        isOpen={showInventory} 
        onClose={() => setShowInventory(false)} 
        items={inventoryItems}
        selectedSlotIndex={selectedSlotIndex}
        onSlotSelect={(idx) => setSelectedSlotIndex(idx)}
      />
      
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900 z-50">
           <div className="flex flex-col items-center gap-4">
             <div className="w-12 h-12 border-4 border-amber-400 border-t-transparent rounded-full animate-spin"></div>
             <p className="text-amber-100 font-pixel">Loading Resources...</p>
           </div>
        </div>
      )}

      {!loading && isLoggedIn && (
        <div className="absolute inset-0 pointer-events-none safe-area-inset">
            
            {/* Top Right: Money HUD */}
            <div className="absolute top-4 right-4 pointer-events-auto select-none"
                 style={{
                     transform: 'scale(3)',
                     transformOrigin: 'top right',
                     marginRight: '8px',
                     marginTop: '8px'
                 }}
            >
                 <div style={{
                     width: '48px', 
                     height: '16px',
                     backgroundImage: `url('${uiImgSrc}')`,
                     backgroundPosition: '-192px -32px',
                     imageRendering: 'pixelated',
                     display: 'flex',
                     alignItems: 'center',
                     justifyContent: 'flex-end',
                     // Applied Debug Tuner Values
                     paddingRight: `${hudConfig.pr}px`
                 }}>
                    <span 
                        style={{ 
                            color: '#5e3118', 
                            fontSize: getMoneyFontSize(),
                            fontFamily: 'monospace', 
                            fontWeight: 'bold',
                            lineHeight: '8px',
                            textShadow: '0px 1px 0 rgba(255,255,255,0.4)',
                            marginTop: `${hudConfig.mt}px`,
                            whiteSpace: 'nowrap'
                        }}
                    >
                        {money}
                    </span>
                 </div>
            </div>

            <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between">
                
                <div className="pointer-events-auto">
                    <VirtualJoystick onMove={handleJoystickMove} />
                </div>

                <div className="mb-2 pointer-events-auto flex items-end gap-2">
                     {/* ACTIVE ITEM HUD - Wrapped in PixelFrame */}
                     <div 
                        className={`relative flex flex-col items-center gap-1 mb-1 mr-2`}
                        style={{ transform: `translate(${activeItemPos.x}px, ${activeItemPos.y}px)` }}
                     >
                        <span className="text-[10px] text-amber-200 font-bold bg-black/50 px-1 rounded z-10">Active</span>
                        
                        <PixelFrame scale={3}>
                            {activeItem ? (
                                <div className="relative">
                                    <div 
                                        style={{
                                            width: 16, height: 16,
                                            transform: 'scale(1.5)', // Default scale
                                            imageRendering: 'pixelated',
                                            ...getHudIconStyle()
                                        }}
                                    />
                                    <span className="absolute -bottom-2 -right-2 text-white text-[8px] font-bold drop-shadow-md z-20">
                                        {activeItem.count}
                                    </span>
                                </div>
                            ) : (
                                <span className="text-white/20 text-[8px]">Empty</span>
                            )}
                        </PixelFrame>
                     </div>

                    <Toolbar 
                        selected={selectedTool} 
                        // TOGGLE LOGIC: If clicking same tool, set to None. If on Swim, do nothing
                        onSelect={(t) => {
                             if (engineRef.current?.player.state === PlayerState.Swim || engineRef.current?.player.state === PlayerState.SwimIdle) return;
                             setSelectedTool(prev => prev === t ? ToolType.None : t);
                        }} 
                    />
                    
                    {/* INVENTORY BUTTON WITH FRAME */}
                    <div 
                        style={{ 
                            transform: `translate(${invPos.x}px, ${invPos.y}px)`,
                            zIndex: 50 // High Z-Index to prevent click blocking from toolbar/joystick
                        }}
                        className={`transition-transform duration-75 relative`}
                    >
                        <button 
                            onClick={(e) => {
                                e.stopPropagation();
                                setShowInventory(true);
                            }}
                            className="relative flex items-center justify-center active:scale-95 transition-transform"
                            title="Open Inventory"
                        >
                             <PixelFrame scale={3}>
                                 <div 
                                   style={{
                                       width: '16px', 
                                       height: '16px', 
                                       backgroundImage: `url('${hudImgSrc}')`,
                                       backgroundPosition: '-48px -32px',
                                       imageRendering: 'pixelated',
                                       transform: 'scale(1.7)', // Increased size ~10% (from 1.5)
                                       filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.5))' 
                                   }}
                                 />
                             </PixelFrame>
                        </button>
                    </div>
                </div>

                {/* ACTION BUTTONS CONTAINER - SIDE BY SIDE */}
                <div className="pointer-events-auto mb-2 flex flex-row gap-4 items-end z-50 relative">
                     {/* SELL BUTTON - Appears when near shop */}
                     {showSellButton && (
                         <button
                            onPointerDown={(e) => { e.preventDefault(); handleSellPress(); }}
                            className="w-24 h-24 bg-yellow-500 rounded-full shadow-lg border-4 border-yellow-400 active:scale-95 active:bg-yellow-600 transition-all flex items-center justify-center animate-in fade-in zoom-in duration-200"
                         >
                            <span className="text-white font-bold text-sm drop-shadow-md">SELL</span>
                         </button>
                     )}

                     {/* FISH BUTTON - Appears when targeting crate */}
                     {showFishButton && (
                         <button
                            onPointerDown={(e) => { e.preventDefault(); handleFishPress(); }}
                            className="w-24 h-24 bg-blue-500 rounded-full shadow-lg border-4 border-blue-400 active:scale-95 active:bg-blue-600 transition-all flex items-center justify-center animate-in fade-in zoom-in duration-200"
                         >
                            <span className="text-white font-bold text-sm">FISH</span>
                         </button>
                     )}
                     
                     {/* USE/GRAB/DROP BUTTON */}
                     <button
                        onPointerDown={(e) => { e.preventDefault(); handleActionPress(); }}
                        className={`w-24 h-24 rounded-full shadow-lg border-4 active:scale-95 transition-transform flex items-center justify-center ${
                             actionButtonText === 'DROP' ? 'bg-red-500 border-red-400 active:bg-red-600' :
                             actionButtonText === 'GRAB' ? 'bg-amber-600 border-amber-500 active:bg-amber-700' : 
                             'bg-emerald-500 border-emerald-400 active:bg-emerald-600'
                        }`}
                     >
                        <span className="text-white font-bold text-sm">{actionButtonText}</span>
                     </button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default App;
