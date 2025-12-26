
import React, { useState, useEffect, useRef } from 'react';
import { assetManager } from '../services/AssetManager';
import { PLAYER_SPRITES } from '../config/playerConfig';

interface FrameRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const SpriteDebugger: React.FC<Props> = ({ isOpen, onClose }) => {
  const [selectedSpriteKey, setSelectedSpriteKey] = useState<string>('Fishing_Cast');
  const [gridW, setGridW] = useState(64); // Default to 64 for fishing
  const [gridH, setGridH] = useState(64);
  const [zoom, setZoom] = useState(1);
  const [selectedFrames, setSelectedFrames] = useState<FrameRect[]>([]);
  const [previewSpeed, setPreviewSpeed] = useState(100);
  
  // Selection State
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionStart, setSelectionStart] = useState<{x: number, y: number} | null>(null);
  const [hoverTile, setHoverTile] = useState<{x: number, y: number} | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);

  // Available sprites keys
  const spriteKeys = Object.keys(PLAYER_SPRITES);

  useEffect(() => {
    drawMainCanvas();
  }, [selectedSpriteKey, gridW, gridH, zoom, selectedFrames, isOpen, isSelecting, selectionStart, hoverTile]);

  useEffect(() => {
    if (selectedFrames.length > 0) {
      startPreview();
    } else {
      stopPreview();
      // Clear preview canvas
      if (previewRef.current) {
         const ctx = previewRef.current.getContext('2d');
         if (ctx) ctx.clearRect(0, 0, previewRef.current.width, previewRef.current.height);
      }
    }
    return () => stopPreview();
  }, [selectedFrames, previewSpeed, selectedSpriteKey, gridW, gridH]);

  const getImage = () => {
    return assetManager.getImage(`player_${selectedSpriteKey}`);
  };

  const drawMainCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = getImage();
    if (!img) return;

    // Resize canvas
    canvas.width = img.width * zoom;
    canvas.height = img.height * zoom;

    // Draw Image
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    // Draw Grid
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(0, 255, 255, 0.3)';
    
    const cols = Math.ceil(img.width / gridW);
    const rows = Math.ceil(img.height / gridH);

    for (let x = 0; x <= cols; x++) {
      ctx.beginPath();
      ctx.moveTo(x * gridW * zoom, 0);
      ctx.lineTo(x * gridW * zoom, canvas.height);
      ctx.stroke();
    }

    for (let y = 0; y <= rows; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * gridH * zoom);
      ctx.lineTo(canvas.width, y * gridH * zoom);
      ctx.stroke();
    }

    // Draw Saved Frames
    ctx.lineWidth = 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    selectedFrames.forEach((frame, index) => {
        const x = frame.x * gridW * zoom;
        const y = frame.y * gridH * zoom;
        const w = frame.w * gridW * zoom;
        const h = frame.h * gridH * zoom;

        ctx.fillStyle = 'rgba(255, 0, 0, 0.3)';
        ctx.fillRect(x, y, w, h);
        
        ctx.strokeStyle = 'red';
        ctx.strokeRect(x, y, w, h);
        
        ctx.fillStyle = 'white';
        ctx.font = `${10 * zoom}px monospace`;
        ctx.fillText(index.toString(), x + w/2, y + h/2);
    });

    // Draw Current Selection Drag
    if (isSelecting && selectionStart && hoverTile) {
        const startX = Math.min(selectionStart.x, hoverTile.x);
        const startY = Math.min(selectionStart.y, hoverTile.y);
        const endX = Math.max(selectionStart.x, hoverTile.x);
        const endY = Math.max(selectionStart.y, hoverTile.y);

        const wTiles = endX - startX + 1;
        const hTiles = endY - startY + 1;

        const x = startX * gridW * zoom;
        const y = startY * gridH * zoom;
        const w = wTiles * gridW * zoom;
        const h = hTiles * gridH * zoom;

        ctx.fillStyle = 'rgba(255, 255, 0, 0.3)';
        ctx.fillRect(x, y, w, h);
        
        ctx.strokeStyle = 'yellow';
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(x, y, w, h);
        ctx.setLineDash([]);
    }
    
    // Draw Hover Hint (if not selecting)
    if (!isSelecting && hoverTile) {
        const x = hoverTile.x * gridW * zoom;
        const y = hoverTile.y * gridH * zoom;
        const w = gridW * zoom;
        const h = gridH * zoom;
        
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, w, h);
    }
  };

  const getTileCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const tileX = Math.floor(x / zoom / gridW);
    const tileY = Math.floor(y / zoom / gridH);
    return { x: tileX, y: tileY };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const coords = getTileCoords(e);
    if (!coords) return;
    
    setIsSelecting(true);
    setSelectionStart(coords);
    setHoverTile(coords);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const coords = getTileCoords(e);
    if (coords) setHoverTile(coords);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.releasePointerCapture(e.pointerId);
    if (!isSelecting || !selectionStart || !hoverTile) return;
    
    // Calculate Rect
    const x = Math.min(selectionStart.x, hoverTile.x);
    const y = Math.min(selectionStart.y, hoverTile.y);
    const w = Math.abs(selectionStart.x - hoverTile.x) + 1;
    const h = Math.abs(selectionStart.y - hoverTile.y) + 1;
    
    const newRect = { x, y, w, h };

    // Logic: If 1x1 click and overlaps existing, remove. Else add.
    if (w === 1 && h === 1) {
        const existingIndex = selectedFrames.findIndex(f => 
            x >= f.x && x < f.x + f.w && 
            y >= f.y && y < f.y + f.h
        );
        if (existingIndex !== -1) {
            const newFrames = [...selectedFrames];
            newFrames.splice(existingIndex, 1);
            setSelectedFrames(newFrames);
        } else {
             setSelectedFrames([...selectedFrames, newRect]);
        }
    } else {
         setSelectedFrames([...selectedFrames, newRect]);
    }

    setIsSelecting(false);
    setSelectionStart(null);
  };

  const startPreview = () => {
    stopPreview();
    let frameIndex = 0;
    
    const loop = () => {
        const canvas = previewRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const img = getImage();
        if (!img || selectedFrames.length === 0) return;

        // Safety check index
        if (frameIndex >= selectedFrames.length) frameIndex = 0;

        const frame = selectedFrames[frameIndex];
        
        // Calculate destination size (4x zoom)
        const dw = frame.w * gridW * 4; 
        const dh = frame.h * gridH * 4;

        canvas.width = dw;
        canvas.height = dh;
        ctx.imageSmoothingEnabled = false;

        // Clear
        ctx.fillStyle = '#202020';
        ctx.fillRect(0, 0, dw, dh);

        // Draw specific frame
        ctx.drawImage(
            img,
            frame.x * gridW, frame.y * gridH, frame.w * gridW, frame.h * gridH,
            0, 0, dw, dh
        );

        frameIndex = (frameIndex + 1) % selectedFrames.length;
        
        // Loop
        animationRef.current = window.setTimeout(loop, previewSpeed);
    };
    loop();
  };

  const stopPreview = () => {
      if (animationRef.current) {
          clearTimeout(animationRef.current);
          animationRef.current = 0;
      }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex bg-slate-900/95 text-white p-4 overflow-hidden">
        
        {/* LEFT: Controls & Preview */}
        <div className="w-80 flex flex-col gap-4 border-r border-slate-700 pr-4 shrink-0 overflow-y-auto">
            <h2 className="text-xl font-bold text-amber-400">Sprite Debugger</h2>
            
            <div className="flex flex-col gap-1">
                <label className="text-xs text-slate-400">Sprite Sheet</label>
                <select 
                    value={selectedSpriteKey} 
                    onChange={e => {
                        setSelectedSpriteKey(e.target.value);
                        setSelectedFrames([]); // Clear on change
                    }}
                    className="bg-slate-800 border border-slate-600 rounded p-1 text-sm"
                >
                    {spriteKeys.map(k => <option key={k} value={k}>{k}</option>)}
                </select>
            </div>

            <div className="flex gap-2">
                 <div className="flex flex-col gap-1 w-1/2">
                    <label className="text-xs text-slate-400">Tile W</label>
                    <input type="number" value={gridW} onChange={e => setGridW(Number(e.target.value))} className="bg-slate-800 border border-slate-600 rounded p-1 text-sm w-full"/>
                 </div>
                 <div className="flex flex-col gap-1 w-1/2">
                    <label className="text-xs text-slate-400">Tile H</label>
                    <input type="number" value={gridH} onChange={e => setGridH(Number(e.target.value))} className="bg-slate-800 border border-slate-600 rounded p-1 text-sm w-full"/>
                 </div>
            </div>

            <div className="flex gap-2">
                <div className="flex flex-col gap-1 w-1/2">
                    <label className="text-xs text-slate-400">Zoom</label>
                    <input type="number" value={zoom} onChange={e => setZoom(Number(e.target.value))} className="bg-slate-800 border border-slate-600 rounded p-1 text-sm w-full"/>
                </div>
                 <div className="flex flex-col gap-1 w-1/2">
                    <label className="text-xs text-slate-400">Speed (ms)</label>
                    <input type="number" value={previewSpeed} onChange={e => setPreviewSpeed(Number(e.target.value))} className="bg-slate-800 border border-slate-600 rounded p-1 text-sm w-full"/>
                 </div>
            </div>

            <div className="border border-slate-700 p-2 rounded bg-slate-800 flex flex-col items-center min-h-[150px] justify-center">
                <label className="text-xs text-amber-200 mb-2 font-bold">Preview (4x)</label>
                <canvas ref={previewRef} className="border border-slate-600 bg-black/50" />
            </div>

            <div className="flex flex-col gap-1 flex-1">
                <label className="text-xs text-slate-400">Selected Frames (JSON)</label>
                <textarea 
                    readOnly 
                    value={JSON.stringify(selectedFrames)} 
                    className="w-full h-32 bg-slate-950 border border-slate-700 text-xs font-mono p-2 rounded resize-none focus:outline-none focus:border-amber-500"
                />
                <button 
                    onClick={() => setSelectedFrames([])}
                    className="bg-red-900/50 hover:bg-red-900 text-red-200 py-1 rounded text-xs border border-red-800"
                >
                    Clear Selection
                </button>
            </div>

            <button onClick={onClose} className="bg-slate-700 hover:bg-slate-600 py-2 rounded font-bold">
                Close
            </button>
        </div>

        {/* RIGHT: Image Canvas */}
        <div className="flex-1 overflow-auto bg-slate-950 relative flex items-center justify-center p-8 select-none">
             <div className="relative shadow-2xl border border-slate-800">
                <canvas 
                    ref={canvasRef} 
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={() => { if(!isSelecting) setHoverTile(null); }}
                    className="cursor-crosshair block touch-none"
                />
             </div>
        </div>

    </div>
  );
};
