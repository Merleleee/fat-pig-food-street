import { PIGEON_CUSTOMERS } from './catalog';
import { BoardCell, EventOrder, EventState } from './types';

export const EVENT_COLS = 5;
export const EVENT_ROWS = 6;
export const EVENT_BOARD_SIZE = EVENT_COLS * EVENT_ROWS; // 30 cells

function evUid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function createInitialEventState(): EventState {
  const board: BoardCell[] = Array.from({ length: EVENT_BOARD_SIZE }, (_, index) => ({
    index,
    itemId: null,
  }));

  const at = (r: number, c: number) => r * EVENT_COLS + c;
  const setCell = (r: number, c: number, patch: Partial<BoardCell>) => {
    const idx = at(r, c);
    board[idx] = { ...board[idx], ...patch };
  };

  // 4 cozy corner snow-locked tiles (very affordable coin unlock!)
  setCell(0, 0, { locked: true, unlockCost: 20 });
  setCell(0, 4, { locked: true, unlockCost: 20 });
  setCell(5, 0, { locked: true, unlockCost: 35 });
  setCell(5, 4, { locked: true, unlockCost: 35 });

  // 6 frosted cobwebbed tiles waiting to be broken by merging!
  setCell(0, 1, { itemId: 'ev_1', cobweb: true });
  setCell(0, 3, { itemId: 'ev_2', cobweb: true });
  setCell(1, 0, { itemId: 'ev_1', cobweb: true });
  setCell(1, 4, { itemId: 'ev_2', cobweb: true });
  setCell(4, 0, { itemId: 'ev_3', cobweb: true });
  setCell(4, 4, { itemId: 'ev_gen_1', cobweb: true }); // Second generator trapped in frost! Merge to get Lv.2!

  // Starter Christmas Baking Gift Sack + immediate mergeable cinnamon sticks
  setCell(2, 0, { itemId: 'ev_gen_1', charges: 16 });
  setCell(2, 2, { itemId: 'ev_1' });
  setCell(2, 3, { itemId: 'ev_1' });
  setCell(3, 2, { itemId: 'ev_2' });

  const state: EventState = {
    board,
    points: 0,
    orders: [],
    claimedMilestones: [],
    totalEventOrders: 0,
    totalEventMerges: 0,
  };

  state.orders = [
    generateEventOrder(state, 0),
    generateEventOrder(state, 1),
  ];

  return state;
}

const FESTIVE_QUOTES = [
  '下雪啦！好想吃刚出炉的肥猪姜饼和热可可哼~',
  '圣诞夜最幸福的事，就是捧着甜甜的树根蛋糕看雪！',
  '哇！这是给圣诞树准备的小点心吗，香喷喷的！',
  '老板再来一份冬日限定甜品，我帮你在美食街盖姜饼屋！',
];

export function generateEventOrder(state: EventState, introIdx?: number): EventOrder {
  const used = new Set(state.orders.map((o) => o.customerId));
  const pool = PIGEON_CUSTOMERS.filter((c) => !used.has(c.id));
  const customer = (pool.length > 0 ? pool : PIGEON_CUSTOMERS)[
    Math.floor(Math.random() * (pool.length > 0 ? pool.length : PIGEON_CUSTOMERS.length))
  ];
  const quote = FESTIVE_QUOTES[Math.floor(Math.random() * FESTIVE_QUOTES.length)];

  if (introIdx === 0) {
    return {
      id: evUid('evo'),
      customerId: 'pig_baby',
      quote: '下雪啦！先合出两块脆脆姜饼小猪给我尝尝吧~',
      requirements: [{ itemId: 'ev_2', count: 1 }],
      rewardPoints: 45,
      rewardCoins: 20,
    };
  }
  if (introIdx === 1) {
    return {
      id: evUid('evo'),
      customerId: 'pig_foodie',
      quote: '冷呼呼的冬日，来一杯棉花糖热可可最治愈啦！',
      requirements: [{ itemId: 'ev_3', count: 1 }],
      rewardPoints: 80,
      rewardCoins: 32,
    };
  }

  const pts = state.points;
  const candidates: { itemId: string; pts: number; coins: number; w: number }[] = [
    { itemId: 'ev_2', pts: 40, coins: 18, w: pts < 150 ? 28 : 10 },
    { itemId: 'ev_3', pts: 75, coins: 30, w: 28 },
    { itemId: 'ev_4', pts: 125, coins: 48, w: pts >= 80 ? 26 : 12 },
    { itemId: 'ev_5', pts: 210, coins: 75, w: pts >= 200 ? 20 : 6 },
    { itemId: 'ev_6', pts: 360, coins: 130, w: pts >= 350 ? 14 : 2 },
  ];

  const totalW = candidates.reduce((a, b) => a + b.w, 0);
  let r = Math.random() * totalW;
  let picked = candidates[0];
  for (const c of candidates) {
    r -= c.w;
    if (r <= 0) {
      picked = c;
      break;
    }
  }

  const reqs = [{ itemId: picked.itemId, count: 1 }];
  let rewardPoints = picked.pts;
  let rewardCoins = picked.coins;

  // Occasionally pair with an easy ev_2 or ev_3
  if (picked.itemId !== 'ev_6' && Math.random() < 0.35) {
    const extraId = picked.itemId === 'ev_2' ? 'ev_3' : 'ev_2';
    reqs.push({ itemId: extraId, count: 1 });
    rewardPoints += extraId === 'ev_3' ? 65 : 35;
    rewardCoins += extraId === 'ev_3' ? 24 : 15;
  }

  return {
    id: evUid('evo'),
    customerId: customer.id,
    quote,
    requirements: reqs,
    rewardPoints,
    rewardCoins,
  };
}

export function findNearestEmptyEventCell(board: BoardCell[], originIndex: number): number {
  const or = Math.floor(originIndex / EVENT_COLS);
  const oc = originIndex % EVENT_COLS;
  let best = -1;
  let bestDist = Infinity;
  for (const cell of board) {
    if (!cell.locked && !cell.itemId) {
      const r = Math.floor(cell.index / EVENT_COLS);
      const c = cell.index % EVENT_COLS;
      const dist = Math.hypot(r - or, c - oc);
      if (dist < bestDist) {
        bestDist = dist;
        best = cell.index;
      }
    }
  }
  return best;
}

export function countEventItems(board: BoardCell[], itemId: string): number {
  let count = 0;
  for (const c of board) {
    if (c.itemId === itemId && !c.locked && !c.cobweb) count++;
  }
  return count;
}

export function canFulfillEventOrder(board: BoardCell[], order: EventOrder): boolean {
  const needed = new Map<string, number>();
  for (const r of order.requirements) {
    needed.set(r.itemId, (needed.get(r.itemId) ?? 0) + r.count);
  }
  for (const [id, qty] of needed.entries()) {
    if (countEventItems(board, id) < qty) return false;
  }
  return true;
}
