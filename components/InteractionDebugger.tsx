
import React, { useState } from 'react';
import { INTERACTION_CONFIG } from '../services/interactionConfig';
import { Direction } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  playerDirection: Direction;
  playerPos?: { x: number, y: number }; // Added player position prop
}

export const InteractionDebugger: React.FC<Props> = ({ isOpen, onClose, playerPos }) => {
  const [_, forceUpdate] = useState(0);
  const update = () => forceUpdate(n => n + 1);

  if (!isOpen) return null;

  return (
    <div className="fixed top-20 left-4 z-[100] bg-black/90 text-white p-4 rounded border-2 border-green-500 w-64 backdrop-blur-md shadow-2xl">
      <div className="flex justify-between items-center mb-4 border-b border-green-800 pb-2">
        <h3 className="font-bold text-green-400 font-mono text-lg">Debugger</h3>
        <button onClick={onClose} className="text-red-400 font-bold px-2 hover:text-red-300">X</button>
      </div>

      <div className="flex flex-col gap-4 text-xs font-mono">
        
        {/* PLAYER STATS */}
        {playerPos && (
             <div className="bg-slate-800/50 p-2 rounded border border-slate-700">
                <h4 className="text-amber-400 font-bold mb-1">Player Stats</h4>
                <div className="flex justify-between">
                    <span className="text-slate-400">Map X:</span>
                    <span className="text-white">{playerPos.x.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-slate-400">Map Y:</span>
                    <span className="text-white">{playerPos.y.toFixed(2)}</span>
                </div>
            </div>
        )}

        <div className="bg-green-900/20 p-2 rounded border border-green-800">
            <label className="flex items-center gap-2 cursor-pointer">
                <input 
                    type="checkbox" 
                    checked={INTERACTION_CONFIG.showDebugBox} 
                    onChange={(e) => { INTERACTION_CONFIG.showDebugBox = e.target.checked; update(); }}
                />
                <span className="text-green-300 font-bold">Show Target Box</span>
            </label>
        </div>

        <div className="space-y-2">
           <h4 className="text-amber-400 font-bold border-b border-amber-900/50 pb-1">Visual Adjustments</h4>
           
           <div className="space-y-1">
              <div className="flex justify-between">
                <span>Crate Render Y</span>
                <span className="text-amber-200">{INTERACTION_CONFIG.crateRenderY}px</span>
              </div>
              <input 
                 type="range" min="0" max="150" step="1"
                 value={INTERACTION_CONFIG.crateRenderY}
                 onChange={(e) => { INTERACTION_CONFIG.crateRenderY = Number(e.target.value); update(); }}
                 className="w-full accent-amber-500"
              />
              <p className="text-[10px] text-slate-400">Moves crate sprite down visually.</p>
           </div>
        </div>
      </div>
    </div>
  );
};
