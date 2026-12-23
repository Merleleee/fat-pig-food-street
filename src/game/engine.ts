import {
  ITEMS,
  PIGEON_CUSTOMERS,
  POSTCARDS,
  findCookRecipe,
} from './catalog';
import { createInitialEventState } from './eventEngine';
import {
  BoardCell,
  CustomerOrder,
  GameState,
  OrderRequirement,
  PlaySettings,
} from './types';

export const BOARD_COLS = 7;
export const BOARD_ROWS = 9;
export const BOARD_SIZE = BOARD_COLS * BOARD_ROWS; // 63
export const SAVE_KEY = 'fat_pig_food_street_save_v1';
export const ENERGY_REGEN_MS = 120_000; // 2 minutes per energy in classic mode
export const FEVER_DURATION_MS = 30_000;

export const DEFAULT_SETTINGS: PlaySettings = {
  staminaMode: 'infinite',
  cookCooldownMode: 'short',
  generatorCooldownMode: 'none',
  soundEnabled: true,
  nightModeStreet: false,
  showMergeHints: true,
};

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function pickWeighted<T extends { weight: number }>(list: T[]): T {
  const total = list.reduce((acc, x) => acc + x.weight, 0);
  let r = Math.random() * total;
  for (const item of list) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return list[list.length - 1];
}

export function getDayOrdersTarget(day: number): number {
  if (day === 1) return 4;
  if (day === 2) return 5;
  if (day === 3) return 6;
  return Math.min(8, 5 + Math.floor(day / 2));
}

export function getUnlockedPools(state: Pick<GameState, 'day' | 'board' | 'fridge'>) {
  const allItems = new Set<string>();
  for (const cell of state.board) {
    if (cell.itemId && !cell.locked) allItems.add(cell.itemId);
  }
  for (const id of state.fridge) {
    if (id) allItems.add(id);
  }

  const hasVeg = Array.from(allItems).some((id) => id.startsWith('gen_veg'));
  const hasMeat = Array.from(allItems).some((id) => id.startsWith('gen_meat'));
  const hasCafe = Array.from(allItems).some((id) => id.startsWith('gen_cafe'));
  const hasBoba = Array.from(allItems).some((id) => id.startsWith('gen_boba'));
  const hasGrill = Array.from(allItems).some((id) => id.startsWith('app_grill'));
  const hasPot = Array.from(allItems).some((id) => id.startsWith('app_pot'));
  const hasOven = Array.from(allItems).some((id) => id.startsWith('app_oven'));

  return { hasVeg, hasMeat, hasCafe, hasBoba, hasGrill, hasPot, hasOven };
}

export function generateOrder(
  state: Pick<GameState, 'day' | 'board' | 'fridge' | 'orders'>,
  forceIntroIndex?: number
): CustomerOrder {
  const usedCustomers = new Set(state.orders.map((o) => o.customerId));
  const candidateCustomers = PIGEON_CUSTOMERS.filter((c) => !usedCustomers.has(c.id));
  const poolCustomers = candidateCustomers.length > 0 ? candidateCustomers : PIGEON_CUSTOMERS;
  const customer = poolCustomers[Math.floor(Math.random() * poolCustomers.length)];
  const quote = customer.quotes[Math.floor(Math.random() * customer.quotes.length)];

  // Handcrafted welcoming first orders on Day 1 so players immediately feel the joy of merging + grilling + boba!
  if (state.day === 1 && forceIntroIndex !== undefined) {
    if (forceIntroIndex === 0) {
      return {
        id: uid('ord'),
        customerId: 'pig_chef',
        quote: '哼哼！先合两个生菜变成小番茄，再试试新开的奶茶手摇吧！',
        requirements: [{ itemId: 'veg_2', count: 1 }],
        rewardCoins: 24,
        rewardFever: 28,
        isDailyKey: true,
      };
    }
    if (forceIntroIndex === 1) {
      return {
        id: uid('ord'),
        customerId: 'pig_office',
        quote: '老板来一根滋滋脆皮烤肠！把生脆皮肠拖进铁板烤架就能烤熟哦~',
        requirements: [{ itemId: 'dish_sausage', count: 1 }],
        rewardCoins: 42,
        rewardFever: 34,
        bonusChest: true,
        isDailyKey: true,
      };
    }
    if (forceIntroIndex === 2) {
      return {
        id: uid('ord'),
        customerId: 'pig_baby',
        quote: '我想喝一杯手摇波霸奶茶，再配点甜彩椒！',
        requirements: [
          { itemId: 'boba_2', count: 1 },
          { itemId: 'veg_3', count: 1 },
        ],
        rewardCoins: 48,
        rewardFever: 36,
        bonusCardPack: true,
      };
    }
  }

  const { hasVeg, hasMeat, hasCafe, hasBoba, hasGrill, hasPot, hasOven } = getUnlockedPools(state);
  const day = state.day;

  const menuPool: { itemId: string; weight: number; coins: number }[] = [];

  if (hasVeg) {
    menuPool.push({ itemId: 'veg_2', weight: day <= 2 ? 20 : 8, coins: 16 });
    menuPool.push({ itemId: 'veg_3', weight: 18, coins: 24 });
    menuPool.push({ itemId: 'veg_4', weight: day >= 2 ? 16 : 9, coins: 36 });
    if (day >= 2) menuPool.push({ itemId: 'veg_5', weight: 12, coins: 58 });
    if (day >= 4) menuPool.push({ itemId: 'veg_6', weight: 8, coins: 98 });
  }

  if (hasMeat) {
    menuPool.push({ itemId: 'meat_2', weight: day <= 2 ? 16 : 8, coins: 18 });
    menuPool.push({ itemId: 'meat_3', weight: 14, coins: 30 });
    if (day >= 2) menuPool.push({ itemId: 'meat_4', weight: 12, coins: 46 });
    if (day >= 4) menuPool.push({ itemId: 'meat_6', weight: 7, coins: 115 });
  }

  if (hasCafe) {
    menuPool.push({ itemId: 'cafe_2', weight: day <= 2 ? 18 : 9, coins: 18 });
    menuPool.push({ itemId: 'cafe_3', weight: 18, coins: 30 });
    if (day >= 2) menuPool.push({ itemId: 'cafe_4', weight: 14, coins: 46 });
    if (day >= 3) menuPool.push({ itemId: 'cafe_5', weight: 11, coins: 72 });
    if (day >= 4) menuPool.push({ itemId: 'cafe_6', weight: 8, coins: 120 });
  }

  if (hasBoba) {
    menuPool.push({ itemId: 'boba_2', weight: 22, coins: 20 });
    menuPool.push({ itemId: 'boba_3', weight: 20, coins: 34 });
    menuPool.push({ itemId: 'boba_4', weight: day >= 2 ? 18 : 12, coins: 50 });
    if (day >= 2) menuPool.push({ itemId: 'boba_5', weight: 13, coins: 76 });
    if (day >= 3) menuPool.push({ itemId: 'boba_6', weight: 9, coins: 126 });
  }

  if (hasGrill && hasMeat) {
    menuPool.push({ itemId: 'dish_sausage', weight: 22, coins: 40 });
    menuPool.push({ itemId: 'dish_steak', weight: day >= 2 ? 18 : 11, coins: 68 });
    if (day >= 3) menuPool.push({ itemId: 'dish_bbq_feast', weight: 10, coins: 110 });
  }
  if (hasGrill && hasVeg) {
    menuPool.push({ itemId: 'dish_skewer', weight: 18, coins: 44 });
  }

  if (hasPot && hasVeg) {
    menuPool.push({ itemId: 'dish_mushroom_soup', weight: day >= 2 ? 18 : 10, coins: 66 });
  }
  if (hasPot && hasMeat) {
    menuPool.push({ itemId: 'dish_dumpling', weight: day >= 2 ? 20 : 12, coins: 74 });
    if (day >= 3) menuPool.push({ itemId: 'dish_bisque', weight: 11, coins: 118 });
    if (day >= 4) menuPool.push({ itemId: 'dish_dimsum_tower', weight: 8, coins: 145 });
  }

  // NEW Oven baked dishes
  if (hasOven && hasBoba) {
    menuPool.push({ itemId: 'dish_berry_tart', weight: 24, coins: 78 });
    if (day >= 2) menuPool.push({ itemId: 'dish_pig_cake', weight: 16, coins: 128 });
    if (day >= 3) menuPool.push({ itemId: 'dish_afternoon_tea', weight: 10, coins: 158 });
  }
  if (hasOven && hasCafe && day >= 2) {
    menuPool.push({ itemId: 'dish_croissant', weight: 14, coins: 105 });
  }

  if (menuPool.length === 0) {
    menuPool.push({ itemId: 'veg_2', weight: 10, coins: 18 });
  }

  const wantTwo = day >= 2 ? Math.random() < 0.55 : Math.random() < 0.3;
  const first = pickWeighted(menuPool);
  const reqs: OrderRequirement[] = [{ itemId: first.itemId, count: 1 }];
  let totalCoins = first.coins;

  if (wantTwo) {
    const others = menuPool.filter((m) => m.itemId !== first.itemId && m.coins <= 82);
    if (others.length > 0) {
      const second = pickWeighted(others);
      reqs.push({ itemId: second.itemId, count: 1 });
      totalCoins += Math.round(second.coins * 0.9);
    }
  }

  const rewardCoins = Math.round(totalCoins * (1 + Math.min(day - 1, 10) * 0.05));
  const rewardFever = Math.min(45, 22 + reqs.length * 10);
  const bonusChest = rewardCoins >= 75 || Math.random() < 0.24;
  const bonusCardPack = !bonusChest && Math.random() < 0.32;

  return {
    id: uid('ord'),
    customerId: customer.id,
    quote,
    requirements: reqs,
    rewardCoins,
    rewardFever,
    bonusChest,
    bonusCardPack,
  };
}

export function createInitialState(): GameState {
  const board: BoardCell[] = Array.from({ length: BOARD_SIZE }, (_, index) => ({
    index,
    itemId: null,
  }));

  const at = (r: number, c: number) => r * BOARD_COLS + c;
  const setCell = (r: number, c: number, patch: Partial<BoardCell>) => {
    const idx = at(r, c);
    board[idx] = { ...board[idx], ...patch };
  };

  // Locked outer corner cells
  const lockedCoords: [number, number, number][] = [
    [0, 0, 25], [0, 1, 35], [0, 5, 35], [0, 6, 25],
    [1, 0, 45], [1, 6, 45],
    [7, 0, 65], [7, 6, 65],
    [8, 0, 80], [8, 1, 95], [8, 5, 95], [8, 6, 80],
  ];
  for (const [r, c, cost] of lockedCoords) {
    setCell(r, c, { locked: true, unlockCost: cost });
  }

  // Cobwebbed cells
  const cobwebItems: [number, number, string][] = [
    [0, 2, 'veg_1'],
    [0, 4, 'meat_1'],
    [1, 1, 'veg_2'],
    [1, 5, 'boba_1'],
    [2, 0, 'meat_2'],
    [2, 6, 'cafe_2'],
    [7, 1, 'coin_1'],
    [7, 5, 'chest_1'],
  ];
  for (const [r, c, itemId] of cobwebItems) {
    setCell(r, c, { itemId, cobweb: true });
  }

  // 4 Core Generators neatly lined on left edge!
  setCell(3, 0, { itemId: 'gen_veg_1', charges: 14 });
  setCell(4, 0, { itemId: 'gen_meat_1', charges: 14 });
  setCell(5, 0, { itemId: 'gen_cafe_1', charges: 14 });
  setCell(6, 0, { itemId: 'gen_boba_1', charges: 14 });

  // 3 Kitchen Appliances neatly lined on right edge!
  setCell(3, 6, { itemId: 'app_grill_1' });
  setCell(4, 6, { itemId: 'app_pot_1' });
  setCell(5, 6, { itemId: 'app_oven_1' });

  // Starter items right in center for instant merge & cook fun!
  setCell(3, 2, { itemId: 'veg_1' });
  setCell(3, 3, { itemId: 'veg_1' });
  setCell(4, 2, { itemId: 'meat_1' });
  setCell(4, 3, { itemId: 'meat_1' });
  setCell(4, 4, { itemId: 'meat_2' }); // Ready for Grill!
  setCell(5, 2, { itemId: 'boba_1' });
  setCell(5, 3, { itemId: 'boba_1' });
  setCell(5, 4, { itemId: 'boba_4' }); // Ready to test Oven -> 酥脆草莓水果塔!
  setCell(6, 3, { itemId: 'coin_1' });

  const xmasEvent = createInitialEventState();

  const discovered = Array.from(
    new Set(
      [...board, ...xmasEvent.board]
        .map((c) => c.itemId)
        .filter((id): id is string => Boolean(id))
    )
  );

  const baseState: GameState = {
    version: 2,
    day: 1,
    dayOrdersCompleted: 0,
    dayOrdersTarget: getDayOrdersTarget(1),
    coins: 50,
    gems: 20,
    energy: 100,
    maxEnergy: 100,
    lastEnergyTick: Date.now(),
    fever: 0,
    feverEndsAt: null,
    board,
    fridge: Array(6).fill(null),
    fridgeCapacity: 6,
    orders: [],
    discovered,
    claimedCodex: [],
    stallLevels: {
      stall_salad: 1,
      stall_bbq: 0,
      stall_cafe: 0,
      stall_dimsum: 0,
      stall_boba: 0,
      stall_bakery: 0,
      stall_shaved_ice: 0,
      stall_hotpot: 0,
    },
    activeStreetId: 'old_street',
    unlockedDecorations: [],
    snowEffectOnStreet: false,
    customerServes: {},
    postcards: {},
    unopenedCardPacks: 1,
    totalOrdersServed: 0,
    totalMerges: 0,
    settings: { ...DEFAULT_SETTINGS },
    hasSeenWelcome: false,
    bobaStarterGranted: true,
    xmasEvent,
  };

  baseState.orders.push(generateOrder(baseState, 0));
  baseState.orders.push(generateOrder(baseState, 1));
  baseState.orders.push(generateOrder(baseState, 2));

  return baseState;
}

export function findNearestEmptyCell(board: BoardCell[], originIndex: number): number {
  const or = Math.floor(originIndex / BOARD_COLS);
  const oc = originIndex % BOARD_COLS;
  let best = -1;
  let bestDist = Infinity;
  for (const cell of board) {
    if (!cell.locked && !cell.itemId && !cell.bubble && !cell.cooking) {
      const r = Math.floor(cell.index / BOARD_COLS);
      const c = cell.index % BOARD_COLS;
      const dist = Math.hypot(r - or, c - oc);
      if (dist < bestDist) {
        bestDist = dist;
        best = cell.index;
      }
    }
  }
  return best;
}

export function getCookDurationMs(
  applianceItemId: string,
  inputId: string,
  settings: PlaySettings,
  isFever: boolean
): number {
  if (isFever || settings.cookCooldownMode === 'instant') return 450;
  const appDef = ITEMS[applianceItemId];
  if (!appDef?.applianceType) return 3000;
  const recipe = findCookRecipe(appDef.applianceType, inputId);
  if (!recipe) return 3000;
  const baseSec = settings.cookCooldownMode === 'short' ? recipe.shortSec : recipe.classicSec;
  const mult = appDef.cookSpeedMultiplier ?? 1;
  return Math.max(1200, Math.round(baseSec * mult * 1000));
}

export function countAvailableItems(board: BoardCell[], itemId: string): number {
  let count = 0;
  for (const c of board) {
    if (c.itemId === itemId && !c.locked && !c.cobweb && !c.bubble && !c.cooking) {
      count++;
    }
  }
  return count;
}

export function canFulfillOrder(board: BoardCell[], order: CustomerOrder): boolean {
  const needed = new Map<string, number>();
  for (const req of order.requirements) {
    needed.set(req.itemId, (needed.get(req.itemId) ?? 0) + req.count);
  }
  for (const [itemId, qty] of needed.entries()) {
    if (countAvailableItems(board, itemId) < qty) return false;
  }
  return true;
}

export function getAllNeededItemIds(orders: CustomerOrder[]): Set<string> {
  const s = new Set<string>();
  for (const o of orders) {
    for (const r of o.requirements) s.add(r.itemId);
  }
  return s;
}

export function findMergeHintPair(board: BoardCell[]): [number, number] | null {
  const byId = new Map<string, number[]>();
  for (const cell of board) {
    if (cell.locked || cell.bubble || cell.cooking || !cell.itemId) continue;
    const def = ITEMS[cell.itemId];
    if (!def?.nextId) continue;
    const arr = byId.get(cell.itemId) ?? [];
    arr.push(cell.index);
    byId.set(cell.itemId, arr);
  }

  for (const indices of byId.values()) {
    if (indices.length >= 2) {
      const free = indices.filter((i) => !board[i].cobweb);
      const webbed = indices.filter((i) => board[i].cobweb);
      if (free.length >= 1 && webbed.length >= 1) {
        return [free[0], webbed[0]];
      }
      if (free.length >= 2) {
        return [free[0], free[1]];
      }
    }
  }
  return null;
}

export function drawRandomPostcard(owned: Record<string, number>, preferId?: string): string {
  if (preferId && !owned[preferId]) return preferId;
  const weighted = POSTCARDS.map((p) => ({
    id: p.id,
    weight: owned[p.id] ? 12 : 45,
  }));
  return pickWeighted(weighted).id;
}

function migrateState(parsed: Partial<GameState>): GameState {
  const base = createInitialState();
  const merged: GameState = {
    ...base,
    ...parsed,
    version: 2,
    settings: {
      ...DEFAULT_SETTINGS,
      ...(parsed.settings ?? {}),
    },
    stallLevels: {
      ...base.stallLevels,
      ...(parsed.stallLevels ?? {}),
    },
    activeStreetId: parsed.activeStreetId ?? 'old_street',
    unlockedDecorations: parsed.unlockedDecorations ?? [],
    snowEffectOnStreet: parsed.snowEffectOnStreet ?? false,
    bobaStarterGranted: parsed.bobaStarterGranted ?? false,
    xmasEvent:
      parsed.xmasEvent && Array.isArray(parsed.xmasEvent.board) && parsed.xmasEvent.board.length === 30
        ? parsed.xmasEvent
        : createInitialEventState(),
  };

  // Self-healing save migration: ensure every player (including v1 saves) owns at least 1 Boba Bar & 1 Oven!
  const pools = getUnlockedPools(merged);
  if (!pools.hasBoba || !pools.hasOven) {
    const nextBoard = [...merged.board];
    const nextFridge = [...merged.fridge];
    const discovered = new Set(merged.discovered);

    const giveItem = (itemId: string, preferredIdx: number) => {
      const idx =
        !nextBoard[preferredIdx]?.locked && !nextBoard[preferredIdx]?.itemId
          ? preferredIdx
          : findNearestEmptyCell(nextBoard, preferredIdx);
      if (idx !== -1) {
        nextBoard[idx] = {
          ...nextBoard[idx],
          itemId,
          charges: ITEMS[itemId]?.maxCharges,
          animType: 'spawn',
          animKey: Date.now() + Math.random(),
        };
        discovered.add(itemId);
      } else {
        const fi = nextFridge.findIndex((x) => x === null);
        if (fi !== -1) {
          nextFridge[fi] = itemId;
          discovered.add(itemId);
        } else {
          nextFridge.push(itemId);
          discovered.add(itemId);
        }
      }
    };

    if (!pools.hasBoba) giveItem('gen_boba_1', 6 * BOARD_COLS + 0);
    if (!pools.hasOven) giveItem('app_oven_1', 5 * BOARD_COLS + 6);

    merged.board = nextBoard;
    merged.fridge = nextFridge;
    merged.fridgeCapacity = Math.max(merged.fridgeCapacity, nextFridge.length);
    merged.discovered = Array.from(discovered);
    merged.bobaStarterGranted = true;
  }

  return merged;
}

export function loadSavedState(): GameState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (!parsed || !Array.isArray(parsed.board) || parsed.board.length !== BOARD_SIZE) {
      return createInitialState();
    }
    return migrateState(parsed);
  } catch {
    return createInitialState();
  }
}

export function saveGameState(state: GameState) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function exportSaveCode(state: GameState): string {
  const json = JSON.stringify(state);
  return btoa(unescape(encodeURIComponent(json)));
}

export function importSaveCode(code: string): GameState | null {
  try {
    const json = decodeURIComponent(escape(atob(code.trim())));
    const parsed = JSON.parse(json) as Partial<GameState>;
    if (!parsed || !Array.isArray(parsed.board) || parsed.board.length !== BOARD_SIZE) {
      return null;
    }
    return migrateState(parsed);
  } catch {
    return null;
  }
}
