import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Gift, Lock, RefreshCw, Snowflake, Sparkles, Zap } from 'lucide-react';
import { EVENT_MILESTONES, ITEMS, PIGEON_CUSTOMERS } from '../game/catalog';
import { EVENT_COLS, EVENT_ROWS, canFulfillEventOrder, countEventItems } from '../game/eventEngine';
import { BoardCell, EventState, PlaySettings } from '../game/types';

interface DragInfo {
  fromIndex: number;
  itemId: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
}

interface EventViewProps {
  eventState: EventState;
  coins: number;
  settings: PlaySettings;
  now: number;
  onTapEventCell: (index: number, rect: DOMRect) => void;
  onDropEventBoard: (fromIndex: number, toIndex: number, rect: DOMRect) => void;
  onUnlockEventCell: (index: number) => void;
  onServeEventOrder: (orderId: string) => void;
  onRefreshEventOrder: (orderId: string) => void;
  onClaimMilestone: (points: number) => void;
  onBackToKitchen: () => void;
}

export const EventView: React.FC<EventViewProps> = ({
  eventState,
  coins,
  settings,
  now,
  onTapEventCell,
  onDropEventBoard,
  onUnlockEventCell,
  onServeEventOrder,
  onRefreshEventOrder,
  onClaimMilestone,
  onBackToKitchen,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [boardSize, setBoardSize] = useState<{ w: number; h: number } | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [drag, setDrag] = useState<DragInfo | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const update = () => {
      const availW = Math.max(0, el.clientWidth - 16);
      const availH = Math.max(0, el.clientHeight - 10);
      if (availW <= 0 || availH <= 0) return;
      const innerW = Math.max(150, availW - 20);
      const innerH = Math.max(180, availH - 20);
      const cell = Math.floor(Math.min(innerW / EVENT_COLS, innerH / EVENT_ROWS));
      setBoardSize({ w: cell * EVENT_COLS + 20, h: cell * EVENT_ROWS + 20 });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  const neededItemIds = useMemo(() => {
    const s = new Set<string>();
    for (const o of eventState.orders) {
      for (const r of o.requirements) s.add(r.itemId);
    }
    return s;
  }, [eventState.orders]);

  const validMergeTargets = useMemo(() => {
    const set = new Set<number>();
    if (!drag?.active) return set;
    const def = ITEMS[drag.itemId];
    if (!def?.nextId) return set;
    for (const c of eventState.board) {
      if (c.index !== drag.fromIndex && !c.locked && c.itemId === drag.itemId) {
        set.add(c.index);
      }
    }
    return set;
  }, [drag, eventState.board]);

  const getCellAtPoint = useCallback((clientX: number, clientY: number): number | null => {
    const el = gridRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return null;
    }
    const col = Math.floor(((clientX - rect.left) / rect.width) * EVENT_COLS);
    const row = Math.floor(((clientY - rect.top) / rect.height) * EVENT_ROWS);
    if (col < 0 || col >= EVENT_COLS || row < 0 || row >= EVENT_ROWS) return null;
    return row * EVENT_COLS + col;
  }, []);

  const handlePointerDown = (e: React.PointerEvent, cell: BoardCell) => {
    e.preventDefault();
    const canDrag = Boolean(cell.itemId) && !cell.locked && !cell.cobweb;
    if (!canDrag) {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      setSelectedIndex(cell.index);
      onTapEventCell(cell.index, rect);
      return;
    }
    setSelectedIndex(cell.index);
    setDrag({
      fromIndex: cell.index,
      itemId: cell.itemId!,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      active: false,
    });
  };

  useEffect(() => {
    if (!drag) return;
    const handleMove = (e: PointerEvent) => {
      const moved = drag.active || Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 8;
      setDrag((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY, active: moved } : null));
      if (moved) {
        setHoverIndex(getCellAtPoint(e.clientX, e.clientY));
      }
    };
    const handleUp = (e: PointerEvent) => {
      const wasActive = drag.active;
      const fromIndex = drag.fromIndex;
      setDrag(null);
      setHoverIndex(null);

      if (!wasActive) {
        const rect =
          gridRef.current?.children[fromIndex]?.getBoundingClientRect() ??
          new DOMRect(e.clientX, e.clientY, 44, 44);
        onTapEventCell(fromIndex, rect);
        return;
      }

      const toIdx = getCellAtPoint(e.clientX, e.clientY);
      if (toIdx !== null && toIdx !== fromIndex) {
        const rect =
          gridRef.current?.children[toIdx]?.getBoundingClientRect() ??
          new DOMRect(e.clientX, e.clientY, 44, 44);
        onDropEventBoard(fromIndex, toIdx, rect);
        setSelectedIndex(toIdx);
      }
    };
    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [drag, getCellAtPoint, onTapEventCell, onDropEventBoard]);

  const maxPoints = EVENT_MILESTONES[EVENT_MILESTONES.length - 1].points;
  const pct = Math.min(100, Math.round((eventState.points / maxPoints) * 100));
  const selectedCell = selectedIndex !== null ? eventState.board[selectedIndex] : null;
  const selectedDef = selectedCell?.itemId ? ITEMS[selectedCell.itemId] : null;

  return (
    <main className="flex-1 min-h-0 flex flex-col overflow-hidden bg-gradient-to-b from-[#FCE9E4] via-[#FFF6EC] to-[#F7EAE2]">
      {/* Festive Header & 4-Tier Milestone Track */}
      <div className="px-2.5 pt-1.5 pb-1.5 bg-gradient-to-r from-[#D94E4E] via-[#C9434B] to-[#B83B48] border-b-2 border-[#5A3B28] text-white shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-sm">🎄</span>
            <div>
              <div className="text-xs font-black leading-tight">冬日圣诞烘焙工坊（常驻活动）</div>
              <div className="text-[9px] text-[#FFE8D6] font-bold">
                独立 5×6 小棋盘，集雪花抱走限定【圣诞肥猪姜饼屋】！
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 bg-[#FFF7EA] text-[#B83B48] border-2 border-[#5A3B28] rounded-full px-2 py-0.5 shrink-0 shadow-[0_2px_0_#5A3B28]">
            <Snowflake className="w-3.5 h-3.5 text-[#3B9EE8]" />
            <span className="text-xs font-black tabular-nums">{eventState.points}</span>
          </div>
        </div>

        {/* Milestone Pills */}
        <div className="mt-1.5 grid grid-cols-4 gap-1">
          {EVENT_MILESTONES.map((ms) => {
            const reached = eventState.points >= ms.points;
            const claimed = eventState.claimedMilestones.includes(ms.points);
            const canClaim = reached && !claimed;
            return (
              <button
                key={ms.points}
                onClick={() => canClaim && onClaimMilestone(ms.points)}
                title={`${ms.title}：${ms.desc}`}
                className={`relative rounded-xl border-[1.5px] border-[#5A3B28] px-1 py-1 flex items-center gap-1 transition-all ${
                  claimed
                    ? 'bg-[#3D8B63] text-white/90'
                    : canClaim
                    ? 'bg-[#FFE47A] text-[#5A3B28] animate-bounce shadow-[0_2px_0_#5A3B28]'
                    : 'bg-[#FFF5EB]/90 text-[#6E4427]'
                }`}
              >
                <img src={ms.icon} alt={ms.title} className="w-6 h-6 object-contain shrink-0" />
                <div className="min-w-0 text-left">
                  <div className="text-[9px] font-black leading-tight truncate">
                    {claimed ? '已领✓' : canClaim ? '点我领!' : `${ms.points}❄`}
                  </div>
                  <div className="text-[8px] font-bold opacity-85 truncate leading-tight">
                    {ms.unlockDecorationId ? '限定摆件' : ms.title.slice(0, 4)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        <div className="mt-1 h-1.5 bg-[#7A2029]/60 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#FFE066] to-[#FFF5B8] rounded-full transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* 2 Festive Piggy Event Orders */}
      <div className="px-2 py-1.5 bg-[#FDF0E8] border-b-2 border-[#E2C2B0] shrink-0">
        <div className="grid grid-cols-2 gap-1.5">
          {eventState.orders.map((order) => {
            const customer =
              PIGEON_CUSTOMERS.find((c) => c.id === order.customerId) ?? PIGEON_CUSTOMERS[0];
            const ready = canFulfillEventOrder(eventState.board, order);
            return (
              <div
                key={order.id}
                className={`rounded-xl border-2 border-[#5A3B28] px-2 py-1.5 flex flex-col justify-between ${
                  ready
                    ? 'bg-gradient-to-b from-[#E7FBEF] to-[#CCF3DC] shadow-[0_2px_0_#3E8E63]'
                    : 'bg-[#FFFDF8] shadow-[0_2px_0_#CFA896]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <img
                      src={customer.avatar}
                      alt={customer.name}
                      className="w-7 h-7 rounded-full border-[1.5px] border-[#5A3B28] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] font-black text-[#5A3B28] truncate">
                        {customer.name}
                      </div>
                      <div className="flex items-center gap-1 text-[10px] font-black">
                        <span className="text-[#2580C7]">❄+{order.rewardPoints}</span>
                        <span className="inline-flex items-center gap-0.5 text-[#B86A14]">
                          <img src="./assets/icons/special_coins.png" alt="" className="w-3 h-3" />
                          {order.rewardCoins}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => onRefreshEventOrder(order.id)}
                    title="换个活动订单"
                    className="p-0.5 text-[#A48365] hover:text-[#5A3B28]"
                  >
                    <RefreshCw className="w-3 h-3" />
                  </button>
                </div>

                <div className="mt-1 flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    {order.requirements.map((req) => {
                      const def = ITEMS[req.itemId];
                      const ok = countEventItems(eventState.board, req.itemId) >= req.count;
                      if (!def) return null;
                      return (
                        <div
                          key={req.itemId}
                          className={`relative w-8 h-8 rounded-lg border-[1.5px] flex items-center justify-center ${
                            ok ? 'bg-[#D6F7E2] border-[#3E9E68]' : 'bg-[#FFF4DF] border-[#CFAF83]'
                          }`}
                        >
                          <img src={def.icon} alt={def.name} className="w-7 h-7 object-contain" />
                          {ok && (
                            <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#3BB273] border border-[#5A3B28] flex items-center justify-center">
                              <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {ready ? (
                    <button
                      onClick={() => onServeEventOrder(order.id)}
                      className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#45C486] to-[#2EB071] text-white text-[10px] font-black border-[1.5px] border-[#5A3B28] shadow-[0_2px_0_#5A3B28] active:translate-y-0.5 flex items-center gap-0.5"
                    >
                      <Sparkles className="w-3 h-3" /> 交付!
                    </button>
                  ) : (
                    <span className="text-[9px] font-bold text-[#9C7B5C] truncate max-w-[85px]">
                      {order.requirements.map((r) => ITEMS[r.itemId]?.name).join('+')}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Independent 5x6 Christmas Mini-Board */}
      <div
        ref={wrapperRef}
        className="relative flex-1 min-h-0 w-full flex items-center justify-center px-2 py-1 overflow-hidden"
      >
        <div
          style={
            boardSize
              ? { width: `${boardSize.w}px`, height: `${boardSize.h}px` }
              : { width: 'min(88vw, 330px)', aspectRatio: '5 / 6' }
          }
          className="relative shrink-0 rounded-2xl p-[5px] bg-gradient-to-b from-[#C75353] to-[#9E3A40] border-[2.5px] border-[#5A3B28] shadow-[0_4px_0_#5A3B28,inset_0_2px_0_rgba(255,255,255,0.28)]"
        >
          <div
            ref={gridRef}
            className="w-full h-full grid grid-cols-5 grid-rows-6 rounded-xl overflow-hidden border-2 border-[#7A2A30] bg-[#FDF2EA]"
            style={{ touchAction: 'none' }}
          >
            {eventState.board.map((cell) => {
              const row = Math.floor(cell.index / EVENT_COLS);
              const col = cell.index % EVENT_COLS;
              const isLight = (row + col) % 2 === 0;
              const def = cell.itemId ? ITEMS[cell.itemId] : null;
              const isSelected = selectedIndex === cell.index;
              const isDraggingThis = drag?.active && drag.fromIndex === cell.index;
              const isMergeTarget = validMergeTargets.has(cell.index);
              const isHovered = hoverIndex === cell.index;
              const isNeeded =
                Boolean(cell.itemId) && !cell.locked && !cell.cobweb && neededItemIds.has(cell.itemId!);
              const isGen = Boolean(def?.spawns);
              const genCooling =
                isGen &&
                settings.generatorCooldownMode === 'classic' &&
                Boolean(cell.rechargeAt && cell.rechargeAt > now);
              const genSec = genCooling
                ? Math.max(1, Math.ceil(((cell.rechargeAt ?? now) - now) / 1000))
                : 0;

              return (
                <div
                  key={cell.index}
                  onPointerDown={(e) => handlePointerDown(e, cell)}
                  className={`relative flex items-center justify-center select-none transition-colors ${
                    cell.locked
                      ? 'bg-[#D7E6F2]/90'
                      : isLight
                      ? 'bg-[#FFFBF7]'
                      : 'bg-[#F6E6DD]'
                  } ${isSelected ? 'ring-[2.5px] ring-inset ring-[#E55B5B] bg-[#FFE8E5] z-10' : ''} ${
                    isMergeTarget ? 'ring-[2.5px] ring-inset ring-[#45C486] bg-[#DFFAE9] z-10' : ''
                  } ${isHovered && drag?.active ? 'brightness-95' : ''}`}
                >
                  {cell.locked && (
                    <div className="flex flex-col items-center justify-center">
                      <Lock className="w-3.5 h-3.5 text-[#5D7C99]" />
                      <span className="flex items-center gap-0.5 text-[8px] font-black text-[#4B6884] mt-0.5">
                        <img src="./assets/icons/special_coins.png" alt="" className="w-2.5 h-2.5" />
                        {cell.unlockCost ?? 20}
                      </span>
                    </div>
                  )}

                  {!cell.locked && def && (
                    <div
                      key={`${cell.animKey ?? 0}`}
                      className={`relative w-[90%] h-[90%] flex items-center justify-center ${
                        isDraggingThis ? 'opacity-25 scale-90' : ''
                      } ${cell.animType === 'merge' ? 'anim-merge-pop' : ''} ${
                        cell.animType === 'spawn' ? 'anim-spawn-bounce' : ''
                      }`}
                    >
                      <img
                        src={def.icon}
                        alt={def.name}
                        draggable={false}
                        className={`w-full h-full object-contain pointer-events-none ${
                          cell.cobweb ? 'opacity-70 saturate-75' : ''
                        } ${genCooling ? 'opacity-50' : ''}`}
                      />

                      {/* Frosty Ice Cobweb */}
                      {cell.cobweb && (
                        <svg
                          viewBox="0 0 64 64"
                          className="absolute inset-0 w-full h-full pointer-events-none opacity-85"
                        >
                          <path
                            d="M4 4 L60 60 M60 4 L4 60 M32 2 L32 62 M2 32 L62 32"
                            stroke="#E3F4FF"
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                          <circle cx="32" cy="32" r="14" fill="none" stroke="#FFFFFF" strokeWidth="1.6" />
                          <circle
                            cx="32"
                            cy="32"
                            r="24"
                            fill="none"
                            stroke="#D4EEFF"
                            strokeWidth="1.4"
                            strokeDasharray="4 3"
                          />
                        </svg>
                      )}

                      {isGen && !cell.cobweb && (
                        <>
                          <span
                            className={`absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full border border-[#5A3B28] flex items-center justify-center ${
                              genCooling ? 'bg-[#A6B6C4]' : 'bg-[#FFD23F]'
                            }`}
                          >
                            {genCooling ? (
                              <span className="text-[7px] font-black text-white">{genSec}</span>
                            ) : (
                              <Zap className="w-2.5 h-2.5 fill-[#5A3B28] text-[#5A3B28]" />
                            )}
                          </span>
                          <span className="absolute -bottom-0.5 left-0 bg-[#FFF9EE]/95 border border-[#5A3B28] text-[#5A3B28] text-[8px] font-black px-1 rounded-full leading-tight">
                            Lv.{def.level}
                          </span>
                        </>
                      )}

                      {isNeeded && (
                        <span className="absolute -top-0.5 -left-0.5 w-3.5 h-3.5 rounded-full bg-[#3BB273] border border-[#5A3B28] flex items-center justify-center">
                          <Sparkles className="w-2 h-2 text-white" />
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Floating Drag Ghost */}
        {drag?.active && ITEMS[drag.itemId] && (
          <div
            className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2"
            style={{ left: drag.x, top: drag.y - 14 }}
          >
            <img
              src={ITEMS[drag.itemId].icon}
              alt={ITEMS[drag.itemId].name}
              className="w-16 h-16 object-contain drop-shadow-[0_10px_12px_rgba(90,59,40,0.38)] scale-110"
            />
          </div>
        )}
      </div>

      {/* Compact Event Info Strip */}
      <div className="px-2.5 py-1.5 bg-[#F9E4DC] border-t-2 border-[#D9B4A6] shrink-0 min-h-[46px] flex items-center justify-between gap-2">
        {selectedCell?.locked ? (
          <>
            <div className="min-w-0">
              <div className="text-xs font-black text-[#4B6884]">❄️ 冰封雪花格</div>
              <div className="text-[10px] font-bold text-[#7A6254]">解锁扩大圣诞工坊操作空间</div>
            </div>
            <button
              onClick={() => onUnlockEventCell(selectedCell.index)}
              disabled={coins < (selectedCell.unlockCost ?? 20)}
              className={`cozy-btn text-[11px] font-black px-3 py-1 rounded-xl shrink-0 inline-flex items-center gap-1 ${
                coins >= (selectedCell.unlockCost ?? 20)
                  ? 'bg-[#45C486] text-white'
                  : 'bg-[#DFD2BE] text-[#8E7B67]'
              }`}
            >
              <img src="./assets/icons/special_coins.png" alt="" className="w-3.5 h-3.5" />
              {selectedCell.unlockCost ?? 20} 解锁
            </button>
          </>
        ) : selectedDef && selectedCell ? (
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <img src={selectedDef.icon} alt={selectedDef.name} className="w-8 h-8 object-contain shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-xs font-black text-[#5A3B28] truncate">{selectedDef.name}</span>
                <span className="text-[9px] font-black bg-[#FFF9EE] border border-[#C9A474] text-[#8B5E3C] px-1 rounded">
                  Lv.{selectedDef.level}/{selectedDef.maxLevel}
                </span>
              </div>
              <div className="text-[10px] font-bold text-[#835B37] truncate">
                {selectedCell.cobweb
                  ? '❄️ 冰霜封住了！拖一个相同物品合上去破冰解锁！'
                  : selectedDef.desc}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between w-full gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#7D4B3B] min-w-0">
              <Gift className="w-4 h-4 text-[#C9434B] shrink-0" />
              <span className="leading-tight">点左侧【圣诞礼袋】出肉桂，破冰合成姜饼屋赢限定街区摆件！</span>
            </div>
            <button
              onClick={onBackToKitchen}
              className="shrink-0 text-[10px] font-black bg-[#FFF9EE] border-[1.5px] border-[#5A3B28] rounded-xl px-2 py-1 text-[#5A3B28]"
            >
              回厨房
            </button>
          </div>
        )}
      </div>
    </main>
  );
};
