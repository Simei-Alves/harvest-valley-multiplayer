
import React, { useState, useEffect, useRef } from 'react';
import { ChatMessage } from '../types';

interface Props {
    isOpen: boolean;
    messages: ChatMessage[];
    onSend: (text: string) => void;
    onClose: () => void;
}

export const ChatOverlay: React.FC<Props> = ({ isOpen, messages, onSend, onClose }) => {
    const [inputText, setInputText] = useState('');
    const bottomRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    // Auto-scroll
    useEffect(() => {
        if (bottomRef.current) {
            bottomRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, isOpen]);

    // Focus input on open
    useEffect(() => {
        if (isOpen && inputRef.current) {
            inputRef.current.focus();
        }
    }, [isOpen]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        e.stopPropagation(); // Stop game from handling keys
        if (e.key === 'Enter') {
            if (inputText.trim()) {
                onSend(inputText.trim());
                setInputText('');
                // Keep open or close? Usually keep open for rapid chat, or close.
                // Let's keep open for now.
            } else {
                // Empty enter closes chat
                onClose();
            }
        }
        if (e.key === 'Escape') {
            onClose();
        }
    };

    if (!isOpen) {
        // Render mini chat log (last 3 messages) even when closed
        const recent = messages.slice(-3);
        if (recent.length === 0) return null;
        
        return (
            <div className="absolute bottom-24 left-4 z-40 pointer-events-none flex flex-col gap-1 items-start max-w-[300px]">
                {recent.map(msg => (
                    <div key={msg.id} className="bg-black/40 text-white px-2 py-1 rounded text-xs backdrop-blur-sm animate-in fade-in slide-in-from-left-2 duration-300">
                        <span className="font-bold text-amber-300">{msg.sender}:</span> {msg.text}
                    </div>
                ))}
                <div className="text-[10px] text-white/50 bg-black/20 px-1 rounded">
                    Press ENTER to chat
                </div>
            </div>
        );
    }

    return (
        <div className="absolute bottom-24 left-4 z-50 w-80 bg-black/80 border border-slate-600 rounded-lg p-2 flex flex-col gap-2 backdrop-blur-md shadow-xl">
            <div className="h-48 overflow-y-auto flex flex-col gap-1 pr-1 custom-scrollbar">
                {messages.map(msg => (
                    <div key={msg.id} className={`text-sm ${msg.isSystem ? 'text-emerald-400 italic' : 'text-white'}`}>
                        {!msg.isSystem && <span className="font-bold text-amber-300 mr-1">{msg.sender}:</span>}
                        {msg.text}
                    </div>
                ))}
                <div ref={bottomRef} />
            </div>
            
            <input
                ref={inputRef}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Say something..."
                className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-sm focus:outline-none focus:border-amber-500"
            />
            <div className="text-[10px] text-slate-400 text-right">
                Press ESC to close
            </div>
        </div>
    );
};
