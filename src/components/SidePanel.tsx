import { useGame } from "@/game/hooks";
import { gameStore } from "@/game/store";

export default function SidePanel() {
  const s = useGame();

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      {/* camp / shop */}
      <div className="rounded-xl border border-amber-500/30 bg-gradient-to-b from-[#1d1430] to-[#100a20] p-3">
        <button
          onClick={() => gameStore.toggleShop()}
          className="flex w-full items-center justify-between rounded-lg border border-amber-400/50 bg-gradient-to-b from-amber-600/40 to-amber-900/40 px-3 py-2 text-sm font-black tracking-wider text-amber-200 transition hover:brightness-125 active:scale-[0.98]"
        >
          <span>⛺ CAMP SHOP</span>
          <span className="text-xs">{s.shopOpen ? "▼" : "▶"}</span>
        </button>
        {s.shopOpen && (
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {s.shop.map((item) => {
              const afford = s.gold >= item.cost;
              return (
                <button
                  key={item.id}
                  onClick={() => gameStore.buy(item.id)}
                  disabled={!afford || !s.started || s.over}
                  className={`rounded-lg border p-1.5 text-left transition active:scale-95 ${
                    afford
                      ? "border-amber-500/50 bg-amber-500/10 hover:bg-amber-500/25 hover:shadow-[0_0_12px_rgba(251,191,36,0.4)]"
                      : "border-zinc-700/50 bg-black/30 opacity-50"
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <span className="text-base">{item.emoji}</span>
                    <span className="truncate text-[10px] font-bold text-amber-100">{item.name}</span>
                    {item.bought > 0 && (
                      <span className="ml-auto rounded bg-zinc-700 px-1 text-[8px] text-zinc-300">x{item.bought}</span>
                    )}
                  </div>
                  <div className="mt-0.5 line-clamp-2 text-[8px] leading-tight text-zinc-400">{item.desc}</div>
                  <div className={`mt-0.5 text-[10px] font-black ${afford ? "text-yellow-300" : "text-red-400"}`}>
                    🪙 {item.cost}
                  </div>
                </button>
              );
            })}
          </div>
        )}
        <div className="mt-1.5 text-center text-[9px] italic text-zinc-500">
          shop stays open — the dungeon never waits…
        </div>
      </div>

      {/* event log */}
      <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-zinc-700/40 bg-black/40 p-2">
        <div className="mb-1 px-1 text-[10px] font-black tracking-widest text-zinc-400">📜 EXPEDITION LOG</div>
        <div className="log-scroll min-h-0 flex-1 space-y-0.5 overflow-y-auto pr-1">
          {s.log.slice(0, 14).map((line, i) => (
            <div
              key={`${s.log.length}-${i}-${line.slice(0, 8)}`}
              className={`text-[10px] leading-snug ${i === 0 ? "font-bold text-yellow-200" : "text-zinc-500"}`}
            >
              {line}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
