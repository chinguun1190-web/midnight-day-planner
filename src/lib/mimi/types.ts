// Mimi AI Assistant - Type Definitions

export type MimiEmotion =
  | 'neutral'
  | 'happy'
  | 'very_happy'
  | 'excited'
  | 'celebrating'
  | 'sad'
  | 'disappointed'
  | 'concerned'
  | 'thinking'
  | 'confused'
  | 'curious'
  | 'sleepy'
  | 'talking'
  | 'wink'
  | 'blush';

export type MimiAnimationState =
  | 'idle'
  | 'breathing'
  | 'walking'
  | 'running'
  | 'sitting'
  | 'sleeping'
  | 'eating'
  | 'celebrating'
  | 'thinking'
  | 'looking_around'
  | 'waving'
  | 'blinking'
  | 'head_tilt'
  | 'shy'
  | 'surprised';

export type MimiOutfit = 
  | 'default' 
  | 'casual' 
  | 'elegant' 
  | 'pajama' 
  | 'business' 
  | 'winter';

export type MimiAccessory = 
  | 'none' 
  | 'glasses' 
  | 'hair_ribbon' 
  | 'headphones' 
  | 'flower' 
  | 'crown';

export interface MimiCharacterState {
  // Position & Movement
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  isMoving: boolean;
  direction: 'left' | 'right';
  
  // Animation
  animationState: MimiAnimationState;
  emotion: MimiEmotion;
  frame: number;
  
  // Vitals
  hunger: number; // 0-100
  happiness: number; // 0-100
  energy: number; // 0-100
  
  // Customization
  outfit: MimiOutfit;
  accessories: MimiAccessory[];
  
  // Behavior
  isVisible: boolean;
  isInteracting: boolean;
  lastInteraction: number;
}

export interface MimiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  emotion?: MimiEmotion;
  reactionAnimation?: MimiAnimationState;
  extractedTransactions?: ExtractedTransaction[];
  timestamp: Date;
  clientId?: string;
}

export interface ExtractedTransaction {
  type: 'income' | 'expense';
  amount: number;
  currency: string;
  category: string;
  description: string;
  date: string;
  confidence: number;
}

export interface MimiConversation {
  id: string;
  title: string;
  emotionState: MimiEmotion;
  contextSnapshot: Record<string, unknown>;
  messages: MimiMessage[];
  createdAt: Date;
  updatedAt: Date;
}

export interface MimiPreferences {
  id: string;
  userId: string;
  outfitId: string;
  accessories: string[];
  autoGreet: boolean;
  movementEnabled: boolean;
  soundEnabled: boolean;
  language: 'mn' | 'en' | 'ja';
  hunger: number;
  happiness: number;
  lastFedAt: string | null;
  totalInteractions: number;
  lastInteractionAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface FinanceContext {
  financeRecords: FinanceRecord[];
  salary: SalaryInfo | null;
  receivables: Receivable[];
  debtTerms: Record<string, DebtTerm>;
  planner: { tasks: PlannerTask[]; goals: PlannerGoal[] };
  trading: { trades: TradingRecord[]; goals: TradingGoal[] };
  generatedAt: string;
  note?: string;
}

export interface FinanceRecord {
  date: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  note: string;
  creditor?: string;
  payments?: Payment[];
}

export interface SalaryInfo {
  monthly: number;
  remaining: number;
  payday: number;
}

export interface Receivable {
  id: string;
  name: string;
  amount: number;
  dueDate: string;
}

export interface DebtTerm {
  rate: number;
  months: number;
}

export interface PlannerTask {
  date: string;
  time: string;
  title: string;
  done: boolean;
  important: boolean;
}

export interface PlannerGoal {
  title: string;
  category: string;
  done: boolean;
}

export interface TradingRecord {
  date: string;
  symbol: string;
  side: 'buy' | 'sell';
  status: string;
  pnlUsd: number;
  note: string;
  plan: string;
}

export interface TradingGoal {
  title: string;
  target: number;
  current: number;
}

export interface Payment {
  date: string;
  amount: number;
}

// Chat types for the full AI chat
export interface ChatThread {
  id: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: Date;
}