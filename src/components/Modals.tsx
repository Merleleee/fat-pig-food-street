import React, { useState } from 'react';
import { BookOpen, Copy, Download, Gift, RefreshCw, RotateCcw, Sparkles, Upload, X } from 'lucide-react';
import {
  CODEX_CHAINS,
  COOK_RECIPES,
  ITEMS,
  PIGEON_CUSTOMERS,
  POSTCARDS,
} from '../game/catalog';
import { exportSaveCode } from '../game/engine';
import { GameState, PlaySettings } from '../game/types';

interface PlaySwitchesModalProps {
  state: GameState;
  appVersion: string;
  onCheckUpdate: () => void;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<PlaySettings>) => void;
  onFreeRefillEnergy: () => void;
  onImportCode: (code: string) => boolean;
  onResetGame: () => void;
}

export const PlaySwitchesModal: React.FC<PlaySwitchesModalProps> = ({
  state,
  appVersion,
  onCheckUpdate,
  onClose,
  onUpdateSettings,
  onFreeRefillEnergy,
  onImportCode,
  onResetGame,
}) => {
  const { settings } = state;
  const [showBackup, setShowBackup] = useState(false);
  const [importText, setImportText] = useState('');
  const [backupMsg, setBackupMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const applyPreset = (preset: 'full_free' | 'cozy' | 'classic') => {
    if (preset === 'full_free') {
      onUpdateSettings({
        staminaMode: 'infinite',
        cookCooldownMode: 'instant',
        generatorCooldownMode: 'none',
      });
    } else if (preset === 'cozy') {
      onUpdateSettings({
        staminaMode: 'infinite',
        cookCooldownMode: 'short',
        generatorCooldownMode: 'none',
      });
    } else {
      onUpdateSettings({
        staminaMode: 'classic',
        cookCooldownMode: 'classic',
        generatorCooldownMode: 'classic',
      });
    }
  };

  const handleCopySave = () => {
    const code = exportSaveCode(state);
    navigator.clipboard?.writeText(code).then(
      () => setBackupMsg('存档码已复制到剪贴板，发给自己保存即可！'),
      () => setBackupMsg('复制失败，请手动复制下方存档码。')
    );
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[400px] max-h-[88vh] overflow-y-auto no-scrollbar bg-[#FFF9EE] border-[2.5px] border-[#5A3B28] rounded-3xl p-4 shadow-[0_6px_0_#5A3B28]"
      >
        <div className="flex items-center justify-between pb-2 border-b-2 border-[#EAD4B2]">
          <div>
            <h2 className="text-base font-black text-[#5A3B28]">🎛️ 体力与冷却畅玩开关</h2>
            <p className="text-[11px] font-bold text-[#8E6542]">
              随时自由切换，想怎么玩就怎么玩！
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-[#F5E3C3] border-2 border-[#5A3B28] text-[#5A3B28]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* One-Click Presets */}
        <div className="mt-3">
          <div className="text-[11px] font-black text-[#7A512E] mb-1.5">✨ 一键切换手感方案</div>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              onClick={() => applyPreset('full_free')}
              className={`py-2 px-1 rounded-xl border-2 border-[#5A3B28] text-center transition-all ${
                settings.staminaMode === 'infinite' && settings.cookCooldownMode === 'instant'
                  ? 'bg-[#50C88B] text-white shadow-[0_2px_0_#5A3B28]'
                  : 'bg-[#FFF3DC] text-[#5A3B28]'
              }`}
            >
              <div className="text-xs font-black">👑 彻底畅玩</div>
              <div className="text-[9px] opacity-90 mt-0.5">无限体力·0秒出餐</div>
            </button>
            <button
              onClick={() => applyPreset('cozy')}
              className={`py-2 px-1 rounded-xl border-2 border-[#5A3B28] text-center transition-all ${
                settings.staminaMode === 'infinite' && settings.cookCooldownMode === 'short'
                  ? 'bg-[#FFB84C] text-[#5A3B28] shadow-[0_2px_0_#5A3B28]'
                  : 'bg-[#FFF3DC] text-[#5A3B28]'
              }`}
            >
              <div className="text-xs font-black">🌟 治愈推荐</div>
              <div className="text-[9px] opacity-90 mt-0.5">无限体力·短烹饪</div>
            </button>
            <button
              onClick={() => applyPreset('classic')}
              className={`py-2 px-1 rounded-xl border-2 border-[#5A3B28] text-center transition-all ${
                settings.staminaMode === 'classic' && settings.cookCooldownMode === 'classic'
                  ? 'bg-[#8E6542] text-white shadow-[0_2px_0_#5A3B28]'
                  : 'bg-[#FFF3DC] text-[#5A3B28]'
              }`}
            >
              <div className="text-xs font-black">🕰️ 经典节奏</div>
              <div className="text-[9px] opacity-90 mt-0.5">原版体力与CD</div>
            </button>
          </div>
        </div>

        {/* Fine-Grained Switches */}
        <div className="mt-3.5 space-y-2.5">
          {/* 1. Stamina Switch */}
          <div className="bg-[#FFF2DB] border-2 border-[#DFC295] rounded-2xl p-2.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-black text-[#5A3B28]">⚡ 体力限制开关</div>
                <div className="text-[10px] text-[#8B623D]">
                  {settings.staminaMode === 'infinite'
                    ? '无限闪电，点菜篮永不耗体力！'
                    : '100点上限，2分钟回1点（也可随时免费补满）'}
                </div>
              </div>
              <div className="flex bg-[#E8D2AE] rounded-full p-0.5 border border-[#5A3B28]">
                <button
                  onClick={() => onUpdateSettings({ staminaMode: 'infinite' })}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                    settings.staminaMode === 'infinite'
                      ? 'bg-[#45C486] text-white'
                      : 'text-[#6E492B]'
                  }`}
                >
                  无限
                </button>
                <button
                  onClick={() => onUpdateSettings({ staminaMode: 'classic' })}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                    settings.staminaMode === 'classic'
                      ? 'bg-[#D97706] text-white'
                      : 'text-[#6E492B]'
                  }`}
                >
                  经典
                </button>
              </div>
            </div>
            {settings.staminaMode === 'classic' && (
              <button
                onClick={onFreeRefillEnergy}
                className="mt-2 w-full py-1 rounded-xl bg-[#50C88B] text-white text-[11px] font-black border border-[#5A3B28]"
              >
                🥤 免费喝一瓶猪猪快乐水（立刻补满 100 体力）
              </button>
            )}
          </div>

          {/* 2. Kitchen Appliance Cooldown Switch */}
          <div className="bg-[#FFF2DB] border-2 border-[#DFC295] rounded-2xl p-2.5">
            <div className="text-xs font-black text-[#5A3B28]">🔥 厨具烹饪冷却开关</div>
            <div className="text-[10px] text-[#8B623D] mb-2">
              控制烤架、炖锅做菜的等待时间
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'instant', label: '0秒秒出' },
                  { id: 'short', label: '轻松 3-7秒' },
                  { id: 'classic', label: '经典 16-28秒' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => onUpdateSettings({ cookCooldownMode: opt.id })}
                  className={`py-1.5 rounded-xl border-[1.5px] border-[#5A3B28] text-[11px] font-black ${
                    settings.cookCooldownMode === opt.id
                      ? 'bg-[#FF8E42] text-white shadow-[0_2px_0_#5A3B28]'
                      : 'bg-[#FFFBF2] text-[#6E492B]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Generator Cooldown Switch */}
          <div className="bg-[#FFF2DB] border-2 border-[#DFC295] rounded-2xl p-2.5 flex items-center justify-between">
            <div>
              <div className="text-xs font-black text-[#5A3B28]">🧺 生成器过热冷却</div>
              <div className="text-[10px] text-[#8B623D]">
                {settings.generatorCooldownMode === 'none'
                  ? '关闭过热冷却，菜篮/冷鲜箱无限连点'
                  : '连点 14~24 次后短暂休息数秒'}
              </div>
            </div>
            <div className="flex bg-[#E8D2AE] rounded-full p-0.5 border border-[#5A3B28]">
              <button
                onClick={() => onUpdateSettings({ generatorCooldownMode: 'none' })}
                className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                  settings.generatorCooldownMode === 'none'
                    ? 'bg-[#45C486] text-white'
                    : 'text-[#6E492B]'
                }`}
              >
                无CD
              </button>
              <button
                onClick={() => onUpdateSettings({ generatorCooldownMode: 'classic' })}
                className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                  settings.generatorCooldownMode === 'classic'
                    ? 'bg-[#D97706] text-white'
                    : 'text-[#6E492B]'
                }`}
              >
                经典
              </button>
            </div>
          </div>

          {/* 4. Extra Helpers */}
          <div className="bg-[#FFF2DB] border-2 border-[#DFC295] rounded-2xl p-2.5 flex items-center justify-between">
            <span className="text-xs font-black text-[#5A3B28]">💡 空闲时晃动提示可合成物</span>
            <button
              onClick={() => onUpdateSettings({ showMergeHints: !settings.showMergeHints })}
              className={`px-3 py-1 rounded-full text-[10px] font-black border border-[#5A3B28] ${
                settings.showMergeHints ? 'bg-[#45C486] text-white' : 'bg-[#E5D3B3] text-[#7D5E40]'
              }`}
            >
              {settings.showMergeHints ? '已开启' : '已关闭'}
            </button>
          </div>
        </div>

        {/* Save Backup / Update Check / Reset */}
        <div className="mt-3 pt-2.5 border-t-2 border-[#EAD4B2] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#9A724B]">
              当前版本 v{appVersion}（存档自动保留）
            </span>
            <button
              onClick={onCheckUpdate}
              className="px-2.5 py-1 rounded-full bg-[#FFF2DB] border-[1.5px] border-[#5A3B28] text-[10px] font-black text-[#5A3B28] flex items-center gap-1 active:translate-y-0.5"
            >
              <RefreshCw className="w-3 h-3" /> 检查新版本
            </button>
          </div>

          <button
            onClick={() => setShowBackup(!showBackup)}
            className="text-[11px] font-black text-[#8B5E3C] underline flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            {showBackup ? '收起存档备份与重置' : '存档导出 / 换手机导入 / 重置进度'}
          </button>

          {showBackup && (
            <div className="mt-2 space-y-2 bg-[#FFF3DC] rounded-2xl p-2.5 border border-[#DEC094]">
              <button
                onClick={handleCopySave}
                className="w-full py-1.5 rounded-xl bg-[#FFB84C] border border-[#5A3B28] text-xs font-black text-[#5A3B28] flex items-center justify-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" /> 一键复制当前存档码
              </button>
              <div className="flex gap-1.5">
                <input
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="粘贴存档码..."
                  className="flex-1 text-[11px] px-2 py-1 rounded-xl border border-[#B9966D] bg-white text-[#5A3B28]"
                />
                <button
                  onClick={() => {
                    const ok = onImportCode(importText);
                    setBackupMsg(ok ? '存档导入成功！' : '存档码格式无效，请检查是否复制完整。');
                    if (ok) setImportText('');
                  }}
                  className="px-2.5 py-1 rounded-xl bg-[#45C486] text-white text-[11px] font-black border border-[#5A3B28] flex items-center gap-1"
                >
                  <Upload className="w-3 h-3" /> 导入
                </button>
              </div>
              {backupMsg && <p className="text-[10px] font-bold text-[#2F855A]">{backupMsg}</p>}
              {!confirmReset ? (
                <button
                  onClick={() => setConfirmReset(true)}
                  className="text-[10px] font-bold text-[#C24A38] flex items-center gap-1 pt-1"
                >
                  <RotateCcw className="w-3 h-3" /> 重置游戏回到第 1 天
                </button>
              ) : (
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-[10px] font-black text-[#C24A38]">确认清空进度？</span>
                  <button
                    onClick={() => {
                      onResetGame();
                      onClose();
                    }}
                    className="px-2 py-0.5 rounded-lg bg-[#E54B3C] text-white text-[10px] font-black"
                  >
                    确定重置
                  </button>
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="px-2 py-0.5 rounded-lg bg-[#E5D3B3] text-[#5A3B28] text-[10px] font-bold"
                  >
                    取消
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface CodexModalProps {
  state: GameState;
  initialTab?: 'items' | 'pigs' | 'cards';
  onClose: () => void;
  onClaimCodexReward: (itemId: string) => void;
  onOpenCardPack: () => string | null;
}

export const CodexModal: React.FC<CodexModalProps> = ({
  state,
  initialTab = 'items',
  onClose,
  onClaimCodexReward,
  onOpenCardPack,
}) => {
  const [tab, setTab] = useState<'items' | 'pigs' | 'cards'>(initialTab);
  const [lastDrawnId, setLastDrawnId] = useState<string | null>(null);

  const discoveredSet = new Set(state.discovered);
  const claimedSet = new Set(state.claimedCodex);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[420px] h-[82vh] flex flex-col bg-[#FFF9EE] border-[2.5px] border-[#5A3B28] rounded-3xl overflow-hidden shadow-[0_6px_0_#5A3B28]"
      >
        {/* Header */}
        <div className="px-4 py-3 bg-[#FDE4BB] border-b-2 border-[#5A3B28] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-[#8B4D18]" />
            <h2 className="text-base font-black text-[#5A3B28]">美食图鉴 & 肥猪手册</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full bg-[#FFF9EE] border-2 border-[#5A3B28] text-[#5A3B28]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-2 bg-[#FAF0DC] border-b border-[#E3C89D] shrink-0">
          {[
            { id: 'items', label: '🍲 菜谱图鉴' },
            { id: 'pigs', label: '🐷 肥猪故事' },
            {
              id: 'cards',
              label: `💌 明信片${state.unopenedCardPacks > 0 ? `(${state.unopenedCardPacks})` : ''}`,
            },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as 'items' | 'pigs' | 'cards')}
              className={`py-1.5 rounded-xl border-2 border-[#5A3B28] text-xs font-black ${
                tab === t.id
                  ? 'bg-[#FFB84C] text-[#5A3B28] shadow-[0_2px_0_#5A3B28]'
                  : 'bg-[#FFFBF2] text-[#8B623D]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {tab === 'items' && (
            <>
              {/* Quick Cooking Recipe Cheat Sheet */}
              <div className="bg-[#FFF1D6] border-2 border-[#DFB985] rounded-2xl p-2.5">
                <div className="text-xs font-black text-[#B84C24] mb-1.5">
                  🔥 厨具烹饪食谱速查（拖入对应厨具即可）
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {COOK_RECIPES.map((rec) => {
                    const inp = ITEMS[rec.inputId];
                    const out = ITEMS[rec.outputId];
                    const appIcon =
                      rec.applianceType === 'grill'
                        ? './assets/icons/app_grill.png'
                        : rec.applianceType === 'pot'
                        ? './assets/icons/app_pot.png'
                        : './assets/icons/app_oven.png';
                    return (
                      <div
                        key={`${rec.applianceType}_${rec.inputId}`}
                        className="flex flex-col bg-[#FFFDF8] border border-[#E0C398] rounded-xl px-2 py-1"
                      >
                        <div className="flex items-center justify-center gap-1">
                          <img src={inp.icon} alt={inp.name} className="w-6 h-6 object-contain" />
                          <span className="text-[10px] font-black text-[#9C734B]">+</span>
                          <img src={appIcon} alt="厨具" className="w-6 h-6 object-contain" />
                          <span className="text-[10px] font-black text-[#9C734B]">→</span>
                          <img src={out.icon} alt={out.name} className="w-6 h-6 object-contain" />
                        </div>
                        <span className="text-[10px] font-extrabold text-[#5A3B28] text-center mt-0.5">
                          {out.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Chains */}
              {CODEX_CHAINS.map((chain) => (
                <div
                  key={chain.id}
                  className="bg-[#FFFDF8] border-2 border-[#E3C89D] rounded-2xl p-2.5"
                >
                  <div className="flex items-baseline justify-between mb-2">
                    <span className="text-xs font-black text-[#5A3B28]">{chain.title}</span>
                    <span className="text-[10px] font-bold text-[#9A724B]">{chain.subtitle}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {chain.itemIds.map((id) => {
                      const def = ITEMS[id];
                      const unlocked = discoveredSet.has(id);
                      const canClaim = unlocked && !claimedSet.has(id);
                      return (
                        <button
                          key={id}
                          disabled={!canClaim}
                          onClick={() => canClaim && onClaimCodexReward(id)}
                          className={`relative rounded-xl border-[1.5px] p-1.5 flex flex-col items-center ${
                            canClaim
                              ? 'bg-[#FFF3CC] border-[#E89B2D] animate-pulse'
                              : unlocked
                              ? 'bg-[#FFF9EE] border-[#DEC195]'
                              : 'bg-[#EFE4D2] border-[#D3C0A5]'
                          }`}
                        >
                          <img
                            src={def.icon}
                            alt={def.name}
                            className={`w-10 h-10 object-contain ${
                              unlocked ? '' : 'brightness-0 opacity-20'
                            }`}
                          />
                          <span className="text-[9px] font-extrabold text-[#5A3B28] mt-0.5 truncate w-full text-center">
                            {unlocked ? def.name : '???'}
                          </span>
                          {canClaim && (
                            <span className="absolute -top-1 -right-1 bg-[#45C486] text-white text-[8px] font-black px-1 rounded-full border border-[#5A3B28]">
                              +5💎
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </>
          )}

          {tab === 'pigs' && (
            <div className="space-y-2.5">
              {PIGEON_CUSTOMERS.map((pig) => {
                const serves = state.customerServes[pig.id] ?? 0;
                const unlockedStory = serves >= pig.unlockServes;
                return (
                  <div
                    key={pig.id}
                    className="bg-[#FFFDF8] border-2 border-[#DEC195] rounded-2xl p-3 flex gap-3 items-start"
                  >
                    <img
                      src={pig.avatar}
                      alt={pig.name}
                      className="w-14 h-14 rounded-2xl border-2 border-[#5A3B28] object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-[#5A3B28]">{pig.name}</span>
                        <span className="text-[10px] font-extrabold text-[#9A6A38] bg-[#FCEBD0] px-2 py-0.5 rounded-full">
                          已接待 {serves} 次
                        </span>
                      </div>
                      <div className="text-[10px] font-bold text-[#B37C4C]">{pig.title}</div>
                      {unlockedStory ? (
                        <div className="mt-1.5 bg-[#FFF6E5] rounded-xl p-2 border border-[#EAD2AA]">
                          <div className="text-[11px] font-black text-[#C45B2C]">
                            📖 {pig.storyTitle}
                          </div>
                          <p className="text-[11px] text-[#6B4A2D] mt-0.5 leading-relaxed">
                            {pig.storyText}
                          </p>
                        </div>
                      ) : (
                        <div className="mt-1.5 text-[10px] font-bold text-[#9C826B] bg-[#F3E7D4] rounded-xl px-2 py-1.5">
                          🔒 再完成 {pig.unlockServes - serves} 次她的订单，解锁治愈小故事《
                          {pig.storyTitle}》
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'cards' && (
            <div className="space-y-3">
              {/* Open Free Card Pack Banner */}
              <div className="bg-gradient-to-r from-[#FFE7C4] to-[#FFD8C2] border-2 border-[#5A3B28] rounded-2xl p-3 flex items-center justify-between">
                <div>
                  <div className="text-xs font-black text-[#5A3B28] flex items-center gap-1">
                    <Gift className="w-4 h-4 text-[#D95B38]" />
                    肥猪美食明信片包：{state.unopenedCardPacks} 包
                  </div>
                  <div className="text-[10px] font-bold text-[#8A5A34] mt-0.5">
                    完成带 💌 订单免费获得，集齐 6 张解锁满满成就感！
                  </div>
                </div>
                <button
                  disabled={state.unopenedCardPacks <= 0}
                  onClick={() => {
                    const drawn = onOpenCardPack();
                    if (drawn) setLastDrawnId(drawn);
                  }}
                  className={`px-3 py-1.5 rounded-xl border-2 border-[#5A3B28] text-xs font-black shrink-0 ${
                    state.unopenedCardPacks > 0
                      ? 'bg-[#FF7B6B] text-white shadow-[0_2px_0_#5A3B28] active:translate-y-0.5'
                      : 'bg-[#E5D3B3] text-[#9C826B] cursor-not-allowed'
                  }`}
                >
                  拆开卡包
                </button>
              </div>

              {lastDrawnId && (
                <div className="bg-[#E7FBEF] border-2 border-[#3E9E68] rounded-2xl p-2.5 flex items-center gap-2.5 anim-merge-pop">
                  <Sparkles className="w-5 h-5 text-[#2E9E63] shrink-0" />
                  <div className="text-xs font-black text-[#266E49]">
                    拆出明信片：【{POSTCARDS.find((p) => p.id === lastDrawnId)?.title}】！
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                {POSTCARDS.map((card) => {
                  const count = state.postcards[card.id] ?? 0;
                  const owned = count > 0;
                  return (
                    <div
                      key={card.id}
                      className={`rounded-2xl border-2 overflow-hidden flex flex-col ${
                        owned
                          ? 'bg-[#FFFDF8] border-[#5A3B28] shadow-[0_3px_0_#C9A679]'
                          : 'bg-[#EFE3CE] border-[#C9B393]'
                      }`}
                    >
                      <div className="h-24 bg-[#FCECD2] relative overflow-hidden flex items-center justify-center">
                        <img
                          src={card.image}
                          alt={card.title}
                          className={`w-full h-full object-cover ${
                            owned ? '' : 'grayscale opacity-25 blur-[1px]'
                          }`}
                        />
                        <span className="absolute top-1.5 right-1.5 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[#FFF9EE]/90 border border-[#5A3B28] text-[#5A3B28]">
                          {owned ? `${card.rarity} ×${count}` : '未收集'}
                        </span>
                      </div>
                      <div className="p-2">
                        <div className="text-xs font-black text-[#5A3B28]">
                          {owned ? card.title : '神秘明信片'}
                        </div>
                        <p className="text-[10px] text-[#7D5836] mt-0.5 leading-snug">
                          {owned ? card.story : '多完成订单拆卡包就能收集到这张治愈明信片哦~'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
