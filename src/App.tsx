import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Sparkles, Store, Trash2, Unlock, BookOpen, ChefHat, Flame, Gift, Plus, Refrigerator, TreePine } from 'lucide-react';
import { EventView } from './components/EventView';
import { MergeBoard } from './components/MergeBoard';
import { CodexModal, PlaySwitchesModal } from './components/Modals';
import { OrderBar } from './components/OrderBar';
import { StreetView } from './components/StreetView';
import { TopHud } from './components/TopHud';
import {
  EVENT_MILESTONES,
  ITEMS,
  STREET_STALLS,
  findCookRecipe,
  getApplianceDisplayName,
  getRecipesForInput,
} from './game/catalog';
import {
  ENERGY_REGEN_MS,
  FEVER_DURATION_MS,
  canFulfillOrder,
  createInitialState,
  drawRandomPostcard,
  findMergeHintPair,
  findNearestEmptyCell,
  generateOrder,
  getAllNeededItemIds,
  getCookDurationMs,
  getDayOrdersTarget,
  importSaveCode,
  loadSavedState,
  pickWeighted,
  saveGameState,
} from './game/engine';
import {
  canFulfillEventOrder,
  findNearestEmptyEventCell,
  generateEventOrder,
} from './game/eventEngine';
import { sound } from './game/sound';
import { FloatingFeedback, GameState, PlaySettings, StreetId } from './game/types';
import { APP_VERSION } from './game/version';

export default function App() {
  const [state, setState] = useState<GameState>(() => loadSavedState());
  const [activeTab, setActiveTab] = useState<'kitchen' | 'street' | 'event'>('kitchen');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);
  const [showSwitches, setShowSwitches] = useState(false);
  const [codexTab, setCodexTab] = useState<'items' | 'pigs' | 'cards' | null>(null);
  const [showFridge, setShowFridge] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [lastInteraction, setLastInteraction] = useState(() => Date.now());
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const [floaters, setFloaters] = useState<FloatingFeedback[]>([]);
  const [isDraggingBoard, setIsDraggingBoard] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<{ version?: string; note?: string } | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);

  const fridgeRef = useRef<HTMLDivElement | null>(null);
  const prevReadyCookKeys = useRef<Set<string>>(new Set());

  // Sync audio mute setting
  useEffect(() => {
    sound.setEnabled(state.settings.soundEnabled);
  }, [state.settings.soundEnabled]);

  // Toast helper
  const pushToast = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2400);
  }, []);

  // Check for online PWA updates gently on startup & when returning to the Home Screen app
  const checkForUpdate = useCallback(async (manual = false) => {
    if (!import.meta.env.PROD) {
      if (manual) pushToast(`当前为本地开发预览版 (v${APP_VERSION})`);
      return;
    }
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) {
        await reg.update().catch(() => {});
        if (reg.waiting) {
          setUpdateDismissed(false);
          setUpdateInfo((prev) => prev ?? { note: '已准备好全新版本，点此立即生效' });
          return;
        }
      }
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 5000);
      const res = await fetch(`./version.json?t=${Date.now()}`, {
        cache: 'no-store',
        signal: ctrl.signal,
      });
      window.clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as { version?: string; note?: string };
        if (data.version && data.version !== APP_VERSION) {
          setUpdateDismissed(false);
          setUpdateInfo(data);
          return;
        }
      }
      if (manual) pushToast(`当前已是最新版本 v${APP_VERSION} 啦~`);
    } catch {
      if (manual) pushToast('当前网络连不上更新服务器，本地离线可正常畅玩~');
    }
  }, [pushToast]);

  const applyAppUpdate = useCallback(async () => {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg?.waiting) {
        let reloaded = false;
        navigator.serviceWorker.addEventListener(
          'controllerchange',
          () => {
            if (!reloaded) {
              reloaded = true;
              window.location.reload();
            }
          },
          { once: true }
        );
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        setTimeout(() => {
          if (!reloaded) window.location.reload();
        }, 1500);
        return;
      }
      // Verify network is actually reachable BEFORE clearing cache so slow 5G never strands the player!
      const ctrl = new AbortController();
      const t = window.setTimeout(() => ctrl.abort(), 6000);
      const probe = await fetch(`./index.html?t=${Date.now()}`, {
        cache: 'no-store',
        signal: ctrl.signal,
      });
      window.clearTimeout(t);
      if (!probe.ok) {
        pushToast('当前网络不稳定，先继续玩，稍后再点更新哦~');
        return;
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      window.location.reload();
    } catch {
      pushToast('当前网络较慢，已保留本地版本不打断游玩，稍后再试~');
    }
  }, [pushToast]);

  useEffect(() => {
    const onSwUpdate = () => {
      setUpdateDismissed(false);
      setUpdateInfo((prev) => prev ?? { note: '发现新内容，点击立刻刷新体验' });
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdate(false);
      }
    };
    window.addEventListener('pwa-update-available', onSwUpdate);
    document.addEventListener('visibilitychange', onVisible);
    const t = window.setTimeout(() => checkForUpdate(false), 3000);
    return () => {
      window.removeEventListener('pwa-update-available', onSwUpdate);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearTimeout(t);
    };
  }, [checkForUpdate]);

  // Auto-save whenever game state changes
  useEffect(() => {
    saveGameState(state);
  }, [state]);

  // Floating feedback helper (clamped horizontally inside mobile viewport)
  const spawnFloater = useCallback((x: number, y: number, text: string, color = '#5A3B28') => {
    const id = Date.now() + Math.random();
    const clampedX = Math.max(85, Math.min(window.innerWidth - 85, x));
    const clampedY = Math.max(70, y);
    setFloaters((prev) => [...prev.slice(-8), { id, x: clampedX, y: clampedY, text, color }]);
    setTimeout(() => {
      setFloaters((prev) => prev.filter((f) => f.id !== id));
    }, 950);
  }, []);

  // Heartbeat timer for cooking progress, bubble expiry, fever countdown, and classic stamina regen
  useEffect(() => {
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNow(t);

      setState((prev) => {
        let changed = false;
        let nextBoard = prev.board;
        let nextEnergy = prev.energy;
        let nextEnergyTick = prev.lastEnergyTick;
        let nextFeverEnds = prev.feverEndsAt;

        // 1. Classic stamina regen
        if (prev.settings.staminaMode === 'classic' && prev.energy < prev.maxEnergy) {
          const elapsed = t - prev.lastEnergyTick;
          if (elapsed >= ENERGY_REGEN_MS) {
            const gain = Math.floor(elapsed / ENERGY_REGEN_MS);
            nextEnergy = Math.min(prev.maxEnergy, prev.energy + gain);
            nextEnergyTick = prev.lastEnergyTick + gain * ENERGY_REGEN_MS;
            changed = true;
          }
        } else if (prev.energy >= prev.maxEnergy) {
          nextEnergyTick = t;
        }

        // 2. Fever end check
        if (prev.feverEndsAt && t >= prev.feverEndsAt) {
          nextFeverEnds = null;
          changed = true;
        }

        // 3. Bubble expiry -> turns into coin_1! & Generator classic recharge
        for (let i = 0; i < prev.board.length; i++) {
          const cell = prev.board[i];
          if (cell.bubble && t >= cell.bubble.expiresAt) {
            if (nextBoard === prev.board) nextBoard = [...prev.board];
            nextBoard[i] = {
              ...cell,
              itemId: 'coin_1',
              bubble: null,
              animType: 'spawn',
              animKey: t + i,
            };
            changed = true;
          }
          if (cell.rechargeAt && t >= cell.rechargeAt && cell.itemId) {
            const def = ITEMS[cell.itemId];
            if (nextBoard === prev.board) nextBoard = [...prev.board];
            nextBoard[i] = {
              ...cell,
              charges: def?.maxCharges ?? 14,
              rechargeAt: null,
            };
            changed = true;
          }
          // Play bell ding once when a cooking appliance finishes
          if (cell.cooking && t >= cell.cooking.readyAt) {
            const key = `${cell.index}_${cell.cooking.startedAt}`;
            if (!prevReadyCookKeys.current.has(key)) {
              prevReadyCookKeys.current.add(key);
              sound.cookReady();
            }
          }
        }

        // Also tick classic generator recharge on Event mini-board
        let nextEventBoard = prev.xmasEvent.board;
        for (let i = 0; i < prev.xmasEvent.board.length; i++) {
          const ec = prev.xmasEvent.board[i];
          if (ec.rechargeAt && t >= ec.rechargeAt && ec.itemId) {
            const def = ITEMS[ec.itemId];
            if (nextEventBoard === prev.xmasEvent.board) nextEventBoard = [...prev.xmasEvent.board];
            nextEventBoard[i] = { ...ec, charges: def?.maxCharges ?? 16, rechargeAt: null };
            changed = true;
          }
        }

        if (!changed) return prev;
        return {
          ...prev,
          board: nextBoard,
          energy: nextEnergy,
          lastEnergyTick: nextEnergyTick,
          feverEndsAt: nextFeverEnds,
          xmasEvent:
            nextEventBoard === prev.xmasEvent.board
              ? prev.xmasEvent
              : { ...prev.xmasEvent, board: nextEventBoard },
        };
      });
    }, 250);

    return () => window.clearInterval(timer);
  }, []);

  const isFever = Boolean(state.feverEndsAt && state.feverEndsAt > now);
  const neededItemIds = useMemo(() => getAllNeededItemIds(state.orders), [state.orders]);
  const idleHintPair = useMemo(() => {
    if (now - lastInteraction < 4500) return null;
    return findMergeHintPair(state.board);
  }, [now, lastInteraction, state.board]);

  const unclaimedCodexCount = useMemo(() => {
    const claimed = new Set(state.claimedCodex);
    return state.discovered.filter((id) => !claimed.has(id)).length;
  }, [state.discovered, state.claimedCodex]);

  const upgradeableStallsCount = useMemo(() => {
    return STREET_STALLS.filter((s) => {
      const lv = state.stallLevels[s.id] ?? 0;
      const next = s.levels[lv + 1];
      return Boolean(next && state.coins >= next.cost);
    }).length;
  }, [state.stallLevels, state.coins]);

  const claimableEventCount = useMemo(() => {
    return EVENT_MILESTONES.filter(
      (m) => state.xmasEvent.points >= m.points && !state.xmasEvent.claimedMilestones.includes(m.points)
    ).length;
  }, [state.xmasEvent.points, state.xmasEvent.claimedMilestones]);

  // Helper to place a reward item onto board or fridge
  const placeBonusItem = (
    draftBoard: GameState['board'],
    draftFridge: GameState['fridge'],
    itemId: string,
    originIndex = 31
  ): boolean => {
    const emptyIdx = findNearestEmptyCell(draftBoard, originIndex);
    if (emptyIdx !== -1) {
      draftBoard[emptyIdx] = {
        ...draftBoard[emptyIdx],
        itemId,
        animType: 'spawn',
        animKey: Date.now() + Math.random(),
      };
      return true;
    }
    const fIdx = draftFridge.findIndex((x) => x === null);
    if (fIdx !== -1) {
      draftFridge[fIdx] = itemId;
      return true;
    }
    return false;
  };

  // Update play switches
  const handleUpdateSettings = useCallback(
    (patch: Partial<PlaySettings>) => {
      setState((prev) => {
        const nextSettings = { ...prev.settings, ...patch };
        let nextBoard = prev.board;
        // If user turns off generator cooldown or switches cook mode to instant, immediately clear waits!
        if (patch.generatorCooldownMode === 'none') {
          nextBoard = nextBoard.map((c) =>
            c.rechargeAt ? { ...c, rechargeAt: null, charges: ITEMS[c.itemId ?? '']?.maxCharges ?? 14 } : c
          );
        }
        const nextEventBoard =
          patch.generatorCooldownMode === 'none'
            ? prev.xmasEvent.board.map((c) =>
                c.rechargeAt ? { ...c, rechargeAt: null, charges: ITEMS[c.itemId ?? '']?.maxCharges ?? 16 } : c
              )
            : prev.xmasEvent.board;
        if (patch.cookCooldownMode === 'instant') {
          const t = Date.now();
          nextBoard = nextBoard.map((c) =>
            c.cooking ? { ...c, cooking: { ...c.cooking, readyAt: Math.min(c.cooking.readyAt, t + 100) } } : c
          );
        }
        return {
          ...prev,
          board: nextBoard,
          xmasEvent:
            nextEventBoard === prev.xmasEvent.board
              ? prev.xmasEvent
              : { ...prev.xmasEvent, board: nextEventBoard },
          settings: nextSettings,
        };
      });
      sound.pop();
    },
    []
  );

  const handleFreeRefillEnergy = useCallback(() => {
    setState((prev) => ({
      ...prev,
      energy: prev.maxEnergy,
      lastEnergyTick: Date.now(),
    }));
    sound.serveOrder();
    pushToast('🥤 喝了一瓶猪猪快乐水，体力瞬间补满！');
  }, [pushToast]);

  const handleTriggerFever = useCallback(() => {
    setState((prev) => {
      if (prev.fever < 100) return prev;
      const t = Date.now();
      // Instantly finish any currently cooking dishes!
      const nextBoard = prev.board.map((c) =>
        c.cooking ? { ...c, cooking: { ...c.cooking, readyAt: t } } : c
      );
      return {
        ...prev,
        fever: 0,
        feverEndsAt: t + FEVER_DURATION_MS,
        board: nextBoard,
      };
    });
    sound.feverStart();
    pushToast('🔥 爆炒时刻开启！30秒内厨具0秒出锅 + 金币双倍！');
  }, [pushToast]);

  // Unlock a locked board cell
  const handleUnlockCell = useCallback(
    (index: number) => {
      setState((prev) => {
        const cell = prev.board[index];
        if (!cell?.locked) return prev;
        const cost = cell.unlockCost ?? 30;
        if (prev.coins < cost) {
          sound.error();
          pushToast(`还差 ${cost - prev.coins} 金币就能解锁这格啦~`);
          return prev;
        }
        const nextBoard = [...prev.board];
        nextBoard[index] = { index, itemId: null };
        sound.coin();
        pushToast('🔓 棋盘格子已解锁，空间更宽敞啦！');
        return {
          ...prev,
          coins: prev.coins - cost,
          board: nextBoard,
        };
      });
    },
    [pushToast]
  );

  // Pop a surprise bubble
  const handlePopBubble = useCallback(
    (index: number) => {
      setState((prev) => {
        const cell = prev.board[index];
        if (!cell?.bubble || !cell.itemId) return prev;
        const cost = cell.bubble.costCoins;
        if (prev.coins < cost) {
          sound.error();
          pushToast(`戳破泡泡需要 ${cost} 金币哦~`);
          return prev;
        }
        const nextBoard = [...prev.board];
        nextBoard[index] = {
          ...cell,
          bubble: null,
          animType: 'merge',
          animKey: Date.now(),
        };
        sound.merge(4);
        pushToast(`🫧 惊喜带走【${ITEMS[cell.itemId]?.name}】！`);
        return {
          ...prev,
          coins: prev.coins - cost,
          board: nextBoard,
        };
      });
    },
    [pushToast]
  );

  // Use a consumable item (coins / energy / chest)
  const handleConsumeItem = useCallback(
    (index: number, rect?: DOMRect) => {
      const fx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
      const fy = rect ? rect.top : window.innerHeight / 2;

      setState((prev) => {
        const cell = prev.board[index];
        if (!cell?.itemId || cell.cobweb || cell.bubble) return prev;
        const def = ITEMS[cell.itemId];
        if (!def?.consumableKind) return prev;

        const nextBoard = [...prev.board];
        const nextFridge = [...prev.fridge];
        const discovered = new Set(prev.discovered);

        if (def.consumableKind === 'coins') {
          const val = def.consumableValue ?? 10;
          nextBoard[index] = { index, itemId: null };
          sound.coin();
          spawnFloater(fx, fy, `+${val} 金币`, '#C2780A');
          return { ...prev, coins: prev.coins + val, board: nextBoard };
        }

        if (def.consumableKind === 'energy') {
          const val = def.consumableValue ?? 35;
          nextBoard[index] = { index, itemId: null };
          sound.serveOrder();
          if (prev.settings.staminaMode === 'infinite') {
            const bonusCoins = Math.round(val * 0.55);
            spawnFloater(fx, fy, `+${bonusCoins} 金币`, '#2E9E63');
            return { ...prev, coins: prev.coins + bonusCoins, board: nextBoard };
          }
          spawnFloater(fx, fy, `+${val} ⚡`, '#2585D6');
          return {
            ...prev,
            energy: Math.min(prev.maxEnergy + 50, prev.energy + val),
            board: nextBoard,
          };
        }

        if (def.consumableKind === 'chest') {
          const lv = def.consumableValue ?? 1;
          nextBoard[index] = { index, itemId: null };
          const loot: string[] =
            lv === 1
              ? ['coin_1', 'boba_3', 'energy_1']
              : lv === 2
              ? ['coin_2', 'gen_boba_1', 'app_oven_1', 'meat_3']
              : ['coin_3', 'gen_meat_1', 'gen_boba_1', 'app_oven_1', 'dish_berry_tart'];
          let placedCount = 0;
          for (const itemId of loot) {
            if (placeBonusItem(nextBoard, nextFridge, itemId, index)) {
              discovered.add(itemId);
              placedCount++;
            }
          }
          const bonusGems = lv * 5;
          sound.upgradeStall();
          spawnFloater(fx, fy, `🎁 +${placedCount}件好礼 +${bonusGems}💎`, '#C94B8B');
          pushToast(`打开【${def.name}】，收获 ${placedCount} 件道具和 ${bonusGems} 钻石！`);
          return {
            ...prev,
            gems: prev.gems + bonusGems,
            board: nextBoard,
            fridge: nextFridge,
            discovered: Array.from(discovered),
          };
        }

        return prev;
      });
    },
    [pushToast, spawnFloater]
  );

  // Instant finish cooking from info bar
  const handleInstantFinishCook = useCallback((index: number) => {
    setState((prev) => {
      const cell = prev.board[index];
      if (!cell?.cooking) return prev;
      const nextBoard = [...prev.board];
      nextBoard[index] = {
        ...cell,
        cooking: { ...cell.cooking, readyAt: Date.now() },
      };
      sound.cookReady();
      return { ...prev, board: nextBoard };
    });
  }, []);

  // Sell selected normal item
  const handleSellCell = useCallback(
    (index: number) => {
      setState((prev) => {
        const cell = prev.board[index];
        if (!cell?.itemId || cell.locked || cell.cobweb || cell.bubble || cell.cooking) return prev;
        const def = ITEMS[cell.itemId];
        if (!def) return prev;
        // Protect last generator/appliance of its chain so user can never softlock!
        if (def.category === 'generator' || def.category === 'appliance') {
          const sameChainCount =
            prev.board.filter((c) => c.itemId && ITEMS[c.itemId]?.chainId === def.chainId).length +
            prev.fridge.filter((id) => id && ITEMS[id]?.chainId === def.chainId).length;
          if (sameChainCount <= 1) {
            sound.error();
            pushToast('这是最后一个同款厨具/生成器，帮你保护留下来啦~');
            return prev;
          }
        }
        const nextBoard = [...prev.board];
        nextBoard[index] = { index, itemId: null };
        sound.coin();
        pushToast(`出售【${def.name}】获得 +${def.sellCoins} 金币`);
        return {
          ...prev,
          coins: prev.coins + def.sellCoins,
          board: nextBoard,
        };
      });
      setSelectedIndex(null);
    },
    [pushToast]
  );

  // Tap on a board cell
  const handleTapCell = useCallback(
    (index: number, rect: DOMRect) => {
      setLastInteraction(Date.now());
      setHighlightedItemId(null);

      const cell = state.board[index];
      if (!cell) return;

      // Locked cell: tap once selects, second tap unlocks!
      if (cell.locked) {
        if (selectedIndex === index) {
          handleUnlockCell(index);
        } else {
          setSelectedIndex(index);
          sound.select();
        }
        return;
      }

      // Bubble cell: select (pop from info bar or double tap)
      if (cell.bubble) {
        if (selectedIndex === index) {
          handlePopBubble(index);
        } else {
          setSelectedIndex(index);
          sound.select();
        }
        return;
      }

      // Ready cooked dish inside appliance -> pop finished dish out!
      if (cell.cooking) {
        const ready = Date.now() >= cell.cooking.readyAt;
        if (ready) {
          setState((prev) => {
            const c = prev.board[index];
            if (!c?.cooking) return prev;
            const outId = c.cooking.outputId;
            const emptyIdx = findNearestEmptyCell(prev.board, index);
            if (emptyIdx === -1) {
              sound.error();
              pushToast('棋盘满啦！先把不需要的食材放进冰箱或合一下吧~');
              return prev;
            }
            const nextBoard = [...prev.board];
            nextBoard[index] = { ...c, cooking: null };
            nextBoard[emptyIdx] = {
              ...nextBoard[emptyIdx],
              itemId: outId,
              animType: 'merge',
              animKey: Date.now(),
            };
            const discovered = prev.discovered.includes(outId)
              ? prev.discovered
              : [...prev.discovered, outId];
            sound.serveOrder();
            spawnFloater(
              rect.left + rect.width / 2,
              rect.top,
              `✨ ${ITEMS[outId]?.name}出锅!`,
              '#D95B38'
            );
            return { ...prev, board: nextBoard, discovered };
          });
          setSelectedIndex(index);
          return;
        }
        setSelectedIndex(index);
        sound.select();
        return;
      }

      if (!cell.itemId) {
        setSelectedIndex(null);
        return;
      }

      const def = ITEMS[cell.itemId];
      if (!def) return;

      // Generator -> tap to spawn!
      if (def.category === 'generator' && !cell.cobweb && def.spawns) {
        setSelectedIndex(index);
        setState((prev) => {
          const cur = prev.board[index];
          if (!cur?.itemId) return prev;
          const gDef = ITEMS[cur.itemId];
          if (!gDef?.spawns) return prev;

          // Classic stamina check
          if (prev.settings.staminaMode === 'classic' && prev.energy <= 0) {
            sound.error();
            pushToast('体力空啦！点击顶部【+满】免费补满，或打开【开关】切无限模式~');
            return prev;
          }

          // Classic generator cooldown check
          const t = Date.now();
          if (prev.settings.generatorCooldownMode === 'classic') {
            if (cur.rechargeAt && cur.rechargeAt > t) {
              sound.error();
              pushToast('生成器休息中，可在【开关】里关闭过热冷却哦~');
              return prev;
            }
          }

          const emptyIdx = findNearestEmptyCell(prev.board, index);
          if (emptyIdx === -1) {
            sound.error();
            pushToast('棋盘满啦！合并一下或拖几个食材进下方【冰箱】吧~');
            return prev;
          }

          const spawned = pickWeighted(gDef.spawns).itemId;
          const nextBoard = [...prev.board];

          // Update charges if classic generator CD is on
          let nextCharges = cur.charges ?? gDef.maxCharges ?? 14;
          let nextRechargeAt = cur.rechargeAt ?? null;
          if (prev.settings.generatorCooldownMode === 'classic') {
            nextCharges = Math.max(0, nextCharges - 1);
            if (nextCharges <= 0) {
              nextRechargeAt = t + (gDef.rechargeSec ?? 10) * 1000;
            }
          }

          nextBoard[index] = {
            ...cur,
            charges: nextCharges,
            rechargeAt: nextRechargeAt,
          };
          nextBoard[emptyIdx] = {
            ...nextBoard[emptyIdx],
            itemId: spawned,
            animType: 'spawn',
            animKey: t + Math.random(),
          };

          const discovered = prev.discovered.includes(spawned)
            ? prev.discovered
            : [...prev.discovered, spawned];

          sound.pop();
          return {
            ...prev,
            energy:
              prev.settings.staminaMode === 'classic'
                ? Math.max(0, prev.energy - 1)
                : prev.energy,
            board: nextBoard,
            discovered,
          };
        });
        return;
      }

      // Special consumable (coins / chest / energy): tap once to select, second tap to use!
      if (def.consumableKind && !cell.cobweb) {
        if (selectedIndex === index) {
          handleConsumeItem(index, rect);
          setSelectedIndex(null);
        } else {
          setSelectedIndex(index);
          sound.select();
        }
        return;
      }

      setSelectedIndex(index);
      sound.select();
    },
    [state.board, selectedIndex, handleUnlockCell, handlePopBubble, handleConsumeItem, pushToast, spawnFloater]
  );

  // Drag & Drop Board -> Board
  const handleDropBoardToBoard = useCallback(
    (fromIndex: number, toIndex: number, rect: DOMRect) => {
      setLastInteraction(Date.now());
      setHighlightedItemId(null);

      const fx = rect.left + rect.width / 2;
      const fy = rect.top + 8;

      setState((prev) => {
        const src = prev.board[fromIndex];
        const dst = prev.board[toIndex];
        if (!src?.itemId || src.locked || src.cobweb || src.bubble || src.cooking) return prev;
        if (!dst || dst.locked || dst.bubble) return prev;

        const srcDef = ITEMS[src.itemId];
        if (!srcDef) return prev;

        const nextBoard = [...prev.board];
        const t = Date.now();
        const feverActive = Boolean(prev.feverEndsAt && prev.feverEndsAt > t);

        // Case 1: Empty target -> Move
        if (!dst.itemId) {
          nextBoard[toIndex] = { ...src, index: toIndex, animType: null };
          nextBoard[fromIndex] = { index: fromIndex, itemId: null };
          sound.select();
          return { ...prev, board: nextBoard };
        }

        // Case 2: Identical non-max item -> MERGE-2! (also breaks cobweb on dst!)
        if (dst.itemId === src.itemId && srcDef.nextId && !dst.cooking) {
          const newId = srcDef.nextId;
          const newDef = ITEMS[newId];
          nextBoard[fromIndex] = { index: fromIndex, itemId: null };
          nextBoard[toIndex] = {
            index: toIndex,
            itemId: newId,
            cobweb: false,
            charges: newDef?.maxCharges,
            animType: 'merge',
            animKey: t,
          };

          const discovered = prev.discovered.includes(newId)
            ? prev.discovered
            : [...prev.discovered, newId];

          // Chance to float a Surprise Bubble on Lv.4+ merges
          if (newDef && newDef.level >= 4 && newDef.category !== 'special' && Math.random() < 0.2) {
            const bubbleCell = findNearestEmptyCell(nextBoard, toIndex);
            if (bubbleCell !== -1) {
              nextBoard[bubbleCell] = {
                ...nextBoard[bubbleCell],
                itemId: newId,
                bubble: {
                  expiresAt: t + 45_000,
                  costCoins: Math.max(8, Math.round(newDef.sellCoins * 0.45)),
                },
                animType: 'spawn',
                animKey: t + 1,
              };
            }
          }

          sound.merge(newDef?.level ?? 2);
          spawnFloater(
            fx,
            fy,
            dst.cobweb ? `✨ 破网合成 ${newDef?.name}!` : `✨ ${newDef?.name}`,
            '#2E9E63'
          );

          return {
            ...prev,
            board: nextBoard,
            discovered,
            totalMerges: prev.totalMerges + 1,
          };
        }

        // Case 3: Drag compatible food into idle Kitchen Appliance -> START COOKING!
        const dstDef = ITEMS[dst.itemId];
        if (
          dstDef?.category === 'appliance' &&
          dstDef.applianceType &&
          !dst.cobweb &&
          !dst.cooking
        ) {
          const recipe = findCookRecipe(dstDef.applianceType, src.itemId);
          if (recipe) {
            const durationMs = getCookDurationMs(dst.itemId, src.itemId, prev.settings, feverActive);
            nextBoard[fromIndex] = { index: fromIndex, itemId: null };
            nextBoard[toIndex] = {
              ...dst,
              cooking: {
                inputId: src.itemId,
                outputId: recipe.outputId,
                startedAt: t,
                durationMs,
                readyAt: t + durationMs,
              },
            };
            sound.cookStart();
            spawnFloater(
              fx,
              fy,
              durationMs <= 600 ? `🔥 瞬间出锅!` : `🔥 烹饪中 (${Math.ceil(durationMs / 1000)}s)`,
              '#E55B2B'
            );
            return { ...prev, board: nextBoard };
          }
        }

        // Case 4: Non-matching unlocked, non-cobweb, non-cooking target -> Smart Swap!
        if (!dst.cobweb && !dst.cooking) {
          nextBoard[toIndex] = { ...src, index: toIndex, animType: null };
          nextBoard[fromIndex] = { ...dst, index: fromIndex, animType: null };
          sound.select();
          return { ...prev, board: nextBoard };
        }

        sound.error();
        return prev;
      });
      setSelectedIndex(toIndex);
    },
    [spawnFloater]
  );

  // Drag Board -> Fridge
  const handleDropBoardToFridge = useCallback(
    (fromIndex: number) => {
      setState((prev) => {
        const src = prev.board[fromIndex];
        if (!src?.itemId || src.locked || src.cobweb || src.bubble || src.cooking) return prev;
        const emptySlot = prev.fridge.findIndex((x) => x === null);
        if (emptySlot === -1) {
          sound.error();
          pushToast('冰箱满啦！点右侧【+扩格】用金币扩充空间吧~');
          return prev;
        }
        const nextBoard = [...prev.board];
        const nextFridge = [...prev.fridge];
        nextFridge[emptySlot] = src.itemId;
        nextBoard[fromIndex] = { index: fromIndex, itemId: null };
        sound.pop();
        return { ...prev, board: nextBoard, fridge: nextFridge };
      });
      setSelectedIndex(null);
    },
    [pushToast]
  );

  // Tap Fridge item -> Pop back onto board
  const handleTakeFromFridge = useCallback(
    (slotIndex: number) => {
      setState((prev) => {
        const itemId = prev.fridge[slotIndex];
        if (!itemId) return prev;
        const emptyCell = findNearestEmptyCell(prev.board, 31);
        if (emptyCell === -1) {
          sound.error();
          pushToast('棋盘满啦，先合成腾出一个空位吧~');
          return prev;
        }
        const nextBoard = [...prev.board];
        const nextFridge = [...prev.fridge];
        nextFridge[slotIndex] = null;
        nextBoard[emptyCell] = {
          ...nextBoard[emptyCell],
          itemId,
          charges: ITEMS[itemId]?.maxCharges,
          animType: 'spawn',
          animKey: Date.now(),
        };
        sound.pop();
        return { ...prev, board: nextBoard, fridge: nextFridge };
      });
    },
    [pushToast]
  );

  // Expand Fridge
  const handleExpandFridge = useCallback(() => {
    setState((prev) => {
      if (prev.fridgeCapacity >= 12) {
        pushToast('冰箱已经扩充到最大容量啦！');
        return prev;
      }
      const cost = 35 + (prev.fridgeCapacity - 6) * 25;
      if (prev.coins < cost) {
        sound.error();
        pushToast(`扩充冰箱格子需要 ${cost} 金币哦~`);
        return prev;
      }
      sound.coin();
      pushToast('🧊 冰箱新增 1 个冷藏格！');
      return {
        ...prev,
        coins: prev.coins - cost,
        fridgeCapacity: prev.fridgeCapacity + 1,
        fridge: [...prev.fridge, null],
      };
    });
  }, [pushToast]);

  // Serve Customer Order!
  const handleServeOrder = useCallback(
    (orderId: string) => {
      setLastInteraction(Date.now());
      setState((prev) => {
        const orderIdx = prev.orders.findIndex((o) => o.id === orderId);
        if (orderIdx === -1) return prev;
        const order = prev.orders[orderIdx];
        if (!canFulfillOrder(prev.board, order)) {
          sound.error();
          return prev;
        }

        const nextBoard = [...prev.board];
        const nextFridge = [...prev.fridge];
        const discovered = new Set(prev.discovered);

        // Consume required items from board
        for (const req of order.requirements) {
          let remaining = req.count;
          for (let i = 0; i < nextBoard.length && remaining > 0; i++) {
            const c = nextBoard[i];
            if (c.itemId === req.itemId && !c.locked && !c.cobweb && !c.bubble && !c.cooking) {
              nextBoard[i] = { index: i, itemId: null };
              remaining--;
            }
          }
        }

        const t = Date.now();
        const feverActive = Boolean(prev.feverEndsAt && prev.feverEndsAt > t);
        const earnedCoins = feverActive ? order.rewardCoins * 2 : order.rewardCoins;
        const nextFever = feverActive
          ? prev.fever
          : Math.min(100, prev.fever + order.rewardFever);

        // Drop bonus chest / card pack
        if (order.bonusChest || feverActive) {
          if (placeBonusItem(nextBoard, nextFridge, 'chest_1', 31)) {
            discovered.add('chest_1');
          }
        }
        const extraPacks = order.bonusCardPack ? 1 : 0;

        // Day progression
        let nextDay = prev.day;
        let nextDayCompleted = prev.dayOrdersCompleted + 1;
        let nextDayTarget = prev.dayOrdersTarget;
        let dayBonusCoins = 0;
        if (nextDayCompleted >= nextDayTarget) {
          nextDay += 1;
          nextDayCompleted = 0;
          nextDayTarget = getDayOrdersTarget(nextDay);
          dayBonusCoins = 40 + nextDay * 10;
          placeBonusItem(nextBoard, nextFridge, 'chest_2', 31);
          discovered.add('chest_2');
          pushToast(`🎉 迈入第 ${nextDay} 天！额外赠送 +${dayBonusCoins} 金币 & 豪华丝带宝箱！`);
        }

        // Replace served order with fresh one
        const nextOrders = [...prev.orders];
        const tempState = {
          day: nextDay,
          board: nextBoard,
          fridge: nextFridge,
          orders: nextOrders.filter((o) => o.id !== orderId),
        };
        nextOrders[orderIdx] = generateOrder(tempState);

        const nextServes = {
          ...prev.customerServes,
          [order.customerId]: (prev.customerServes[order.customerId] ?? 0) + 1,
        };

        sound.serveOrder();
        spawnFloater(window.innerWidth / 2, 130, `+${earnedCoins} 金币 上菜成功!`, '#2B935E');

        return {
          ...prev,
          day: nextDay,
          dayOrdersCompleted: nextDayCompleted,
          dayOrdersTarget: nextDayTarget,
          coins: prev.coins + earnedCoins + dayBonusCoins,
          fever: nextFever,
          board: nextBoard,
          fridge: nextFridge,
          orders: nextOrders,
          discovered: Array.from(discovered),
          customerServes: nextServes,
          unopenedCardPacks: prev.unopenedCardPacks + extraPacks,
          totalOrdersServed: prev.totalOrdersServed + 1,
        };
      });
    },
    [pushToast, spawnFloater]
  );

  // Free Order Refresh
  const handleRefreshOrder = useCallback(
    (orderId: string) => {
      setState((prev) => {
        const idx = prev.orders.findIndex((o) => o.id === orderId);
        if (idx === -1) return prev;
        const others = prev.orders.filter((o) => o.id !== orderId);
        const replacement = generateOrder({
          day: prev.day,
          board: prev.board,
          fridge: prev.fridge,
          orders: others,
        });
        const nextOrders = [...prev.orders];
        nextOrders[idx] = replacement;
        sound.pop();
        return { ...prev, orders: nextOrders };
      });
    },
    []
  );

  // Upgrade Street Stall
  const handleUpgradeStall = useCallback(
    (stallId: string) => {
      setState((prev) => {
        const def = STREET_STALLS.find((s) => s.id === stallId);
        if (!def) return prev;
        const curLv = prev.stallLevels[stallId] ?? 0;
        const nextInfo = def.levels[curLv + 1];
        if (!nextInfo) return prev;
        if (prev.coins < nextInfo.cost) {
          sound.error();
          return prev;
        }
        const nextBoard = [...prev.board];
        const nextFridge = [...prev.fridge];
        const discovered = new Set(prev.discovered);
        if (nextInfo.rewardItemId) {
          placeBonusItem(nextBoard, nextFridge, nextInfo.rewardItemId, 31);
          discovered.add(nextInfo.rewardItemId);
        }
        sound.upgradeStall();
        pushToast(
          `🏮 【${def.name}】升级为「${nextInfo.name}」！${
            nextInfo.rewardItemId ? `已赠送【${ITEMS[nextInfo.rewardItemId]?.name}】到厨房！` : ''
          }`
        );
        return {
          ...prev,
          coins: prev.coins - nextInfo.cost,
          board: nextBoard,
          fridge: nextFridge,
          discovered: Array.from(discovered),
          stallLevels: {
            ...prev.stallLevels,
            [stallId]: curLv + 1,
          },
        };
      });
    },
    [pushToast]
  );

  const handlePetStreetPig = useCallback(
    (name: string) => {
      setState((prev) => ({ ...prev, coins: prev.coins + 3 }));
      sound.coin();
      pushToast(`🐷 摸了摸${name}的圆肚子，开心地塞给你 +3 金币！`);
    },
    [pushToast]
  );

  const handleSelectStreet = useCallback((streetId: StreetId) => {
    setState((prev) => ({ ...prev, activeStreetId: streetId }));
    sound.select();
  }, []);

  const handleToggleSnowEffect = useCallback(() => {
    setState((prev) => {
      const nextSnow = !prev.snowEffectOnStreet;
      sound.serveOrder();
      pushToast(
        nextSnow
          ? '❄️ 圣诞肥猪姜饼屋施展魔法，美食街飘起漫天雪花！（+10 金币）'
          : '☀️ 圣诞姜饼屋收起雪花，阳光洒满美食街~'
      );
      return {
        ...prev,
        coins: nextSnow ? prev.coins + 10 : prev.coins,
        snowEffectOnStreet: nextSnow,
      };
    });
  }, [pushToast]);

  // ============== 🎄 Christmas Mini-Event Handlers ==============
  const handleUnlockEventCell = useCallback(
    (index: number) => {
      setState((prev) => {
        const cell = prev.xmasEvent.board[index];
        if (!cell?.locked) return prev;
        const cost = cell.unlockCost ?? 20;
        if (prev.coins < cost) {
          sound.error();
          pushToast(`解锁雪花格需要 ${cost} 金币哦~`);
          return prev;
        }
        const nextEvBoard = [...prev.xmasEvent.board];
        nextEvBoard[index] = { index, itemId: null };
        sound.coin();
        pushToast('❄️ 活动冰封格已解锁！');
        return {
          ...prev,
          coins: prev.coins - cost,
          xmasEvent: { ...prev.xmasEvent, board: nextEvBoard },
        };
      });
    },
    [pushToast]
  );

  const handleTapEventCell = useCallback(
    (index: number, _rect: DOMRect) => {
      setState((prev) => {
        const cell = prev.xmasEvent.board[index];
        if (!cell || cell.locked || cell.cobweb || !cell.itemId) return prev;
        const def = ITEMS[cell.itemId];
        if (!def?.spawns) return prev;

        if (prev.settings.staminaMode === 'classic' && prev.energy <= 0) {
          sound.error();
          pushToast('体力空啦！点顶部【+满】免费补满或打开【开关】切无限模式~');
          return prev;
        }
        const t = Date.now();
        if (prev.settings.generatorCooldownMode === 'classic' && cell.rechargeAt && cell.rechargeAt > t) {
          sound.error();
          pushToast('圣诞礼袋休息中，可在【开关】里关闭生成器冷却~');
          return prev;
        }

        const emptyIdx = findNearestEmptyEventCell(prev.xmasEvent.board, index);
        if (emptyIdx === -1) {
          sound.error();
          pushToast('圣诞小棋盘满啦，先把相同的姜饼或肉桂合一下吧~');
          return prev;
        }

        const spawned = pickWeighted(def.spawns).itemId;
        const nextEvBoard = [...prev.xmasEvent.board];
        let nextCharges = cell.charges ?? def.maxCharges ?? 16;
        let nextRechargeAt = cell.rechargeAt ?? null;
        if (prev.settings.generatorCooldownMode === 'classic') {
          nextCharges = Math.max(0, nextCharges - 1);
          if (nextCharges <= 0) nextRechargeAt = t + (def.rechargeSec ?? 8) * 1000;
        }
        nextEvBoard[index] = { ...cell, charges: nextCharges, rechargeAt: nextRechargeAt };
        nextEvBoard[emptyIdx] = {
          index: emptyIdx,
          itemId: spawned,
          animType: 'spawn',
          animKey: t + Math.random(),
        };
        const discovered = prev.discovered.includes(spawned)
          ? prev.discovered
          : [...prev.discovered, spawned];

        sound.pop();
        return {
          ...prev,
          energy: prev.settings.staminaMode === 'classic' ? Math.max(0, prev.energy - 1) : prev.energy,
          discovered,
          xmasEvent: { ...prev.xmasEvent, board: nextEvBoard },
        };
      });
    },
    [pushToast]
  );

  const handleDropEventBoard = useCallback(
    (fromIndex: number, toIndex: number, rect: DOMRect) => {
      const fx = rect.left + rect.width / 2;
      const fy = rect.top + 8;

      setState((prev) => {
        const src = prev.xmasEvent.board[fromIndex];
        const dst = prev.xmasEvent.board[toIndex];
        if (!src?.itemId || src.locked || src.cobweb) return prev;
        if (!dst || dst.locked) return prev;
        const srcDef = ITEMS[src.itemId];
        if (!srcDef) return prev;

        const nextEvBoard = [...prev.xmasEvent.board];
        const t = Date.now();

        // Empty -> Move
        if (!dst.itemId) {
          nextEvBoard[toIndex] = { ...src, index: toIndex, animType: null };
          nextEvBoard[fromIndex] = { index: fromIndex, itemId: null };
          sound.select();
          return { ...prev, xmasEvent: { ...prev.xmasEvent, board: nextEvBoard } };
        }

        // Identical non-max -> Merge-2 (also breaks frosty cobwebs!)
        if (dst.itemId === src.itemId && srcDef.nextId) {
          const newId = srcDef.nextId;
          const newDef = ITEMS[newId];
          nextEvBoard[fromIndex] = { index: fromIndex, itemId: null };
          nextEvBoard[toIndex] = {
            index: toIndex,
            itemId: newId,
            cobweb: false,
            charges: newDef?.maxCharges,
            animType: 'merge',
            animKey: t,
          };
          const discovered = prev.discovered.includes(newId)
            ? prev.discovered
            : [...prev.discovered, newId];

          sound.merge(newDef?.level ?? 2);
          spawnFloater(
            fx,
            fy,
            dst.cobweb ? `❄️ 破冰合成 ${newDef?.name}!` : `🎄 ${newDef?.name}`,
            '#C9434B'
          );

          return {
            ...prev,
            discovered,
            xmasEvent: {
              ...prev.xmasEvent,
              board: nextEvBoard,
              totalEventMerges: prev.xmasEvent.totalEventMerges + 1,
            },
          };
        }

        // Non-cobweb swap
        if (!dst.cobweb) {
          nextEvBoard[toIndex] = { ...src, index: toIndex, animType: null };
          nextEvBoard[fromIndex] = { ...dst, index: fromIndex, animType: null };
          sound.select();
          return { ...prev, xmasEvent: { ...prev.xmasEvent, board: nextEvBoard } };
        }

        sound.error();
        return prev;
      });
    },
    [spawnFloater]
  );

  const handleServeEventOrder = useCallback(
    (orderId: string) => {
      setState((prev) => {
        const idx = prev.xmasEvent.orders.findIndex((o) => o.id === orderId);
        if (idx === -1) return prev;
        const order = prev.xmasEvent.orders[idx];
        if (!canFulfillEventOrder(prev.xmasEvent.board, order)) {
          sound.error();
          return prev;
        }
        const nextEvBoard = [...prev.xmasEvent.board];
        for (const req of order.requirements) {
          let rem = req.count;
          for (let i = 0; i < nextEvBoard.length && rem > 0; i++) {
            const c = nextEvBoard[i];
            if (c.itemId === req.itemId && !c.locked && !c.cobweb) {
              nextEvBoard[i] = { index: i, itemId: null };
              rem--;
            }
          }
        }
        const nextPoints = prev.xmasEvent.points + order.rewardPoints;
        const nextEventBase = {
          ...prev.xmasEvent,
          board: nextEvBoard,
          points: nextPoints,
          orders: prev.xmasEvent.orders.filter((o) => o.id !== orderId),
          totalEventOrders: prev.xmasEvent.totalEventOrders + 1,
        };
        const replacement = generateEventOrder(nextEventBase);
        const nextOrders = [...prev.xmasEvent.orders];
        nextOrders[idx] = replacement;

        sound.serveOrder();
        spawnFloater(window.innerWidth / 2, 130, `❄+${order.rewardPoints}  +${order.rewardCoins}金币!`, '#C9434B');

        return {
          ...prev,
          coins: prev.coins + order.rewardCoins,
          xmasEvent: {
            ...nextEventBase,
            orders: nextOrders,
          },
        };
      });
    },
    [spawnFloater]
  );

  const handleRefreshEventOrder = useCallback((orderId: string) => {
    setState((prev) => {
      const idx = prev.xmasEvent.orders.findIndex((o) => o.id === orderId);
      if (idx === -1) return prev;
      const others = prev.xmasEvent.orders.filter((o) => o.id !== orderId);
      const rep = generateEventOrder({ ...prev.xmasEvent, orders: others });
      const nextOrders = [...prev.xmasEvent.orders];
      nextOrders[idx] = rep;
      sound.pop();
      return { ...prev, xmasEvent: { ...prev.xmasEvent, orders: nextOrders } };
    });
  }, []);

  const handleClaimEventMilestone = useCallback(
    (points: number) => {
      setState((prev) => {
        const ms = EVENT_MILESTONES.find((m) => m.points === points);
        if (!ms) return prev;
        if (prev.xmasEvent.points < ms.points || prev.xmasEvent.claimedMilestones.includes(ms.points)) {
          return prev;
        }
        const nextBoard = [...prev.board];
        const nextFridge = [...prev.fridge];
        const discovered = new Set(prev.discovered);
        if (ms.rewardItemId) {
          placeBonusItem(nextBoard, nextFridge, ms.rewardItemId, 31);
          discovered.add(ms.rewardItemId);
        }
        const nextDecorations =
          ms.unlockDecorationId && !prev.unlockedDecorations.includes(ms.unlockDecorationId)
            ? [...prev.unlockedDecorations, ms.unlockDecorationId]
            : prev.unlockedDecorations;

        sound.upgradeStall();
        pushToast(`🎁 已领取【${ms.title}】：${ms.desc}`);

        return {
          ...prev,
          coins: prev.coins + (ms.rewardCoins ?? 0),
          gems: prev.gems + (ms.rewardGems ?? 0),
          unopenedCardPacks: prev.unopenedCardPacks + (ms.rewardCardPacks ?? 0),
          board: nextBoard,
          fridge: nextFridge,
          discovered: Array.from(discovered),
          unlockedDecorations: nextDecorations,
          snowEffectOnStreet: ms.unlockDecorationId ? true : prev.snowEffectOnStreet,
          xmasEvent: {
            ...prev.xmasEvent,
            claimedMilestones: [...prev.xmasEvent.claimedMilestones, ms.points],
          },
        };
      });
    },
    [pushToast]
  );

  const handleClaimCodexReward = useCallback((itemId: string) => {
    setState((prev) => {
      if (prev.claimedCodex.includes(itemId)) return prev;
      sound.coin();
      return {
        ...prev,
        gems: prev.gems + 5,
        claimedCodex: [...prev.claimedCodex, itemId],
      };
    });
  }, []);

  const handleOpenCardPack = useCallback((): string | null => {
    let drawnId: string | null = null;
    setState((prev) => {
      if (prev.unopenedCardPacks <= 0) return prev;
      drawnId = drawRandomPostcard(prev.postcards);
      sound.upgradeStall();
      return {
        ...prev,
        unopenedCardPacks: prev.unopenedCardPacks - 1,
        postcards: {
          ...prev.postcards,
          [drawnId]: (prev.postcards[drawnId] ?? 0) + 1,
        },
      };
    });
    return drawnId;
  }, []);

  // Selected Cell Info Bar Data
  const selectedCell = selectedIndex !== null ? state.board[selectedIndex] : null;
  const selectedDef = selectedCell?.itemId ? ITEMS[selectedCell.itemId] : null;
  const selectedRecipes = selectedCell?.itemId ? getRecipesForInput(selectedCell.itemId) : [];

  const nextFridgeCost = 35 + (state.fridgeCapacity - 6) * 25;

  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-b from-[#EAD2B0] to-[#D9B88C]">
      {/* Mobile Portrait Shell (9:16 max-w-430px centered on desktop, full screen on phone) */}
      <div
        style={{
          paddingTop: 'env(safe-area-inset-top)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
        className="relative w-full max-w-[430px] h-full sm:h-[96vh] sm:max-h-[860px] sm:rounded-[32px] sm:border-[3px] sm:border-[#5A3B28] sm:shadow-[0_18px_45px_rgba(90,59,40,0.32)] flex flex-col overflow-hidden bg-[#FFF6E5]"
      >
        {/* Top HUD */}
        <TopHud
          state={state}
          now={now}
          onOpenSwitches={() => setShowSwitches(true)}
          onToggleSound={() =>
            handleUpdateSettings({ soundEnabled: !state.settings.soundEnabled })
          }
          onFreeRefillEnergy={handleFreeRefillEnergy}
          onTriggerFever={handleTriggerFever}
        />

        {/* Gentle PWA New-Version Update Banner */}
        {updateInfo && !updateDismissed && (
          <div className="px-2.5 py-1.5 bg-gradient-to-r from-[#50C88B] to-[#34B072] border-b-2 border-[#5A3B28] text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <RefreshCw className="w-3.5 h-3.5 shrink-0 animate-spin" style={{ animationDuration: '3s' }} />
              <span className="text-[11px] font-black truncate">
                发现新版本{updateInfo.version ? ` v${updateInfo.version}` : ''}！{updateInfo.note ?? '点右侧一键更新'}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={applyAppUpdate}
                className="px-2.5 py-0.5 rounded-full bg-[#FFF9EE] text-[#227A4D] border-[1.5px] border-[#5A3B28] text-[10px] font-black shadow-[0_1.5px_0_#5A3B28] active:translate-y-0.5"
              >
                立即更新
              </button>
              <button
                onClick={() => setUpdateDismissed(true)}
                className="px-1.5 py-0.5 text-[10px] font-black text-white/85"
                aria-label="稍后再说"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Main Content: Kitchen Board OR Food Street View */}
        {activeTab === 'kitchen' ? (
          <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Fat Pig Customer Orders */}
            <OrderBar
              orders={state.orders}
              board={state.board}
              isFever={isFever}
              onServeOrder={handleServeOrder}
              onRefreshOrder={handleRefreshOrder}
              onHighlightNeeded={(id) => {
                setHighlightedItemId(id);
                setTimeout(() => setHighlightedItemId(null), 2600);
              }}
            />

            {/* 7x9 Merge & Cooking Board */}
            <MergeBoard
              board={state.board}
              selectedIndex={selectedIndex}
              neededItemIds={neededItemIds}
              highlightedItemId={highlightedItemId}
              hintPair={idleHintPair}
              settings={state.settings}
              isFever={isFever}
              now={now}
              fridgeRef={fridgeRef}
              onSelectCell={setSelectedIndex}
              onTapCell={handleTapCell}
              onDropBoardToBoard={handleDropBoardToBoard}
              onDropBoardToFridge={handleDropBoardToFridge}
              onDragActiveChange={setIsDraggingBoard}
            />

            {/* Compact Info Strip */}
            <div className="px-2.5 py-1 bg-[#F9E7C7] border-t-2 border-[#D7B687] shrink-0 min-h-[46px] flex items-center justify-between gap-2">
              {selectedCell?.locked ? (
                <>
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#E4CFAF] border border-[#5A3B28] flex items-center justify-center shrink-0">
                      <Unlock className="w-4 h-4 text-[#7A512E]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[#5A3B28]">加锁棋盘格</div>
                      <div className="text-[10px] font-bold text-[#8E6542] truncate">
                        解锁后可用于摆放更多厨具与食材
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => handleUnlockCell(selectedCell.index)}
                    className="cozy-btn bg-[#45C486] text-white text-[11px] font-black px-3 py-1 rounded-xl shrink-0 inline-flex items-center gap-1"
                  >
                    <img src="./assets/icons/special_coins.png" alt="" className="w-3.5 h-3.5 object-contain" />
                    {selectedCell.unlockCost ?? 30} 解锁
                  </button>
                </>
              ) : selectedCell?.bubble && selectedDef ? (
                <>
                  <div className="flex items-center gap-2 min-w-0">
                    <img src={selectedDef.icon} alt={selectedDef.name} className="w-8 h-8 object-contain" />
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[#2673B3]">
                        🫧 惊喜泡泡 · {selectedDef.name}
                      </div>
                      <div className="text-[10px] font-bold text-[#6E563B] truncate">
                        花极少金币直接带走，或等倒计时变金币
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => handlePopBubble(selectedCell.index)}
                    className="cozy-btn bg-[#3B9EE8] text-white text-[11px] font-black px-2.5 py-1 rounded-xl shrink-0 inline-flex items-center gap-1"
                  >
                    <img src="./assets/icons/special_coins.png" alt="" className="w-3.5 h-3.5 object-contain" />
                    {selectedCell.bubble.costCoins} 带走
                  </button>
                </>
              ) : selectedCell?.cooking && selectedDef ? (
                <>
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={ITEMS[selectedCell.cooking.outputId]?.icon}
                      alt="烹饪中"
                      className="w-8 h-8 object-contain"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[#C44D23]">
                        🔥 {selectedDef.name}正在烹饪【{ITEMS[selectedCell.cooking.outputId]?.name}】
                      </div>
                      <div className="text-[10px] font-bold text-[#8B603C] truncate">
                        {now >= selectedCell.cooking.readyAt
                          ? '已经熟啦！点击锅具立刻出锅~'
                          : `还剩 ${Math.max(0, Math.ceil((selectedCell.cooking.readyAt - now) / 1000))} 秒出锅`}
                      </div>
                    </div>
                  </div>
                  {now < selectedCell.cooking.readyAt && (
                    <button
                      onClick={() => handleInstantFinishCook(selectedCell.index)}
                      className="cozy-btn bg-[#FFB84C] text-[#5A3B28] text-[10px] font-black px-2.5 py-1 rounded-xl shrink-0 flex items-center gap-0.5"
                    >
                      <Flame className="w-3 h-3" /> 秒出锅
                    </button>
                  )}
                </>
              ) : selectedDef && selectedCell ? (
                <>
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={selectedDef.icon}
                      alt={selectedDef.name}
                      className="w-8 h-8 object-contain shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="text-xs font-black text-[#5A3B28] truncate">
                          {selectedDef.name}
                        </span>
                        <span className="text-[9px] font-black bg-[#FFF9EE] border border-[#C9A474] text-[#8B5E3C] px-1 rounded">
                          Lv.{selectedDef.level}/{selectedDef.maxLevel}
                        </span>
                      </div>
                      <div className="text-[10px] font-bold text-[#835B37] truncate">
                        {selectedCell.cobweb
                          ? '🕸️ 被蜘蛛网封住了，拖一个相同物品合成即可破网！'
                          : selectedRecipes.length > 0
                          ? `🔥 可拖入【${getApplianceDisplayName(
                              selectedRecipes[0].applianceType
                            )}】烹饪：${ITEMS[selectedRecipes[0].outputId]?.name}`
                          : selectedDef.desc}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {selectedDef.consumableKind && !selectedCell.cobweb && (
                      <button
                        onClick={() => {
                          handleConsumeItem(selectedCell.index);
                          setSelectedIndex(null);
                        }}
                        className="cozy-btn bg-[#45C486] text-white text-[10px] font-black px-2.5 py-1 rounded-xl"
                      >
                        {selectedDef.consumableKind === 'chest' ? '开启' : '领取'}
                      </button>
                    )}
                    {!selectedCell.cobweb && (
                      <button
                        onClick={() => handleSellCell(selectedCell.index)}
                        title="出售腾格子"
                        className="p-1.5 rounded-xl bg-[#FFF6E5] border-[1.5px] border-[#C59B6B] text-[#9E6D41] hover:text-[#C44536] flex items-center gap-0.5 text-[10px] font-black"
                      >
                        <Trash2 className="w-3 h-3" />+{selectedDef.sellCoins}
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-2 text-[11px] font-bold text-[#8A613E] w-full">
                  <img src="./assets/icons/mascot_chef.png" alt="提示" className="w-7 h-7 object-contain shrink-0" />
                  <span className="leading-tight">
                    点左侧篮/箱/奶茶吧出食材，相同二合，拖进右侧烤架/炖锅/烤箱！
                  </span>
                </div>
              )}
            </div>

            {/* Fridge / Storage Drawer */}
            <div
              ref={fridgeRef}
              className={`px-2.5 py-1.5 border-t-2 border-[#D7B687] shrink-0 transition-colors ${
                isDraggingBoard
                  ? 'bg-[#DDF2FF] ring-2 ring-inset ring-[#5BB4EB]'
                  : 'bg-[#F3DFC1]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <button
                  onClick={() => setShowFridge(!showFridge)}
                  className="flex items-center gap-1 text-[11px] font-black text-[#5A3B28] shrink-0"
                >
                  <Refrigerator className="w-3.5 h-3.5 text-[#3B8CC4]" />
                  冰箱 ({state.fridge.filter(Boolean).length}/{state.fridgeCapacity})
                </button>

                {showFridge && (
                  <div className="flex-1 flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
                    {state.fridge.map((itemId, idx) => {
                      const def = itemId ? ITEMS[itemId] : null;
                      return (
                        <button
                          key={idx}
                          onClick={() => itemId && handleTakeFromFridge(idx)}
                          title={def ? `点此取出【${def.name}】` : '拖拽食材到这里冷藏'}
                          className={`w-9 h-9 rounded-xl border-[1.5px] shrink-0 flex items-center justify-center ${
                            def
                              ? 'bg-[#FFFBF2] border-[#5A3B28] shadow-[0_1.5px_0_#5A3B28] active:scale-95'
                              : 'bg-[#E9D4B4]/75 border-dashed border-[#B69469]'
                          }`}
                        >
                          {def ? (
                            <img
                              src={def.icon}
                              alt={def.name}
                              className="w-7 h-7 object-contain pointer-events-none"
                            />
                          ) : (
                            <span className="text-[10px] text-[#B3936B]">+</span>
                          )}
                        </button>
                      );
                    })}
                    {state.fridgeCapacity < 12 && (
                      <button
                        onClick={handleExpandFridge}
                        className="h-9 px-2 rounded-xl border-[1.5px] border-[#5A3B28] bg-[#FFE4A0] text-[#6E441E] text-[9px] font-black shrink-0 flex flex-col items-center justify-center leading-tight"
                      >
                        <Plus className="w-3 h-3" />
                        <span className="inline-flex items-center gap-0.5">
                          <img src="./assets/icons/special_coins.png" alt="" className="w-2.5 h-2.5 object-contain" />
                          {nextFridgeCost}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </main>
        ) : activeTab === 'street' ? (
          <StreetView
            state={state}
            onSelectStreet={handleSelectStreet}
            onUpgradeStall={handleUpgradeStall}
            onToggleNightMode={() =>
              handleUpdateSettings({ nightModeStreet: !state.settings.nightModeStreet })
            }
            onToggleSnowEffect={handleToggleSnowEffect}
            onPetStreetPig={handlePetStreetPig}
            onBackToKitchen={() => setActiveTab('kitchen')}
          />
        ) : (
          <EventView
            eventState={state.xmasEvent}
            coins={state.coins}
            settings={state.settings}
            now={now}
            onTapEventCell={handleTapEventCell}
            onDropEventBoard={handleDropEventBoard}
            onUnlockEventCell={handleUnlockEventCell}
            onServeEventOrder={handleServeEventOrder}
            onRefreshEventOrder={handleRefreshEventOrder}
            onClaimMilestone={handleClaimEventMilestone}
            onBackToKitchen={() => setActiveTab('kitchen')}
          />
        )}

        {/* Bottom Navigation Bar (5 clean compact tabs) */}
        <nav className="grid grid-cols-5 gap-1 px-2 py-1.5 bg-gradient-to-t from-[#F4D4A0] to-[#FCE4BE] border-t-2 border-[#5A3B28] shrink-0">
          <button
            onClick={() => setActiveTab('kitchen')}
            className={`py-1.5 rounded-2xl border-2 border-[#5A3B28] flex flex-col items-center justify-center gap-0.5 text-[10px] font-black transition-all ${
              activeTab === 'kitchen'
                ? 'bg-[#FF9F43] text-[#5A3B28] shadow-[0_2px_0_#5A3B28] -translate-y-0.5'
                : 'bg-[#FFF8EC] text-[#8B623D]'
            }`}
          >
            <ChefHat className="w-4 h-4" />
            <span>厨房</span>
          </button>

          <button
            onClick={() => setActiveTab('street')}
            className={`relative py-1.5 rounded-2xl border-2 border-[#5A3B28] flex flex-col items-center justify-center gap-0.5 text-[10px] font-black transition-all ${
              activeTab === 'street'
                ? 'bg-[#FF9F43] text-[#5A3B28] shadow-[0_2px_0_#5A3B28] -translate-y-0.5'
                : 'bg-[#FFF8EC] text-[#8B623D]'
            }`}
          >
            <Store className="w-4 h-4" />
            <span>美食街</span>
            {upgradeableStallsCount > 0 && (
              <span className="absolute -top-1.5 -right-0.5 bg-[#E54B3C] text-white text-[8px] font-black px-1 rounded-full border border-[#5A3B28]">
                {upgradeableStallsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('event')}
            className={`relative py-1.5 rounded-2xl border-2 border-[#5A3B28] flex flex-col items-center justify-center gap-0.5 text-[10px] font-black transition-all ${
              activeTab === 'event'
                ? 'bg-[#E2555B] text-white shadow-[0_2px_0_#5A3B28] -translate-y-0.5'
                : 'bg-[#FFF2EE] text-[#B83B48]'
            }`}
          >
            <TreePine className="w-4 h-4" />
            <span>活动</span>
            {claimableEventCount > 0 ? (
              <span className="absolute -top-1.5 -right-0.5 bg-[#45C486] text-white text-[8px] font-black px-1 rounded-full border border-[#5A3B28] animate-bounce">
                {claimableEventCount}
              </span>
            ) : (
              <span className="absolute -top-1.5 -right-0.5 bg-[#D94E4E] text-white text-[8px] font-black px-1 rounded-full border border-[#5A3B28]">
                新
              </span>
            )}
          </button>

          <button
            onClick={() => setCodexTab('items')}
            className="relative py-1.5 rounded-2xl border-2 border-[#5A3B28] bg-[#FFF8EC] text-[#5A3B28] flex flex-col items-center justify-center gap-0.5 text-[10px] font-black active:translate-y-0.5"
          >
            <BookOpen className="w-4 h-4 text-[#C46A28]" />
            <span>图鉴</span>
            {unclaimedCodexCount > 0 && (
              <span className="absolute -top-1.5 -right-0.5 bg-[#45C486] text-white text-[8px] font-black px-1 rounded-full border border-[#5A3B28]">
                {unclaimedCodexCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setCodexTab('cards')}
            className="relative py-1.5 rounded-2xl border-2 border-[#5A3B28] bg-[#FFF8EC] text-[#5A3B28] flex flex-col items-center justify-center gap-0.5 text-[10px] font-black active:translate-y-0.5"
          >
            <Gift className="w-4 h-4 text-[#E56B6F]" />
            <span>明信片</span>
            {state.unopenedCardPacks > 0 && (
              <span className="absolute -top-1.5 -right-0.5 bg-[#FF6B6B] text-white text-[8px] font-black px-1 rounded-full border border-[#5A3B28] animate-bounce">
                {state.unopenedCardPacks}
              </span>
            )}
          </button>
        </nav>

        {/* Modals */}
        {showSwitches && (
          <PlaySwitchesModal
            state={state}
            appVersion={APP_VERSION}
            onCheckUpdate={() => checkForUpdate(true)}
            onClose={() => setShowSwitches(false)}
            onUpdateSettings={handleUpdateSettings}
            onFreeRefillEnergy={handleFreeRefillEnergy}
            onImportCode={(code) => {
              const imported = importSaveCode(code);
              if (!imported) return false;
              setState(imported);
              return true;
            }}
            onResetGame={() => {
              const fresh = createInitialState();
              setState({ ...fresh, hasSeenWelcome: true });
              setSelectedIndex(null);
              pushToast('已重置回到第 1 天，重新开张啦！');
            }}
          />
        )}

        {codexTab && (
          <CodexModal
            state={state}
            initialTab={codexTab}
            onClose={() => setCodexTab(null)}
            onClaimCodexReward={handleClaimCodexReward}
            onOpenCardPack={handleOpenCardPack}
          />
        )}

        {/* Cozy First-Time Welcome Modal */}
        {!state.hasSeenWelcome && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="w-full max-w-[360px] bg-[#FFF9EE] border-[3px] border-[#5A3B28] rounded-3xl p-5 shadow-[0_8px_0_#5A3B28] text-center">
              <div className="flex justify-center -mt-12 mb-2">
                <div className="w-24 h-24 rounded-full bg-[#FFE8C2] border-[3px] border-[#5A3B28] flex items-center justify-center shadow-md">
                  <img
                    src="./assets/icons/mascot_chef.png"
                    alt="胖墩主厨猪"
                    className="w-20 h-20 object-contain"
                  />
                </div>
              </div>
              <h1 className="text-xl font-black text-[#5A3B28]">🐷 欢迎来到肥猪美食街！</h1>
              <p className="text-xs font-bold text-[#8E623E] mt-1">
                专属治愈畅玩版 · 永远告别“没体力干等”！
              </p>

              <div className="mt-3 text-left space-y-2 bg-[#FFF1D6] border-2 border-[#E0C194] rounded-2xl p-3 text-xs font-bold text-[#6B482A]">
                <div className="flex items-start gap-2">
                  <span>✨</span>
                  <span>
                    <b>二合升级</b>：点击左侧菜篮/冷鲜箱/茶饮柜出食材，两个相同拖一起升级！
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <span>🔥</span>
                  <span>
                    <b>厨具烹饪</b>：把生脆皮肠、彩椒、牛排、鲜虾拖进右侧<b>烤架/炖锅</b>做出热乎大餐！
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <span>🎛️</span>
                  <span>
                    <b>自由开关</b>：已默认开启<b>无限体力 + 轻松短冷却</b>，点顶部【开关】可随时改 0 秒出餐或经典模式！
                  </span>
                </div>
              </div>

              <button
                onClick={() => {
                  sound.serveOrder();
                  setState((prev) => ({ ...prev, hasSeenWelcome: true }));
                }}
                className="mt-4 w-full py-2.5 rounded-2xl cozy-btn bg-gradient-to-r from-[#FF9F43] to-[#FF7B54] text-white text-sm font-black flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                开张营业！哼哼~
              </button>
            </div>
          </div>
        )}

        {/* Toast Banner */}
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-1.5 w-[90%] max-w-[380px]">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="bg-[#5A3B28]/95 text-[#FFF9EE] text-xs font-extrabold px-3.5 py-1.5 rounded-full shadow-lg border border-[#FFD18C] text-center"
            >
              {t.text}
            </div>
          ))}
        </div>

        {/* Floating Merge/Coin Feedbacks */}
        {floaters.map((f) => (
          <div
            key={f.id}
            style={{ left: f.x, top: f.y, color: f.color }}
            className="fixed z-50 pointer-events-none anim-float-up text-xs font-black bg-[#FFFDF7]/95 border-[1.5px] border-[#5A3B28] px-2 py-0.5 rounded-full shadow whitespace-nowrap"
          >
            {f.text}
          </div>
        ))}
      </div>
    </div>
  );
}
