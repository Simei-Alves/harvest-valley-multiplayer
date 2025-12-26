
import React, { useState } from 'react';

interface Props {
    onLogin: (username: string) => void;
}

export const LoginScreen: React.FC<Props> = ({ onLogin }) => {
    const [name, setName] = useState('');
    const [isConnecting, setIsConnecting] = useState(false);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (name.trim().length > 0) {
            setIsConnecting(true);
            onLogin(name.trim().substring(0, 12));
        }
    };

    return (
        <div className="absolute inset-0 z-[100] bg-slate-900 flex items-center justify-center bg-pattern">
            <div className="bg-slate-800 p-8 rounded-lg border-2 border-slate-600 shadow-2xl flex flex-col items-center gap-6 w-80">
                <div className="text-center">
                    <h1 className="text-4xl font-bold text-amber-400 font-serif drop-shadow-md mb-2">Harvest Valley</h1>
                    <p className="text-slate-400 text-sm">Multiplayer World</p>
                </div>

                <form onSubmit={handleSubmit} className="w-full flex flex-col gap-4">
                    <div>
                        <label className="text-xs text-slate-500 uppercase font-bold mb-1 block">Character Name</label>
                        <input 
                            type="text" 
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Your Name"
                            className="w-full bg-slate-900 border border-slate-700 rounded p-3 text-white focus:outline-none focus:border-amber-500 text-center text-lg font-bold"
                            autoFocus
                            disabled={isConnecting}
                        />
                    </div>
                    
                    <button 
                        type="submit"
                        disabled={name.trim().length === 0 || isConnecting}
                        className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-bold py-3 rounded transition-all transform active:scale-95 shadow-lg border-b-4 border-emerald-800 flex justify-center items-center gap-2"
                    >
                        {isConnecting ? (
                            <>
                                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                                CONNECTING...
                            </>
                        ) : (
                            "ENTER WORLD"
                        )}
                    </button>
                </form>
                
                <p className="text-[10px] text-slate-500 text-center max-w-[200px]">
                    If you are the first player, you will host the world. Do not close this tab!
                </p>
            </div>
        </div>
    );
};
