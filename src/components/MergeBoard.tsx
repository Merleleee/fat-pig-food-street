import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Lock, Sparkles, Zap } from 'lucide-react';
import { ITEMS, findCookRecipe } from '../game/catalog';
import { BOARD_COLS, BOARD_ROWS } from '../game/engine';
import { BoardCell, PlaySettings } from '../game/types';

interface DragInfo {
  fromIndex: number;
  itemId: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
}

interface MergeBoardProps {
  board: BoardCell[];
  selectedIndex: number | null;
  neededItemIds: Set<string>;
  highlightedItemId: string | null;
  hintPair: [number, number] | null;
  settings: PlaySettings;
  isFever: boolean;
  now: number;
  fridgeRef: React.RefObject<HTMLDivElement | null>;
  onSelectCell: (index: number) => void;
  onTapCell: (index: number, rect: DOMRect) => void;
  onDropBoardToBoard: (fromIndex: number, toIndex: number, rect: DOMRect) => void;
  onDropBoardToFridge: (fromIndex: number) => void;
  onDragActiveChange?: (active: boolean) => void;
}

export const MergeBoard: React.FC<MergeBoardProps> = ({
  board,
  selectedIndex,
  neededItemIds,
  highlightedItemId,
  hintPair,
  settings,
  isFever,
  now,
  fridgeRef,
  onSelectCell,
  onTapCell,
  onDropBoardToBoard,
  onDropBoardToFridge,
  onDragActiveChange,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [boardSize, setBoardSize] = useState<{ w: number; h: number } | null>(null);
  const [drag, setDrag] = useState<DragInfo | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [hoverFridge, setHoverFridge] = useState(false);

  // Measure available container pixels deterministically (100% reliable on iOS Safari, WeChat X5, and PWA)
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const update = () => {
      const availW = Math.max(0, el.clientWidth - 12);
      const availH = Math.max(0, el.clientHeight - 8);
      if (availW <= 0 || availH <= 0) return;
      // Frame + inner border overhead is ~20px horizontally and vertically
      const innerW = Math.max(140, availW - 20);
      const innerH = Math.max(180, availH - 20);
      const cell = Math.floor(Math.min(innerW / BOARD_COLS, innerH / BOARD_ROWS));
      const w = cell * BOARD_COLS + 20;
      const h = cell * BOARD_ROWS + 20;
      setBoardSize({ w, h });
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

  // Precompute valid merge & cook drop targets while dragging
  const { validMergeTargets, validCookTargets } = useMemo(() => {
    const mergeSet = new Set<number>();
    const cookSet = new Set<number>();
    if (!drag?.active) return { validMergeTargets: mergeSet, validCookTargets: cookSet };

    const draggedDef = ITEMS[drag.itemId];
    if (!draggedDef) return { validMergeTargets: mergeSet, validCookTargets: cookSet };

    for (const cell of board) {
      if (cell.index === drag.fromIndex || cell.locked || cell.bubble || !cell.itemId) continue;
      // Merge check
      if (cell.itemId === drag.itemId && draggedDef.nextId && !cell.cooking) {
        mergeSet.add(cell.index);
      }
      // Cook check
      const targetDef = ITEMS[cell.itemId];
      if (
        targetDef?.category === 'appliance' &&
        targetDef.applianceType &&
        !cell.cobweb &&
        !cell.cooking &&
        findCookRecipe(targetDef.applianceType, drag.itemId)
      ) {
        cookSet.add(cell.index);
      }
    }
    return { validMergeTargets: mergeSet, validCookTargets: cookSet };
  }, [drag, board]);

  const getCellIndexAtPoint = useCallback((clientX: number, clientY: number): number | null => {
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
    const col = Math.floor(((clientX - rect.left) / rect.width) * BOARD_COLS);
    const row = Math.floor(((clientY - rect.top) / rect.height) * BOARD_ROWS);
    if (col < 0 || col >= BOARD_COLS || row < 0 || row >= BOARD_ROWS) return null;
    return row * BOARD_COLS + col;
  }, []);

  const isOverFridge = useCallback(
    (clientX: number, clientY: number): boolean => {
      const f = fridgeRef.current;
      if (!f) return false;
      const r = f.getBoundingClientRect();
      return clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
    },
    [fridgeRef]
  );

  const handlePointerDown = (e: React.PointerEvent, cell: BoardCell) => {
    // Allow tap on locked/cobweb/bubble/cooking/empty, only drag movable items
    e.preventDefault();
    const canDrag =
      Boolean(cell.itemId) && !cell.locked && !cell.cobweb && !cell.bubble && !cell.cooking;

    if (!canDrag) {
      const targetRect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      onTapCell(cell.index, targetRect);
      return;
    }

    onSelectCell(cell.index);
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
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const movedEnough = drag.active || Math.hypot(dx, dy) > 8;
      if (movedEnough && !drag.active) {
        onDragActiveChange?.(true);
      }
      setDrag((prev) =>
        prev
          ? {
              ...prev,
              x: e.clientX,
              y: e.clientY,
              active: movedEnough,
            }
          : null
      );

      if (movedEnough) {
        const idx = getCellIndexAtPoint(e.clientX, e.clientY);
        setHoverIndex(idx);
        setHoverFridge(idx === null && isOverFridge(e.clientX, e.clientY));
      }
    };

    const handleUp = (e: PointerEvent) => {
      const wasActive = drag.active;
      const fromIndex = drag.fromIndex;
      setDrag(null);
      setHoverIndex(null);
      setHoverFridge(false);
      onDragActiveChange?.(false);

      if (!wasActive) {
        // Pure tap!
        const gridEl = gridRef.current;
        const rect = gridEl?.children[fromIndex]?.getBoundingClientRect() ?? new DOMRect(e.clientX, e.clientY, 44, 44);
        onTapCell(fromIndex, rect);
        return;
      }

      const targetIdx = getCellIndexAtPoint(e.clientX, e.clientY);
      if (targetIdx !== null && targetIdx !== fromIndex) {
        const gridEl = gridRef.current;
        const rect = gridEl?.children[targetIdx]?.getBoundingClientRect() ?? new DOMRect(e.clientX, e.clientY, 44, 44);
        onDropBoardToBoard(fromIndex, targetIdx, rect);
      } else if (isOverFridge(e.clientX, e.clientY)) {
        onDropBoardToFridge(fromIndex);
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
  }, [
    drag,
    getCellIndexAtPoint,
    isOverFridge,
    onTapCell,
    onDropBoardToBoard,
    onDropBoardToFridge,
    onDragActiveChange,
  ]);

  const hintSet = useMemo(() => {
    if (!settings.showMergeHints || !hintPair || drag?.active) return new Set<number>();
    return new Set(hintPair);
  }, [settings.showMergeHints, hintPair, drag?.active]);

  return (
    <div
      ref={wrapperRef}
      className="relative flex-1 min-h-0 w-full flex items-center justify-center px-1.5 py-1 overflow-hidden"
    >
      {/* Wooden Kitchen Board Frame — exact integer-cell pixel fit so all 9 rows NEVER clip on any iPhone */}
      <div
        style={
          boardSize
            ? { width: `${boardSize.w}px`, height: `${boardSize.h}px` }
            : { width: 'min(92vw, 350px)', aspectRatio: '7 / 9' }
        }
        className={`relative shrink-0 rounded-2xl p-[5px] bg-gradient-to-b from-[#C7935F] to-[#A46F3F] border-[2.5px] border-[#5A3B28] shadow-[0_4px_0_#5A3B28,inset_0_2px_0_rgba(255,255,255,0.3)] ${
          isFever ? 'anim-fever-board' : ''
        }`}
      >
        <div
          ref={gridRef}
          className="w-full h-full grid grid-cols-7 grid-rows-9 rounded-xl overflow-hidden border-2 border-[#7A4E29] bg-[#F5E6CC]"
          style={{ touchAction: 'none' }}
        >
          {board.map((cell) => {
            const row = Math.floor(cell.index / BOARD_COLS);
            const col = cell.index % BOARD_COLS;
            const isLight = (row + col) % 2 === 0;
            const def = cell.itemId ? ITEMS[cell.itemId] : null;
            const isSelected = selectedIndex === cell.index;
            const isDraggingThis = drag?.active && drag.fromIndex === cell.index;
            const isMergeTarget = validMergeTargets.has(cell.index);
            const isCookTarget = validCookTargets.has(cell.index);
            const isHovered = hoverIndex === cell.index;
            const isHinted = hintSet.has(cell.index);
            const isNeeded =
              Boolean(cell.itemId) &&
              !cell.locked &&
              !cell.cobweb &&
              !cell.bubble &&
              !cell.cooking &&
              neededItemIds.has(cell.itemId!);
            const isOrderHighlight =
              Boolean(highlightedItemId) && cell.itemId === highlightedItemId && !cell.locked;

            // Cooking progress
            const cooking = cell.cooking;
            const cookReady = cooking ? now >= cooking.readyAt : false;
            const cookProgress = cooking
              ? Math.min(1, Math.max(0, (now - cooking.startedAt) / Math.max(1, cooking.durationMs)))
              : 0;
            const cookSecLeft = cooking
              ? Math.max(0, Math.ceil((cooking.readyAt - now) / 1000))
              : 0;

            // Generator classic cooldown
            const genCooling =
              def?.category === 'generator' &&
              settings.generatorCooldownMode === 'classic' &&
              Boolean(cell.rechargeAt && cell.rechargeAt > now);
            const genCooldownSec = genCooling
              ? Math.max(1, Math.ceil(((cell.rechargeAt ?? now) - now) / 1000))
              : 0;

            // Bubble remaining
            const bubbleSecLeft = cell.bubble
              ? Math.max(0, Math.ceil((cell.bubble.expiresAt - now) / 1000))
              : 0;

            return (
              <div
                key={cell.index}
                onPointerDown={(e) => handlePointerDown(e, cell)}
                className={`relative flex items-center justify-center select-none transition-colors ${
                  cell.locked
                    ? 'bg-[#D6BE9B]/90'
                    : isLight
                    ? 'bg-[#FFF9EE]'
                    : 'bg-[#F5E6CC]'
                } ${
                  isSelected ? 'ring-[2.5px] ring-inset ring-[#FF9B3D] bg-[#FFF0CC] z-10' : ''
                } ${
                  isMergeTarget
                    ? 'ring-[2.5px] ring-inset ring-[#45C486] bg-[#DFFAE9] z-10'
                    : ''
                } ${
                  isCookTarget
                    ? 'ring-[2.5px] ring-inset ring-[#FF6B35] bg-[#FFE6D4] z-10'
                    : ''
                } ${
                  isHovered && drag?.active ? 'brightness-95 scale-[0.98]' : ''
                } ${
                  isOrderHighlight ? 'ring-2 ring-inset ring-[#FF6B6B] bg-[#FFE8E5]' : ''
                }`}
              >
                {/* Locked tile */}
                {cell.locked && (
                  <div className="flex flex-col items-center justify-center opacity-85">
                    <Lock className="w-3.5 h-3.5 text-[#8B623D]" />
                    <span className="flex items-center gap-0.5 text-[8px] font-black text-[#7A532F] leading-none mt-0.5">
                      <img src="./assets/icons/special_coins.png" alt="" className="w-2.5 h-2.5 object-contain" />
                      {cell.unlockCost ?? 30}
                    </span>
                  </div>
                )}

                {/* Regular or Special Item */}
                {!cell.locked && def && (
                  <div
                    key={`${cell.animKey ?? 0}`}
                    className={`relative w-[92%] h-[92%] flex items-center justify-center ${
                      isDraggingThis ? 'opacity-25 scale-90' : ''
                    } ${cell.animType === 'merge' ? 'anim-merge-pop' : ''} ${
                      cell.animType === 'spawn' ? 'anim-spawn-bounce' : ''
                    } ${isHinted ? 'anim-hint-wiggle' : ''} ${
                      cooking && !cookReady ? 'anim-cook-wobble' : ''
                    } ${cell.bubble ? 'anim-bubble-float' : ''}`}
                  >
                    <img
                      src={def.icon}
                      alt={def.name}
                      draggable={false}
                      className={`w-full h-full object-contain pointer-events-none drop-shadow-[0_2px_2px_rgba(90,59,40,0.2)] ${
                        cell.cobweb ? 'opacity-70 saturate-75' : ''
                      } ${genCooling ? 'opacity-55 grayscale-[30%]' : ''}`}
                    />

                    {/* Cobweb overlay */}
                    {cell.cobweb && (
                      <svg
                        viewBox="0 0 64 64"
                        className="absolute inset-0 w-full h-full pointer-events-none opacity-85"
                      >
                        <path
                          d="M4 4 L60 60 M60 4 L4 60 M32 2 L32 62 M2 32 L62 32"
                          stroke="#FFFDF9"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                        <circle
                          cx="32"
                          cy="32"
                          r="13"
                          fill="none"
                          stroke="#FFFDF9"
                          strokeWidth="1.5"
                        />
                        <circle
                          cx="32"
                          cy="32"
                          r="24"
                          fill="none"
                          stroke="#FFFDF9"
                          strokeWidth="1.3"
                          strokeDasharray="4 3"
                        />
                      </svg>
                    )}

                    {/* Surprise Bubble overlay */}
                    {cell.bubble && (
                      <>
                        <div className="absolute inset-0 rounded-full border-2 border-[#7CCBFF] bg-gradient-to-br from-white/55 via-[#BAE6FD]/25 to-[#7DD3FC]/40 shadow-[inset_0_2px_6px_rgba(255,255,255,0.85)] pointer-events-none" />
                        <span className="absolute -bottom-0.5 right-0 bg-[#3B9EE8] text-white text-[8px] font-black px-1 rounded-full border border-[#5A3B28] leading-tight">
                          {bubbleSecLeft}s
                        </span>
                      </>
                    )}

                    {/* Generator Lightning Badge */}
                    {def.category === 'generator' && !cell.cobweb && !cell.bubble && (
                      <span
                        className={`absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full border border-[#5A3B28] flex items-center justify-center shadow-sm ${
                          genCooling ? 'bg-[#B8A28B]' : 'bg-[#FFD23F]'
                        }`}
                      >
                        {genCooling ? (
                          <span className="text-[7px] font-black text-white">{genCooldownSec}</span>
                        ) : (
                          <Zap className="w-2.5 h-2.5 fill-[#5A3B28] text-[#5A3B28]" />
                        )}
                      </span>
                    )}

                    {/* Appliance Level / Idle Flame Badge */}
                    {def.category === 'appliance' && !cooking && !cell.cobweb && (
                      <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#FF7B4A] border border-[#5A3B28] flex items-center justify-center shadow-sm">
                        <Flame className="w-2.5 h-2.5 fill-[#FFE66D] text-[#FFE66D]" />
                      </span>
                    )}

                    {/* Cooking in progress / Ready state */}
                    {cooking && (
                      <>
                        {cookReady ? (
                          <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <div className="w-7 h-7 rounded-full bg-[#FFFDF4] border-2 border-[#45C486] flex items-center justify-center shadow-md animate-bounce">
                              <img
                                src={ITEMS[cooking.outputId]?.icon}
                                alt="出锅"
                                className="w-6 h-6 object-contain"
                              />
                            </div>
                            <span className="text-[8px] font-black bg-[#38B778] text-white px-1 rounded-full border border-[#5A3B28] -mt-1">
                              出锅!
                            </span>
                          </div>
                        ) : (
                          <>
                            <span className="anim-steam absolute -top-1 left-1/2 -translate-x-1/2 text-[11px] pointer-events-none">
                              ♨️
                            </span>
                            <div className="absolute bottom-0 left-0.5 right-0.5 h-2 bg-[#5A3B28] rounded-full overflow-hidden p-[1px]">
                              <div
                                className="h-full bg-gradient-to-r from-[#FF9A3C] to-[#FFE066] rounded-full transition-all duration-150"
                                style={{ width: `${Math.round(cookProgress * 100)}%` }}
                              />
                            </div>
                            <span className="absolute -top-0.5 -right-0.5 bg-[#FF6B35] text-white text-[8px] font-black px-1 rounded-full border border-[#5A3B28] leading-tight">
                              {cookSecLeft}s
                            </span>
                          </>
                        )}
                      </>
                    )}

                    {/* Level pip for generators/appliances/specials */}
                    {(def.category === 'generator' ||
                      def.category === 'appliance' ||
                      def.category === 'special') &&
                      !cooking &&
                      !cell.bubble && (
                        <span className="absolute -bottom-0.5 left-0 bg-[#FFF9EE]/95 border border-[#5A3B28] text-[#5A3B28] text-[8px] font-black px-1 rounded-full leading-tight">
                          Lv.{def.level}
                        </span>
                      )}

                    {/* Order Needed Checkmark Badge */}
                    {isNeeded && (
                      <span className="absolute -top-0.5 -left-0.5 w-3.5 h-3.5 rounded-full bg-[#3BB273] border border-[#5A3B28] flex items-center justify-center shadow">
                        <Sparkles className="w-2 h-2 text-white" />
                      </span>
                    )}

                    {/* Cook Target Halo Label while dragging compatible food */}
                    {isCookTarget && (
                      <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#FF6B35] text-white text-[8px] font-black px-1 rounded-full border border-[#5A3B28] z-20">
                        烹饪!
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
          <div className="relative">
            <img
              src={ITEMS[drag.itemId].icon}
              alt={ITEMS[drag.itemId].name}
              className={`w-16 h-16 object-contain drop-shadow-[0_10px_12px_rgba(90,59,40,0.38)] transition-transform ${
                hoverFridge ? 'scale-90' : 'scale-110'
              }`}
            />
            {hoverFridge && (
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#3B9EE8] text-white text-[10px] font-black px-1.5 py-0.5 rounded-full border border-[#5A3B28]">
                放进冰箱
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
