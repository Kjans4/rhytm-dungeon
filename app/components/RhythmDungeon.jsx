"use client";
import { useState, useEffect, useRef, useCallback } from "react";

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const LANES = ["D", "F", "J", "K"];
const LANE_COLORS = ["#ff4d6d", "#ffd166", "#06d6a0", "#4cc9f0"];
const NOTE_SPEED = 4; // px per frame
const HIT_ZONE_Y = 78; // % from top
const HIT_WINDOW = 60; // px tolerance
const NOTE_INTERVAL = 1200; // ms between notes (base)
const HIGHWAY_HEIGHT = 500;

const ENEMIES = [
  { id: 1, name: "Goblin Scout",   hp: 80,  maxHp: 80,  color: "#7bc67e", glowColor: "#4caf50", size: 80,  bpm: 1200, isBoss: false, damage: 8,  reward: 30 },
  { id: 2, name: "Tomb Wraith",    hp: 100, maxHp: 100, color: "#9d8df1", glowColor: "#7c3aed", size: 90,  bpm: 1050, isBoss: false, damage: 12, reward: 50 },
  { id: 3, name: "Dungeon Wyrm",   hp: 200, maxHp: 200, color: "#ff6b35", glowColor: "#ff4500", size: 130, bpm: 900,  isBoss: true,  damage: 18, reward: 120 },
  { id: 4, name: "Frost Specter",  hp: 120, maxHp: 120, color: "#74c0fc", glowColor: "#1c7ed6", size: 85,  bpm: 950,  isBoss: false, damage: 14, reward: 60 },
  { id: 5, name: "Iron Golem",     hp: 150, maxHp: 150, color: "#adb5bd", glowColor: "#868e96", size: 100, bpm: 850,  isBoss: false, damage: 16, reward: 80 },
  { id: 6, name: "The Lich King",  hp: 350, maxHp: 350, color: "#f03e3e", glowColor: "#c92a2a", size: 150, bpm: 750,  isBoss: true,  damage: 25, reward: 200 },
];

function generatePattern(bpm, count = 8) {
  const notes = [];
  for (let i = 0; i < count; i++) {
    const laneCount = Math.random() < 0.15 ? 2 : 1;
    const usedLanes = [];
    for (let j = 0; j < laneCount; j++) {
      let lane;
      do { lane = Math.floor(Math.random() * 4); } while (usedLanes.includes(lane));
      usedLanes.push(lane);
      notes.push({ id: `${i}-${j}-${Date.now()}`, lane, time: i * bpm });
    }
  }
  return notes;
}

// ─── NOTE HIGHWAY ─────────────────────────────────────────────────────────────
function NoteHighway({ notes, lanePressed, onNoteResult }) {
  const [notePositions, setNotePositions] = useState({});
  const animRef = useRef();
  const startTimeRef = useRef(Date.now());
  const processedRef = useRef(new Set());

  useEffect(() => {
    const initial = {};
    notes.forEach(n => { initial[n.id] = -8; });
    setNotePositions(initial);
    startTimeRef.current = Date.now();
    processedRef.current = new Set();
  }, [notes]);

  useEffect(() => {
    const tick = () => {
      setNotePositions(prev => {
        const next = { ...prev };
        notes.forEach(n => {
          if (!(n.id in next)) return;
          const elapsed = Date.now() - startTimeRef.current;
          const progress = (elapsed - n.time) / 2000;
          next[n.id] = progress * 100;
        });
        return next;
      });
      animRef.current = requestAnimationFrame(tick);
    };
    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, [notes]);

  // Check misses (notes past hit zone with no hit)
  useEffect(() => {
    notes.forEach(n => {
      const pos = notePositions[n.id];
      if (pos > 95 && !processedRef.current.has(n.id)) {
        processedRef.current.add(n.id);
        onNoteResult("miss", n.lane);
      }
    });
  }, [notePositions, notes, onNoteResult]);

  const hitZonePct = HIT_ZONE_Y;

  return (
    <div className="highway-wrap">
      {/* Lane columns */}
      {LANES.map((key, i) => (
        <div
          key={key}
          className={`lane ${lanePressed[i] ? "lane-active" : ""}`}
          style={{ "--lane-color": LANE_COLORS[i] }}
        >
          {/* Falling notes */}
          {notes.map(n => {
            if (n.lane !== i) return null;
            const pos = notePositions[n.id] ?? -10;
            if (pos > 100 || pos < -5) return null;
            return (
              <div
                key={n.id}
                className="note"
                style={{
                  top: `${pos}%`,
                  background: LANE_COLORS[i],
                  boxShadow: `0 0 12px ${LANE_COLORS[i]}, 0 0 24px ${LANE_COLORS[i]}88`,
                }}
              />
            );
          })}

          {/* Hit zone */}
          <div
            className={`hit-zone ${lanePressed[i] ? "hit-zone-active" : ""}`}
            style={{
              top: `${hitZonePct}%`,
              "--lane-color": LANE_COLORS[i],
            }}
          />

          {/* Key label */}
          <div
            className={`key-label ${lanePressed[i] ? "key-label-pressed" : ""}`}
            style={{ "--lane-color": LANE_COLORS[i] }}
          >
            {key}
          </div>
        </div>
      ))}

      {/* Dividers */}
      {[1, 2, 3].map(d => (
        <div key={d} className="lane-divider" style={{ left: `${d * 25}%` }} />
      ))}
    </div>
  );
}

// ─── FIGHTER SPRITE ───────────────────────────────────────────────────────────
function Fighter({ name, hp, maxHp, color, glowColor, size, isBoss, side, isHit, isAttacking }) {
  const pct = Math.max(0, hp / maxHp * 100);
  const hpColor = pct > 60 ? "#06d6a0" : pct > 30 ? "#ffd166" : "#ff4d6d";

  return (
    <div className={`fighter fighter-${side}`}>
      {/* HP Bar */}
      <div className="fighter-name">{name}</div>
      <div className="hp-bar-wrap">
        <div className="hp-bar-bg">
          <div
            className="hp-bar-fill"
            style={{ width: `${pct}%`, background: hpColor, boxShadow: `0 0 8px ${hpColor}` }}
          />
        </div>
        <span className="hp-text">{Math.max(0, hp)}/{maxHp}</span>
      </div>

      {/* Sprite placeholder */}
      <div
        className={`sprite ${isBoss ? "sprite-boss" : ""} ${isHit ? "sprite-hit" : ""} ${isAttacking ? "sprite-attack" : ""}`}
        style={{
          width: size,
          height: size,
          background: color,
          boxShadow: `0 0 20px ${glowColor}, 0 0 40px ${glowColor}55`,
          border: `3px solid ${glowColor}`,
        }}
      >
        {isBoss && <div className="boss-crown">👑</div>}
        <div className="sprite-face">
          {side === "left" ? "🗡️" : isBoss ? "💀" : "👾"}
        </div>
      </div>
    </div>
  );
}

// ─── HUD ──────────────────────────────────────────────────────────────────────
function HUD({ score, combo, floor, coins, feedback }) {
  return (
    <div className="hud">
      <div className="hud-item">
        <span className="hud-label">FLOOR</span>
        <span className="hud-value">{floor}</span>
      </div>
      <div className="hud-item">
        <span className="hud-label">SCORE</span>
        <span className="hud-value">{score}</span>
      </div>
      <div className="hud-item">
        <span className="hud-label">COMBO</span>
        <span className="hud-value combo-val" style={{ color: combo > 4 ? "#ffd166" : "inherit" }}>
          {combo > 1 ? `×${combo}` : "—"}
        </span>
      </div>
      <div className="hud-item">
        <span className="hud-label">COINS</span>
        <span className="hud-value">🪙{coins}</span>
      </div>
      {feedback && (
        <div className={`feedback feedback-${feedback.type}`}>{feedback.text}</div>
      )}
    </div>
  );
}

// ─── GAME OVER ────────────────────────────────────────────────────────────────
function GameOver({ score, floor, coins, onRestart }) {
  return (
    <div className="overlay">
      <div className="overlay-card">
        <div className="overlay-skull">💀</div>
        <h2 className="overlay-title">YOU DIED</h2>
        <p className="overlay-sub">The tower claimed another soul.</p>
        <div className="overlay-stats">
          <div><span>Floor Reached</span><strong>{floor}</strong></div>
          <div><span>Final Score</span><strong>{score}</strong></div>
          <div><span>Coins Earned</span><strong>🪙{coins}</strong></div>
        </div>
        <button className="btn-primary" onClick={onRestart}>Try Again</button>
      </div>
    </div>
  );
}

// ─── VICTORY ──────────────────────────────────────────────────────────────────
function Victory({ score, coins, onRestart }) {
  return (
    <div className="overlay">
      <div className="overlay-card">
        <div className="overlay-skull">🏆</div>
        <h2 className="overlay-title">TOWER CLEARED!</h2>
        <p className="overlay-sub">You have conquered the dungeon.</p>
        <div className="overlay-stats">
          <div><span>Final Score</span><strong>{score}</strong></div>
          <div><span>Coins</span><strong>🪙{coins}</strong></div>
        </div>
        <button className="btn-primary" onClick={onRestart}>Play Again</button>
      </div>
    </div>
  );
}

// ─── MAIN GAME ────────────────────────────────────────────────────────────────
export default function RhythmDungeon() {
  const [gameState, setGameState] = useState("title"); // title | battle | gameover | victory
  const [floorIndex, setFloorIndex] = useState(0);
  const [playerHp, setPlayerHp] = useState(100);
  const [enemyHp, setEnemyHp] = useState(ENEMIES[0].maxHp);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [coins, setCoins] = useState(0);
  const [notes, setNotes] = useState([]);
  const [lanePressed, setLanePressed] = useState([false, false, false, false]);
  const [feedback, setFeedback] = useState(null);
  const [playerHit, setPlayerHit] = useState(false);
  const [playerAttack, setPlayerAttack] = useState(false);
  const [enemyHit, setEnemyHit] = useState(false);

  const enemy = ENEMIES[floorIndex];
  const noteGenRef = useRef();
  const patternRef = useRef([]);
  const patternIndexRef = useRef(0);
  const processedHitsRef = useRef(new Set());
  const noteStartTimeRef = useRef(Date.now());
  const feedbackTimerRef = useRef();

  const showFeedback = (text, type) => {
    clearTimeout(feedbackTimerRef.current);
    setFeedback({ text, type });
    feedbackTimerRef.current = setTimeout(() => setFeedback(null), 700);
  };

  const startBattle = useCallback((fIdx, pHp) => {
    const e = ENEMIES[fIdx];
    patternRef.current = generatePattern(e.bpm, 12);
    patternIndexRef.current = 0;
    processedHitsRef.current = new Set();
    noteStartTimeRef.current = Date.now();
    setEnemyHp(e.maxHp);
    setNotes(patternRef.current);
    setCombo(0);
    setGameState("battle");
  }, []);

  const handleRestart = () => {
    setFloorIndex(0);
    setPlayerHp(100);
    setScore(0);
    setCoins(0);
    setCombo(0);
    setNotes([]);
    startBattle(0, 100);
  };

  // Note hit detection
  const onNoteResult = useCallback((result, lane) => {
    if (result === "miss") {
      setCombo(0);
      setPlayerHp(prev => {
        const next = prev - enemy.damage;
        if (next <= 0) setGameState("gameover");
        return next;
      });
      setPlayerHit(true);
      setTimeout(() => setPlayerHit(false), 300);
      showFeedback("MISS!", "miss");
    }
  }, [enemy]);

  // Key input
  useEffect(() => {
    if (gameState !== "battle") return;

    const keyMap = { d: 0, f: 1, j: 2, k: 3 };

    const onKeyDown = (e) => {
      const laneIdx = keyMap[e.key.toLowerCase()];
      if (laneIdx === undefined) return;

      setLanePressed(prev => {
        const next = [...prev];
        next[laneIdx] = true;
        return next;
      });

      // Find nearest note in this lane within hit window
      const now = Date.now();
      const elapsed = now - noteStartTimeRef.current;
      let bestNote = null;
      let bestDiff = Infinity;

      patternRef.current.forEach(n => {
        if (n.lane !== laneIdx) return;
        if (processedHitsRef.current.has(n.id)) return;
        const noteProgress = (elapsed - n.time) / 2000;
        const noteY = noteProgress * 100;
        const hitZoneY = HIT_ZONE_Y;
        const diff = Math.abs(noteY - hitZoneY);
        if (diff < 15 && diff < bestDiff) {
          bestDiff = diff;
          bestNote = n;
        }
      });

      if (bestNote) {
        processedHitsRef.current.add(bestNote.id);
        const isPerfect = bestDiff < 5;
        const pts = isPerfect ? 150 : 100;

        setCombo(prev => prev + 1);
        setScore(prev => prev + pts * Math.max(1, Math.floor(combo / 3)));
        setCoins(prev => prev + (isPerfect ? 3 : 1));

        // Deal damage to enemy
        const dmg = isPerfect ? 15 : 10;
        setEnemyHp(prev => {
          const next = prev - dmg;
          if (next <= 0) {
            // Enemy defeated
            setTimeout(() => {
              if (floorIndex + 1 >= ENEMIES.length) {
                setGameState("victory");
              } else {
                setFloorIndex(fi => {
                  const newFi = fi + 1;
                  startBattle(newFi, playerHp);
                  return newFi;
                });
              }
            }, 600);
          }
          return next;
        });

        setPlayerAttack(true);
        setTimeout(() => setPlayerAttack(false), 200);
        setEnemyHit(true);
        setTimeout(() => setEnemyHit(false), 200);
        showFeedback(isPerfect ? "PERFECT!" : "GOOD!", isPerfect ? "perfect" : "good");
      }
    };

    const onKeyUp = (e) => {
      const laneIdx = keyMap[e.key.toLowerCase()];
      if (laneIdx === undefined) return;
      setLanePressed(prev => {
        const next = [...prev];
        next[laneIdx] = false;
        return next;
      });
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [gameState, combo, floorIndex, playerHp, startBattle]);

  // Regenerate pattern when exhausted
  useEffect(() => {
    if (gameState !== "battle") return;
    const timer = setInterval(() => {
      const elapsed = Date.now() - noteStartTimeRef.current;
      const lastNote = patternRef.current[patternRef.current.length - 1];
      if (!lastNote) return;
      if (elapsed > lastNote.time + 2500) {
        // Regenerate
        const newPattern = generatePattern(enemy.bpm, 12);
        noteStartTimeRef.current = Date.now();
        processedHitsRef.current = new Set();
        patternRef.current = newPattern;
        setNotes([...newPattern]);
      }
    }, 500);
    return () => clearInterval(timer);
  }, [gameState, enemy]);

  // ── RENDER ──
  const playerMaxHp = 100;

  return (
    <>
      <style>{CSS}</style>
      <div className="game-root">

        {/* TITLE SCREEN */}
        {gameState === "title" && (
          <div className="overlay">
            <div className="overlay-card title-card">
              <div className="title-tower">🗼</div>
              <h1 className="title-main">RHYTHM<br />DUNGEON</h1>
              <p className="title-sub">A tower of rhythm awaits.<br />Use <kbd>D</kbd> <kbd>F</kbd> <kbd>J</kbd> <kbd>K</kbd> to fight.</p>
              <button className="btn-primary" onClick={() => startBattle(0, 100)}>
                Enter the Tower
              </button>
            </div>
          </div>
        )}

        {/* BATTLE SCREEN */}
        {gameState === "battle" && (
          <div className="battle-screen">
            {/* Floor banner */}
            <div className="floor-banner">
              <span>{enemy.isBoss ? "⚠️ BOSS FLOOR" : `Floor ${floorIndex + 1}`} — {enemy.name}</span>
            </div>

            <div className="arena">
              {/* Player */}
              <Fighter
                name="Hero"
                hp={playerHp}
                maxHp={playerMaxHp}
                color="#4cc9f0"
                glowColor="#0096c7"
                size={100}
                isBoss={false}
                side="left"
                isHit={playerHit}
                isAttacking={playerAttack}
              />

              {/* Note Highway */}
              <NoteHighway
                notes={notes}
                lanePressed={lanePressed}
                onNoteResult={onNoteResult}
              />

              {/* Enemy */}
              <Fighter
                name={enemy.name}
                hp={enemyHp}
                maxHp={enemy.maxHp}
                color={enemy.color}
                glowColor={enemy.glowColor}
                size={enemy.size}
                isBoss={enemy.isBoss}
                side="right"
                isHit={enemyHit}
                isAttacking={false}
              />
            </div>

            <HUD score={score} combo={combo} floor={floorIndex + 1} coins={coins} feedback={feedback} />
          </div>
        )}

        {gameState === "gameover" && (
          <GameOver score={score} floor={floorIndex + 1} coins={coins} onRestart={handleRestart} />
        )}

        {gameState === "victory" && (
          <Victory score={score} coins={coins} onRestart={handleRestart} />
        )}
      </div>
    </>
  );
}

// ─── CSS ──────────────────────────────────────────────────────────────────────
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@700;900&family=Rajdhani:wght@400;600;700&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  .game-root {
    width: 100vw;
    height: 100vh;
    background: #0a0a0f;
    background-image:
      radial-gradient(ellipse at 20% 50%, #1a0a2e55 0%, transparent 60%),
      radial-gradient(ellipse at 80% 50%, #0a1a2e55 0%, transparent 60%);
    font-family: 'Rajdhani', sans-serif;
    color: #e0e0e0;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    user-select: none;
  }

  /* ── BATTLE ── */
  .battle-screen {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
  }

  .floor-banner {
    font-family: 'Cinzel', serif;
    font-size: 1rem;
    letter-spacing: 0.2em;
    color: #ffd16699;
    text-transform: uppercase;
  }

  .arena {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 32px;
    width: 100%;
    max-width: 900px;
  }

  /* ── FIGHTER ── */
  .fighter {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    min-width: 160px;
  }

  .fighter-name {
    font-family: 'Cinzel', serif;
    font-size: 0.85rem;
    letter-spacing: 0.12em;
    color: #aaa;
    text-align: center;
  }

  .hp-bar-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
  }

  .hp-bar-bg {
    flex: 1;
    height: 10px;
    background: #1a1a2e;
    border: 1px solid #333;
    border-radius: 4px;
    overflow: hidden;
  }

  .hp-bar-fill {
    height: 100%;
    border-radius: 4px;
    transition: width 0.2s ease, background 0.3s;
  }

  .hp-text {
    font-size: 0.75rem;
    color: #888;
    white-space: nowrap;
    font-family: 'Rajdhani', sans-serif;
    font-weight: 600;
  }

  .sprite {
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    transition: transform 0.1s, filter 0.1s;
    flex-direction: column;
    gap: 4px;
  }

  .sprite-boss {
    border-radius: 18px;
    animation: bossFloat 3s ease-in-out infinite;
  }

  @keyframes bossFloat {
    0%, 100% { transform: translateY(0); }
    50%       { transform: translateY(-8px); }
  }

  .sprite-hit {
    animation: hitFlash 0.25s ease forwards !important;
  }

  @keyframes hitFlash {
    0%   { filter: brightness(3) saturate(0); transform: scale(0.92); }
    100% { filter: brightness(1) saturate(1); transform: scale(1); }
  }

  .sprite-attack {
    animation: attackLunge 0.2s ease forwards;
  }

  @keyframes attackLunge {
    0%   { transform: translateX(0); }
    50%  { transform: translateX(18px); }
    100% { transform: translateX(0); }
  }

  .boss-crown {
    position: absolute;
    top: -20px;
    font-size: 1.2rem;
    animation: crownBob 2s ease-in-out infinite;
  }

  @keyframes crownBob {
    0%, 100% { transform: translateY(0) rotate(-8deg); }
    50%       { transform: translateY(-4px) rotate(8deg); }
  }

  .sprite-face { font-size: 2rem; }

  /* ── HIGHWAY ── */
  .highway-wrap {
    position: relative;
    width: 220px;
    height: 520px;
    background: #0d0d1a;
    border: 1px solid #1e1e3a;
    border-radius: 8px;
    overflow: hidden;
    display: flex;
    box-shadow: 0 0 40px #0a0a0f, inset 0 0 40px #00000088;
  }

  .lane {
    flex: 1;
    position: relative;
    border-right: 1px solid #1e1e3a11;
    transition: background 0.05s;
  }

  .lane-active {
    background: color-mix(in srgb, var(--lane-color) 8%, transparent);
  }

  .lane-divider {
    position: absolute;
    top: 0;
    width: 1px;
    height: 100%;
    background: #ffffff08;
    z-index: 1;
  }

  .note {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    width: 36px;
    height: 18px;
    border-radius: 6px;
    z-index: 4;
    transition: top 0.016s linear;
  }

  .hit-zone {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    width: 42px;
    height: 10px;
    border-radius: 50%;
    background: transparent;
    border: 2px solid color-mix(in srgb, var(--lane-color) 50%, transparent);
    z-index: 3;
    transition: box-shadow 0.05s, border-color 0.05s;
  }

  .hit-zone-active {
    border-color: var(--lane-color);
    box-shadow: 0 0 12px var(--lane-color), 0 0 24px var(--lane-color);
  }

  .key-label {
    position: absolute;
    bottom: 10px;
    left: 50%;
    transform: translateX(-50%);
    font-family: 'Cinzel', serif;
    font-size: 0.85rem;
    font-weight: 700;
    color: color-mix(in srgb, var(--lane-color) 70%, #888);
    z-index: 5;
    transition: color 0.05s, transform 0.05s;
  }

  .key-label-pressed {
    color: var(--lane-color);
    transform: translateX(-50%) scale(1.2);
  }

  /* ── HUD ── */
  .hud {
    display: flex;
    gap: 32px;
    align-items: center;
    justify-content: center;
    background: #0d0d1a99;
    border: 1px solid #1e1e3a;
    border-radius: 8px;
    padding: 10px 28px;
    position: relative;
  }

  .hud-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
  }

  .hud-label {
    font-size: 0.65rem;
    letter-spacing: 0.18em;
    color: #555;
    text-transform: uppercase;
  }

  .hud-value {
    font-family: 'Cinzel', serif;
    font-size: 1.2rem;
    font-weight: 700;
    color: #e0e0e0;
  }

  .combo-val { transition: color 0.2s; }

  .feedback {
    position: absolute;
    top: -36px;
    left: 50%;
    transform: translateX(-50%);
    font-family: 'Cinzel', serif;
    font-size: 1.1rem;
    font-weight: 900;
    letter-spacing: 0.15em;
    animation: feedbackPop 0.6s ease forwards;
    white-space: nowrap;
    pointer-events: none;
  }

  .feedback-perfect { color: #06d6a0; text-shadow: 0 0 16px #06d6a0; }
  .feedback-good    { color: #ffd166; text-shadow: 0 0 12px #ffd166; }
  .feedback-miss    { color: #ff4d6d; text-shadow: 0 0 12px #ff4d6d; }

  @keyframes feedbackPop {
    0%   { opacity: 1; transform: translateX(-50%) translateY(0) scale(1.2); }
    80%  { opacity: 1; transform: translateX(-50%) translateY(-12px) scale(1); }
    100% { opacity: 0; transform: translateX(-50%) translateY(-20px) scale(0.9); }
  }

  /* ── OVERLAYS ── */
  .overlay {
    position: fixed;
    inset: 0;
    background: #00000099;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 100;
    backdrop-filter: blur(6px);
  }

  .overlay-card {
    background: #0d0d1a;
    border: 1px solid #2a2a4a;
    border-radius: 16px;
    padding: 48px 56px;
    text-align: center;
    max-width: 420px;
    width: 90%;
    box-shadow: 0 0 60px #00000088, 0 0 120px #1a0a2e44;
  }

  .overlay-skull { font-size: 3.5rem; margin-bottom: 12px; }
  .overlay-title {
    font-family: 'Cinzel', serif;
    font-size: 2.4rem;
    font-weight: 900;
    letter-spacing: 0.12em;
    color: #fff;
    margin-bottom: 8px;
  }
  .overlay-sub {
    color: #666;
    font-size: 1rem;
    margin-bottom: 28px;
    line-height: 1.5;
  }

  .overlay-stats {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-bottom: 32px;
  }

  .overlay-stats div {
    display: flex;
    justify-content: space-between;
    padding: 8px 16px;
    background: #ffffff07;
    border-radius: 6px;
    font-size: 1rem;
  }

  .overlay-stats span { color: #666; }
  .overlay-stats strong { color: #e0e0e0; font-family: 'Cinzel', serif; }

  .title-card { max-width: 460px; }
  .title-tower { font-size: 4rem; margin-bottom: 12px; }
  .title-main {
    font-family: 'Cinzel', serif;
    font-size: 3rem;
    font-weight: 900;
    letter-spacing: 0.18em;
    line-height: 1.1;
    color: #fff;
    margin-bottom: 16px;
    background: linear-gradient(135deg, #4cc9f0, #7c3aed, #ff4d6d);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  .title-sub {
    color: #666;
    font-size: 1rem;
    line-height: 1.8;
    margin-bottom: 36px;
  }

  kbd {
    display: inline-block;
    padding: 2px 8px;
    background: #1e1e3a;
    border: 1px solid #4cc9f055;
    border-radius: 4px;
    font-family: 'Cinzel', serif;
    font-size: 0.9rem;
    color: #4cc9f0;
  }

  .btn-primary {
    font-family: 'Cinzel', serif;
    font-size: 1rem;
    font-weight: 700;
    letter-spacing: 0.18em;
    color: #0a0a0f;
    background: linear-gradient(135deg, #4cc9f0, #7c3aed);
    border: none;
    border-radius: 8px;
    padding: 14px 40px;
    cursor: pointer;
    transition: transform 0.1s, box-shadow 0.2s;
    text-transform: uppercase;
  }

  .btn-primary:hover {
    transform: translateY(-2px);
    box-shadow: 0 0 24px #4cc9f066, 0 0 48px #7c3aed44;
  }

  .btn-primary:active { transform: scale(0.97); }
`;