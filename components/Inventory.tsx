


import React from 'react';
import { UI_ASSETS_PATH } from '../constants';
import { InventoryItem } from '../types';

interface InventoryProps {
  isOpen: boolean;
  onClose: () => void;
  items: InventoryItem[]; 
  selectedSlotIndex: number | null;
  onSlotSelect: (index: number) => void;
}

export const Inventory: React.FC<InventoryProps> = ({ isOpen, onClose, items, selectedSlotIndex, onSlotSelect }) => {
  if (!isOpen) return null;

  // Configuration derived from project.json
  const TILESET_SRC = `${UI_ASSETS_PATH}Inventory/Slots.png`;
  const ITEM_SHEET = '/assets/Icons/Weapons/14.png';
  const SEED_SHEET = '/assets/Farm Crops/Summer Crops.png'; // Added for specific seeds
  
  // Specific Fish Sheet
  const FISH_SHEET = '/assets/Josh/Fishing/Fish.png';
  
  // Crate Icon Sheet
  const CRATE_ICON = '/assets/Josh/Pick Up Itens/Idle Box.png';

  const SCALE = 3;
  const TILE_SIZE = 16;
  const SCALED_SIZE = TILE_SIZE * SCALE;
  
  const SHEET_WIDTH = 224;
  const SHEET_HEIGHT = 288;
  const COLS = 12;
  const ROWS = 8;
  
  const renderBackground = () => {
      const tiles = [];
      for (let y = 0; y < ROWS; y++) {
          for (let x = 0; x < COLS; x++) {
              let srcX = 1;
              let srcY = 1;

              if (x === 0) srcX = 0;
              else if (x === COLS - 1) srcX = 2;
              
              if (y === 0) srcY = 0;
              else if (y === ROWS - 1) srcY = 2;

              tiles.push(
                  <div
                      key={`bg-${x}-${y}`}
                      style={{
                          position: 'absolute',
                          left: x * SCALED_SIZE,
                          top: y * SCALED_SIZE,
                          width: SCALED_SIZE,
                          height: SCALED_SIZE,
                          backgroundImage: `url('${TILESET_SRC}')`,
                          backgroundPosition: `-${srcX * TILE_SIZE * SCALE}px -${srcY * TILE_SIZE * SCALE}px`,
                          backgroundSize: `${SHEET_WIDTH * SCALE}px ${SHEET_HEIGHT * SCALE}px`, 
                          imageRendering: 'pixelated',
                      }}
                  />
              );
          }
      }
      return tiles;
  };

  const renderSlots = () => {
      const slots = [];
      const SLOT_COLS_COUNT = 5;
      const SLOT_ROWS_COUNT = 3;
      
      const START_X = 1; 
      const START_Y = 1;

      const TOTAL_SLOTS = SLOT_COLS_COUNT * SLOT_ROWS_COUNT;

      for (let i = 0; i < TOTAL_SLOTS; i++) {
          const col = i % SLOT_COLS_COUNT;
          const row = Math.floor(i / SLOT_COLS_COUNT);
          const tx = START_X + (col * 2);
          const ty = START_Y + (row * 2);
          
          const parts = [
              { dx: 0, dy: 0, sx: 9, sy: 2 },
              { dx: 1, dy: 0, sx: 10, sy: 2 },
              { dx: 0, dy: 1, sx: 9, sy: 3 },
              { dx: 1, dy: 1, sx: 10, sy: 3 },
          ];

          const slotTiles = parts.map((p, idx) => (
              <div
                  key={`slot-${i}-part-${idx}`}
                  style={{
                      position: 'absolute',
                      left: (tx + p.dx) * SCALED_SIZE,
                      top: (ty + p.dy) * SCALED_SIZE,
                      width: SCALED_SIZE,
                      height: SCALED_SIZE,
                      backgroundImage: `url('${TILESET_SRC}')`,
                      backgroundPosition: `-${p.sx * TILE_SIZE * SCALE}px -${p.sy * TILE_SIZE * SCALE}px`,
                      backgroundSize: `${SHEET_WIDTH * SCALE}px ${SHEET_HEIGHT * SCALE}px`,
                      imageRendering: 'pixelated',
                  }}
              />
          ));

          slots.push(slotTiles);
          
          if (selectedSlotIndex === i) {
               const selectorParts = [
                    { dx: 0, dy: 0, sx: 7, sy: 0 },
                    { dx: 1, dy: 0, sx: 8, sy: 0 },
                    { dx: 0, dy: 1, sx: 7, sy: 1 },
                    { dx: 1, dy: 1, sx: 8, sy: 1 },
               ];

               slots.push(
                    <div
                        key={`selector-${i}`}
                        style={{
                            position: 'absolute',
                            left: tx * SCALED_SIZE,
                            top: ty * SCALED_SIZE,
                            width: SCALED_SIZE * 2,
                            height: SCALED_SIZE * 2,
                            zIndex: 20,
                            pointerEvents: 'none',
                            animation: 'blink 0.6s infinite'
                        }}
                    >
                        {selectorParts.map((p, idx) => (
                           <div
                                key={`sel-part-${idx}`}
                                style={{
                                    position: 'absolute',
                                    left: p.dx * SCALED_SIZE,
                                    top: p.dy * SCALED_SIZE,
                                    width: SCALED_SIZE,
                                    height: SCALED_SIZE,
                                    backgroundImage: `url('${TILESET_SRC}')`,
                                    backgroundPosition: `-${p.sx * TILE_SIZE * SCALE}px -${p.sy * TILE_SIZE * SCALE}px`,
                                    backgroundSize: `${SHEET_WIDTH * SCALE}px ${SHEET_HEIGHT * SCALE}px`,
                                    imageRendering: 'pixelated',
                                }}
                           />
                        ))}
                    </div>
               );
          }

          const item = items[i]; 
          
          // Determine which sheet to use for rendering
          let itemSheet = ITEM_SHEET;
          let srcX = item ? item.srcX : 0;
          let srcY = item ? item.srcY : 0;
          let itemScale = 2.25;

          // Special check for seeds
          if (item && item.id === 'sunflower_seed') {
             itemSheet = SEED_SHEET;
             srcX = 0; srcY = 3;
          }
          // Special check for harvested sunflower
          else if (item && item.id === 'sunflower') {
             itemSheet = SEED_SHEET;
             srcX = 9; srcY = 3;
          }
          // Special check for Wood
          else if (item && item.id === 'wood') {
             srcY = 0; 
             srcX = selectedSlotIndex === i ? 10 : 3;
          }
          // Special check for Fish
          else if (item && item.id.startsWith('fish_')) {
              itemSheet = FISH_SHEET;
          }
          // Special check for Crate - 64x64 source
          else if (item && (item.id === 'crate' || item.id === 'crate_full')) {
              itemSheet = CRATE_ICON;
              srcX = 0; // Frame 0
              srcY = 0;
              itemScale = 0.6; // Scaled down because 64px is too big for the slot otherwise
          }

          slots.push(
            <div 
                key={`slot-item-${i}`}
                className="group flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                title={item ? item.id : `Slot ${i + 1}`}
                onClick={() => onSlotSelect(i)}
                style={{
                    position: 'absolute',
                    left: tx * SCALED_SIZE,
                    top: ty * SCALED_SIZE,
                    width: SCALED_SIZE * 2,
                    height: SCALED_SIZE * 2,
                    zIndex: 10
                }}
            >
                {item && (
                    <div className="relative pointer-events-none">
                         <div 
                            style={{
                                width: item.id.includes('crate') ? 64 : 16, 
                                height: item.id.includes('crate') ? 64 : 16,
                                backgroundImage: `url('${itemSheet}')`,
                                backgroundPosition: `-${srcX * (item.id.includes('crate') ? 64 : 16)}px -${srcY * (item.id.includes('crate') ? 64 : 16)}px`,
                                transform: `scale(${itemScale}) translateY(-2px)`,
                                imageRendering: 'pixelated',
                                filter: 'drop-shadow(2px 2px 0 rgba(0,0,0,0.5))'
                            }}
                        />
                        <span 
                            className="absolute -bottom-2 -right-2 text-white text-xs font-bold drop-shadow-[0_1.2px_1.2px_rgba(0,0,0,0.8)]"
                            style={{ fontFamily: 'monospace' }}
                        >
                            {item.count}
                        </span>
                    </div>
                )}
            </div>
          );
      }
      return slots;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
        
        <style>{`
            @keyframes blink {
                0%, 100% { opacity: 1; }
                50% { opacity: 0; }
            }
        `}</style>

        <div 
            className="relative"
            onClick={e => e.stopPropagation()}
            style={{
                width: COLS * SCALED_SIZE,
                height: ROWS * SCALED_SIZE,
            }}
        >
            {renderBackground()}
            {renderSlots()}
            
            <div className="absolute -top-12 left-0 w-full text-center pointer-events-none">
                 <h2 
                    className="text-[#e6c8a6] font-bold text-3xl tracking-widest drop-shadow-[0_2px_0_#3e2723]" 
                    style={{ 
                        fontFamily: 'serif',
                        textShadow: '2px 2px 0 #000' 
                    }}
                >
                    INVENTORY
                 </h2>
            </div>

             <button 
                onClick={onClose}
                className="absolute -top-3 -right-3 w-8 h-8 bg-[#8b4513] border-2 border-[#5d4037] rounded text-[#e6c8a6] font-bold flex items-center justify-center shadow-lg hover:bg-[#a1887f] active:scale-95 z-50 transition-colors"
                style={{ imageRendering: 'pixelated' }}
             >
                X
             </button>
        </div>
    </div>
  );
};