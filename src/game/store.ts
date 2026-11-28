import type {
  Buff,
  CardKind,
  GameEvent,
  GameState,
  ShopItem,
  Tile,
} from "./types";
import { CARD_INFO, MONSTERS, SYMBOLS } from "./types";
import { sfx } from "./audio";

export const GRID = 4;

const REEL_SYMBOLS = ["🍒", "🍋", "🔔", "⭐", "💎", "7️⃣"];
const REEL_WEIGHTS = [30, 25, 18, 12, 8, 7];
const GOOD = new Set(["⭐", "💎", "7️⃣"]);

const CARD_POOL: CardKind[] = [
  "sharpen", "sharpen", "sharpen",
  "lucky", "lucky", "lucky",
  "tnt", "tnt",
  "heal", "heal",
  "midas", "midas",
  "timewarp", "timewarp",
  "gold", "gold",
];

function randTile(id: number): Tile {
  const r = Math.random();
  const value = r < 0.7 ? 2 : r < 0.95 ? 4 : 8;
  return {
    id,
    value,
    symbol: SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
  };
}

function emptyGrid(): (Tile | null)[][] {
  return Array.from({ length: GRID }, () => Array<Tile | null>(GRID).fill(null));
}

function initialShop(): ShopItem[] {
  return [
    { id: "maxhp", name: "Tough Skin", emoji: "🩸", desc: "+25 Max HP and heal 25", baseCost: 60, cost: 60, bought: 0 },
    { id: "dmg", name: "Whetstone", emoji: "⚔️", desc: "+1 hero damage (merge splash)", baseCost: 50, cost: 50, bought: 0 },
    { id: "hand", name: "Big Pockets", emoji: "🃏", desc: "+1 card hand size", baseCost: 90, cost: 90, bought: 0 },
    { id: "luck", name: "Loaded Dice", emoji: "🍀", desc: "+12% slot luck (permanent)", baseCost: 70, cost: 70, bought: 0 },
    { id: "spin", name: "Oil the Reels", emoji: "🎰", desc: "Spin cooldown -0.4s", baseCost: 45, cost: 45, bought: 0 },
    { id: "heal", name: "Campfire", emoji: "🏕️", desc: "Heal 40 HP right now", baseCost: 35, cost: 35, bought: 0 },
  ];
}

export class GameStore {
  state: GameState;
  private listeners = new Set<() => void>();
  private events: GameEvent[] = [];
  private nextId = 1;
  version = 0;
  project: ((r: number, c: number) => { x: number; y: number } | null) | null = null;

  constructor() {
    this.state = this.freshState();
  }

  private freshState(): GameState {
    return {
      started: false,
      over: false,
      time: 0,
      grid: emptyGrid(),
      hp: 100,
      maxHp: 100,
      xp: 0,
      xpNext: 60,
      level: 1,
      damage: 1,
      luck: 0,
      handSize: 5,
      spinCooldownMax: 3.0,
      gold: 40,
      score: 0,
      wave: 1,
      waveTimer: 40,
      combo: 0,
      comboTimer: 0,
      frenzyUntil: 0,
      jackpot: 0,
      spinCooldownUntil: 0,
      spinning: false,
      spinResolveAt: 0,
      pendingSpin: null,
      lastSpin: null,
      buffs: [],
      hand: [],
      deckCount: 30,
      drawTimer: 2,
      shopOpen: false,
      shop: initialShop(),
      log: ["Welcome, delver. Drag tiles to swap them!"],
      stats: { merges: 0, matches: 0, spins: 0, kills: 0, bestTile: 0, goldEarned: 0 },
      shake: 0,
      spawnTimer: 2.5,
      monsterTimer: 8,
      crushTimer: 0,
      swapLockUntil: 0,
    };
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  flush() {
    this.version++;
    this.listeners.forEach((fn) => fn());
  }

  emit(e: GameEvent) {
    this.events.push(e);
    // audio cues
    switch (e.t) {
      case "swap": sfx.swap(); break;
      case "merge": sfx.merge(Math.log2(e.value)); break;
      case "match": sfx.match(); sfx.coin(); break;
      case "hit": sfx.hit(); break;
      case "kill": sfx.kill(); break;
      case "spin": break;
      case "spinResult": sfx.reelStop(); break;
      case "jackpot": sfx.jackpot(); break;
      case "frenzy": sfx.frenzy(); break;
      case "levelup": sfx.levelup(); break;
      case "wave": sfx.wave(); break;
      case "bomb": sfx.bomb(); break;
      case "heal": sfx.heal(); break;
      case "gold": sfx.coin(); break;
      case "gameover": sfx.gameover(); break;
      case "denied": sfx.denied(); break;
      case "card": sfx.card(); break;
      case "crush": sfx.hit(); break;
      default: break;
    }
    if (e.t === "merge" || e.t === "match" || e.t === "jackpot" || e.t === "kill" || e.t === "bomb") {
      this.state.shake = Math.min(1, this.state.shake + (e.t === "jackpot" ? 1 : 0.35));
    }
    if (e.t === "hit" || e.t === "gameover" || e.t === "crush") {
      this.state.shake = Math.min(1, this.state.shake + 0.5);
    }
  }

  drainEvents(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  peekFrom(cursor: number): { events: GameEvent[]; cursor: number } {
    return { events: this.events.slice(cursor), cursor: this.events.length };
  }

  // ---------- helpers ----------
  isFrenzy() {
    return this.state.time < this.state.frenzyUntil;
  }

  activeMult(): number {
    let m = 1;
    for (const b of this.state.buffs) if (b.kind === "mult" && b.mult) m = Math.max(m, b.mult);
    return m * (this.isFrenzy() ? 2 : 1);
  }

  dmgBuff(): number {
    let d = 0;
    for (const b of this.state.buffs) if (b.kind === "dmg") d = Math.max(d, b.until > this.state.time ? 5 : 0);
    return d;
  }

  hasBuff(kind: Buff["kind"]) {
    return this.state.buffs.some((b) => b.kind === kind && b.until > this.state.time);
  }

  hasEmpty(): boolean {
    for (const row of this.state.grid) for (const t of row) if (!t) return true;
    return false;
  }

  private log(msg: string) {
    this.state.log = [msg, ...this.state.log].slice(0, 40);
  }

  private addGold(n: number, cell?: [number, number]) {
    this.state.gold += Math.round(n);
    this.state.stats.goldEarned += Math.round(n);
    this.emit({ t: "gold", amount: Math.round(n), cell });
  }

  private addXp(n: number) {
    const s = this.state;
    s.xp += n;
    while (s.xp >= s.xpNext) {
      s.xp -= s.xpNext;
      s.level++;
      s.xpNext = Math.round(60 * Math.pow(s.level, 1.35));
      s.maxHp += 10;
      s.hp = Math.min(s.maxHp, s.hp + Math.round(s.maxHp * 0.3));
      s.damage += 1;
      this.emit({ t: "levelup", level: s.level });
      this.log(`⭐ Level ${s.level}! +10 Max HP, healed, +1 damage`);
    }
  }

  private bumpCombo() {
    const s = this.state;
    s.combo++;
    s.comboTimer = 3.5;
    this.emit({ t: "combo", combo: s.combo });
    if (s.combo >= 8 && !this.isFrenzy()) {
      s.frenzyUntil = s.time + 6;
      this.emit({ t: "frenzy" });
      this.log("🔥 FRENZY! 2× rewards for 6s!");
    }
  }

  private addJackpot(n: number) {
    const s = this.state;
    if (this.isFrenzy()) return; // don't trigger while already frenzied
    s.jackpot = Math.min(100, s.jackpot + n);
    if (s.jackpot >= 100) {
      s.jackpot = 0;
      this.forceJackpotSpin();
    }
  }

  private addBuff(b: Omit<Buff, "id">) {
    const buff: Buff = { ...b, id: this.nextId++ };
    // replace same-kind buffs (keep strongest / refresh)
    this.state.buffs = this.state.buffs.filter((x) => x.kind !== buff.kind);
    this.state.buffs.push(buff);
  }

  private spawnTileAt(r: number, c: number): Tile {
    const tile = randTile(this.nextId++);
    this.state.grid[r][c] = tile;
    this.emit({ t: "spawn", cell: [r, c], tileId: tile.id });
    return tile;
  }

  private spawnRandom() {
    const empties: [number, number][] = [];
    for (let r = 0; r < GRID; r++)
      for (let c = 0; c < GRID; c++) if (!this.state.grid[r][c]) empties.push([r, c]);
    if (!empties.length) return;
    const [r, c] = empties[Math.floor(Math.random() * empties.length)];
    this.spawnTileAt(r, c);
  }

  private spawnMonster() {
    const s = this.state;
    const empties: [number, number][] = [];
    for (let r = 0; r < GRID; r++)
      for (let c = 0; c < GRID; c++) if (!this.state.grid[r][c]) empties.push([r, c]);
    if (!empties.length) return;
    const [r, c] = empties[Math.floor(Math.random() * empties.length)];
    const kind = MONSTERS[Math.floor(Math.random() * MONSTERS.length)];
    const dragon = kind === "🐉";
    const hp = (dragon ? 60 : 25) + s.wave * (dragon ? 25 : 12);
    const tile: Tile = {
      id: this.nextId++,
      value: 0,
      symbol: SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
      monster: { hp, maxHp: hp, kind },
    };
    s.grid[r][c] = tile;
    this.emit({ t: "monsterSpawn", cell: [r, c], kind });
    this.log(`${kind} A monster crawls onto the board!`);
  }

  // ---------- actions ----------
  start() {
    this.state = this.freshState();
    this.state.started = true;
    // starter tiles
    for (let i = 0; i < 6; i++) this.spawnRandom();
    for (let i = 0; i < 3; i++) this.drawCard();
    this.log("⚔️ Expedition started! Swap adjacent tiles.");
    this.flush();
  }

  private drawCard() {
    const s = this.state;
    if (s.hand.length >= s.handSize) return;
    if (s.deckCount <= 0) s.deckCount = 30;
    s.deckCount--;
    const kind = CARD_POOL[Math.floor(Math.random() * CARD_POOL.length)];
    s.hand.push({ id: this.nextId++, kind });
  }

  trySwap(r1: number, c1: number, r2: number, c2: number) {
    const s = this.state;
    if (!s.started || s.over) return;
    if (s.time < s.swapLockUntil) return;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) {
      this.emit({ t: "denied" });
      return;
    }
    const a = s.grid[r1]?.[c1];
    const b = s.grid[r2]?.[c2];
    if (!a || !b) {
      this.emit({ t: "denied" });
      return;
    }
    s.swapLockUntil = s.time + 0.22;
    s.grid[r1][c1] = b;
    s.grid[r2][c2] = a;
    this.emit({ t: "swap", cells: [[r1, c1], [r2, c2]] });
    this.resolveBoard();
  }

  private resolveBoard() {
    const s = this.state;
    for (let iter = 0; iter < 8; iter++) {
      const matched = this.findMatches();
      if (matched.length) {
        const symbol = s.grid[matched[0][0]][matched[0][1]]!.symbol;
        const mult = this.activeMult();
        const gained = Math.round(30 * matched.length * s.wave * mult);
        for (const [r, c] of matched) {
          const t = s.grid[r][c];
          if (t?.monster) this.killMonster(r, c, false);
          s.grid[r][c] = null;
        }
        s.score += gained;
        this.addGold(gained / 3, matched[0]);
        this.addXp(6 * matched.length);
        s.stats.matches++;
        this.bumpCombo();
        this.addJackpot(4 + matched.length);
        this.emit({ t: "match", cells: matched, symbol, gained });
        this.log(`💥 Matched ${matched.length} ${symbol}! +${gained}`);
        continue;
      }
      const merges = this.findMerges();
      if (merges.length) {
        const mult = this.activeMult();
        for (const { r, c, r2, c2, value } of merges) {
          const t1 = s.grid[r][c];
          const t2 = s.grid[r2][c2];
          if (!t1 || !t2) continue;
          const newValue = value * 2;
          const merged: Tile = {
            id: this.nextId++,
            value: newValue,
            symbol: t1.symbol === t2.symbol ? t1.symbol : SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
          };
          s.grid[r][c] = merged;
          s.grid[r2][c2] = null;
          const gained = Math.round(newValue * mult);
          s.score += gained;
          this.addGold(Math.round(newValue / 2), [r, c]);
          if (this.hasBuff("midas")) this.addGold(newValue, [r, c]);
          this.addXp(Math.round(Math.log2(newValue) * 2));
          s.stats.merges++;
          s.stats.bestTile = Math.max(s.stats.bestTile, newValue);
          this.bumpCombo();
          this.addJackpot(newValue >= 128 ? 10 : 3);
          this.emit({ t: "merge", cell: [r, c], value: newValue, gained, dead: [t1.id, t2.id] });
          this.log(`✨ Merged into ${newValue}! +${gained}`);
          // splash damage to adjacent monsters
          const splash = newValue + s.damage * 3 + this.dmgBuff() * 5;
          for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            const nr = r + dr, nc = c + dc;
            const nt = s.grid[nr]?.[nc];
            if (nt?.monster) this.damageMonster(nr, nc, splash);
          }
        }
        continue;
      }
      break;
    }
    // refill
    let filled = 0;
    for (let r = 0; r < GRID; r++)
      for (let c = 0; c < GRID; c++)
        if (!s.grid[r][c]) {
          this.spawnTileAt(r, c);
          filled++;
        }
    if (filled === 0 && !this.hasEmpty()) {
      // board completely full: handled by crush in update
    }
  }

  private findMatches(): [number, number][] {
    const s = this.state;
    const out = new Set<string>();
    // rows
    for (let r = 0; r < GRID; r++) {
      let run = 1;
      for (let c = 1; c <= GRID; c++) {
        const prev = c > 0 ? s.grid[r][c - 1] : null;
        const cur = c < GRID ? s.grid[r][c] : null;
        if (prev && cur && prev.symbol === cur.symbol) run++;
        else {
          if (prev && run >= 3)
            for (let k = c - run; k < c; k++) out.add(`${r},${k}`);
          run = 1;
        }
      }
    }
    // cols
    for (let c = 0; c < GRID; c++) {
      let run = 1;
      for (let r = 1; r <= GRID; r++) {
        const prev = r > 0 ? s.grid[r - 1][c] : null;
        const cur = r < GRID ? s.grid[r][c] : null;
        if (prev && cur && prev.symbol === cur.symbol) run++;
        else {
          if (prev && run >= 3)
            for (let k = r - run; k < r; k++) out.add(`${k},${c}`);
          run = 1;
        }
      }
    }
    return [...out].map((k) => k.split(",").map(Number) as [number, number]);
  }

  private findMerges(): { r: number; c: number; r2: number; c2: number; value: number }[] {
    const s = this.state;
    const used = new Set<string>();
    const out: { r: number; c: number; r2: number; c2: number; value: number }[] = [];
    const pairs: { r: number; c: number; r2: number; c2: number; value: number }[] = [];
    for (let r = 0; r < GRID; r++)
      for (let c = 0; c < GRID; c++) {
        const t = s.grid[r][c];
        if (!t || t.monster) continue;
        for (const [dr, dc] of [[0, 1], [1, 0]] as const) {
          const nr = r + dr, nc = c + dc;
          const nt = s.grid[nr]?.[nc];
          if (nt && !nt.monster && nt.value === t.value) {
            pairs.push({ r, c, r2: nr, c2: nc, value: t.value });
          }
        }
      }
    pairs.sort((a, b) => b.value - a.value);
    for (const p of pairs) {
      const k1 = `${p.r},${p.c}`, k2 = `${p.r2},${p.c2}`;
      if (used.has(k1) || used.has(k2)) continue;
      used.add(k1);
      used.add(k2);
      out.push(p);
    }
    return out;
  }

  private damageMonster(r: number, c: number, dmg: number) {
    const t = this.state.grid[r]?.[c];
    if (!t?.monster) return;
    t.monster.hp -= dmg;
    if (t.monster.hp <= 0) this.killMonster(r, c, true);
  }

  private killMonster(r: number, c: number, _bySplash: boolean) {
    const s = this.state;
    const t = s.grid[r]?.[c];
    if (!t?.monster) return;
    const kind = t.monster.kind;
    s.grid[r][c] = null;
    s.stats.kills++;
    const gold = 20 + s.wave * 8;
    this.addGold(gold, [r, c]);
    this.addXp(12 + s.wave * 2);
    this.bumpCombo();
    this.addJackpot(6);
    this.emit({ t: "kill", cell: [r, c], kind });
    this.log(`${kind} Monster slain! +${gold} gold`);
  }

  // ---------- slots ----------
  canSpin(): boolean {
    const s = this.state;
    return s.started && !s.over && !s.spinning && s.time >= s.spinCooldownUntil;
  }

  spin() {
    const s = this.state;
    if (!this.canSpin()) {
      if (s.started && !s.over) this.emit({ t: "denied" });
      return;
    }
    const luck = s.luck + (this.hasBuff("luck") ? 60 : 0);
    const pick = () => {
      const weights = REEL_SYMBOLS.map((sym, i) => {
        let w = REEL_WEIGHTS[i];
        if (GOOD.has(sym)) w += luck * 0.6;
        return w;
      });
      const total = weights.reduce((a, b) => a + b, 0);
      let x = Math.random() * total;
      for (let i = 0; i < weights.length; i++) {
        x -= weights[i];
        if (x <= 0) return REEL_SYMBOLS[i];
      }
      return REEL_SYMBOLS[0];
    };
    const result = [pick(), pick(), pick()];
    s.pendingSpin = result;
    s.spinning = true;
    s.spinResolveAt = s.time + 1.9;
    s.stats.spins++;
    // consume luck buff
    if (this.hasBuff("luck")) s.buffs = s.buffs.filter((b) => b.kind !== "luck");
    this.emit({ t: "spin" });
  }

  private forceJackpotSpin() {
    const s = this.state;
    if (s.spinning) return;
    s.pendingSpin = ["7️⃣", "7️⃣", "7️⃣"];
    s.spinning = true;
    s.spinResolveAt = s.time + 1.7;
    this.emit({ t: "spin" });
    this.log("🎰 JACKPOT METER FULL — guaranteed 7️⃣7️⃣7️⃣!");
  }

  private resolveSpin() {
    const s = this.state;
    const res = s.pendingSpin ?? ["🍒", "🍋", "🔔"];
    s.lastSpin = res;
    s.spinning = false;
    s.spinCooldownUntil = s.time + s.spinCooldownMax;
    this.emit({ t: "spinResult", symbols: res });
    const counts = new Map<string, number>();
    for (const sym of res) counts.set(sym, (counts.get(sym) ?? 0) + 1);
    const trip = [...counts.entries()].find(([, n]) => n === 3)?.[0];
    const pair = [...counts.entries()].find(([, n]) => n === 2)?.[0];
    const wave = s.wave;
    if (trip === "7️⃣") {
      this.addGold(100 * wave);
      this.addBuff({ kind: "mult", label: "x10", emoji: "7️⃣", until: s.time + 12, mult: 10 });
      this.emit({ t: "jackpot" });
      this.log("🎰 JACKPOT! 7️⃣7️⃣7️⃣ — x10 mult, +gold!");
      this.bumpCombo();
    } else if (trip === "💎") {
      this.addGold(50 + 20 * wave);
      this.log(`💎💎💎 Diamond rush! +${50 + 20 * wave} gold`);
    } else if (trip === "⭐") {
      this.addBuff({ kind: "mult", label: "x3", emoji: "⭐", until: s.time + 10, mult: 3 });
      this.log("⭐⭐⭐ x3 multiplier for 10s!");
      this.bumpCombo();
    } else if (trip === "🔔") {
      s.hp = Math.min(s.maxHp, s.hp + 20);
      this.emit({ t: "heal", amount: 20 });
      this.log("🔔🔔🔔 Bells ring — healed 20 HP!");
    } else if (trip === "🍒") {
      this.addGold(25 + 10 * wave);
      this.log(`🍒🍒🍒 Cherry payout! +${25 + 10 * wave} gold`);
    } else if (trip === "🍋") {
      s.combo += 2;
      s.comboTimer = 3.5;
      this.addGold(10);
      this.emit({ t: "combo", combo: s.combo });
      this.log("🍋🍋🍋 Sour luck... +2 combo");
    } else if (pair) {
      this.addGold(pair === "7️⃣" ? 30 : 12);
      if (pair === "7️⃣") {
        this.addBuff({ kind: "mult", label: "x2", emoji: "7️⃣", until: s.time + 8, mult: 2 });
        this.log("7️⃣ pair! x2 mult for 8s");
      } else {
        this.log(`Pair of ${pair} — small payout`);
      }
    } else if (res.includes("7️⃣")) {
      this.addGold(15);
      this.log("A lucky 7... +15 gold");
    } else if (res.includes("💎")) {
      this.addGold(20);
      this.log("A stray diamond — +20 gold");
    } else {
      this.log("No luck on the reels...");
    }
  }

  // ---------- cards ----------
  playCard(cardId: number) {
    const s = this.state;
    if (!s.started || s.over) return;
    const idx = s.hand.findIndex((c) => c.id === cardId);
    if (idx < 0) return;
    const card = s.hand[idx];
    s.hand.splice(idx, 1);
    s.drawTimer = Math.min(s.drawTimer, 1.2);
    this.emit({ t: "card", kind: card.kind });
    const info = CARD_INFO[card.kind];
    this.log(`${info.emoji} Played ${info.name}`);
    switch (card.kind) {
      case "sharpen":
        this.addBuff({ kind: "dmg", label: "+5", emoji: "🗡️", until: s.time + 15 });
        break;
      case "lucky":
        this.addBuff({ kind: "luck", label: "🍀", emoji: "🍀", until: s.time + 30 });
        break;
      case "tnt": {
        const r0 = Math.floor(Math.random() * (GRID - 1));
        const c0 = Math.floor(Math.random() * (GRID - 1));
        const cells: [number, number][] = [];
        for (let r = r0; r < r0 + 2; r++)
          for (let c = c0; c < c0 + 2; c++) {
            const t = s.grid[r][c];
            if (t) {
              cells.push([r, c]);
              if (t.monster) this.damageMonster(r, c, 60 + s.damage * 10);
              else s.grid[r][c] = null;
              this.addGold(5, [r, c]);
            }
          }
        this.emit({ t: "bomb", cells });
        this.bumpCombo();
        this.addJackpot(5);
        for (let r = r0; r < r0 + 2; r++)
          for (let c = c0; c < c0 + 2; c++) if (!s.grid[r][c]) this.spawnTileAt(r, c);
        break;
      }
      case "heal":
        s.hp = Math.min(s.maxHp, s.hp + 30);
        this.emit({ t: "heal", amount: 30 });
        break;
      case "midas":
        this.addBuff({ kind: "midas", label: "👑", emoji: "👑", until: s.time + 12 });
        break;
      case "timewarp":
        this.addBuff({ kind: "slow", label: "⏳", emoji: "⏳", until: s.time + 8 });
        break;
      case "gold":
        this.addGold(45);
        break;
    }
  }

  // ---------- shop ----------
  toggleShop() {
    this.state.shopOpen = !this.state.shopOpen;
  }

  buy(itemId: string) {
    const s = this.state;
    if (!s.started || s.over) return;
    const item = s.shop.find((i) => i.id === itemId);
    if (!item) return;
    if (s.gold < item.cost) {
      this.emit({ t: "denied" });
      return;
    }
    s.gold -= item.cost;
    item.bought++;
    item.cost = Math.round(item.baseCost * Math.pow(1.6, item.bought));
    this.emit({ t: "buy", name: item.name });
    sfx.coin();
    switch (item.id) {
      case "maxhp":
        s.maxHp += 25;
        s.hp = Math.min(s.maxHp, s.hp + 25);
        break;
      case "dmg": s.damage += 1; break;
      case "hand": s.handSize += 1; break;
      case "luck": s.luck += 12; break;
      case "spin": s.spinCooldownMax = Math.max(1.2, s.spinCooldownMax - 0.4); break;
      case "heal": s.hp = Math.min(s.maxHp, s.hp + 40); this.emit({ t: "heal", amount: 40 }); break;
    }
    this.log(`⛺ Bought ${item.emoji} ${item.name}`);
  }

  // ---------- main loop ----------
  update(dt: number) {
    const s = this.state;
    s.shake = Math.max(0, s.shake - dt * 2.2);
    if (!s.started || s.over) return;
    s.time += dt;

    // slot resolve
    if (s.spinning && s.time >= s.spinResolveAt) this.resolveSpin();

    // wave
    s.waveTimer -= dt;
    if (s.waveTimer <= 0) {
      s.wave++;
      s.waveTimer = 40;
      this.emit({ t: "wave", wave: s.wave });
      this.log(`🌊 WAVE ${s.wave} — monsters grow stronger!`);
    }

    // combo decay
    if (s.comboTimer > 0) {
      s.comboTimer -= dt;
      if (s.comboTimer <= 0) s.combo = 0;
    }
    if (this.isFrenzy() === false && s.frenzyUntil !== 0 && s.time >= s.frenzyUntil) {
      s.frenzyUntil = 0;
      this.emit({ t: "frenzyEnd" });
    }

    // buff expiry
    s.buffs = s.buffs.filter((b) => b.until > s.time);

    // tile spawner (real-time pressure)
    s.spawnTimer -= dt;
    if (s.spawnTimer <= 0) {
      const interval = Math.max(2.0, 4.5 - s.wave * 0.25) - (this.isFrenzy() ? 1.2 : 0);
      s.spawnTimer = interval;
      this.spawnRandom();
    }

    // monster spawner
    s.monsterTimer -= dt;
    if (s.monsterTimer <= 0) {
      s.monsterTimer = Math.max(5, 11 - s.wave * 0.5);
      this.spawnMonster();
    }

    // monster attacks
    const slow = this.hasBuff("slow");
    this._attackTimer = (this._attackTimer ?? 3) - dt;
    if (this._attackTimer <= 0) {
      this._attackTimer = slow ? 8.5 : 3.5;
      let any = false;
      for (let r = 0; r < GRID; r++)
        for (let c = 0; c < GRID; c++) {
          const t = s.grid[r][c];
          if (t?.monster) {
            any = true;
            const dmg = (t.monster.kind === "🐉" ? 6 : 3) + s.wave;
            s.hp -= dmg;
            this.emit({ t: "hit", dmg });
          }
        }
        if (any) this.log("💢 Monsters strike the expedition!");
      }

    // card draw
    s.drawTimer -= dt;
    if (s.drawTimer <= 0) {
      s.drawTimer = 5;
      this.drawCard();
    }

    // board full = crush pressure
    if (!this.hasEmpty()) {
      this._crushAcc = (this._crushAcc ?? 0) + dt;
      if (this._crushAcc >= 1) {
        this._crushAcc = 0;
        s.hp -= 3;
        this.emit({ t: "crush" });
        this.log("🪨 Board is full — you're being crushed! Make a move!");
      }
    } else {
      this._crushAcc = 0;
    }

    // game over
    if (s.hp <= 0) {
      s.hp = 0;
      s.over = true;
      this.emit({ t: "gameover" });
      this.log("💀 The expedition has fallen...");
    }
  }

  private _attackTimer = 3;
  private _crushAcc = 0;
}

export const gameStore = new GameStore();
