
import React, { useEffect, useRef, useState } from 'react';

interface Props {
  onMove: (vector: { x: number; y: number }) => void;
}

export const VirtualJoystick: React.FC<Props> = ({ onMove }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const touchId = useRef<number | null>(null);
  const isMouse = useRef<boolean>(false);

  const RADIUS = 50; // Max radius of joystick movement

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleStart = (clientX: number, clientY: number, id: number | null, mouse: boolean) => {
      touchId.current = id;
      isMouse.current = mouse;
      setActive(true);
      updatePosition(clientX, clientY);
    };

    const handleMove = (clientX: number, clientY: number) => {
        if (!active) return;
        updatePosition(clientX, clientY);
    };

    const handleEnd = () => {
        setActive(false);
        setPosition({ x: 0, y: 0 });
        onMove({ x: 0, y: 0 });
        touchId.current = null;
        isMouse.current = false;
    };

    // Touch Handlers
    const onTouchStart = (e: TouchEvent) => {
        e.preventDefault();
        const touch = e.changedTouches[0];
        handleStart(touch.clientX, touch.clientY, touch.identifier, false);
    };

    const onTouchMove = (e: TouchEvent) => {
        if (!active || isMouse.current) return;
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === touchId.current) {
                handleMove(e.changedTouches[i].clientX, e.changedTouches[i].clientY);
                break;
            }
        }
    };

    const onTouchEnd = (e: TouchEvent) => {
        if (!active || isMouse.current) return;
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === touchId.current) {
                handleEnd();
                break;
            }
        }
    };

    // Mouse Handlers
    const onMouseDown = (e: MouseEvent) => {
        e.preventDefault();
        handleStart(e.clientX, e.clientY, null, true);
    };

    const onMouseMove = (e: MouseEvent) => {
        if (!active || !isMouse.current) return;
        e.preventDefault();
        handleMove(e.clientX, e.clientY);
    };

    const onMouseUp = (e: MouseEvent) => {
        if (!active || !isMouse.current) return;
        e.preventDefault();
        handleEnd();
    };

    container.addEventListener('touchstart', onTouchStart, { passive: false });
    container.addEventListener('touchmove', onTouchMove, { passive: false });
    container.addEventListener('touchend', onTouchEnd, { passive: false });
    container.addEventListener('touchcancel', onTouchEnd, { passive: false });
    
    container.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
        container.removeEventListener('touchstart', onTouchStart);
        container.removeEventListener('touchmove', onTouchMove);
        container.removeEventListener('touchend', onTouchEnd);
        container.removeEventListener('touchcancel', onTouchEnd);

        container.removeEventListener('mousedown', onMouseDown);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
    };
  }, [active, onMove]);

  const updatePosition = (clientX: number, clientY: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    let dx = clientX - centerX;
    let dy = clientY - centerY;

    const distance = Math.sqrt(dx * dx + dy * dy);
    
    // Normalize
    if (distance > RADIUS) {
        const angle = Math.atan2(dy, dx);
        dx = Math.cos(angle) * RADIUS;
        dy = Math.sin(angle) * RADIUS;
    }

    setPosition({ x: dx, y: dy });

    // Send normalized vector (-1 to 1) to game engine
    onMove({ x: dx / RADIUS, y: dy / RADIUS });
  };

  return (
    <div 
        ref={containerRef}
        className="relative w-32 h-32 bg-slate-800/50 rounded-full backdrop-blur-sm border border-slate-600 shadow-lg touch-none cursor-crosshair"
    >
        <div 
            ref={stickRef}
            className="absolute w-12 h-12 bg-slate-200 rounded-full shadow-md transition-transform duration-75 pointer-events-none"
            style={{
                top: '50%',
                left: '50%',
                marginTop: '-1.5rem',
                marginLeft: '-1.5rem',
                transform: `translate(${position.x}px, ${position.y}px)`
            }}
        />
    </div>
  );
};
