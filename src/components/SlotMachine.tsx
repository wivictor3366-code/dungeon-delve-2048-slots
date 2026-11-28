import { useEffect, useRef, useState } from "react";
import { useGame } from "@/game/hooks";
import { gameStore } from "@/game/store";
import { sfx } from "@/game/audio";

const REELS = ["🍒", "🍋", "🔔", "⭐", "💎", "7️⃣"];

export default function SlotMachine() {
  const s = useGame();
  const [reelSyms, setReelSyms] = useState<string[]>(["🎰", "🎰", "🎰"]);
  const [stopped, setStopped] = useState([true, true, true]);
  const spinCount = useRef(0);

  // animate reels while spinning
  useEffect(() => {
    if (!s.spinning || !s.pendingSpin) return;
    const mySpin = ++spinCount.current;
    setStopped([false, false, false]);
    const intervals: number[] = [];
    const timeouts: number[] = [];
    for (let i = 0; i < 3; i++) {
      intervals.push(
        window.setInterval(() => {
          if (spinCount.current !== mySpin) return;
          setReelSyms((prev) => {
            const n = [...prev];
            n[i] = REELS[Math.floor(Math.random() * REELS.length)];
            return n;
          });
          if (Math.random() < 0.35) sfx.spinTick();
        }, 65),
      );
      timeouts.push(
        window.setTimeout(() => {
          if (spinCount.current !== mySpin) return;
          setReelSyms((prev) => {
            const n = [...prev];
            n[i] = s.pendingSpin![i];
            return n;
          });
          setStopped((prev) => {
            const n = [...prev];
            n[i] = true;
            return n;
          });
          sfx.reelStop();
        }, (0.85 + i * 0.5) * 1000),
      );
    }
    return () => {
      intervals.forEach(clearInterval);
      timeouts.forEach(clearTimeout);
    };
  }, [s.spinning, s.pendingSpin]);

  // show last result when idle
  useEffect(() => {
    if (!s.spinning && s.lastSpin) {
      setReelSyms(s.lastSpin);
      setStopped([true, true, true]);
    }
  }, [s.spinning, s.lastSpin]);

  const canSpin = gameStore.canSpin();
  const cd = Math.max(0, s.spinCooldownUntil - s.time);
  const cdFrac = s.spinning ? 1 : s.spinCooldownMax > 0 ? Math.min(1, cd / s.spinCooldownMax) : 0;
  const jackpotFull = s.jackpot >= 85;

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-yellow-500/30 bg-gradient-to-b from-[#1c1233] to-[#120a22] p-3 shadow-[inset_0_0_30px_rgba(120,60,255,0.15)]">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-black tracking-widest text-yellow-300">🎰 SLOT REELS</span>
          <span className="text-[10px] text-zinc-500">luck +{s.luck}%</span>
        </div>

        {/* reels */}
        <div className="flex justify-center gap-1.5 rounded-lg border border-yellow-600/40 bg-black/70 p-2 shadow-[inset_0_0_20px_rgba(0,0,0,0.9)]">
          {reelSyms.map((sym, i) => (
            <div
              key={i}
              className={`flex h-16 w-14 items-center justify-center rounded-md border text-4xl ${
                stopped[i]
                  ? "border-yellow-500/50 bg-gradient-to-b from-[#2a1c4a] to-[#160d2c]"
                  : "reel-blur border-zinc-700 bg-[#0a0618]"
              } ${!stopped[i] ? "reel-shake" : "reel-pop"}`}
            >
              {sym}
            </div>
          ))}
        </div>

        {/* spin button */}
        <div className="relative mt-3 flex justify-center">
          <button
            onClick={() => gameStore.spin()}
            disabled={!canSpin || !s.started || s.over}
            className={`relative h-14 w-40 overflow-hidden rounded-full border-2 font-black tracking-widest transition-transform active:scale-95 ${
              canSpin && s.started && !s.over
                ? "border-yellow-200 bg-gradient-to-b from-yellow-400 to-amber-600 text-[#3a2200] shadow-[0_0_24px_rgba(251,191,36,0.7)] hover:brightness-110"
                : "border-zinc-600 bg-zinc-800 text-zinc-500"
            }`}
            style={{
              background: canSpin
                ? undefined
                : `conic-gradient(#3f3f46 ${cdFrac * 360}deg, #18181b 0deg)`,
            }}
          >
            <span className="relative z-10 text-sm">{s.spinning ? "SPINNING…" : "SPIN!"}</span>
          </button>
        </div>
        <div className="mt-1 text-center text-[10px] text-zinc-500">
          {s.spinning ? "reels locked…" : cd > 0 ? `cooldown ${cd.toFixed(1)}s` : "ready — free spin!"}
        </div>

        {/* jackpot meter */}
        <div className="mt-2">
          <div className="mb-1 flex justify-between text-[10px] font-bold">
            <span className={jackpotFull ? "animate-pulse text-yellow-200" : "text-yellow-400"}>🎰 JACKPOT METER</span>
            <span className="text-zinc-400">{Math.floor(s.jackpot)}%</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full border border-yellow-700/50 bg-black/70">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                jackpotFull
                  ? "animate-pulse bg-gradient-to-r from-yellow-300 via-amber-400 to-red-500 shadow-[0_0_12px_rgba(251,191,36,0.9)]"
                  : "bg-gradient-to-r from-amber-600 to-yellow-400"
              }`}
              style={{ width: `${s.jackpot}%` }}
            />
          </div>
          <div className="mt-0.5 text-[9px] text-zinc-500">full meter = guaranteed 7️⃣7️⃣7️⃣ auto-spin</div>
        </div>
      </div>

      {/* active buffs (balatro-style) */}
      <div className="rounded-xl border border-purple-500/30 bg-[#150d28]/90 p-3">
        <div className="mb-1.5 text-xs font-black tracking-widest text-purple-300">✨ ACTIVE EFFECTS</div>
        {s.buffs.length === 0 ? (
          <div className="text-[11px] italic text-zinc-600">no effects — spin reels & play cards</div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {s.buffs.map((b) => {
              const remain = Math.max(0, b.until - s.time);
              return (
                <div key={b.id} className="flex items-center gap-2 rounded bg-purple-900/40 px-2 py-1">
                  <span className="text-base">{b.emoji}</span>
                  <span className="text-[11px] font-bold text-purple-100">{b.label}</span>
                  <div className="ml-auto h-1.5 w-14 overflow-hidden rounded-full bg-black/60">
                    <div className="h-full bg-purple-400" style={{ width: `${Math.min(100, (remain / 30) * 100)}%` }} />
                  </div>
                  <span className="w-6 text-right text-[10px] text-zinc-400">{remain.toFixed(0)}s</span>
                </div>
              );
            })}
            {gameStore.isFrenzy() && (
              <div className="flex items-center gap-2 rounded bg-orange-900/50 px-2 py-1">
                <span className="text-base">🔥</span>
                <span className="text-[11px] font-black text-orange-200">FRENZY x2</span>
                <div className="ml-auto h-1.5 w-14 overflow-hidden rounded-full bg-black/60">
                  <div
                    className="h-full bg-orange-400"
                    style={{ width: `${((s.frenzyUntil - s.time) / 6) * 100}%` }}
                  />
                </div>
                <span className="w-6 text-right text-[10px] text-zinc-400">{Math.max(0, s.frenzyUntil - s.time).toFixed(0)}s</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
