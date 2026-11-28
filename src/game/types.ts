export type Symbol = "sword" | "shield" | "gem" | "potion" | "fire";

export const SYMBOLS: Symbol[] = ["sword", "shield", "gem", "potion", "fire"];

export const SYMBOL_EMOJI: Record<Symbol, string> = {
  sword: "⚔️",
  shield: "🛡️",
  gem: "💎",
  potion: "🧪",
  fire: "🔥",
};

export const MONSTERS = ["🐺", "🦂", "👺", "🧟", "🐉"] as const;

export interface Tile {
  id: number;
  value: number;
  symbol: Symbol;
  monster?: { hp: number; maxHp: number; kind: string };
}

export type CardKind =
  | "sharpen"
  | "lucky"
  | "tnt"
  | "heal"
  | "midas"
  | "timewarp"
  | "gold";

export interface Card {
  id: number;
  kind: CardKind;
}

export const CARD_INFO: Record<
  CardKind,
  { name: string; emoji: string; desc: string }
> = {
  sharpen: { name: "Sharpen Blade", emoji: "🗡️", desc: "+5 monster damage on merges for 15s" },
  lucky: { name: "Lucky Charm", emoji: "🍀", desc: "Next slot spin has way better odds" },
  tnt: { name: "Goblin TNT", emoji: "🧨", desc: "Blasts a 2×2 area, huge monster damage" },
  heal: { name: "Heal Potion", emoji: "❤️", desc: "Restore 30 HP instantly" },
  midas: { name: "Midas Touch", emoji: "👑", desc: "Merged values also pay out gold for 12s" },
  timewarp: { name: "Time Warp", emoji: "⏳", desc: "Monsters attack 2.5× slower for 8s" },
  gold: { name: "Gold Rush", emoji: "🪙", desc: "Instantly gain 45 gold" },
};

export interface Buff {
  id: number;
  kind: "mult" | "dmg" | "luck" | "slow" | "midas";
  label: string;
  emoji: string;
  until: number; // state.time based
  mult?: number;
}

export interface ShopItem {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  baseCost: number;
  cost: number;
  bought: number;
}

export interface Stats {
  merges: number;
  matches: number;
  spins: number;
  kills: number;
  bestTile: number;
  goldEarned: number;
}

export interface GameState {
  started: boolean;
  over: boolean;
  time: number;
  grid: (Tile | null)[][]; // [row][col], 4x4
  hp: number;
  maxHp: number;
  xp: number;
  xpNext: number;
  level: number;
  damage: number;
  luck: number; // 0..100 extra luck
  handSize: number;
  spinCooldownMax: number;
  gold: number;
  score: number;
  wave: number;
  waveTimer: number;
  combo: number;
  comboTimer: number;
  frenzyUntil: number;
  jackpot: number; // 0..100
  spinCooldownUntil: number;
  spinning: boolean;
  spinResolveAt: number;
  pendingSpin: string[] | null;
  lastSpin: string[] | null;
  buffs: Buff[];
  hand: Card[];
  deckCount: number;
  drawTimer: number;
  shopOpen: boolean;
  shop: ShopItem[];
  log: string[];
  stats: Stats;
  shake: number;
  spawnTimer: number;
  monsterTimer: number;
  crushTimer: number;
  swapLockUntil: number;
}

export type GameEvent =
  | { t: "swap"; cells: [number, number][] }
  | { t: "merge"; cell: [number, number]; value: number; gained: number; dead: number[] }
  | { t: "match"; cells: [number, number][]; symbol: Symbol; gained: number }
  | { t: "spawn"; cell: [number, number]; tileId: number }
  | { t: "monsterSpawn"; cell: [number, number]; kind: string }
  | { t: "hit"; dmg: number }
  | { t: "kill"; cell: [number, number]; kind: string }
  | { t: "spin" }
  | { t: "spinResult"; symbols: string[] }
  | { t: "jackpot" }
  | { t: "frenzy" }
  | { t: "frenzyEnd" }
  | { t: "levelup"; level: number }
  | { t: "wave"; wave: number }
  | { t: "bomb"; cells: [number, number][] }
  | { t: "heal"; amount: number }
  | { t: "gold"; amount: number; cell?: [number, number] }
  | { t: "combo"; combo: number }
  | { t: "gameover" }
  | { t: "buy"; name: string }
  | { t: "card"; kind: CardKind }
  | { t: "denied" }
  | { t: "crush" };
