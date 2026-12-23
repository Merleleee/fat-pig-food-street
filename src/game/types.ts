export type ItemCategory =
  | 'veg'
  | 'meat'
  | 'cafe'
  | 'cooked'
  | 'generator'
  | 'appliance'
  | 'special';

export type ApplianceType = 'grill' | 'pot';

export type StaminaMode = 'infinite' | 'classic';
export type CookCooldownMode = 'instant' | 'short' | 'classic';
export type GeneratorCooldownMode = 'none' | 'classic';

export interface PlaySettings {
  staminaMode: StaminaMode;
  cookCooldownMode: CookCooldownMode;
  generatorCooldownMode: GeneratorCooldownMode;
  soundEnabled: boolean;
  nightModeStreet: boolean;
  showMergeHints: boolean;
}

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  chainId: string;
  level: number;
  maxLevel: number;
  icon: string;
  nextId?: string;
  sellCoins: number;
  desc: string;
  // For generators
  spawns?: { itemId: string; weight: number }[];
  maxCharges?: number;
  rechargeSec?: number;
  // For appliances
  applianceType?: ApplianceType;
  cookSpeedMultiplier?: number;
  // For special consumables (tap or double tap to collect)
  consumableKind?: 'coins' | 'energy' | 'chest';
  consumableValue?: number;
  // Hint badge tint
  accentColor?: string;
}

export interface CookRecipe {
  applianceType: ApplianceType;
  inputId: string;
  outputId: string;
  shortSec: number;
  classicSec: number;
  label: string;
}

export interface CookingState {
  inputId: string;
  outputId: string;
  startedAt: number;
  durationMs: number;
  readyAt: number;
}

export interface BubbleState {
  expiresAt: number;
  costCoins: number;
}

export interface BoardCell {
  index: number;
  itemId: string | null;
  locked?: boolean;
  unlockCost?: number;
  cobweb?: boolean;
  bubble?: BubbleState | null;
  cooking?: CookingState | null;
  // Generator cooldown (only used when generatorCooldownMode === 'classic')
  charges?: number;
  rechargeAt?: number | null;
  // Transient animation timestamp
  animType?: 'merge' | 'spawn' | null;
  animKey?: number;
}

export interface PigeonCustomerDef {
  id: string;
  name: string;
  title: string;
  avatar: string;
  favoriteItemIds: string[];
  quotes: string[];
  storyTitle: string;
  storyText: string;
  unlockServes: number;
  accentBg: string;
}

export interface OrderRequirement {
  itemId: string;
  count: number;
}

export interface CustomerOrder {
  id: string;
  customerId: string;
  quote: string;
  requirements: OrderRequirement[];
  rewardCoins: number;
  rewardFever: number;
  bonusChest?: boolean;
  bonusCardPack?: boolean;
  isDailyKey?: boolean;
}

export interface StreetStallDef {
  id: string;
  name: string;
  image: string;
  desc: string;
  posX: number; // percentage on street
  posY: number; // percentage on street
  unlockDay: number;
  levels: {
    name: string;
    cost: number;
    tagline: string;
    rewardItemId?: string;
  }[];
}

export interface PostcardDef {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  story: string;
  rarity: '普通' | '稀有' | '珍藏';
}

export interface FloatingFeedback {
  id: number;
  x: number;
  y: number;
  text: string;
  color?: string;
}

export interface GameState {
  version: number;
  day: number;
  dayOrdersCompleted: number;
  dayOrdersTarget: number;
  coins: number;
  gems: number;
  energy: number;
  maxEnergy: number;
  lastEnergyTick: number;
  fever: number; // 0..100
  feverEndsAt: number | null;
  board: BoardCell[];
  fridge: (string | null)[];
  fridgeCapacity: number;
  orders: CustomerOrder[];
  discovered: string[];
  claimedCodex: string[];
  stallLevels: Record<string, number>;
  customerServes: Record<string, number>;
  postcards: Record<string, number>;
  unopenedCardPacks: number;
  totalOrdersServed: number;
  totalMerges: number;
  settings: PlaySettings;
  hasSeenWelcome: boolean;
}
