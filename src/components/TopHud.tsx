import React from 'react';
import { Flame, SlidersHorizontal, Volume2, VolumeX, Zap } from 'lucide-react';
import { GameState } from '../game/types';

interface TopHudProps {
  state: GameState;
  now: number;
  onOpenSwitches: () => void;
  onToggleSound: () => void;
  onFreeRefillEnergy: () => void;
  onTriggerFever: () => void;
}

export const TopHud: React.FC<TopHudProps> = ({
  state,
  now,
  onOpenSwitches,
  onToggleSound,
  onFreeRefillEnergy,
  onTriggerFever,
}) => {
  const isInfinite = state.settings.staminaMode === 'infinite';
  const isFeverActive = Boolean(state.feverEndsAt && state.feverEndsAt > now);
  const feverRemainingSec = isFeverActive
    ? Math.max(0, Math.ceil(((state.feverEndsAt ?? now) - now) / 1000))
    : 0;
  const feverPct = isFeverActive
    ? Math.max(0, Math.min(100, (((state.feverEndsAt ?? now) - now) / 30000) * 100))
    : Math.min(100, state.fever);

  return (
    <header className="w-full px-2.5 pt-2 pb-1.5 bg-gradient-to-b from-[#FDE7C3] to-[#F7D7A7] border-b-2 border-[#5A3B28] shrink-0">
      {/* Row 1: Day, Currency, Energy, Switches */}
      <div className="flex items-center justify-between gap-1.5">
        {/* Day badge */}
        <div className="flex items-center gap-1 bg-[#FFF9EE] border-2 border-[#5A3B28] rounded-full px-2 py-0.5 shadow-[0_2px_0_#5A3B28] shrink-0">
          <span className="text-[11px] font-black text-[#D95B38] whitespace-nowrap">第{state.day}天</span>
          <span className="text-[10px] font-bold text-[#8B5E3C] bg-[#F5E3C3] px-1.5 rounded-full whitespace-nowrap">
            {state.dayOrdersCompleted}/{state.dayOrdersTarget}
          </span>
        </div>

        {/* Coins & Gems */}
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 bg-[#FFF9EE] border-2 border-[#5A3B28] rounded-full px-2 py-0.5 shadow-[0_2px_0_#5A3B28]">
            <img src="./assets/icons/special_coins.png" alt="金币" className="w-4 h-4 object-contain" />
            <span className="text-xs font-black text-[#6E441E] tabular-nums">{state.coins}</span>
          </div>
          <div className="hidden xs:flex sm:flex items-center gap-1 bg-[#FFF9EE] border-2 border-[#5A3B28] rounded-full px-2 py-0.5 shadow-[0_2px_0_#5A3B28]">
            <span className="text-xs leading-none">💎</span>
            <span className="text-xs font-black text-[#4B75B8] tabular-nums">{state.gems}</span>
          </div>
        </div>

        {/* Energy pill */}
        <div className="flex items-center gap-1">
          {isInfinite ? (
            <button
              onClick={onOpenSwitches}
              title="当前为无限体力模式，点击调整开关"
              className="flex items-center gap-1 bg-gradient-to-r from-[#52C693] to-[#3FB280] text-white border-2 border-[#5A3B28] rounded-full px-2 py-0.5 shadow-[0_2px_0_#5A3B28] active:translate-y-0.5"
            >
              <Zap className="w-3.5 h-3.5 fill-[#FFE66D] text-[#FFE66D]" />
              <span className="text-xs font-black tracking-wide">无限</span>
            </button>
          ) : (
            <div className="flex items-center gap-1 bg-[#FFF9EE] border-2 border-[#5A3B28] rounded-full pl-2 pr-1 py-0.5 shadow-[0_2px_0_#5A3B28]">
              <Zap className="w-3.5 h-3.5 fill-[#FFB830] text-[#D97706]" />
              <span className="text-xs font-black text-[#5A3B28] tabular-nums">
                {state.energy}
              </span>
              <button
                onClick={onFreeRefillEnergy}
                title="免费补满体力"
                className="ml-0.5 text-[10px] font-black bg-[#63C796] text-white border border-[#5A3B28] rounded-full px-1.5 leading-4 active:scale-95"
              >
                +满
              </button>
            </div>
          )}

          {/* Switches Quick Button */}
          <button
            onClick={onOpenSwitches}
            aria-label="畅玩开关"
            className="flex items-center gap-1 bg-[#FFB84C] hover:bg-[#FFC466] text-[#5A3B28] border-2 border-[#5A3B28] rounded-full px-2 py-0.5 shadow-[0_2px_0_#5A3B28] active:translate-y-0.5"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="text-[11px] font-black">开关</span>
          </button>

          {/* Sound Toggle */}
          <button
            onClick={onToggleSound}
            aria-label="音效开关"
            className="p-1 bg-[#FFF9EE] text-[#5A3B28] border-2 border-[#5A3B28] rounded-full shadow-[0_2px_0_#5A3B28] active:translate-y-0.5"
          >
            {state.settings.soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-[#A68A73]" />
            )}
          </button>
        </div>
      </div>

      {/* Row 2: Fever Mode (爆炒时刻) Bar + Cooldown Badge */}
      <div className="mt-1.5 flex items-center gap-2">
        <div className="flex-1 relative h-5 bg-[#EBD3AE] border-2 border-[#5A3B28] rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              isFeverActive
                ? 'bg-gradient-to-r from-[#FF5E3A] via-[#FF9A2E] to-[#FFD23F]'
                : state.fever >= 100
                ? 'bg-gradient-to-r from-[#FF7B3A] to-[#FFC845]'
                : 'bg-gradient-to-r from-[#FFA052] to-[#FFC966]'
            }`}
            style={{ width: `${feverPct}%` }}
          />
          <div className="absolute inset-0 flex items-center justify-center px-2">
            {isFeverActive ? (
              <span className="text-[10px] font-black text-white drop-shadow-[0_1px_1px_#5A3B28] flex items-center gap-1">
                <Flame className="w-3 h-3 fill-yellow-200 text-yellow-200 animate-bounce" />
                爆炒时刻！0秒出锅 + 金币翻倍 ({feverRemainingSec}s)
              </span>
            ) : state.fever >= 100 ? (
              <button
                onClick={onTriggerFever}
                className="w-full h-full flex items-center justify-center gap-1 text-[11px] font-black text-[#5A3B28] animate-pulse"
              >
                <Flame className="w-3.5 h-3.5 fill-[#FF4D2D] text-[#FF4D2D]" />
                火候已满！点此开启【爆炒时刻】
              </button>
            ) : (
              <span className="text-[10px] font-extrabold text-[#6E441E] flex items-center gap-1">
                <Flame className="w-3 h-3 text-[#E56B3C]" />
                爆炒火候 {Math.floor(state.fever)}%
              </span>
            )}
          </div>
        </div>

        {/* Tiny Cooldown Mode indicator */}
        <button
          onClick={onOpenSwitches}
          className="shrink-0 text-[10px] font-black px-2 py-0.5 rounded-full border-2 border-[#5A3B28] bg-[#FFF8EB] text-[#7A4F2B]"
        >
          {state.settings.cookCooldownMode === 'instant'
            ? '⚡0秒出餐'
            : state.settings.cookCooldownMode === 'short'
            ? '⏱️轻松冷却'
            : '🕰️经典冷却'}
        </button>
      </div>
    </header>
  );
};
