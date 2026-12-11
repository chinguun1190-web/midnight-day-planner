// Mimi Spine Integration - Type Definitions

// Core Spine animation names (must match Spine project exactly)
export type MimiSpineAnimation =
  | 'idle'
  | 'idle_blink'
  | 'idle_look_around'
  | 'walk'
  | 'walk_left'
  | 'walk_right'
  | 'run'
  | 'stop'
  | 'turn'
  | 'sit'
  | 'stand_up'
  | 'wave'
  | 'talking'
  | 'thinking'
  | 'happy'
  | 'very_happy'
  | 'excited'
  | 'celebrating'
  | 'sad'
  | 'crying'
  | 'disappointed'
  | 'angry'
  | 'confused'
  | 'surprised'
  | 'sleeping'
  | 'wake_up'
  | 'feeding'
  | 'hug'
  | 'love_reaction';

// Spine skin names
export type MimiSpineSkin =
  | 'casual'
  | 'elegant'
  | 'pajama'
  | 'business'
  | 'winter';

// Emotion values supported by the emotion engine
export type MimiEmotion =
  | 'neutral'
  | 'happy'
  | 'very_happy'
  | 'excited'
  | 'celebrating'
  | 'sad'
  | 'crying'
  | 'disappointed'
  | 'angry'
  | 'thinking'
  | 'confused'
  | 'surprised'
  | 'sleepy'
  | 'talking'
  | 'loving';

// Animation priority levels
export type AnimationPriority = 'idle' | 'ambient' | 'action' | 'reaction' | 'forced';

// Spine asset manifest
export interface MimiSpineAssets {
  skeletonJson: string;      // mimi.json or mimi.skel
  atlas: string;             // mimi.atlas
  texture: string;           // mimi.png
}

// Spine runtime configuration
export interface MimiSpineConfig {
  assets: MimiSpineAssets;
  defaultSkin: MimiSpineSkin;
  defaultAnimation: MimiSpineAnimation;
  scale: number;
  backgroundColor?: number;
  autoPlay: boolean;
  respectReducedMotion: boolean;
}

// Animation state for blending
export interface AnimationState {
  currentAnimation: MimiSpineAnimation;
  targetAnimation: MimiSpineAnimation | null;
  isPlaying: boolean;
  isLooping: boolean;
  progress: number;
  duration: number;
  priority: AnimationPriority;
  mixDuration: number;
  onComplete?: () => void;
}

// Emotion to animation mapping
export interface EmotionAnimationMapping {
  emotion: MimiEmotion;
  animation: MimiSpineAnimation;
  duration?: number;        // ms, 0 = loop
  priority: AnimationPriority;
  blendDuration: number;    // ms
}

// Roaming configuration
export interface RoamingConfig {
  enabled: boolean;
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
  idleDurationRange: [number, number];      // ms
  walkDurationRange: [number, number];      // ms
  walkSpeedRange: [number, number];         // pixels/second
  pauseOnChatOpen: boolean;
  pauseOnInteraction: boolean;
  respectReducedMotion: boolean;
}

// Roaming state
export interface RoamingState {
  isRoaming: boolean;
  currentTarget: { x: number; y: number } | null;
  currentPosition: { x: number; y: number };
  direction: 'left' | 'right';
  state: 'idle' | 'walking' | 'turning' | 'paused';
  nextActionTime: number;
  returnPosition?: { x: number; y: number };
}

// Financial reaction context
export interface FinancialReactionContext {
  type: 'expense_registered' | 'savings_goal_met' | 'overspending' | 'trading_profit' | 'trading_loss' | 'income_received';
  amount?: number;
  category?: string;
  previousBalance?: number;
  newBalance?: number;
  verified: boolean;  // Must be true for celebrations
}

// Chat integration state
export interface ChatIntegrationState {
  isMiniChatOpen: boolean;
  isFullChatOpen: boolean;
  lastMessageEmotion: MimiEmotion | null;
  shouldWave: boolean;
  returnPosition: { x: number; y: number } | null;
}

// Spine resource loading state
export interface SpineLoadState {
  status: 'pending' | 'loading' | 'loaded' | 'error';
  progress: number;
  error?: string;
  skeletonData?: unknown; // spine.SkeletonData
  atlasData?: unknown;    // spine.TextureAtlas
}

// Complete Mimi Spine state
export interface MimiSpineState {
  loadState: SpineLoadState;
  animation: AnimationState;
  roaming: RoamingState;
  chat: ChatIntegrationState;
  currentSkin: MimiSpineSkin;
  currentEmotion: MimiEmotion;
  scale: number;
  position: { x: number; y: number };
  isVisible: boolean;
  isInteracting: boolean;
}

// Controller interfaces
export interface IMimiAnimationController {
  play(animation: MimiSpineAnimation, loop?: boolean, priority?: AnimationPriority, onComplete?: () => void): void;
  stop(): void;
  setSkin(skin: MimiSpineSkin): Promise<void>;
  setMix(from: MimiSpineAnimation, to: MimiSpineAnimation, duration: number): void;
  update(deltaTime: number): void;
  getState(): AnimationState;
  setEmotion(emotion: MimiEmotion): void;
}

export interface IMimiRoamingController {
  start(): void;
  stop(): void;
  pause(): void;
  resume(): void;
  setBounds(bounds: RoamingConfig['bounds']): void;
  update(deltaTime: number, characterPosition: { x: number; y: number }): RoamingState;
  getState(): RoamingState;
  onChatOpen(): void;
  onChatClose(): void;
  onInteractionStart(): void;
  onInteractionEnd(): void;
}

export interface IMimiEmotionEngine {
  setEmotion(emotion: MimiEmotion, context?: FinancialReactionContext): void;
  getCurrentEmotion(): MimiEmotion;
  processFinancialEvent(context: FinancialReactionContext): MimiEmotion | null;
  processAIResponse(response: { message: string; emotion?: MimiEmotion; animation?: MimiSpineAnimation; duration?: number }): void;
  validateAnimation(animation: string): boolean;
  validateEmotion(emotion: string): boolean;
}

// Event types for external integration
export type MimiEventType =
  | 'animation_complete'
  | 'animation_start'
  | 'skin_changed'
  | 'emotion_changed'
  | 'roaming_start'
  | 'roaming_stop'
  | 'roaming_pause'
  | 'chat_open'
  | 'chat_close'
  | 'financial_reaction'
  | 'load_complete'
  | 'load_error';

export interface MimiEvent {
  type: MimiEventType;
  timestamp: number;
  data?: unknown;
}

// Configuration for the complete Mimi system
export interface MimiSystemConfig {
  spine: MimiSpineConfig;
  roaming: RoamingConfig;
  emotionMappings: EmotionAnimationMapping[];
  defaultPosition: { x: number; y: number };
  chatPosition: { x: number; y: number };
  containerSelector: string;
}

// Approved animation list for validation (security)
export const APPROVED_ANIMATIONS: ReadonlySet<MimiSpineAnimation> = new Set([
  'idle', 'idle_blink', 'idle_look_around', 'walk', 'walk_left', 'walk_right',
  'run', 'stop', 'turn', 'sit', 'stand_up', 'wave', 'talking', 'thinking',
  'happy', 'very_happy', 'excited', 'celebrating', 'sad', 'crying',
  'disappointed', 'angry', 'confused', 'surprised', 'sleeping', 'wake_up',
  'feeding', 'hug', 'love_reaction'
]);

// Approved emotion list for validation (security)
export const APPROVED_EMOTIONS: ReadonlySet<MimiEmotion> = new Set([
  'neutral', 'happy', 'very_happy', 'excited', 'celebrating', 'sad',
  'crying', 'disappointed', 'angry', 'thinking', 'confused', 'surprised',
  'sleepy', 'talking', 'loving'
]);

// Approved skin list
export const APPROVED_SKINS: ReadonlySet<MimiSpineSkin> = new Set([
  'casual', 'elegant', 'pajama', 'business', 'winter'
]);

// Default emotion to animation mapping
export const DEFAULT_EMOTION_MAPPINGS: EmotionAnimationMapping[] = [
  { emotion: 'neutral', animation: 'idle', priority: 'idle', blendDuration: 300 },
  { emotion: 'happy', animation: 'happy', priority: 'ambient', blendDuration: 400 },
  { emotion: 'very_happy', animation: 'very_happy', duration: 2500, priority: 'reaction', blendDuration: 300 },
  { emotion: 'excited', animation: 'excited', duration: 2000, priority: 'reaction', blendDuration: 300 },
  { emotion: 'celebrating', animation: 'celebrating', duration: 3000, priority: 'reaction', blendDuration: 300 },
  { emotion: 'sad', animation: 'sad', priority: 'ambient', blendDuration: 500 },
  { emotion: 'crying', animation: 'crying', duration: 3000, priority: 'reaction', blendDuration: 400 },
  { emotion: 'disappointed', animation: 'disappointed', priority: 'ambient', blendDuration: 400 },
  { emotion: 'angry', animation: 'angry', duration: 2000, priority: 'reaction', blendDuration: 300 },
  { emotion: 'thinking', animation: 'thinking', priority: 'action', blendDuration: 300 },
  { emotion: 'confused', animation: 'confused', duration: 1500, priority: 'reaction', blendDuration: 300 },
  { emotion: 'surprised', animation: 'surprised', duration: 1000, priority: 'reaction', blendDuration: 200 },
  { emotion: 'sleepy', animation: 'sleeping', priority: 'ambient', blendDuration: 500 },
  { emotion: 'talking', animation: 'talking', priority: 'action', blendDuration: 200 },
  { emotion: 'loving', animation: 'love_reaction', duration: 2500, priority: 'reaction', blendDuration: 300 },
];

// Financial event to emotion mapping
export const FINANCIAL_EMOTION_MAPPING: Record<string, MimiEmotion> = {
  expense_registered: 'happy',
  savings_goal_met: 'celebrating',
  overspending: 'disappointed',
  trading_profit: 'excited',
  trading_loss: 'sad',
  income_received: 'very_happy',
};