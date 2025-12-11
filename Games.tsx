import React, { useState, useEffect, useRef, useCallback, useLayoutEffect, memo } from 'react';
import { GameState } from '../types';
import { GameSummaryScreen } from '../components/Layout';
import { api } from '../services/api';
import { useNavigate } from 'react-router-dom';
import { audio } from '../services/audio';

// --- Shared Hook with Penalty System ---
const useGameLogic = (gameId: string, totalRounds = 5, onGameComplete?: (history: number[]) => void) => {
  const [state, setState] = useState<GameState>(GameState.INTRO);
  const [round, setRound] = useState(1);
  const [roundsHistory, setRoundsHistory] = useState<number[]>([]);
  const [currentResult, setCurrentResult] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(3);
  const [isPenalty, setIsPenalty] = useState(false);
  
  const startTimeRef = useRef<number>(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  // Clean up timer on unmount
  const clear = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const shouldIgnoreInput = () => {
    return state === GameState.INTRO || state === GameState.COUNTDOWN || state === GameState.ROUND_RESULT || state === GameState.FINISHED;
  };

  const startGame = () => {
    // CRITICAL: Warmup audio immediately on user interaction
    audio.warmup();
    api.logAnalytics('GAME_START', { gameId });
    
    setRound(1);
    setRoundsHistory([]);

    // Introduce a small delay before starting logic to allow AudioContext 
    // to fully resume and sync with JS event loop. 
    // This fixes the "3 and 2 beep overlapping" issue.
    setTimeout(() => {
        startRoundSequence();
    }, 150);
  };

  const startRoundSequence = () => {
    clear();
    setState(GameState.COUNTDOWN);
    setIsPenalty(false);
    
    // Immediate first tick
    setCountdown(3);
    audio.play('tick');
    
    // Schedule next ticks precisely
    const tickRate = 800; // 800ms between counts
    
    timeoutRef.current = setTimeout(() => {
        setCountdown(2);
        audio.play('tick');
        
        timeoutRef.current = setTimeout(() => {
            setCountdown(1);
            audio.play('tick');
            
            timeoutRef.current = setTimeout(() => {
                clear(); 
                setState(GameState.READY); 
            }, tickRate);
        }, tickRate);
    }, tickRate);
  };

  const startReadyPhase = (min = 1000, max = 3000, onReady?: () => void) => {
    clear(); 
    // Random delay between 1-3 seconds (or custom)
    const delay = Math.random() * (max - min) + min;
    
    timeoutRef.current = setTimeout(() => {
      // Transition to ACTIVE
      setState(GameState.ACTIVE);
      if (onReady) onReady();
    }, delay);
  };

  useLayoutEffect(() => {
    if (state === GameState.ACTIVE) {
        // High-precision timing
        startTimeRef.current = performance.now();
    }
  }, [state]);

  const win = useCallback(() => {
    const endTime = performance.now(); 
    if (shouldIgnoreInput()) return;
    if (state !== GameState.ACTIVE) return;
    
    clear();
    audio.play('success');
    const score = Math.max(0, endTime - startTimeRef.current);
    completeRound(score, `${score.toFixed(0)} ms`, false);
  }, [state, roundsHistory, round]);

  const penalty = useCallback((reason: string) => {
    if (shouldIgnoreInput()) return;
    clear();
    audio.play('error');
    completeRound(1000, reason, true);
  }, [state, roundsHistory, round]);

  const completeRound = (score: number, msg: string, isPen: boolean) => {
      const newHistory = [...roundsHistory, score];
      setRoundsHistory(newHistory);
      setCurrentResult(msg);
      setIsPenalty(isPen);
      setState(GameState.ROUND_RESULT);

      timeoutRef.current = setTimeout(() => {
        if (round < totalRounds) {
          setRound(r => r + 1);
          startRoundSequence();
        } else {
          finishGame(newHistory);
        }
      }, 1000);
  };

  const finishGame = (finalHistory: number[]) => {
    if (!onGameComplete) {
        const validScores = finalHistory.filter(s => s !== 1000);
        const avg = validScores.length > 0 
            ? validScores.reduce((a, b) => a + b, 0) / validScores.length
            : 1000;
        api.saveScore(gameId, avg, finalHistory);
    } else {
        onGameComplete(finalHistory);
    }
    setState(GameState.FINISHED);
  };

  const reset = () => {
    clear();
    setState(GameState.INTRO);
    setRoundsHistory([]);
    setRound(1);
    startTimeRef.current = 0;
  };

  useEffect(() => {
    return () => clear();
  }, []);

  return { 
    state, 
    round, 
    roundsHistory, 
    currentResult, 
    countdown, 
    isPenalty,
    startGame, 
    startReadyPhase, 
    win, 
    penalty, 
    reset, 
    timeoutRef 
  };
};

// Optimized Overlay with CSS Animation
const GameOverlay = memo(({ state, countdown, result, round, isPenalty }: any) => {
  if (state === GameState.COUNTDOWN) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-white/40 backdrop-blur-sm z-20 pointer-events-none select-none">
        <div key={countdown} className="countdown-anim text-6xl md:text-9xl font-black text-blue-600 drop-shadow-xl">{countdown}</div>
      </div>
    );
  }
  if (state === GameState.ROUND_RESULT) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/90 backdrop-blur-md z-30 pointer-events-none result-anim select-none">
        <div className="text-xl md:text-2xl text-slate-500 font-bold mb-2 uppercase tracking-widest">Round {round}</div>
        <div className={`text-5xl md:text-6xl font-black ${isPenalty ? 'text-red-500' : 'text-green-600'} drop-shadow-sm`}>
          {result}
        </div>
        {isPenalty && <div className="text-red-400 font-bold mt-2 animate-pulse text-lg">+1000ms Penalty</div>}
      </div>
    );
  }
  return null;
});

interface GameProps {
    onComplete?: (history: number[]) => void;
    totalRounds?: number;
    autoStart?: boolean;
}

const getRandomExcluding = <T,>(options: T[], exclude: T | null): T => {
  if (options.length <= 1) return options[0];
  let choice = options[Math.floor(Math.random() * options.length)];
  while (choice === exclude) {
    choice = options[Math.floor(Math.random() * options.length)];
  }
  return choice;
};

// --- Games ---

export const ColorChangeGame = memo(({ onComplete, totalRounds = 5, autoStart = false }: GameProps) => {
  const { state, round, roundsHistory, currentResult, countdown, isPenalty, startGame, startReadyPhase, win, penalty } = useGameLogic('color-change', totalRounds, onComplete);
  const navigate = useNavigate();
  
  useEffect(() => { if (autoStart) startGame(); }, []);

  useEffect(() => {
    if (state === GameState.READY) {
       startReadyPhase(2000, 5000); 
    }
  }, [state]);

  const handleTap = (e: React.PointerEvent) => {
    e.preventDefault();
    if (state === GameState.READY) penalty("Too Early!");
    else if (state === GameState.ACTIVE) win();
  };

  if (state === GameState.FINISHED && !onComplete) return <GameSummaryScreen rounds={roundsHistory} gameId="color-change" onRetry={startGame} onExit={() => navigate('/games')} />;
  if (state === GameState.FINISHED && onComplete) return null;

  return (
    <div 
      onPointerDown={handleTap}
      style={{ touchAction: 'none' }}
      className={`
        flex-1 flex flex-col items-center justify-center cursor-pointer select-none transition-colors duration-0 w-full h-full absolute inset-0 game-touch-area will-change-[background-color]
        ${state === GameState.READY ? 'bg-red-500' : state === GameState.ACTIVE ? 'bg-green-500' : 'bg-slate-50'}
      `}
    >
      <GameOverlay state={state} countdown={countdown} result={currentResult} round={round} isPenalty={isPenalty} />
      
      {state === GameState.INTRO && (
        <div className="text-center p-8 z-10 pointer-events-auto max-w-md mx-auto">
            <h2 className="text-3xl font-bold mb-4">Color Change</h2>
            <p className="text-slate-500 mb-8">Tap instantly when the screen turns green.<br/>{totalRounds} Rounds.</p>
            <button onClick={(e) => { e.stopPropagation(); startGame(); }} className="bg-blue-600 text-white px-10 py-5 rounded-2xl text-xl md:text-2xl font-bold shadow-lg hover:bg-blue-700 active:scale-95 transition-all w-full md:w-auto">Start Game</button>
        </div>
      )}

      {state === GameState.READY && <div className="text-white text-3xl font-bold animate-pulse pointer-events-none">Wait for Green...</div>}
      {state === GameState.ACTIVE && <div className="text-white text-6xl md:text-8xl font-black pointer-events-none">TAP!</div>}
      
      {state !== GameState.INTRO && (
          <div className="absolute top-4 right-4 text-slate-400 font-bold text-sm pointer-events-none mix-blend-difference text-white">
              Round {round} / {totalRounds}
          </div>
      )}
    </div>
  );
});

export const NumberFlashGame = memo(({ onComplete, totalRounds = 5, autoStart = false }: GameProps) => {
  const { state, round, roundsHistory, currentResult, countdown, isPenalty, startGame, startReadyPhase, win, penalty } = useGameLogic('number-flash', totalRounds, onComplete);
  const [target, setTarget] = useState(0);
  const lastTarget = useRef<number | null>(null);
  const navigate = useNavigate();

  useEffect(() => { if (autoStart) startGame(); }, []);

  useEffect(() => {
    if (state === GameState.READY) {
        startReadyPhase(500, 1500, () => {
            let next = Math.floor(Math.random() * 9) + 1;
            while(next === lastTarget.current) next = Math.floor(Math.random() * 9) + 1;
            lastTarget.current = next;
            setTarget(next);
        });
    }
  }, [state]);

  const handleNumClick = (num: number, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation(); // Stop event propagation
    if (state !== GameState.ACTIVE) return;
    if (num === target) win();
    else penalty("Wrong Number");
  };

  if (state === GameState.FINISHED && !onComplete) return <GameSummaryScreen rounds={roundsHistory} gameId="number-flash" onRetry={startGame} onExit={() => navigate('/games')} />;
  if (state === GameState.FINISHED && onComplete) return null;

  return (
    <div style={{ touchAction: 'none' }} className="flex-1 flex flex-col items-center justify-center gap-4 md:gap-8 relative w-full h-full game-touch-area select-none">
      <GameOverlay state={state} countdown={countdown} result={currentResult} round={round} isPenalty={isPenalty} />
      
      {state === GameState.INTRO ? (
        <div className="text-center p-8 z-10 pointer-events-auto max-w-md mx-auto">
            <h2 className="text-3xl font-bold mb-4">Number Flash</h2>
            <p className="text-slate-500 mb-8">Tap the matching number as fast as possible.<br/>{totalRounds} Rounds.</p>
            <button onClick={startGame} className="bg-blue-600 text-white px-10 py-5 rounded-2xl text-xl md:text-2xl font-bold shadow-lg hover:bg-blue-700 active:scale-95 transition-all w-full md:w-auto">Start Game</button>
        </div>
      ) : (
        <>
            <div className="h-24 md:h-32 flex items-center justify-center">
                {state === GameState.ACTIVE ? (
                    <div className="text-8xl md:text-9xl font-black text-slate-900 will-change-contents">{target}</div>
                ) : (
                    <div className="text-4xl text-slate-300 font-bold">...</div>
                )}
            </div>
            <div className="grid grid-cols-3 gap-2 md:gap-3 w-full max-w-sm z-10 p-2">
                {[1,2,3,4,5,6,7,8,9].map(n => (
                <button
                    key={n}
                    onPointerDown={(e) => handleNumClick(n, e)}
                    className="h-20 bg-white border-b-4 border-slate-200 rounded-xl text-3xl font-bold text-slate-700 active:border-b-0 active:translate-y-1 active:bg-blue-50 transition-all touch-manipulation"
                >
                    {n}
                </button>
                ))}
            </div>
            <div className="absolute top-4 right-4 text-slate-400 font-bold text-sm pointer-events-none">Round {round} / {totalRounds}</div>
        </>
      )}
    </div>
  );
});

export const CircleTapGame = memo(({ onComplete, totalRounds = 5, autoStart = false }: GameProps) => {
    const { state, round, roundsHistory, currentResult, countdown, isPenalty, startGame, startReadyPhase, win, penalty } = useGameLogic('circle-tap', totalRounds, onComplete);
    const [pos, setPos] = useState({ top: '50%', left: '50%' });
    const lastPos = useRef({ top: 50, left: 50 });
    const navigate = useNavigate();
  
    useEffect(() => { if (autoStart) startGame(); }, []);

    useEffect(() => {
      if (state === GameState.READY) {
          startReadyPhase(1000, 3000, () => {
              let t = 0, l = 0, dist = 0;
              do {
                t = Math.random() * 80 + 10;
                l = Math.random() * 80 + 10;
                dist = Math.sqrt(Math.pow(t - lastPos.current.top, 2) + Math.pow(l - lastPos.current.left, 2));
              } while (dist < 30); 
              
              lastPos.current = { top: t, left: l };
              setPos({ top: `${t}%`, left: `${l}%` });
          });
      }
    }, [state]);
  
    const handleBgClick = (e: React.PointerEvent) => {
      e.preventDefault();
      if (state === GameState.READY) penalty("Too Early!");
      else if (state === GameState.ACTIVE) penalty("Missed!");
    };

    const handleCircleClick = (e: React.PointerEvent) => {
        e.stopPropagation(); 
        e.preventDefault();
        win();
    }
  
    if (state === GameState.FINISHED && !onComplete) return <GameSummaryScreen rounds={roundsHistory} gameId="circle-tap" onRetry={startGame} onExit={() => navigate('/games')} />;
    if (state === GameState.FINISHED && onComplete) return null;
  
    return (
      <div style={{ touchAction: 'none' }} onPointerDown={handleBgClick} className="flex-1 w-full h-full relative cursor-crosshair select-none bg-slate-50 absolute inset-0 game-touch-area">
        <GameOverlay state={state} countdown={countdown} result={currentResult} round={round} isPenalty={isPenalty} />

        {state === GameState.INTRO && (
            <div className="absolute inset-0 flex items-center justify-center z-10 bg-white/80 pointer-events-auto">
                <div className="text-center p-8 backdrop-blur-sm rounded-3xl max-w-md mx-auto">
                    <h2 className="text-3xl font-bold mb-4">Circle Tap</h2>
                    <p className="text-slate-500 mb-8">Tap the circle instantly when it appears.<br/>Misses incur a penalty!<br/>{totalRounds} Rounds.</p>
                    <button onClick={(e) => { e.stopPropagation(); startGame(); }} className="bg-blue-600 text-white px-10 py-5 rounded-2xl text-xl md:text-2xl font-bold shadow-lg hover:bg-blue-700 active:scale-95 transition-all w-full md:w-auto">Start Game</button>
                </div>
            </div>
        )}
        
        {state === GameState.ACTIVE && (
          <div 
            onPointerDown={handleCircleClick}
            className="absolute w-24 h-24 md:w-28 md:h-28 bg-blue-600 rounded-full cursor-pointer active:scale-95 transition-transform duration-75 shadow-xl border-4 border-white will-change-transform"
            style={{ top: pos.top, left: pos.left, transform: 'translate(-50%, -50%)' }}
          />
        )}
         {state !== GameState.INTRO && <div className="absolute top-4 right-4 text-slate-400 font-bold text-sm pointer-events-none">Round {round} / {totalRounds}</div>}
      </div>
    );
});

const COLORS = [
    { name: 'RED', hex: '#ef4444' },
    { name: 'BLUE', hex: '#3b82f6' },
    { name: 'GREEN', hex: '#22c55e' },
    { name: 'YELLOW', hex: '#eab308' }
];

export const StroopGame = memo(({ onComplete, totalRounds = 5, autoStart = false }: GameProps) => {
    const { state, round, roundsHistory, currentResult, countdown, isPenalty, startGame, startReadyPhase, win, penalty } = useGameLogic('stroop', totalRounds, onComplete);
    const [stimulus, setStimulus] = useState({ word: 'RED', colorHex: '#3b82f6', correctIndex: 1 });
    const lastStim = useRef<string>("");
    const navigate = useNavigate();
    
    useEffect(() => { if (autoStart) startGame(); }, []);

    useEffect(() => {
        if (state === GameState.READY) {
            startReadyPhase(500, 1500, () => {
                let wordIdx, colorIdx, key;
                do {
                    wordIdx = Math.floor(Math.random() * 4);
                    colorIdx = Math.floor(Math.random() * 4);
                    while (colorIdx === wordIdx) colorIdx = Math.floor(Math.random() * 4);
                    key = `${wordIdx}-${colorIdx}`;
                } while (key === lastStim.current);
                
                lastStim.current = key;
                setStimulus({
                    word: COLORS[wordIdx].name,
                    colorHex: COLORS[colorIdx].hex,
                    correctIndex: colorIdx
                });
            });
        }
    }, [state]);
  
    const handleColorClick = (idx: number, e: React.PointerEvent) => {
      e.preventDefault();
      if (state !== GameState.ACTIVE) return;
      if (idx === stimulus.correctIndex) win();
      else penalty("Incorrect Color");
    };
  
    if (state === GameState.FINISHED && !onComplete) return <GameSummaryScreen rounds={roundsHistory} gameId="stroop" onRetry={startGame} onExit={() => navigate('/games')} />;
    if (state === GameState.FINISHED && onComplete) return null;
  
    return (
      <div style={{ touchAction: 'none' }} className="flex-1 flex flex-col items-center justify-center gap-12 relative w-full h-full game-touch-area select-none">
        <GameOverlay state={state} countdown={countdown} result={currentResult} round={round} isPenalty={isPenalty} />
        
        {state === GameState.INTRO ? (
          <div className="text-center p-8 z-10 pointer-events-auto max-w-md mx-auto">
              <h2 className="text-3xl font-bold mb-4">Stroop Test</h2>
              <p className="text-slate-500 mb-8">Tap the color of the INK, not the word.<br/>{totalRounds} Rounds.</p>
              <button onClick={startGame} className="bg-blue-600 text-white px-10 py-5 rounded-2xl text-xl md:text-2xl font-bold shadow-lg hover:bg-blue-700 active:scale-95 transition-all w-full md:w-auto">Start Game</button>
          </div>
        ) : (
          <div className="flex-1 w-full flex flex-col items-center justify-center">
            <div className="h-40 flex items-center justify-center">
                {state === GameState.ACTIVE ? (
                    <div className="text-7xl md:text-8xl font-black will-change-contents" style={{ color: stimulus.colorHex }}>
                        {stimulus.word}
                    </div>
                ) : (
                    <div className="text-slate-300 text-4xl">...</div>
                )}
            </div>
            
            <div className="grid grid-cols-2 gap-4 w-full max-w-md z-10 p-4">
                {COLORS.map((c, i) => (
                <button
                    key={c.name}
                    onPointerDown={(e) => handleColorClick(i, e)}
                    className="h-20 rounded-xl font-bold text-white text-xl shadow-md active:scale-95 transition-transform"
                    style={{ backgroundColor: c.hex }}
                >
                    {c.name}
                </button>
                ))}
            </div>
            <div className="absolute top-4 right-4 text-slate-400 font-bold text-sm pointer-events-none">Round {round} / {totalRounds}</div>
          </div>
        )}
      </div>
    );
});

export const MovingDotGame = memo(({ onComplete, totalRounds = 5, autoStart = false }: GameProps) => {
    const { state, round, roundsHistory, currentResult, countdown, isPenalty, startGame, startReadyPhase, win, penalty } = useGameLogic('moving-dot', totalRounds, onComplete);
    const [animStyles, setAnimStyles] = useState<any>({});
    const navigate = useNavigate();

    useEffect(() => { if (autoStart) startGame(); }, []);

    useEffect(() => {
        if (state === GameState.READY) {
            const r = () => (Math.random() * 60 - 30) + 'vw';
            const ry = () => (Math.random() * 60 - 30) + 'vh';
            
            setAnimStyles({
                '--x1': r(), '--y1': ry(),
                '--x2': r(), '--y2': ry(),
                '--x3': r(), '--y3': ry(),
                top: `${Math.random() * 40 + 30}%`,
                left: `${Math.random() * 40 + 30}%`,
                animation: `moveRandom ${2.5 + Math.random() * 2}s linear infinite`
            });

            startReadyPhase(1000, 2500);
        }
    }, [state]);

    const handleBgClick = (e: React.PointerEvent) => {
        e.preventDefault();
        if (state === GameState.ACTIVE) penalty("Missed!");
    };

    const handleDotClick = (e: React.PointerEvent) => {
        e.stopPropagation();
        e.preventDefault();
        win();
    };
  
    if (state === GameState.FINISHED && !onComplete) return <GameSummaryScreen rounds={roundsHistory} gameId="moving-dot" onRetry={startGame} onExit={() => navigate('/games')} />;
    if (state === GameState.FINISHED && onComplete) return null;
  
    return (
      <div 
        style={{ touchAction: 'none' }}
        onPointerDown={handleBgClick}
        className="flex-1 w-full h-full relative bg-slate-900 overflow-hidden cursor-crosshair absolute inset-0 game-touch-area select-none"
      >
        <GameOverlay state={state} countdown={countdown} result={currentResult} round={round} isPenalty={isPenalty} />

        {state === GameState.INTRO && (
           <div className="absolute inset-0 flex items-center justify-center z-10 bg-slate-900/80 pointer-events-auto">
              <div className="text-center p-8 max-w-md mx-auto">
                  <h2 className="text-3xl font-bold text-white mb-4">Moving Dot</h2>
                  <p className="text-slate-400 mb-8">Tap the moving dot.<br/>Misses incur a penalty!<br/>{totalRounds} Rounds.</p>
                  <button onClick={(e) => { e.stopPropagation(); startGame(); }} className="bg-blue-600 text-white px-10 py-5 rounded-2xl text-xl md:text-2xl font-bold shadow-lg hover:bg-blue-700 active:scale-95 transition-all w-full md:w-auto">Start Game</button>
              </div>
           </div>
        )}

        {state === GameState.ACTIVE && (
          <div 
            onPointerDown={handleDotClick}
            className="absolute w-20 h-20 md:w-16 md:h-16 bg-red-500 rounded-full shadow-[0_0_25px_rgba(239,68,68,0.8)] cursor-pointer will-change-transform"
            style={animStyles}
          />
        )}
        <style>{`
          @keyframes moveRandom {
              0% { transform: translate(0, 0); }
              25% { transform: translate(var(--x1), var(--y1)); }
              50% { transform: translate(var(--x2), var(--y2)); }
              75% { transform: translate(var(--x3), var(--y3)); }
              100% { transform: translate(0, 0); }
          }
        `}</style>
         {state !== GameState.INTRO && <div className="absolute top-4 right-4 text-slate-500 font-bold text-sm pointer-events-none">Round {round} / {totalRounds}</div>}
      </div>
    );
});

export const ArrowGame = memo(({ onComplete, totalRounds = 5, autoStart = false }: GameProps) => {
    const { state, round, roundsHistory, currentResult, countdown, isPenalty, startGame, startReadyPhase, win, penalty } = useGameLogic('arrow', totalRounds, onComplete);
    const [direction, setDirection] = useState<'UP'|'DOWN'|'LEFT'|'RIGHT'>('UP');
    const lastDir = useRef<'UP'|'DOWN'|'LEFT'|'RIGHT' | null>(null);
    const navigate = useNavigate();
    
    useEffect(() => { if (autoStart) startGame(); }, []);

    useEffect(() => {
        if (state === GameState.READY) {
            startReadyPhase(500, 1500, () => {
                const dirs: ('UP'|'DOWN'|'LEFT'|'RIGHT')[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
                let next = getRandomExcluding(dirs, lastDir.current);
                lastDir.current = next;
                setDirection(next);
            });
        }
    }, [state]);
  
    useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (state !== GameState.ACTIVE) return;
        const map: Record<string, string> = {
          'ArrowUp': 'UP', 'ArrowDown': 'DOWN', 'ArrowLeft': 'LEFT', 'ArrowRight': 'RIGHT',
          'w': 'UP', 's': 'DOWN', 'a': 'LEFT', 'd': 'RIGHT'
        };
        const inputDir = map[e.key];
        if (!inputDir) return;
        if (inputDir === direction) win();
        else penalty("Wrong Key");
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }, [state, direction, win, penalty]);
  
    const handleBtn = (dir: string, e: React.PointerEvent) => {
       e.preventDefault();
       if (state !== GameState.ACTIVE) return;
       if (dir === direction) win();
       else penalty("Wrong Key");
    };
  
    if (state === GameState.FINISHED && !onComplete) return <GameSummaryScreen rounds={roundsHistory} gameId="arrow" onRetry={startGame} onExit={() => navigate('/games')} />;
    if (state === GameState.FINISHED && onComplete) return null;
  
    return (
      <div style={{ touchAction: 'none' }} className="flex-1 flex flex-col items-center justify-center gap-8 focus:outline-none relative w-full h-full game-touch-area select-none" tabIndex={0}>
        <GameOverlay state={state} countdown={countdown} result={currentResult} round={round} isPenalty={isPenalty} />
        
        {state === GameState.INTRO ? (
          <div className="text-center p-8 z-10 pointer-events-auto max-w-md mx-auto">
              <h2 className="text-3xl font-bold mb-4">Arrow Keys</h2>
              <p className="text-slate-500 mb-8">Press the matching arrow key (or WASD).<br/>{totalRounds} Rounds.</p>
              <button onClick={startGame} className="bg-blue-600 text-white px-10 py-5 rounded-2xl text-xl md:text-2xl font-bold shadow-lg hover:bg-blue-700 active:scale-95 transition-all w-full md:w-auto">Start Game</button>
          </div>
        ) : (
          <>
              <div className="text-8xl md:text-9xl text-slate-900 font-black h-40 flex items-center justify-center will-change-contents">
                  {state === GameState.ACTIVE && (
                      <>
                          {direction === 'UP' && '↑'}
                          {direction === 'DOWN' && '↓'}
                          {direction === 'LEFT' && '←'}
                          {direction === 'RIGHT' && '→'}
                      </>
                  )}
              </div>
  
              <div className="grid grid-cols-3 gap-3 mt-8 md:hidden z-10">
                <div />
                <button onPointerDown={(e) => handleBtn('UP', e)} className="w-20 h-20 bg-slate-200 rounded-xl flex items-center justify-center text-3xl font-bold active:bg-blue-500 active:text-white transition-colors">↑</button>
                <div />
                <button onPointerDown={(e) => handleBtn('LEFT', e)} className="w-20 h-20 bg-slate-200 rounded-xl flex items-center justify-center text-3xl font-bold active:bg-blue-500 active:text-white transition-colors">←</button>
                <button onPointerDown={(e) => handleBtn('DOWN', e)} className="w-20 h-20 bg-slate-200 rounded-xl flex items-center justify-center text-3xl font-bold active:bg-blue-500 active:text-white transition-colors">↓</button>
                <button onPointerDown={(e) => handleBtn('RIGHT', e)} className="w-20 h-20 bg-slate-200 rounded-xl flex items-center justify-center text-3xl font-bold active:bg-blue-500 active:text-white transition-colors">→</button>
              </div>
              <div className="absolute top-4 right-4 text-slate-400 font-bold text-sm pointer-events-none">Round {round} / {totalRounds}</div>
          </>
        )}
      </div>
    );
});

export const GridGame = memo(({ onComplete, totalRounds = 5, autoStart = false }: GameProps) => {
    const { state, round, roundsHistory, currentResult, countdown, isPenalty, startGame, startReadyPhase, win, penalty } = useGameLogic('grid', totalRounds, onComplete);
    const [activeCell, setActiveCell] = useState<number | null>(null);
    const lastCell = useRef<number | null>(null);
    const navigate = useNavigate();

    useEffect(() => { if (autoStart) startGame(); }, []);

    useEffect(() => {
        if (state === GameState.READY) {
            startReadyPhase(500, 1500, () => {
                let next = Math.floor(Math.random() * 9);
                while (next === lastCell.current) next = Math.floor(Math.random() * 9);
                lastCell.current = next;
                setActiveCell(next);
            });
        }
    }, [state]);

    const handleCellClick = (idx: number, e: React.PointerEvent) => {
        e.preventDefault();
        if (state !== GameState.ACTIVE) return;
        if (idx === activeCell) win();
        else penalty("Wrong Box");
    };

    if (state === GameState.FINISHED && !onComplete) return <GameSummaryScreen rounds={roundsHistory} gameId="grid" onRetry={startGame} onExit={() => navigate('/games')} />;
    if (state === GameState.FINISHED && onComplete) return null;

    return (
        <div style={{ touchAction: 'none' }} className="flex-1 flex flex-col items-center justify-center relative w-full h-full game-touch-area select-none">
            <GameOverlay state={state} countdown={countdown} result={currentResult} round={round} isPenalty={isPenalty} />
            
            {state === GameState.INTRO ? (
                <div className="text-center p-8 z-10 pointer-events-auto max-w-md mx-auto">
                    <h2 className="text-3xl font-bold mb-4">Green Box</h2>
                    <p className="text-slate-500 mb-8">Tap the box that lights up green.<br/>{totalRounds} Rounds.</p>
                    <button onClick={startGame} className="bg-blue-600 text-white px-10 py-5 rounded-2xl text-xl md:text-2xl font-bold shadow-lg hover:bg-blue-700 active:scale-95 transition-all w-full md:w-auto">Start Game</button>
                </div>
            ) : (
                <div className="grid grid-cols-3 gap-2 p-2 bg-slate-200 rounded-xl z-10">
                    {[0,1,2,3,4,5,6,7,8].map(i => (
                        <div 
                            key={i}
                            onPointerDown={(e) => handleCellClick(i, e)}
                            className={`w-20 h-20 md:w-24 md:h-24 rounded-lg transition-colors duration-0 active:scale-95 ${state === GameState.ACTIVE && activeCell === i ? 'bg-green-500 cursor-pointer' : 'bg-white'}`}
                        />
                    ))}
                </div>
            )}
             {state !== GameState.INTRO && <div className="absolute top-4 right-4 text-slate-400 font-bold text-sm pointer-events-none">Round {round} / {totalRounds}</div>}
        </div>
    );
});

export const DisappearingDotGame = memo(({ onComplete, totalRounds = 5, autoStart = false }: GameProps) => {
    const { state, round, roundsHistory, currentResult, countdown, isPenalty, startGame, startReadyPhase, win, penalty } = useGameLogic('disappear', totalRounds, onComplete);
    const [pos, setPos] = useState({ top: '50%', left: '50%' });
    const navigate = useNavigate();

    useEffect(() => { if (autoStart) startGame(); }, []);

    useEffect(() => {
        if (state === GameState.READY) {
            startReadyPhase(500, 2000, () => {
                setPos({ 
                    top: `${Math.random() * 80 + 10}%`, 
                    left: `${Math.random() * 80 + 10}%` 
                });
            });
        }
    }, [state]);

    const handleDotClick = (e: React.PointerEvent) => {
        e.stopPropagation();
        e.preventDefault();
        win();
    };

    const handleBgClick = (e: React.PointerEvent) => {
        if(state === GameState.ACTIVE) penalty("Missed!");
    };

    if (state === GameState.FINISHED && !onComplete) return <GameSummaryScreen rounds={roundsHistory} gameId="disappear" onRetry={startGame} onExit={() => navigate('/games')} />;
    if (state === GameState.FINISHED && onComplete) return null;

    return (
         <div style={{ touchAction: 'none' }} onPointerDown={handleBgClick} className="flex-1 w-full h-full relative game-touch-area select-none bg-slate-900 cursor-crosshair">
            <GameOverlay state={state} countdown={countdown} result={currentResult} round={round} isPenalty={isPenalty} />
            {state === GameState.INTRO && (
                <div className="absolute inset-0 flex items-center justify-center z-10 bg-slate-900/80 pointer-events-auto">
                    <div className="text-center p-8 max-w-md mx-auto">
                        <h2 className="text-3xl font-bold text-white mb-4">Disappear Dot</h2>
                        <p className="text-slate-400 mb-8">Tap the dot as soon as it appears.<br/>{totalRounds} Rounds.</p>
                        <button onClick={startGame} className="bg-blue-600 text-white px-10 py-5 rounded-2xl text-xl md:text-2xl font-bold shadow-lg hover:bg-blue-700 active:scale-95 transition-all w-full md:w-auto">Start Game</button>
                    </div>
                </div>
            )}
            {state === GameState.ACTIVE && (
                <div 
                    onPointerDown={handleDotClick}
                    className="absolute w-16 h-16 bg-white rounded-full shadow-[0_0_20px_rgba(255,255,255,0.8)] cursor-pointer active:scale-90 transition-transform"
                    style={{ top: pos.top, left: pos.left, transform: 'translate(-50%, -50%)' }}
                />
            )}
            {state !== GameState.INTRO && <div className="absolute top-4 right-4 text-slate-500 font-bold text-sm pointer-events-none">Round {round} / {totalRounds}</div>}
         </div>
    );
});

export const LeftRightGame = memo(({ onComplete, totalRounds = 5, autoStart = false }: GameProps) => {
    const { state, round, roundsHistory, currentResult, countdown, isPenalty, startGame, startReadyPhase, win, penalty } = useGameLogic('left-right', totalRounds, onComplete);
    const [direction, setDirection] = useState<'LEFT'|'RIGHT'>('LEFT');
    const navigate = useNavigate();

    useEffect(() => { if (autoStart) startGame(); }, []);

    useEffect(() => {
        if (state === GameState.READY) {
            startReadyPhase(500, 1500, () => {
                setDirection(Math.random() > 0.5 ? 'LEFT' : 'RIGHT');
            });
        }
    }, [state]);

    const handleTap = (side: 'LEFT'|'RIGHT', e: React.PointerEvent) => {
        e.preventDefault();
        if (state !== GameState.ACTIVE) return;
        if (side === direction) win();
        else penalty("Wrong Side");
    };

    if (state === GameState.FINISHED && !onComplete) return <GameSummaryScreen rounds={roundsHistory} gameId="left-right" onRetry={startGame} onExit={() => navigate('/games')} />;
    if (state === GameState.FINISHED && onComplete) return null;

    return (
        <div style={{ touchAction: 'none' }} className="flex-1 flex flex-row items-stretch justify-center relative w-full h-full game-touch-area select-none">
             <GameOverlay state={state} countdown={countdown} result={currentResult} round={round} isPenalty={isPenalty} />
             {state === GameState.INTRO ? (
                 <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-auto bg-slate-50">
                    <div className="text-center p-8 max-w-md mx-auto">
                        <h2 className="text-3xl font-bold mb-4">Left or Right</h2>
                        <p className="text-slate-500 mb-8">Tap the indicated side.<br/>{totalRounds} Rounds.</p>
                        <button onClick={startGame} className="bg-blue-600 text-white px-10 py-5 rounded-2xl text-xl md:text-2xl font-bold shadow-lg hover:bg-blue-700 active:scale-95 transition-all w-full md:w-auto">Start Game</button>
                    </div>
                 </div>
             ) : (
                <>
                    <div 
                        onPointerDown={(e) => handleTap('LEFT', e)}
                        className="flex-1 bg-blue-50 hover:bg-blue-100 active:bg-blue-200 border-r border-slate-200 flex items-center justify-center text-slate-300 font-bold text-4xl cursor-pointer"
                    >
                        LEFT
                    </div>
                    <div 
                        onPointerDown={(e) => handleTap('RIGHT', e)}
                        className="flex-1 bg-blue-50 hover:bg-blue-100 active:bg-blue-200 flex items-center justify-center text-slate-300 font-bold text-4xl cursor-pointer"
                    >
                        RIGHT
                    </div>
                    {state === GameState.ACTIVE && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <div className="text-8xl font-black text-slate-900 drop-shadow-lg">{direction}</div>
                        </div>
                    )}
                </>
             )}
             {state !== GameState.INTRO && <div className="absolute top-4 right-4 text-slate-400 font-bold text-sm pointer-events-none">Round {round} / {totalRounds}</div>}
        </div>
    );
});

export const ColorGridGame = memo(({ onComplete, totalRounds = 5, autoStart = false }: GameProps) => {
    const { state, round, roundsHistory, currentResult, countdown, isPenalty, startGame, startReadyPhase, win, penalty } = useGameLogic('color-grid', totalRounds, onComplete);
    const [target, setTarget] = useState({ colorName: 'RED', colorHex: '#3b82f6' }); // e.g. Word RED colored Blue
    const [gridColors, setGridColors] = useState<string[]>([]);
    const navigate = useNavigate();
    
    // 6 fixed colors
    const PALETTE = [
        { name: 'RED', hex: '#ef4444' }, { name: 'BLUE', hex: '#3b82f6' }, 
        { name: 'GREEN', hex: '#22c55e' }, { name: 'YELLOW', hex: '#eab308' },
        { name: 'PURPLE', hex: '#a855f7' }, { name: 'ORANGE', hex: '#f97316' }
    ];

    useEffect(() => { if (autoStart) startGame(); }, []);

    useEffect(() => {
        if (state === GameState.READY) {
            startReadyPhase(500, 1500, () => {
                // Pick a target color
                const targetColor = PALETTE[Math.floor(Math.random() * PALETTE.length)];
                // Pick a distractor color for text
                let distractor = PALETTE[Math.floor(Math.random() * PALETTE.length)];
                while(distractor === targetColor) distractor = PALETTE[Math.floor(Math.random() * PALETTE.length)];
                
                setTarget({ colorName: targetColor.name, colorHex: distractor.hex });
                
                // Shuffle grid
                const shuffled = [...PALETTE].sort(() => 0.5 - Math.random());
                setGridColors(shuffled.map(c => c.hex));
            });
        }
    }, [state]);

    const handleTap = (hex: string, e: React.PointerEvent) => {
        e.preventDefault();
        if (state !== GameState.ACTIVE) return;
        // Find which color object corresponds to this hex
        const colorObj = PALETTE.find(c => c.hex === hex);
        if (colorObj?.name === target.colorName) win();
        else penalty("Wrong Color");
    };

    if (state === GameState.FINISHED && !onComplete) return <GameSummaryScreen rounds={roundsHistory} gameId="color-grid" onRetry={startGame} onExit={() => navigate('/games')} />;
    if (state === GameState.FINISHED && onComplete) return null;

    return (
        <div style={{ touchAction: 'none' }} className="flex-1 flex flex-col items-center justify-center gap-8 relative w-full h-full game-touch-area select-none">
            <GameOverlay state={state} countdown={countdown} result={currentResult} round={round} isPenalty={isPenalty} />
            {state === GameState.INTRO ? (
                 <div className="text-center p-8 z-10 pointer-events-auto max-w-md mx-auto">
                    <h2 className="text-3xl font-bold mb-4">Color Match</h2>
                    <p className="text-slate-500 mb-8">Tap the tile that matches the WORD (ignore text color).<br/>{totalRounds} Rounds.</p>
                    <button onClick={startGame} className="bg-blue-600 text-white px-10 py-5 rounded-2xl text-xl md:text-2xl font-bold shadow-lg hover:bg-blue-700 active:scale-95 transition-all w-full md:w-auto">Start Game</button>
                 </div>
            ) : (
                <>
                    <div className="h-24 flex items-center justify-center">
                        {state === GameState.ACTIVE ? (
                            <div className="text-6xl font-black" style={{ color: target.colorHex }}>{target.colorName}</div>
                        ) : <div className="text-4xl text-slate-300 font-bold">...</div>}
                    </div>
                    <div className="grid grid-cols-3 gap-3 p-3 bg-slate-100 rounded-2xl z-10">
                        {gridColors.map((hex, i) => (
                            <button 
                                key={i}
                                onPointerDown={(e) => handleTap(hex, e)}
                                className="w-20 h-20 rounded-xl shadow-sm active:scale-95 transition-transform"
                                style={{ backgroundColor: hex }}
                            />
                        ))}
                    </div>
                </>
            )}
            {state !== GameState.INTRO && <div className="absolute top-4 right-4 text-slate-400 font-bold text-sm pointer-events-none">Round {round} / {totalRounds}</div>}
        </div>
    );
});

export const NumberWordGame = memo(({ onComplete, totalRounds = 5, autoStart = false }: GameProps) => {
    const { state, round, roundsHistory, currentResult, countdown, isPenalty, startGame, startReadyPhase, win, penalty } = useGameLogic('number-word', totalRounds, onComplete);
    const [target, setTarget] = useState('ONE');
    const [options, setOptions] = useState<number[]>([]);
    const navigate = useNavigate();

    const NUM_WORDS = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE'];
    
    useEffect(() => { if (autoStart) startGame(); }, []);

    useEffect(() => {
        if (state === GameState.READY) {
            startReadyPhase(500, 1500, () => {
                const val = Math.floor(Math.random() * 9) + 1;
                setTarget(NUM_WORDS[val - 1]);
                
                const opts = [val];
                while(opts.length < 4) {
                    const r = Math.floor(Math.random() * 9) + 1;
                    if(!opts.includes(r)) opts.push(r);
                }
                setOptions(opts.sort(() => 0.5 - Math.random()));
            });
        }
    }, [state]);

    const handleTap = (num: number, e: React.PointerEvent) => {
        e.preventDefault();
        if (state !== GameState.ACTIVE) return;
        if (NUM_WORDS[num - 1] === target) win();
        else penalty("Wrong Number");
    };

    if (state === GameState.FINISHED && !onComplete) return <GameSummaryScreen rounds={roundsHistory} gameId="number-word" onRetry={startGame} onExit={() => navigate('/games')} />;
    if (state === GameState.FINISHED && onComplete) return null;

    return (
        <div style={{ touchAction: 'none' }} className="flex-1 flex flex-col items-center justify-center gap-8 relative w-full h-full game-touch-area select-none">
            <GameOverlay state={state} countdown={countdown} result={currentResult} round={round} isPenalty={isPenalty} />
            {state === GameState.INTRO ? (
                 <div className="text-center p-8 z-10 pointer-events-auto max-w-md mx-auto">
                    <h2 className="text-3xl font-bold mb-4">Number Match</h2>
                    <p className="text-slate-500 mb-8">Tap the digit that matches the word.<br/>{totalRounds} Rounds.</p>
                    <button onClick={startGame} className="bg-blue-600 text-white px-10 py-5 rounded-2xl text-xl md:text-2xl font-bold shadow-lg hover:bg-blue-700 active:scale-95 transition-all w-full md:w-auto">Start Game</button>
                 </div>
            ) : (
                <>
                    <div className="h-24 flex items-center justify-center">
                        {state === GameState.ACTIVE ? (
                            <div className="text-6xl font-black text-slate-800">{target}</div>
                        ) : <div className="text-4xl text-slate-300 font-bold">...</div>}
                    </div>
                    <div className="grid grid-cols-2 gap-4 p-4 z-10">
                        {options.map((num) => (
                            <button 
                                key={num}
                                onPointerDown={(e) => handleTap(num, e)}
                                className="w-24 h-24 bg-white border-2 border-slate-200 rounded-2xl text-4xl font-bold text-slate-700 active:bg-blue-50 active:scale-95 transition-all shadow-sm"
                            >
                                {num}
                            </button>
                        ))}
                    </div>
                </>
            )}
            {state !== GameState.INTRO && <div className="absolute top-4 right-4 text-slate-400 font-bold text-sm pointer-events-none">Round {round} / {totalRounds}</div>}
        </div>
    );
});

export const AimTrainerGame = memo(({ onComplete, totalRounds = 5, autoStart = false }: GameProps) => {
    // Reusing circle tap logic but with smaller targets and multiple per round concept simplified to single reaction for consistency
    const { state, round, roundsHistory, currentResult, countdown, isPenalty, startGame, startReadyPhase, win, penalty } = useGameLogic('aim-trainer', totalRounds, onComplete);
    const [pos, setPos] = useState({ top: '50%', left: '50%' });
    const navigate = useNavigate();

    useEffect(() => { if (autoStart) startGame(); }, []);

    useEffect(() => {
        if (state === GameState.READY) {
            startReadyPhase(500, 1500, () => {
                setPos({ 
                    top: `${Math.random() * 80 + 10}%`, 
                    left: `${Math.random() * 80 + 10}%` 
                });
            });
        }
    }, [state]);

    const handleTargetClick = (e: React.PointerEvent) => {
        e.stopPropagation();
        e.preventDefault();
        win();
    };

    const handleBgClick = (e: React.PointerEvent) => {
        if (state === GameState.ACTIVE) penalty("Missed!");
    };

    if (state === GameState.FINISHED && !onComplete) return <GameSummaryScreen rounds={roundsHistory} gameId="aim-trainer" onRetry={startGame} onExit={() => navigate('/games')} />;
    if (state === GameState.FINISHED && onComplete) return null;

    return (
         <div style={{ touchAction: 'none' }} onPointerDown={handleBgClick} className="flex-1 w-full h-full relative game-touch-area select-none bg-slate-100 cursor-crosshair">
            <GameOverlay state={state} countdown={countdown} result={currentResult} round={round} isPenalty={isPenalty} />
            {state === GameState.INTRO && (
                <div className="absolute inset-0 flex items-center justify-center z-10 bg-white/80 pointer-events-auto">
                    <div className="text-center p-8 max-w-md mx-auto">
                        <h2 className="text-3xl font-bold mb-4">Aim Trainer</h2>
                        <p className="text-slate-500 mb-8">Tap the target as fast as you can.<br/>Precision matters.<br/>{totalRounds} Rounds.</p>
                        <button onClick={startGame} className="bg-blue-600 text-white px-10 py-5 rounded-2xl text-xl md:text-2xl font-bold shadow-lg hover:bg-blue-700 active:scale-95 transition-all w-full md:w-auto">Start Game</button>
                    </div>
                </div>
            )}
            {state === GameState.ACTIVE && (
                <div 
                    onPointerDown={handleTargetClick}
                    className="absolute w-12 h-12 bg-red-500 rounded-full border-4 border-white shadow-lg cursor-pointer active:scale-90 transition-transform"
                    style={{ top: pos.top, left: pos.left, transform: 'translate(-50%, -50%)' }}
                >
                    <div className="absolute inset-0 m-auto w-2 h-2 bg-white rounded-full opacity-80" />
                </div>
            )}
            {state !== GameState.INTRO && <div className="absolute top-4 right-4 text-slate-400 font-bold text-sm pointer-events-none">Round {round} / {totalRounds}</div>}
         </div>
    );
});

// --- Modes ---

export const RandomGame = () => {
    const navigate = useNavigate();
    useEffect(() => {
        const games = ['/play/color', '/play/number', '/play/circle', '/play/stroop', '/play/moving', '/play/arrow', '/play/grid'];
        const random = games[Math.floor(Math.random() * games.length)];
        navigate(random, { replace: true });
    }, []);
    return <div className="flex-1 flex items-center justify-center text-slate-400">Rolling Dice...</div>;
};

export const MarathonMode = () => {
    const [step, setStep] = useState(0); // 0=Intro, 1=Game1, 2=Game2, 3=Game3, 4=Done
    const [history, setHistory] = useState<number[]>([]);
    const navigate = useNavigate();

    // Sequence: Color Change -> Number Flash -> Aim Trainer
    const SEQUENCE = [
        { Component: ColorChangeGame, id: 'color-change' },
        { Component: NumberFlashGame, id: 'number-flash' },
        { Component: AimTrainerGame, id: 'aim-trainer' }
    ];

    const handleComplete = (gameHistory: number[]) => {
        setHistory([...history, ...gameHistory]);
        setStep(s => s + 1);
    };

    if (step === 0) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600 mb-6">Marathon Mode</h2>
                <div className="space-y-4 max-w-md text-slate-600 mb-10">
                    <p className="flex items-center gap-3 bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                        <span className="text-2xl">⚡</span> Color Change (3 Rounds)
                    </p>
                    <p className="flex items-center gap-3 bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                        <span className="text-2xl">🔢</span> Number Flash (3 Rounds)
                    </p>
                    <p className="flex items-center gap-3 bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                        <span className="text-2xl">🎯</span> Aim Trainer (3 Rounds)
                    </p>
                </div>
                <button onClick={() => setStep(1)} className="bg-blue-600 text-white px-12 py-5 rounded-2xl text-xl font-bold shadow-xl shadow-blue-600/30 hover:bg-blue-700 hover:scale-105 active:scale-95 transition-all">Start Marathon</button>
            </div>
        );
    }

    if (step >= 1 && step <= 3) {
        // Safe access to sequence
        const gameConfig = SEQUENCE[step - 1];
        if (!gameConfig) return null;
        
        const GameComponent = gameConfig.Component;
        return (
            <div className="flex-1 w-full h-full relative">
                <div className="absolute top-0 left-0 right-0 h-1 bg-slate-100 z-50">
                    <div className="h-full bg-blue-600 transition-all duration-500" style={{ width: `${((step - 1) / 3) * 100}%` }} />
                </div>
                {/* Key prop forces remount on step change, ensuring clean state */}
                <GameComponent 
                    key={gameConfig.id}
                    onComplete={handleComplete} 
                    totalRounds={3} 
                    autoStart={true} 
                />
            </div>
        );
    }

    return (
        <GameSummaryScreen 
            rounds={history} 
            gameId="marathon" 
            onRetry={() => { setHistory([]); setStep(1); }} 
            onExit={() => navigate('/games')}
            customMessage="Marathon Completed! Total average across all disciplines."
        />
    );
};