import { useGame } from "@/game/hooks";
import { gameStore } from "@/game/store";
import { CARD_INFO } from "@/game/types";

export default function Hand() {
  const s = useGame();
  const drawFrac = Math.min(1, 1 - s.drawTimer / 5);

  return (
    <div className="relative z-20 -mt-2">
      <div className="mx-auto max-w-[560px] rounded-t-xl border border-b-0 border-purple-500/30 bg-gradient-to-b from-[#170e2b] to-[#0e0720] px-3 pb-2 pt-2 shadow-[0_-8px_30px_rgba(124,58,237,0.25)]">
        <div className="mb-1.5 flex items-center justify-between px-1">
          <span className="text-[10px] font-black tracking-widest text-purple-300">
            🃏 HAND ({s.hand.length}/{s.handSize})
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-zinc-500">deck {s.deckCount}</span>
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-black/60">
              <div className="h-full bg-cyan-400" style={{ width: `${drawFrac * 100}%` }} />
            </div>
            <span className="text-[9px] text-zinc-500">draw</span>
          </div>
        </div>
        <div className="flex justify-center gap-2">
          {s.hand.map((card) => {
            const info = CARD_INFO[card.kind];
            return (
              <button
                key={card.id}
                onClick={() => gameStore.playCard(card.id)}
                disabled={!s.started || s.over}
                title={info.desc}
                className="card-in group w-[92px] shrink-0 rounded-lg border border-yellow-500/40 bg-gradient-to-b from-[#2c1d52] to-[#180f30] px-1.5 py-1.5 text-center shadow-[0_4px_10px_rgba(0,0,0,0.6)] transition-all hover:-translate-y-2 hover:border-yellow-300 hover:shadow-[0_0_16px_rgba(251,191,36,0.5)] active:scale-95 disabled:opacity-50"
              >
                <div className="text-2xl leading-none drop-shadow-[0_0_6px_rgba(255,255,255,0.3)]">{info.emoji}</div>
                <div className="mt-1 truncate text-[9px] font-black text-yellow-200">{info.name}</div>
                <div className="mt-0.5 line-clamp-2 text-[8px] leading-tight text-zinc-400">{info.desc}</div>
              </button>
            );
          })}
          {s.hand.length === 0 && (
            <div className="py-3 text-xs italic text-zinc-600">drawing cards…</div>
          )}
          {/* ghost empty slots */}
          {Array.from({ length: Math.max(0, s.handSize - s.hand.length) }).map((_, i) => (
            <div
              key={i}
              className="hidden h-[74px] w-[92px] shrink-0 rounded-lg border border-dashed border-zinc-700/50 sm:block"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
