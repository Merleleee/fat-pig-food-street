import React, { useState } from 'react';
import { Check, RefreshCw, Sparkles } from 'lucide-react';
import { ITEMS, PIGEON_CUSTOMERS, getRecipesForInput } from '../game/catalog';
import { canFulfillOrder, countAvailableItems } from '../game/engine';
import { BoardCell, CustomerOrder } from '../game/types';

interface OrderBarProps {
  orders: CustomerOrder[];
  board: BoardCell[];
  isFever: boolean;
  onServeOrder: (orderId: string) => void;
  onRefreshOrder: (orderId: string) => void;
  onHighlightNeeded: (itemId: string) => void;
}

export const OrderBar: React.FC<OrderBarProps> = ({
  orders,
  board,
  isFever,
  onServeOrder,
  onRefreshOrder,
  onHighlightNeeded,
}) => {
  const [tipOrderId, setTipOrderId] = useState<string | null>(null);

  const activeTipOrder = orders.find((o) => o.id === tipOrderId);
  const activeTipCustomer = activeTipOrder
    ? PIGEON_CUSTOMERS.find((c) => c.id === activeTipOrder.customerId)
    : null;

  return (
    <section className="w-full px-2 py-1.5 bg-[#FDF1DC] border-b-2 border-[#D9BC91] shrink-0 relative">
      <div className="grid grid-cols-3 gap-1.5">
        {orders.map((order) => {
          const customer =
            PIGEON_CUSTOMERS.find((c) => c.id === order.customerId) ?? PIGEON_CUSTOMERS[0];
          const ready = canFulfillOrder(board, order);
          const displayCoins = isFever ? order.rewardCoins * 2 : order.rewardCoins;

          return (
            <div
              key={order.id}
              className={`relative rounded-xl border-2 border-[#5A3B28] px-1.5 py-1.5 flex flex-col justify-between transition-all ${
                ready
                  ? 'bg-gradient-to-b from-[#E7FBEF] to-[#CCF3DC] shadow-[0_2px_0_#3E8E63]'
                  : 'bg-[#FFFBF2] shadow-[0_2px_0_#C7A57A]'
              }`}
            >
              {/* Top row: Avatar + Refresh */}
              <div className="flex items-start justify-between gap-1">
                <button
                  onClick={() => setTipOrderId(tipOrderId === order.id ? null : order.id)}
                  className="flex items-center gap-1 min-w-0 text-left"
                  title="查看肥猪食客的话"
                >
                  <img
                    src={customer.avatar}
                    alt={customer.name}
                    className="w-8 h-8 rounded-full border-2 border-[#5A3B28] object-cover shrink-0 bg-[#FFF5E1]"
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] font-black text-[#5A3B28] truncate leading-tight">
                      {customer.name}
                    </div>
                    <div className="flex items-center gap-0.5 text-[10px] font-extrabold text-[#B86A14]">
                      <img src="./assets/icons/special_coins.png" alt="金币" className="w-3 h-3 object-contain inline-block" />
                      <span>{displayCoins}</span>
                      {order.bonusChest && <span title="额外掉落礼盒">🎁</span>}
                      {order.bonusCardPack && <span title="额外掉落明信片包">💌</span>}
                    </div>
                  </div>
                </button>
                <button
                  onClick={() => onRefreshOrder(order.id)}
                  title="免费换一个订单"
                  className="p-0.5 text-[#A48365] hover:text-[#5A3B28] active:rotate-180 transition-transform"
                >
                  <RefreshCw className="w-3 h-3" />
                </button>
              </div>

              {/* Required Dishes */}
              <div className="mt-1 flex items-center justify-center gap-1.5 min-h-[34px]">
                {order.requirements.map((req) => {
                  const def = ITEMS[req.itemId];
                  const have = countAvailableItems(board, req.itemId);
                  const ok = have >= req.count;
                  if (!def) return null;
                  return (
                    <button
                      key={req.itemId}
                      onClick={() => {
                        onHighlightNeeded(req.itemId);
                        setTipOrderId(order.id);
                      }}
                      className={`relative w-8 h-8 rounded-lg border-[1.5px] flex items-center justify-center ${
                        ok
                          ? 'bg-[#D6F7E2] border-[#3E9E68]'
                          : 'bg-[#FFF4DF] border-[#CFAF83]'
                      }`}
                    >
                      <img
                        src={def.icon}
                        alt={def.name}
                        className="w-7 h-7 object-contain pointer-events-none"
                      />
                      {ok && (
                        <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#3BB273] border border-[#5A3B28] flex items-center justify-center">
                          <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Serve CTA if ready */}
              {ready ? (
                <button
                  onClick={() => {
                    setTipOrderId(null);
                    onServeOrder(order.id);
                  }}
                  className="mt-1 w-full py-0.5 rounded-lg bg-gradient-to-r from-[#45C486] to-[#2EB071] text-white text-[11px] font-black border-[1.5px] border-[#5A3B28] shadow-[0_2px_0_#5A3B28] active:translate-y-0.5 flex items-center justify-center gap-0.5"
                >
                  <Sparkles className="w-3 h-3" />
                  上菜！
                </button>
              ) : (
                <div className="mt-1 text-center text-[9px] font-bold text-[#9C7B5C] truncate">
                  {order.requirements.map((r) => ITEMS[r.itemId]?.name).join(' + ')}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Cute Speech Bubble Tooltip when clicking a customer or item */}
      {activeTipOrder && activeTipCustomer && (
        <div
          onClick={() => setTipOrderId(null)}
          className="absolute left-2 right-2 top-full mt-1 z-30 bg-[#FFFDF7] border-2 border-[#5A3B28] rounded-2xl p-2.5 shadow-[0_4px_0_#5A3B28,0_10px_24px_rgba(90,59,40,0.2)]"
        >
          <div className="flex items-start gap-2">
            <img
              src={activeTipCustomer.avatar}
              alt={activeTipCustomer.name}
              className="w-10 h-10 rounded-full border-2 border-[#5A3B28] shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#5A3B28]">
                  {activeTipCustomer.name} ·{' '}
                  <span className="text-[#A87544] font-bold">{activeTipCustomer.title}</span>
                </span>
                <span className="text-[10px] text-[#A48365]">点此关闭</span>
              </div>
              <p className="text-[11px] text-[#6E492B] mt-0.5 leading-snug">
                “{activeTipOrder.quote}”
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {activeTipOrder.requirements.map((req) => {
                  const def = ITEMS[req.itemId];
                  if (!def) return null;
                  // Provide helpful synthesis/cook hint!
                  let hint = '';
                  if (def.category === 'veg') hint = `蔬菜果篮合成 Lv.${def.level}`;
                  else if (def.category === 'meat') hint = `海陆冷鲜箱合成 Lv.${def.level}`;
                  else if (def.category === 'cafe') hint = `咖啡茶饮柜合成 Lv.${def.level}`;
                  else if (def.category === 'boba') hint = `奶茶手摇吧合成 Lv.${def.level}`;
                  else if (def.category === 'cooked') hint = def.desc.split('！')[0];
                  else {
                    const recs = getRecipesForInput(def.id);
                    hint = recs.length > 0 ? recs[0].label : def.desc;
                  }
                  return (
                    <span
                      key={req.itemId}
                      className="text-[10px] font-bold bg-[#FFF1D6] text-[#7A4B1E] border border-[#D7B280] rounded-lg px-1.5 py-0.5"
                    >
                      {def.name}：{hint}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
