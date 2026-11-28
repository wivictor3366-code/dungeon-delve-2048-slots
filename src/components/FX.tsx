import { useEffect, useRef, useState, type RefObject } from "react";
import { gameStore } from "@/game/store";

interface Float {
  id: number;
  x: number;
  y: number;
  text: string;
  cls: string;
  big: boolean;
}

interface Banner {
  key: number;
  text: string;
  cls: string;
}

export default function FXLayer({ targetRef }: { targetRef: RefObject<HTMLDivElement | null> }) {
  const [floats, setFloats] = useState<Float[]>([]);
  const [flash, setFlash] = useState<{ key: number; cls: string } | null>(null);
  const [banner, setBanner] = useState<Banner | null>(null);
  const idRef = useRef(0);

  useEffect(() => {
    const iv = window.setInterval(() => {
      const evs = gameStore.drainEvents();
      if (!evs.length) return;
      const rect = targetRef.current?.getBoundingClientRect();
      const W = rect?.width ?? 400;
      const H = rect?.height ?? 400;
      const cx = W / 2;
      const cy = H * 0.38;
      const add = (x: number, y: number, text: string, cls: string, big = false) => {
        const id = ++idRef.current;
        setFloats((prev) => [...prev.slice(-39), { id, x, y, text, cls, big }]);
        window.setTimeout(() => {
          setFloats((prev) => prev.filter((f) => f.id !== id));
        }, 1400);
      };
      for (const e of evs) {
        const proj = (cell?: [number, number]) =>
          cell && gameStore.project ? gameStore.project(cell[0], cell[1]) : null;
        switch (e.t) {
          case "merge": {
            const p = proj(e.cell) ?? { x: cx, y: cy };
            add(
              p.x,
              p.y,
              `+${e.gained}`,
              e.value >= 512 ? "ft-gold" : e.value >= 128 ? "ft-gold ft-big" : "ft-gold",
              e.value >= 256,
            );
            if (e.value >= 512) setFlash({ key: Date.now(), cls: "flash-gold" });
            break;
          }
          case "match": {
            const p = proj(e.cells[0]) ?? { x: cx, y: cy };
            add(p.x, p.y, `MATCH +${e.gained}`, "ft-purple", true);
            break;
          }
          case "gold": {
            const p = e.cell ? proj(e.cell) : null;
            if (p) add(p.x, p.y + 22, `+${e.amount}🪙`, "ft-coin");
            break;
          }
          case "kill": {
            const p = proj(e.cell) ?? { x: cx, y: cy };
            add(p.x, p.y, `${e.kind} SLAIN!`, "ft-red", true);
            break;
          }
          case "hit":
            add(cx + (Math.random() - 0.5) * 100, H * 0.14, `-${e.dmg} ❤`, "ft-red", true);
            setFlash({ key: Date.now(), cls: "flash-red" });
            break;
          case "crush":
            add(cx, cy, "🪨 BOARD FULL!", "ft-red", true);
            break;
          case "jackpot":
            add(cx, cy - 30, "🎰 JACKPOT 🎰", "ft-jackpot", true);
            setFlash({ key: Date.now(), cls: "flash-gold" });
            break;
          case "frenzy":
            setBanner({ key: Date.now(), text: "🔥 FRENZY x2 🔥", cls: "banner-frenzy" });
            break;
          case "levelup":
            add(cx, cy - 20, `⭐ LEVEL ${e.level}!`, "ft-gold", true);
            setFlash({ key: Date.now(), cls: "flash-gold" });
            break;
          case "wave":
            setBanner({ key: Date.now(), text: `🌊 WAVE ${e.wave} 🌊`, cls: "banner-wave" });
            break;
          case "bomb":
            add(cx, cy, "💥 TNT!", "ft-orange", true);
            break;
          case "heal":
            add(cx, H * 0.2, `+${e.amount} ❤`, "ft-green", true);
            break;
          case "combo":
            if (e.combo >= 4 && e.combo % 2 === 0) add(cx, H * 0.52, `COMBO x${e.combo}`, "ft-combo", true);
            break;
          case "gameover":
            setBanner({ key: Date.now(), text: "💀 THE EXPEDITION HAS FALLEN 💀", cls: "banner-dead" });
            break;
          default:
            break;
        }
      }
    }, 66);
    return () => clearInterval(iv);
  }, [targetRef]);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {flash && (
        <div
          key={flash.key}
          className={`fx-flash ${flash.cls}`}
          onAnimationEnd={() => setFlash(null)}
        />
      )}
      {banner && (
        <div
          key={banner.key}
          className={`fx-banner ${banner.cls}`}
          onAnimationEnd={() => setBanner(null)}
        >
          {banner.text}
        </div>
      )}
      {floats.map((f) => (
        <div
          key={f.id}
          className={`fx-float ${f.cls} ${f.big ? "fx-big" : ""}`}
          style={{ left: f.x, top: f.y }}
        >
          {f.text}
        </div>
      ))}
    </div>
  );
}
