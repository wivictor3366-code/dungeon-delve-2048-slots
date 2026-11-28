import { useGame } from "@/game/hooks";
import { gameStore } from "@/game/store";

export default function HUD() {
  const s = useGame();
  const frenzy = gameStore.isFrenzy();
  const hpFrac = Math.max(0, s.hp / s.maxHp);
  const xpFrac = Math.min(1, s.xp / s.xpNext);

  return (
    <header className="relative z-30 flex flex-wrap items-center gap-3 border-b border-yellow-500/20 bg-[#0d0819]/90 px-4 py-2 backdrop-blur">
      {/* hero */}
      <div className="flex items-center gap-2">
        <div className="flex h-11 w-11 items-center justify-center rounded-lg border-2 border-yellow-400/60 bg-gradient-to-b from-purple-900 to-[#1a1030] text-2xl shadow-[0_0_12px_rgba(251,191,36,0.35)]">
          🧝
        </div>
        <div className="min-w-40">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold tracking-widest text-yellow-300">DELVER</span>
            <span className="rounded bg-purple-600/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
              LV {s.level}
            </span>
          </div>
          {/* hp */}
          <div className="mt-1 h-3.5 w-44 overflow-hidden rounded-full border border-red-900 bg-black/60">
            <div
              className={`h-full rounded-full transition-all duration-200 ${hpFrac > 0.4 ? "bg-gradient-to-r from-red-600 to-red-400" : "animate-pulse bg-gradient-to-r from-red-800 to-red-500"}`}
              style={{ width: `${hpFrac * 100}%` }}
            />
          </div>
          <div className="mt-0.5 flex items-center gap-2">
            <span className="text-[10px] font-bold text-red-300">
              ❤ {Math.ceil(s.hp)}/{s.maxHp}
            </span>
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-black/60">
              <div className="h-full bg-gradient-to-r from-blue-500 to-cyan-300" style={{ width: `${xpFrac * 100}%` }} />
            </div>
            <span className="text-[10px] text-cyan-300">XP</span>
          </div>
        </div>
      </div>

      <div className="mx-1 hidden h-10 w-px bg-yellow-500/20 sm:block" />

      {/* resources */}
      <div className="flex items-center gap-4 text-sm font-bold">
        <span className="text-yellow-300 drop-shadow-[0_0_6px_rgba(251,191,36,0.6)]">🪙 {s.gold}</span>
        <span className="text-purple-300">⭐ {s.score}</span>
        <span className="text-orange-300">🌊 WAVE {s.wave}</span>
      </div>

      {/* combo */}
      <div className="ml-auto flex items-center gap-2">
        {frenzy && (
          <span className="animate-bounce rounded-md bg-gradient-to-r from-orange-500 to-red-500 px-3 py-1 text-sm font-black tracking-wider text-white shadow-[0_0_18px_rgba(255,80,0,0.8)]">
            🔥 FRENZY x2
          </span>
        )}
        {s.combo > 1 && !frenzy && (
          <span
            key={s.combo}
            className={`rounded-md border border-orange-400/60 bg-orange-500/20 px-2.5 py-1 text-sm font-black text-orange-300 ${s.combo >= 5 ? "animate-pulse" : ""}`}
          >
            COMBO x{s.combo}
          </span>
        )}
        <span className="hidden text-[10px] text-zinc-500 md:inline">drag tiles to swap · match 3 symbols · merge equal values</span>
      </div>
    </header>
  );
}
