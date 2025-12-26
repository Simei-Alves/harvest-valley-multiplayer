

import React from 'react';
import { ToolType } from '../types';
import { UI_ASSETS_PATH } from '../constants';

interface Props {
    selected: ToolType;
    onSelect: (t: ToolType) => void;
}

export const Toolbar: React.FC<Props> = ({ selected, onSelect }) => {
    // --- CONFIGURATION ---
    const BASE_H = 32;
    const BASE_W = 176; 
    
    // Global scales
    const BAR_SCALE = 3.5; 
    const ICON_SCALE = 2.0; 

    const ICON_SHEET = '/assets/Icons/Weapons/RPG/1.png';
    const ICON_SIZE = 16;

    // Ordered as requested: Hand, Water, Hoe, Sickle, Axe, FishingRod
    const tools = [
        { id: ToolType.Hand, label: 'Hand' },
        { id: ToolType.WateringCan, label: 'Water' },
        { id: ToolType.Hoe, label: 'Hoe' },
        { id: ToolType.Sickle, label: 'Sickle' },
        { id: ToolType.Axe, label: 'Axe' },
        { id: ToolType.FishingRod, label: 'Rod' }
    ];

    // Offsets to center icons in the slots
    const offsets: Record<ToolType, {x: number, y: number, scale: number}> = {
        [ToolType.Hand]: { x: 10, y: -5, scale: 1 },
        [ToolType.WateringCan]: { x: -1.5, y: -5, scale: 1 }, 
        [ToolType.Hoe]: { x: -13, y: -5, scale: 1 },
        [ToolType.Sickle]: { x: -24, y: -5, scale: 1 },
        [ToolType.Axe]: { x: -35, y: -5, scale: 1 },
        [ToolType.FishingRod]: { x: -46, y: -5, scale: 1 },
        [ToolType.None]: { x: 0, y: 0, scale: 1 },
    };

    // Mapping tool types to grid coordinates (Col, Row) on the sprite sheet
    // Note: Sprite sheet is 0-indexed. User said "Row 2, Col 5" (1-based) -> Row 1, Col 4 (0-based)
    const getIconCoords = (tool: ToolType) => {
        switch(tool) {
            case ToolType.WateringCan: return { x: 0, y: 0 };
            case ToolType.Axe: return { x: 3, y: 0 }; 
            case ToolType.Hoe: return { x: 6, y: 0 }; 
            case ToolType.Sickle: return { x: 8, y: 0 };
            case ToolType.Hand: return { x: 4, y: 2 }; 
            case ToolType.FishingRod: return { x: 4, y: 1 };
            default: return { x: 0, y: 0 };
        }
    };
    
    return (
        <div 
            className="relative pointer-events-auto"
            style={{
                // Image Source
                backgroundImage: `url('${UI_ASSETS_PATH}Inventory/Slots.png')`,
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'bottom',
                backgroundSize: '100% auto', 
                imageRendering: 'pixelated',
                
                height: `${BASE_H * BAR_SCALE}px`, 
                width: `${BASE_W * BAR_SCALE}px`,
                
                display: 'grid',
                gridTemplateColumns: 'repeat(8, 1fr)',
                alignItems: 'center',
                justifyItems: 'center',
                zIndex: 10,
            }}
        >
            {tools.map(tool => {
                const coords = getIconCoords(tool.id);
                // If selected, shift 10 columns to the right to get the outlined version
                const col = selected === tool.id ? coords.x + 10 : coords.x;
                const row = coords.y;

                // Get individual offset
                const myConfig = offsets[tool.id] || { x: 0, y: 0, scale: 1 };
                const finalScale = ICON_SCALE * myConfig.scale;

                return (
                    <button
                        key={tool.id}
                        onClick={() => onSelect(tool.id)}
                        style={{
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            position: 'relative', 
                            overflow: 'visible',
                        }}
                        className="group focus:outline-none"
                    >
                        <div 
                            style={{
                                display: 'block',
                                width: `${ICON_SIZE}px`,
                                height: `${ICON_SIZE}px`,
                                backgroundImage: `url('${ICON_SHEET}')`,
                                backgroundRepeat: 'no-repeat',
                                backgroundPosition: `-${col * ICON_SIZE}px -${row * ICON_SIZE}px`,
                                imageRendering: 'pixelated',
                                
                                transform: `scale(${finalScale}) translate(${myConfig.x}px, ${myConfig.y}px)`, 
                                transformOrigin: 'center center',
                            }}
                        />
                    </button>
                );
            })}
        </div>
    );
};