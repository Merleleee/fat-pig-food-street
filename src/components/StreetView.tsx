import React, { useState } from 'react';
import { Hammer, Moon, Snowflake, Sparkles, Star, Sun } from 'lucide-react';
import { ITEMS, STREET_STALLS } from '../game/catalog';
import { GameState, StreetId, StreetStallDef } from '../game/types';

interface StreetViewProps {
  state: GameState;
  onSelectStreet: (streetId: StreetId) => void;
  onUpgradeStall: (stallId: string) => void;
  onToggleNightMode: () => void;
  onToggleSnowEffect: () => void;
  onPetStreetPig: (name: string) => void;
  onBackToKitchen: () => void;
}

const WALKING_PIGS_BY_STREET: Record<
  StreetId,
  { id: string; name: string; img: string; top: string; left: string; say: string }[]
> = {
  old_street: [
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
  ],
  sakura_street: [
    {
      id: 'walk_s1',
      name: '奶茶甜品猪',
      img: './assets/icons/mascot_pink.png',
      top: '64%',
      left: '50%',
      say: '樱花树下喝波霸奶茶超幸福！',
    },
    {
      id: 'walk_s2',
      name: '烘焙主厨猪',
      img: './assets/icons/mascot_chef.png',
      top: '83%',
      left: '53%',
      say: '草莓水果塔刚刚出炉啦~',
    },
  ],
};

const SNOWFLAKES = Array.from({ length: 22 }, (_, i) => ({
  id: i,
  left: `${(i * 17 + 5) % 96}%`,
  delay: `${(i * 0.45) % 4}s`,
  dur: `${3.4 + (i % 4) * 0.9}s`,
  size: i % 3 === 0 ? 12 : 8,
}));

export const StreetView: React.FC<StreetViewProps> = ({
  state,
  onSelectStreet,
  onUpgradeStall,
  onToggleNightMode,
  onToggleSnowEffect,
  onPetStreetPig,
  onBackToKitchen,
}) => {
  const [selectedStallId, setSelectedStallId] = useState<string | null>(null);
  const [bubblePig, setBubblePig] = useState<string | null>(null);

  const activeStreet = state.activeStreetId ?? 'old_street';
  const streetStalls = STREET_STALLS.filter((s) => s.streetId === activeStreet);
  const selectedStall: StreetStallDef | undefined = STREET_STALLS.find(
    (s) => s.id === selectedStallId
  );

  const streetStars = streetStalls.reduce((acc, s) => acc + (state.stallLevels[s.id] ?? 0), 0);
  const streetMaxStars = streetStalls.length * 3;
  const hasXmasHouse = state.unlockedDecorations.includes('dec_xmas_house');
  const walkingPigs = WALKING_PIGS_BY_STREET[activeStreet];

  const oldStreetUpgradeable = STREET_STALLS.filter(
    (s) => s.streetId === 'old_street' && s.levels[(state.stallLevels[s.id] ?? 0) + 1]?.cost <= state.coins
  ).length;
  const sakuraUpgradeable = STREET_STALLS.filter(
    (s) => s.streetId === 'sakura_street' && s.levels[(state.stallLevels[s.id] ?? 0) + 1]?.cost <= state.coins
  ).length;

  return (
    <div className="relative flex-1 w-full overflow-hidden bg-[#F3DFC1]">
      {/* Street Panorama Background */}
      <img
        src={activeStreet === 'old_street' ? './assets/street_bg.jpg' : './assets/sakura_street_bg.jpg'}
        alt={activeStreet === 'old_street' ? '烟火老街全景' : '樱花甜品街全景'}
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
              activeStreet === 'sakura_street'
                ? 'radial-gradient(circle at 50% 24%, rgba(255, 165, 200, 0.34), transparent 55%), linear-gradient(to bottom, rgba(35, 18, 52, 0.42), rgba(55, 24, 40, 0.2))'
                : 'radial-gradient(circle at 50% 22%, rgba(255, 190, 85, 0.35), transparent 55%), radial-gradient(circle at 25% 50%, rgba(255, 165, 65, 0.25), transparent 45%), radial-gradient(circle at 75% 45%, rgba(255, 120, 65, 0.25), transparent 45%), linear-gradient(to bottom, rgba(25, 18, 48, 0.42), rgba(45, 22, 16, 0.18))',
          }}
        />
      )}

      {/* Optional Falling Snow (from Christmas Event Landmark!) or Sakura Petals */}
      {state.snowEffectOnStreet && hasXmasHouse && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-20">
          {SNOWFLAKES.map((sf) => (
            <span
              key={sf.id}
              style={{
                left: sf.left,
                top: '-16px',
                fontSize: `${sf.size}px`,
                animation: `snowFall ${sf.dur} linear ${sf.delay} infinite`,
              }}
              className="absolute text-white drop-shadow-[0_1px_2px_rgba(70,110,160,0.6)]"
            >
              ❄️
            </span>
          ))}
        </div>
      )}

      {activeStreet === 'sakura_street' && !state.snowEffectOnStreet && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
          {SNOWFLAKES.slice(0, 14).map((sf) => (
            <span
              key={sf.id}
              style={{
                left: sf.left,
                top: '-16px',
                fontSize: `${sf.size + 1}px`,
                animation: `snowFall ${sf.dur} linear ${sf.delay} infinite`,
              }}
              className="absolute opacity-80"
            >
              🌸
            </span>
          ))}
        </div>
      )}

      {/* Top Street Switcher + Day/Night Toggle */}
      <div className="absolute top-2 left-2 right-2 z-20 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-1.5">
          {/* Two-Street Switcher Pill */}
          <div className="flex items-center bg-[#FFF9EE]/95 border-2 border-[#5A3B28] rounded-full p-0.5 shadow-[0_3px_0_#5A3B28]">
            <button
              onClick={() => {
                setSelectedStallId(null);
                onSelectStreet('old_street');
              }}
              className={`relative px-2.5 py-1 rounded-full text-[11px] font-black transition-all ${
                activeStreet === 'old_street'
                  ? 'bg-[#FFB84C] text-[#5A3B28]'
                  : 'text-[#8E623E]'
              }`}
            >
              🏮 烟火老街
              {oldStreetUpgradeable > 0 && activeStreet !== 'old_street' && (
                <span className="ml-1 inline-block w-2 h-2 rounded-full bg-[#E54B3C]" />
              )}
            </button>
            <button
              onClick={() => {
                setSelectedStallId(null);
                onSelectStreet('sakura_street');
              }}
              className={`relative px-2.5 py-1 rounded-full text-[11px] font-black transition-all ${
                activeStreet === 'sakura_street'
                  ? 'bg-[#FF9EC4] text-[#5A3B28]'
                  : 'text-[#8E623E]'
              }`}
            >
              🌸 樱花甜品街
              {sakuraUpgradeable > 0 && activeStreet !== 'sakura_street' && (
                <span className="ml-1 inline-block w-2 h-2 rounded-full bg-[#E54B3C]" />
              )}
            </button>
          </div>

          <button
            onClick={onToggleNightMode}
            className="flex items-center gap-1 bg-[#FFF9EE]/95 border-2 border-[#5A3B28] rounded-full px-2.5 py-1.5 shadow-[0_3px_0_#5A3B28] active:translate-y-0.5 text-[11px] font-black text-[#5A3B28] shrink-0"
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

        {/* Prosperity Badge */}
        <div className="self-start bg-[#FFF9EE]/90 border-[1.5px] border-[#5A3B28] rounded-full px-2.5 py-0.5 text-[10px] font-black text-[#7A4B1E] shadow-sm">
          {activeStreet === 'old_street' ? '烟火老街' : '樱花甜品街'}繁荣度：{streetStars}/{streetMaxStars} ⭐
        </div>
      </div>

      {/* Christmas Event Unlocked Landmark Decoration! */}
      {hasXmasHouse && (
        <button
          onClick={onToggleSnowEffect}
          style={{ left: '50%', top: '31%' }}
          className="absolute -translate-x-1/2 -translate-y-1/2 z-10 group flex flex-col items-center"
          title="点击切换下雪特效并领圣诞小费"
        >
          <img
            src="./assets/stalls/dec_xmas_house.png"
            alt="圣诞肥猪姜饼屋"
            className="w-24 h-24 object-contain drop-shadow-[0_6px_8px_rgba(90,59,40,0.38)] group-hover:scale-105 transition-transform"
          />
          <span className="-mt-2 bg-[#D94E4E] text-white border-[1.5px] border-[#5A3B28] rounded-full px-2 py-0.5 text-[9px] font-black shadow inline-flex items-center gap-0.5">
            <Snowflake className="w-2.5 h-2.5" />
            {state.snowEffectOnStreet ? '下雪中 · 点我停雪' : '圣诞姜饼屋 · 点我下雪'}
          </span>
        </button>
      )}

      {/* Interactive Stalls Positioned Along Active Street */}
      {streetStalls.map((stall) => {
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
                <div className="w-24 h-20 rounded-2xl border-2 border-dashed border-[#5A3B28] bg-[#FFF5E2]/88 backdrop-blur-[1px] flex flex-col items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                  <Hammer
                    className={`w-5 h-5 ${
                      canAfford ? 'text-[#E56B3C] animate-bounce' : 'text-[#9B7857]'
                    }`}
                  />
                  <span className="text-[10px] font-black text-[#5A3B28] mt-0.5 px-1 text-center leading-tight">
                    {stall.name}
                  </span>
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

      {/* Strolling Fat Pig Mascots */}
      {walkingPigs.map((pig) => (
        <div
          key={pig.id}
          style={{ top: pig.top, left: pig.left }}
          className="absolute -translate-x-1/2 -translate-y-1/2 z-10 flex flex-col items-center"
        >
          {(bubblePig === pig.id || (bubblePig === null && pig.id === walkingPigs[0].id)) && (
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

      {/* Quick Back-to-Kitchen Pill */}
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
                        onClick={() => onUpgradeStall(selectedStall.id)}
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
