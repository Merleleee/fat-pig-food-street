import React, { useState } from 'react';
import { Hammer, Moon, Sparkles, Star, Sun } from 'lucide-react';
import { ITEMS, STREET_STALLS } from '../game/catalog';
import { GameState, StreetStallDef } from '../game/types';

interface StreetViewProps {
  state: GameState;
  onUpgradeStall: (stallId: string) => void;
  onToggleNightMode: () => void;
  onPetStreetPig: (name: string) => void;
  onBackToKitchen: () => void;
}

const WALKING_PIGS = [
  {
    id: 'walk_1',
    name: '溜达小肥猪',
    img: './assets/icons/mascot_pink.png',
    top: '65%',
    left: '51%',
    say: '烤肠好香呀哼哼~',
  },
  {
    id: 'walk_2',
    name: '巡街大厨猪',
    img: './assets/icons/mascot_chef.png',
    top: '83%',
    left: '52%',
    say: '今天也要用心做美食！',
  },
];

export const StreetView: React.FC<StreetViewProps> = ({
  state,
  onUpgradeStall,
  onToggleNightMode,
  onPetStreetPig,
  onBackToKitchen,
}) => {
  const [selectedStallId, setSelectedStallId] = useState<string | null>(null);
  const [bubblePig, setBubblePig] = useState<string | null>('walk_1');

  const selectedStall: StreetStallDef | undefined = STREET_STALLS.find(
    (s) => s.id === selectedStallId
  );

  const totalStars = Object.values(state.stallLevels).reduce((a, b) => a + b, 0);
  const maxStars = STREET_STALLS.length * 3;

  return (
    <div className="relative flex-1 w-full overflow-hidden bg-[#F3DFC1]">
      {/* Illustrated Cozy Food Street Background */}
      <img
        src="./assets/street_bg.jpg"
        alt="肥猪美食街全景"
        className={`w-full h-full object-cover transition-all duration-700 ${
          state.settings.nightModeStreet ? 'brightness-[0.72] saturate-125 contrast-105' : ''
        }`}
      />

      {/* Warm Night Lantern Glow Overlay */}
      {state.settings.nightModeStreet && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-700"
          style={{
            background:
              'radial-gradient(circle at 50% 22%, rgba(255, 190, 85, 0.35), transparent 55%), radial-gradient(circle at 25% 50%, rgba(255, 165, 65, 0.25), transparent 45%), radial-gradient(circle at 75% 45%, rgba(255, 120, 65, 0.25), transparent 45%), linear-gradient(to bottom, rgba(25, 18, 48, 0.42), rgba(45, 22, 16, 0.18))',
          }}
        />
      )}

      {/* Top Floating Street Header */}
      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between z-20">
        <div className="bg-[#FFF9EE]/95 border-2 border-[#5A3B28] rounded-2xl px-3 py-1 shadow-[0_3px_0_#5A3B28]">
          <div className="text-xs font-black text-[#5A3B28] flex items-center gap-1">
            🏮 肥猪美食街
            <span className="text-[10px] bg-[#FFE4A0] px-1.5 rounded-full text-[#8B4D12]">
              繁荣度 {totalStars}/{maxStars}⭐
            </span>
          </div>
          <div className="text-[10px] font-bold text-[#8E623E]">
            点击任意店铺升级，解锁厨具与美食街新风貌
          </div>
        </div>

        <button
          onClick={onToggleNightMode}
          className="flex items-center gap-1 bg-[#FFF9EE]/95 border-2 border-[#5A3B28] rounded-full px-2.5 py-1.5 shadow-[0_3px_0_#5A3B28] active:translate-y-0.5 text-xs font-black text-[#5A3B28]"
        >
          {state.settings.nightModeStreet ? (
            <>
              <Sun className="w-3.5 h-3.5 text-[#F59E0B]" /> 日景
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-[#6366F1]" /> 夜市
            </>
          )}
        </button>
      </div>

      {/* Interactive Stalls Positioned Along Street */}
      {STREET_STALLS.map((stall) => {
        const level = state.stallLevels[stall.id] ?? 0;
        const nextLevelDef = stall.levels[level + 1];
        const canAfford = nextLevelDef ? state.coins >= nextLevelDef.cost : false;

        return (
          <button
            key={stall.id}
            onClick={() => setSelectedStallId(stall.id)}
            style={{ left: `${stall.posX}%`, top: `${stall.posY}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-10 group focus:outline-none"
          >
            {level === 0 ? (
              <div className="flex flex-col items-center">
                <div className="w-24 h-20 rounded-2xl border-2 border-dashed border-[#5A3B28] bg-[#FFF5E2]/85 backdrop-blur-[1px] flex flex-col items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                  <Hammer
                    className={`w-6 h-6 ${
                      canAfford ? 'text-[#E56B3C] animate-bounce' : 'text-[#9B7857]'
                    }`}
                  />
                  <span className="text-[10px] font-black text-[#5A3B28] mt-0.5">{stall.name}</span>
                  {nextLevelDef && (
                    <span
                      className={`inline-flex items-center gap-0.5 text-[10px] font-extrabold px-1.5 rounded-full mt-0.5 ${
                        canAfford ? 'bg-[#45C486] text-white' : 'bg-[#EAD5B5] text-[#7D5A38]'
                      }`}
                    >
                      <img src="./assets/icons/special_coins.png" alt="" className="w-3 h-3 object-contain" />
                      {nextLevelDef.cost} 建造
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="relative flex flex-col items-center">
                <img
                  src={stall.image}
                  alt={stall.name}
                  className={`w-32 h-32 object-contain drop-shadow-[0_6px_8px_rgba(90,59,40,0.35)] group-hover:scale-105 transition-transform ${
                    level === 3 ? 'scale-105' : level === 1 ? 'scale-95' : 'scale-100'
                  }`}
                />
                {/* Stall Label & Stars */}
                <div className="-mt-3 bg-[#FFF9EE]/95 border-2 border-[#5A3B28] rounded-full px-2 py-0.5 shadow-[0_2px_0_#5A3B28] flex items-center gap-1">
                  <span className="text-[10px] font-black text-[#5A3B28] whitespace-nowrap">
                    {stall.name}
                  </span>
                  <span className="flex items-center text-[#F59E0B]">
                    {Array.from({ length: level }).map((_, i) => (
                      <Star key={i} className="w-2.5 h-2.5 fill-[#FBBF24] text-[#D97706]" />
                    ))}
                  </span>
                </div>
                {canAfford && nextLevelDef && (
                  <span className="absolute -top-1 right-1 bg-[#45C486] text-white text-[9px] font-black border-[1.5px] border-[#5A3B28] rounded-full px-1.5 py-0.5 animate-bounce shadow">
                    可升级!
                  </span>
                )}
              </div>
            )}
          </button>
        );
      })}

      {/* Strolling Fat Pig Mascots (Tap for love & coin tip!) */}
      {WALKING_PIGS.map((pig) => (
        <div
          key={pig.id}
          style={{ top: pig.top, left: pig.left }}
          className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
        >
          {bubblePig === pig.id && (
            <div className="mb-1 whitespace-nowrap bg-[#FFFDF7] border-[1.5px] border-[#5A3B28] rounded-xl px-2 py-0.5 text-[10px] font-bold text-[#5A3B28] shadow">
              {pig.say}
            </div>
          )}
          <button
            onClick={() => {
              setBubblePig(pig.id);
              onPetStreetPig(pig.name);
            }}
            className="anim-pigeon-waddle active:scale-125 transition-transform"
            title="摸摸肥猪领小费"
          >
            <img
              src={pig.img}
              alt={pig.name}
              className="w-14 h-14 object-contain drop-shadow-[0_4px_4px_rgba(90,59,40,0.3)]"
            />
          </button>
        </div>
      ))}

      {/* Quick Back-to-Kitchen Floating Pill */}
      {!selectedStall && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20">
          <button
            onClick={onBackToKitchen}
            className="cozy-btn bg-gradient-to-r from-[#FFB84C] to-[#FF9B3D] text-[#5A3B28] font-black text-xs px-5 py-2 rounded-full flex items-center gap-1.5"
          >
            🍳 返回厨房继续合成
          </button>
        </div>
      )}

      {/* Selected Stall Upgrade Sheet */}
      {selectedStall && (
        <div
          onClick={() => setSelectedStallId(null)}
          className="absolute inset-0 z-30 bg-black/30 flex items-end justify-center p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[400px] bg-[#FFF9EE] border-2 border-[#5A3B28] rounded-3xl p-4 shadow-[0_6px_0_#5A3B28]"
          >
            {(() => {
              const curLv = state.stallLevels[selectedStall.id] ?? 0;
              const curInfo = selectedStall.levels[curLv];
              const nextInfo = selectedStall.levels[curLv + 1];
              const canAfford = nextInfo ? state.coins >= nextInfo.cost : false;
              const rewardDef = nextInfo?.rewardItemId ? ITEMS[nextInfo.rewardItemId] : null;

              return (
                <>
                  <div className="flex items-center gap-3">
                    <div className="w-20 h-20 rounded-2xl bg-[#FCEBD0] border-2 border-[#5A3B28] flex items-center justify-center shrink-0">
                      <img
                        src={selectedStall.image}
                        alt={selectedStall.name}
                        className="w-18 h-18 object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <h3 className="text-base font-black text-[#5A3B28]">
                          {selectedStall.name}
                        </h3>
                        <span className="text-xs font-black bg-[#FFE39A] text-[#7D4B16] px-2 py-0.5 rounded-full border border-[#5A3B28]">
                          Lv.{curLv}/3
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#9C6638] mt-0.5">{curInfo.name}</p>
                      <p className="text-[11px] text-[#735134] mt-1 leading-snug">
                        {selectedStall.desc}
                      </p>
                    </div>
                  </div>

                  {nextInfo ? (
                    <div className="mt-3 bg-[#FFF2D9] border-2 border-[#DEC094] rounded-2xl p-2.5">
                      <div className="text-xs font-black text-[#5A3B28] flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-[#E57B2C]" />
                        下一阶段：{nextInfo.name}
                      </div>
                      <p className="text-[11px] text-[#7D5836] mt-0.5">{nextInfo.tagline}</p>
                      {rewardDef && (
                        <div className="mt-2 flex items-center gap-2 bg-[#FFFBF2] border border-[#E0C398] rounded-xl px-2 py-1">
                          <img
                            src={rewardDef.icon}
                            alt={rewardDef.name}
                            className="w-7 h-7 object-contain"
                          />
                          <span className="text-[11px] font-extrabold text-[#5A3B28]">
                            升级赠送棋盘道具：【{rewardDef.name}】
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-3 bg-[#E7FBEF] border-2 border-[#45C486] rounded-2xl p-2.5 text-center text-xs font-black text-[#267A4F]">
                      🎉 该店铺已装修至最高星级！整条街因它蓬荜生辉！
                    </div>
                  )}

                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={() => setSelectedStallId(null)}
                      className="flex-1 py-2 rounded-xl border-2 border-[#5A3B28] bg-[#F5E6CC] text-xs font-black text-[#5A3B28]"
                    >
                      先逛逛
                    </button>
                    {nextInfo && (
                      <button
                        disabled={!canAfford}
                        onClick={() => {
                          onUpgradeStall(selectedStall.id);
                        }}
                        className={`flex-[2] py-2 rounded-xl border-2 border-[#5A3B28] text-xs font-black shadow-[0_3px_0_#5A3B28] active:translate-y-0.5 ${
                          canAfford
                            ? 'bg-gradient-to-r from-[#50C88B] to-[#34B072] text-white'
                            : 'bg-[#DFD2BE] text-[#96836E] shadow-none cursor-not-allowed'
                        }`}
                      >
                        {canAfford
                          ? `${nextInfo.cost} 金币 立即${curLv === 0 ? '建造' : '升级'}`
                          : `还差 ${nextInfo.cost - state.coins} 金币`}
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
