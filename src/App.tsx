import { useEffect, useRef } from "react";
import HUD from "@/components/HUD";
import Board3D from "@/components/Board3D";
import SlotMachine from "@/components/SlotMachine";
import Hand from "@/components/Hand";
import SidePanel from "@/components/SidePanel";
import FXLayer from "@/components/FX";
import { useGame } from "@/game/hooks";
import { gameStore } from "@/game/store";
import { unlockAudio } from "@/game/audio";

export default function App() {
  const s = useGame();
  const boardWrapRef = useRef<HTMLDivElement>(null);

  // real-time game loop: engine tick every frame, React flush at 20Hz
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      gameStore.update(dt);
      acc += dt;
      if (acc >= 0.05) {
        acc = 0;
        gameStore.flush();
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#07040f] font-sans text-zinc-100">
      {/* ambient background */}
      <div className="bg-aura pointer-events-none fixed inset-0" />

      <HUD />

      <main className="relative z-10 grid min-h-0 flex-1 grid-cols-1 gap-3 p-3 lg:grid-cols-[280px_minmax(0,1fr)_260px]">
        {/* left: slots */}
        <aside className="hidden min-h-0 overflow-y-auto lg:block">
          <SlotMachine />
        </aside>

        {/* center: board + hand (one unified play area) */}
        <section className="flex min-h-0 flex-col items-center">
          <div
            ref={boardWrapRef}
            className="relative aspect-square w-full max-w-[min(100%,62vh)] min-h-0 overflow-hidden rounded-2xl border border-purple-500/30 bg-[#0a0614] shadow-[0_0_50px_rgba(124,58,237,0.25)]"
          >
            <Board3D />
            <FXLayer targetRef={boardWrapRef} />
            {/* corner vignette */}
            <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_60px_rgba(0,0,0,0.8)]" />
          </div>
          {/* mobile slots row */}
          <div className="mt-2 w-full max-w-[min(100%,62vh)] lg:hidden">
            <SlotMachine />
          </div>
          <Hand />
        </section>

        {/* right: camp + log */}
        <aside className="hidden min-h-0 lg:block">
          <SidePanel />
        </aside>
        <div className="mt-2 lg:hidden">
          <SidePanel />
        </div>
      </main>

      {/* start overlay */}
      {!s.started && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="mx-4 max-w-lg rounded-2xl border border-yellow-500/40 bg-gradient-to-b from-[#1c1233] to-[#0c0718] p-8 text-center shadow-[0_0_60px_rgba(251,191,36,0.25)]">
            <div className="text-6xl">🧝‍♂️⚔️🎰</div>
            <h1 className="mt-3 bg-gradient-to-r from-yellow-300 via-amber-400 to-orange-500 bg-clip-text text-3xl font-black tracking-tight text-transparent">
              DUNGEON DELVE
            </h1>
            <p className="mt-1 text-sm font-bold tracking-widest text-purple-300">
              2048 × MATCH-3 × SLOTS × RPG — one board, real-time
            </p>
            <div className="mt-4 space-y-1.5 text-left text-xs leading-relaxed text-zinc-300">
              <p>🖱️ <b>Drag (or tap-tap) adjacent tiles</b> to swap them.</p>
              <p>🔗 Equal values <b>merge (2048)</b> — score, gold &amp; splash damage.</p>
              <p>💠 Match <b>3+ same symbols</b> in a row/column for big payouts.</p>
              <p>🎰 Hit <b>SPIN</b> — reels pay gold, heals and multipliers. Fill the jackpot meter for a guaranteed 7️⃣7️⃣7️⃣.</p>
              <p>🃏 Play <b>cards from your hand</b> (Balatro-style jokers).</p>
              <p>👹 Monsters crawl onto the board and chew your HP in <b>real time</b> — kill them via matches, merges or TNT.</p>
              <p>⛺ Spend gold at the <b>camp shop</b>. Survive the waves. How deep can you delve?</p>
            </div>
            <button
              onClick={() => {
                unlockAudio();
                gameStore.start();
              }}
              className="mt-6 w-full rounded-xl border-2 border-yellow-200 bg-gradient-to-b from-yellow-400 to-amber-600 py-3 text-lg font-black tracking-widest text-[#3a2200] shadow-[0_0_30px_rgba(251,191,36,0.7)] transition hover:brightness-110 active:scale-95"
            >
              ▶ START EXPEDITION
            </button>
          </div>
        </div>
      )}

      {/* game over overlay */}
      {s.over && s.started && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm">
          <div className="mx-4 max-w-md rounded-2xl border border-red-500/40 bg-gradient-to-b from-[#2a0f1a] to-[#120610] p-8 text-center shadow-[0_0_60px_rgba(255,40,60,0.3)]">
            <div className="text-6xl">💀</div>
            <h1 className="mt-3 text-3xl font-black tracking-tight text-red-400">EXPEDITION FALLEN</h1>
            <div className="mt-4 grid grid-cols-2 gap-2 text-left text-sm">
              <div className="rounded-lg bg-black/40 p-2">
                <div className="text-[10px] text-zinc-500">FINAL SCORE</div>
                <div className="font-black text-yellow-300">⭐ {s.score}</div>
              </div>
              <div className="rounded-lg bg-black/40 p-2">
                <div className="text-[10px] text-zinc-500">DEPTH (WAVE)</div>
                <div className="font-black text-orange-300">🌊 {s.wave}</div>
              </div>
              <div className="rounded-lg bg-black/40 p-2">
                <div className="text-[10px] text-zinc-500">HERO LEVEL</div>
                <div className="font-black text-purple-300">LV {s.level}</div>
              </div>
              <div className="rounded-lg bg-black/40 p-2">
                <div className="text-[10px] text-zinc-500">BEST TILE</div>
                <div className="font-black text-cyan-300">{s.stats.bestTile}</div>
              </div>
              <div className="rounded-lg bg-black/40 p-2">
                <div className="text-[10px] text-zinc-500">MERGES / MATCHES</div>
                <div className="font-black text-zinc-200">
                  {s.stats.merges} / {s.stats.matches}
                </div>
              </div>
              <div className="rounded-lg bg-black/40 p-2">
                <div className="text-[10px] text-zinc-500">SPINS / KILLS</div>
                <div className="font-black text-zinc-200">
                  {s.stats.spins} / {s.stats.kills}
                </div>
              </div>
              <div className="col-span-2 rounded-lg bg-black/40 p-2">
                <div className="text-[10px] text-zinc-500">GOLD EARNED</div>
                <div className="font-black text-yellow-300">🪙 {s.stats.goldEarned}</div>
              </div>
            </div>
            <button
              onClick={() => {
                unlockAudio();
                gameStore.start();
              }}
              className="mt-6 w-full rounded-xl border-2 border-yellow-200 bg-gradient-to-b from-yellow-400 to-amber-600 py-3 text-lg font-black tracking-widest text-[#3a2200] shadow-[0_0_30px_rgba(251,191,36,0.7)] transition hover:brightness-110 active:scale-95"
            >
              ↻ DELVE AGAIN
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
