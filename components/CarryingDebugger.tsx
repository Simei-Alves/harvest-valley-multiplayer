
import React, { useState } from 'react';
import { CARRY_DEBUG } from '../services/debugConfig';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const CarryingDebugger: React.FC<Props> = ({ isOpen, onClose }) => {
  // Local state to force re-renders, though we write directly to the object for the renderer
  const [config, setConfig] = useState({ ...CARRY_DEBUG });

  const update = (key: keyof typeof CARRY_DEBUG, value: number) => {
      CARRY_DEBUG[key] = value;
      setConfig({ ...CARRY_DEBUG });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed top-20 right-4 z-[100] bg-black/80 text-white p-4 rounded border border-slate-600 w-64 backdrop-blur-md">
      <div className="flex justify-between items-center mb-4">
        <h3 className="font-bold text-amber-400">Carry Debugger</h3>
        <button onClick={onClose} className="text-red-400 font-bold px-2">X</button>
      </div>

      <div className="flex flex-col gap-3 text-xs">
        
        <div className="flex flex-col">
          <label className="flex justify-between">
            <span>Head Y (Final)</span>
            <span className="text-amber-200">{config.HEAD_Y}</span>
          </label>
          <input 
            type="range" min="-200" max="0" step="1" 
            value={config.HEAD_Y} 
            onChange={(e) => update('HEAD_Y', Number(e.target.value))}
          />
        </div>

        <div className="flex flex-col">
          <label className="flex justify-between">
            <span>Ground Y (Start)</span>
            <span className="text-amber-200">{config.GROUND_Y}</span>
          </label>
          <input 
            type="range" min="-100" max="50" step="1" 
            value={config.GROUND_Y} 
            onChange={(e) => update('GROUND_Y', Number(e.target.value))}
          />
        </div>

        <div className="flex flex-col">
          <label className="flex justify-between">
            <span>Offset X</span>
            <span className="text-amber-200">{config.OFFSET_X}</span>
          </label>
          <input 
            type="range" min="-50" max="50" step="1" 
            value={config.OFFSET_X} 
            onChange={(e) => update('OFFSET_X', Number(e.target.value))}
          />
        </div>

        <div className="flex flex-col">
          <label className="flex justify-between">
            <span>Scale</span>
            <span className="text-amber-200">{config.SCALE}</span>
          </label>
          <input 
            type="range" min="1" max="5" step="0.1" 
            value={config.SCALE} 
            onChange={(e) => update('SCALE', Number(e.target.value))}
          />
        </div>
        
        <div className="flex flex-col">
          <label className="flex justify-between">
            <span>Bob Amplitude</span>
            <span className="text-amber-200">{config.BOB_AMP}</span>
          </label>
          <input 
            type="range" min="0" max="10" step="0.1" 
            value={config.BOB_AMP} 
            onChange={(e) => update('BOB_AMP', Number(e.target.value))}
          />
        </div>

        <div className="flex flex-col">
          <label className="flex justify-between">
            <span>Bob Speed (ms)</span>
            <span className="text-amber-200">{config.BOB_SPEED}</span>
          </label>
          <input 
            type="range" min="50" max="500" step="10" 
            value={config.BOB_SPEED} 
            onChange={(e) => update('BOB_SPEED', Number(e.target.value))}
          />
        </div>

      </div>

      <div className="mt-4 p-2 bg-slate-900 rounded font-mono text-[10px] break-all select-all">
        {JSON.stringify(config)}
      </div>
    </div>
  );
};
