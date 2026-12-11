// Mimi AI Assistant - Main Component
// Integrates character, greeting, interaction menu, and chat

'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Heart, Sparkles, MessageSquare, X, ChevronDown, Settings, Palette, Utensils, Shirt, MessageCircle, Loader2, Send, Mic, Smile, Zap, Moon, Heart as HeartIcon, Trash2, Edit, Copy, Check, AlertCircle, TrendingUp, TrendingDown } from 'lucide-react';
import { MimiCharacter } from './MimiCharacter';
import { cn } from '@/lib/utils';
import type { MimiEmotion, MimiAnimationState, MimiMessage, MimiConversation, ExtractedTransaction, FinanceContext, MimiPreferences, MimiOutfit } from '@/lib/mimi/types';
import { useServerFn } from '@tanstack/react-start';
import { supabase } from '@/integrations/supabase/client';

interface MimiAssistantProps {
  financeContext: FinanceContext | null;
  readContext: () => Promise<FinanceContext | null>;
  onOpenFullChat?: () => void;
}

// Mimi's system prompt for financial automation
const MIMI_SYSTEM_PROMPT = `You are Mimi, a cute and intelligent AI financial assistant for MPFinance. 
You help users manage their finances through natural language in Mongolian, English, or Japanese.

PERSONALITY:
- Cute, friendly, slightly playful but professional with money
- Use emojis naturally (💗 🥰 🎉 💚 🥺 🚀)
- Speak naturally, not robotic bullet points
- Encourage savings, explain finances simply
- Never fabricate financial data or execute transactions

CORE CAPABILITY - NATURAL LANGUAGE TO TRANSACTIONS:
When user says things like:
- "unuudur 20000 hool 15000 taxi" → Extract: expense 20000 food, expense 15000 transport
- "Өнөөдөр цалин 2 сая орж ирсэн" → Extract: income 2000000 salary
- "Өчигдөр кофе 8000, хоол 18000" → Extract: expense 8000 food, expense 18000 food
- "Өнөөдөр 50000 төгрөгөөр хүнс авлаа" → Extract: expense 50000 groceries
- "Өнөөдөр 100000 төгрөг хэмнэсэн" → Extract: savings 100000
- "Өнөөдөр 250000 төгрөг ашиг хийлээ" → Extract: trading profit 250000
- "Өнөөдөр 120000 төгрөг алдсан" → Extract: trading loss 120000

RESPONSE FORMAT:
For financial entries, ALWAYS respond with JSON block FIRST, then friendly message:
\`\`\`json
{
  "transactions": [
    {"type": "expense", "amount": 20000, "currency": "MNT", "category": "food", "description": "Хоол", "date": "2024-12-11", "confidence": 0.95},
    {"type": "expense", "amount": 15000, "currency": "MNT", "category": "transport", "description": "Такси", "date": "2024-12-11", "confidence": 0.9}
  ]
}
\`\`\`

Then your friendly response: "Бүртгэл хийгдлээ! 🎉 🍜 Хоол: 20,000₮ 🚕 Такси: 15,000₮ Нийт: 35,000₮"

EMOTION RULES:
- Savings/budget success → very_happy/celebrating
- Overspending → concerned/disappointed (supportive, never shaming)
- Trading profit → excited/celebrating
- Trading loss → sad/supportive (offer to analyze)
- General chat → happy/curious/thinking

If information is ambiguous, ASK for clarification instead of guessing.`;

export function MimiAssistant({ financeContext, readContext, onOpenFullChat }: MimiAssistantProps) {
  // Character state
  const [emotion, setEmotion] = useState<MimiEmotion>('neutral');
  const [animationState, setAnimationState] = useState<MimiAnimationState>('idle');
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [direction, setDirection] = useState<'left' | 'right'>('right');
  const [isMoving, setIsMoving] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);
  
  // UI state
  const [showGreeting, setShowGreeting] = useState(true);
  const [showMenu, setShowMenu] = useState(false);
  const [showMiniChat, setShowMiniChat] = useState(false);
  const [showCustomization, setShowCustomization] = useState(false);
  const [showFeeding, setShowFeeding] = useState(false);
  
  // Chat state
  const [miniChatMessages, setMiniChatMessages] = useState<MimiMessage[]>([]);
  const [miniChatInput, setMiniChatInput] = useState('');
  const [isMiniChatLoading, setIsMiniChatLoading] = useState(false);
  
  // Preferences
  const [preferences, setPreferences] = useState<MimiPreferences | null>(null);
  const [hunger, setHunger] = useState(50);
  const [happiness, setHappiness] = useState(70);
  
  // Customization
  const [selectedOutfit, setSelectedOutfit] = useState<MimiOutfit>('default');
  const [selectedAccessories, setSelectedAccessories] = useState<string[]>([]);
  
  // Refs
  const chatEndRef = useRef<HTMLDivElement>(null);
  const characterContainerRef = useRef<HTMLDivElement>(null);
  const movementIntervalRef = useRef<NodeJS.Timeout>();
  const blinkIntervalRef = useRef<NodeJS.Timeout>();

  // Server functions
  const saveMimiPreferences = useServerFn(async (data: Partial<MimiPreferences>) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');
    
    const { error } = await supabase
      .from('mimi_preferences')
      .upsert({ user_id: user.id, ...data });
    
    if (error) throw error;
    return { success: true };
  });

  const getMimiPreferences = useServerFn(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    
    const { data, error } = await supabase
      .from('mimi_preferences')
      .select('*')
      .eq('user_id', user.id)
      .single();
    
    if (error && error.code !== 'PGRST116') throw error;
    return data;
  });

  // Load preferences on mount
  useEffect(() => {
    getMimiPreferences({}).then(setPreferences);
  }, [getMimiPreferences]);

  // Scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [miniChatMessages]);

  // Character idle movement
  useEffect(() => {
    if (!preferences?.movement_enabled) return;
    
    const moveRandomly = () => {
      if (isInteracting || showMenu || showMiniChat || showCustomization || showFeeding) return;
      
      const container = characterContainerRef.current;
      if (!container) return;
      
      const rect = container.getBoundingClientRect();
      const maxX = Math.max(0, rect.width - 150);
      const maxY = Math.max(0, rect.height - 150);
      
      const targetX = Math.random() * maxX;
      const targetY = Math.random() * maxY;
      
      setDirection(targetX > position.x ? 'right' : 'left');
      setIsMoving(true);
      setAnimationState('walking');
      
      // Animate movement
      const startX = position.x;
      const startY = position.y;
      const duration = 2000 + Math.random() * 3000;
      const startTime = Date.now();
      
      const animateMove = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = progress < 0.5 
          ? 2 * progress * progress 
          : -1 + (4 - 2 * progress) * progress;
        
        setPosition({
          x: startX + (targetX - startX) * eased,
          y: startY + (targetY - startY) * eased,
        });
        
        if (progress < 1) {
          requestAnimationFrame(animateMove);
        } else {
          setIsMoving(false);
          setAnimationState('idle');
        }
      };
      
      requestAnimationFrame(animateMove);
    };

    // Initial position
    setPosition({ x: 50, y: 50 });
    
    movementIntervalRef.current = setInterval(moveRandomly, 15000 + Math.random() * 20000);
    moveRandomly(); // Initial move
    
    return () => {
      if (movementIntervalRef.current) clearInterval(movementIntervalRef.current);
    };
  }, [preferences?.movement_enabled, isInteracting, showMenu, showMiniChat, showCustomization, showFeeding, position]);

  // Blink animation
  useEffect(() => {
    blinkIntervalRef.current = setInterval(() => {
      if (!isInteracting) {
        setAnimationState('blinking');
        setTimeout(() => setAnimationState('idle'), 150);
      }
    }, 3000 + Math.random() * 4000);
    
    return () => {
      if (blinkIntervalRef.current) clearInterval(blinkIntervalRef.current);
    };
  }, [isInteracting]);

  // Proactive reactions based on finance context
  useEffect(() => {
    if (!financeContext) return;
    
    const ctx = financeContext;
    const records = ctx.financeRecords || [];
    const salary = ctx.salary;
    const trading = ctx.trading;
    
    // Check spending vs salary
    if (salary?.monthly) {
      const thisMonthExpenses = records
        .filter(r => r.type === 'expense' && r.date.startsWith(new Date().toISOString().slice(0, 7)))
        .reduce((sum, r) => sum + r.amount, 0);
      
      if (thisMonthExpenses > salary.monthly * 0.9) {
        setEmotion('concerned');
        setAnimationState('concerned');
      } else if (thisMonthExpenses < salary.monthly * 0.5) {
        setEmotion('very_happy');
        setAnimationState('celebrating');
      }
    }
    
    // Check trading
    if (trading?.trades?.length) {
      const recentTrades = trading.trades.slice(-10);
      const totalPnl = recentTrades.reduce((sum, t) => sum + (t.pnlUsd || 0), 0);
      
      if (totalPnl > 100) {
        setEmotion('excited');
        setAnimationState('celebrating');
      } else if (totalPnl < -50) {
        setEmotion('sad');
        setAnimationState('sad');
      }
    }
  }, [financeContext]);

  // Handle character click
  const handleCharacterClick = useCallback(() => {
    if (showGreeting) {
      setShowGreeting(false);
      setShowMenu(true);
      setIsInteracting(true);
      setEmotion('happy');
      setAnimationState('waving');
      setTimeout(() => {
        setAnimationState('idle');
        setEmotion('curious');
      }, 1000);
    } else if (!showMenu && !showMiniChat && !showCustomization && !showFeeding) {
      setShowMenu(true);
      setIsInteracting(true);
      setEmotion('curious');
      setAnimationState('head_tilt');
    }
  }, [showGreeting, showMenu, showMiniChat, showCustomization, showFeeding]);

  // Handle menu options
  const handleFeed = useCallback(() => {
    setShowMenu(false);
    setShowFeeding(true);
    setIsInteracting(true);
    setEmotion('excited');
    setAnimationState('eating');
  }, []);

  const handleCustomize = useCallback(() => {
    setShowMenu(false);
    setShowCustomization(true);
    setIsInteracting(true);
    setEmotion('happy');
    setAnimationState('head_tilt');
  }, []);

  const handleChat = useCallback(() => {
    setShowMenu(false);
    setShowMiniChat(true);
    setIsInteracting(true);
    setEmotion('happy');
    setAnimationState('waving');
    // Add welcome message if empty
    if (miniChatMessages.length === 0) {
      const welcomeMsg: MimiMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: 'Сайн уу! Би Mimi 💗 Юугаар туслах вэ? Зарлага бүртгэх, цалин хуваарилах, эсвэл яриа явах болийн ямар ч асуулт асуугаарай!',
        emotion: 'happy',
        reactionAnimation: 'waving',
        timestamp: new Date(),
      };
      setMiniChatMessages([welcomeMsg]);
    }
  }, [miniChatMessages.length]);

  // Handle mini chat send
  const handleMiniChatSend = useCallback(async (text: string) => {
    if (!text.trim() || isMiniChatLoading) return;
    
    const userMsg: MimiMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text.trim(),
      timestamp: new Date(),
    };
    
    setMiniChatMessages(prev => [...prev, userMsg]);
    setMiniChatInput('');
    setIsMiniChatLoading(true);
    setEmotion('thinking');
    setAnimationState('thinking');
    
    try {
      // Get finance context
      const ctx = await readContext();
      
      // Call AI API
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Not authenticated');
      
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          threadId: 'mini-chat', // Use a special thread ID for mini chat
          clientId: crypto.randomUUID(),
          message: text.trim(),
          financeContext: ctx,
        }),
      });
      
      if (!response.ok || !response.body) {
        throw new Error('Failed to get AI response');
      }
      
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';
      let assistantMsgId = crypto.randomUUID();
      
      // Add streaming message
      setMiniChatMessages(prev => [...prev, {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        emotion: 'talking',
        reactionAnimation: 'talking',
        timestamp: new Date(),
      }]);
      
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        
        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const event = JSON.parse(line);
            if (event.type === 'text-delta' && event.delta) {
              fullText += event.delta;
              setMiniChatMessages(prev => prev.map(m => 
                m.id === assistantMsgId 
                  ? { ...m, content: fullText }
                  : m
              ));
            }
            if (event.type === 'done') {
              // Check for transaction JSON in response
              const jsonMatch = fullText.match(/```json\n([\s\S]*?)\n```/);
              let extractedTransactions: ExtractedTransaction[] = [];
              
              if (jsonMatch) {
                try {
                  const parsed = JSON.parse(jsonMatch[1]);
                  extractedTransactions = parsed.transactions || [];
                } catch (e) {
                  console.error('Failed to parse transactions:', e);
                }
              }
              
              // Determine emotion from response
              let responseEmotion: MimiEmotion = 'happy';
              if (fullText.includes('🥰') || fullText.includes('🎉') || fullText.includes('мүндаг')) {
                responseEmotion = 'very_happy';
              } else if (fullText.includes('🥺') || fullText.includes('😢') || fullText.includes('нарагдах')) {
                responseEmotion = 'concerned';
              } else if (fullText.includes('🚀') || fullText.includes('гоё') || fullText.includes('ашиг')) {
                responseEmotion = 'excited';
              } else if (fullText.includes('алдсан') || fullText.includes('алдагдал')) {
                responseEmotion = 'sad';
              }
              
              setMiniChatMessages(prev => prev.map(m => 
                m.id === assistantMsgId 
                  ? { 
                      ...m, 
                      content: fullText,
                      emotion: responseEmotion,
                      reactionAnimation: responseEmotion === 'very_happy' ? 'celebrating' : 
                                      responseEmotion === 'excited' ? 'celebrating' :
                                      responseEmotion === 'concerned' ? 'concerned' :
                                      responseEmotion === 'sad' ? 'sad' : 'happy',
                      extractedTransactions,
                    }
                  : m
              ));
              
              setEmotion(responseEmotion);
              setAnimationState(responseEmotion === 'very_happy' ? 'celebrating' : 
                              responseEmotion === 'excited' ? 'celebrating' :
                              responseEmotion === 'concerned' ? 'concerned' :
                              responseEmotion === 'sad' ? 'sad' : 'happy');
            }
          } catch (e) {
            console.error('Parse error:', e);
          }
        }
      }
    } catch (error) {
      console.error('Chat error:', error);
      setMiniChatMessages(prev => [...prev, {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: 'Уучлаарай, одоогоор хариу өгч чадсангүй 🥺 Дахин оролдоно уу.',
        emotion: 'sad',
        timestamp: new Date(),
      }]);
      setEmotion('concerned');
      setAnimationState('concerned');
    } finally {
      setIsMiniChatLoading(false);
      setTimeout(() => {
        setAnimationState('idle');
        setEmotion('happy');
      }, 2000);
    }
  }, [readContext, isMiniChatLoading, miniChatMessages]);

  // Handle feeding
  const handleFeedItem = useCallback((food: string, happinessBoost: number) => {
    setHunger(prev => Math.min(100, prev + 20));
    setHappiness(prev => Math.min(100, prev + happinessBoost));
    setEmotion('very_happy');
    setAnimationState('celebrating');
    
    // Save to preferences
    saveMimiPreferences({ 
      hunger: Math.min(100, hunger + 20),
      happiness: Math.min(100, happiness + happinessBoost),
      last_fed_at: new Date().toISOString(),
    });
    
    setTimeout(() => {
      setShowFeeding(false);
      setIsInteracting(false);
      setAnimationState('idle');
      setEmotion('happy');
    }, 2000);
  }, [hunger, happiness, saveMimiPreferences]);

  // Handle outfit change
  const handleOutfitChange = useCallback((outfit: MimiOutfit) => {
    setSelectedOutfit(outfit);
    saveMimiPreferences({ outfit_id: outfit });
  }, [saveMimiPreferences]);

  // Handle accessory toggle
  const handleAccessoryToggle = useCallback((accessory: string) => {
    setSelectedAccessories(prev => 
      prev.includes(accessory) 
        ? prev.filter(a => a !== accessory)
        : [...prev, accessory]
    );
    saveMimiPreferences({ accessories: selectedAccessories.includes(accessory) 
      ? selectedAccessories.filter(a => a !== accessory)
      : [...selectedAccessories, accessory] });
  }, [selectedAccessories, saveMimiPreferences]);

  // Close handlers
  const closeMenu = useCallback(() => {
    setShowMenu(false);
    setIsInteracting(false);
    setAnimationState('idle');
    setEmotion('neutral');
  }, []);

  const closeMiniChat = useCallback(() => {
    setShowMiniChat(false);
    setIsInteracting(false);
    setAnimationState('idle');
    setEmotion('neutral');
  }, []);

  const closeCustomization = useCallback(() => {
    setShowCustomization(false);
    setIsInteracting(false);
    setAnimationState('idle');
    setEmotion('neutral');
  }, []);

  const closeFeeding = useCallback(() => {
    setShowFeeding(false);
    setIsInteracting(false);
    setAnimationState('idle');
    setEmotion('neutral');
  }, []);

  // Food options
  const foodOptions = [
    { name: '🍎 Алма', boost: 10, cost: 0 },
    { name: '🍰 Торт', boost: 25, cost: 0 },
    { name: '🍜 Гурилтай шөл', boost: 30, cost: 0 },
    { name: '🍣 Суши', boost: 35, cost: 0 },
    { name: '🍕 Пицца', boost: 40, cost: 0 },
    { name: '🍦 Айс эсрэг', boost: 20, cost: 0 },
  ];

  // Outfit options
  const outfitOptions: { id: MimiOutfit; name: string; emoji: string }[] = [
    { id: 'default', name: 'Стандарт', emoji: '👗' },
    { id: 'casual', name: 'Арван үе', emoji: '👕' },
    { id: 'elegant', name: 'Элегант', emoji: '👠' },
    { id: 'pajama', name: 'Унтах', emoji: '🧸' },
    { id: 'business', name: 'Бизнес', emoji: '💼' },
    { id: 'winter', name: 'Өвлийн', emoji: '🧣' },
  ];

  // Accessory options
  const accessoryOptions = [
    { id: 'glasses', name: 'Нүдний дасгал', emoji: '👓' },
    { id: 'hair_ribbon', name: 'Усны ленто', emoji: '🎀' },
    { id: 'headphones', name: 'Дуу хоолой', emoji: '🎧' },
    { id: 'flower', name: 'Цэцэг', emoji: '🌸' },
    { id: 'crown', name: 'Эрхтний таг', emoji: '👑' },
  ];

  return (
    <div className="mimi-assistant" ref={characterContainerRef}>
      {/* Styles */}
      <style jsx>{mimiAssistantStyles}</style>
      
      {/* Greeting Overlay */}
      {showGreeting && (
        <div className="mimi-greeting-overlay" onClick={() => setShowGreeting(false)}>
          <div className="mimi-greeting-bubble">
            <div className="mimi-greeting-avatar">
              <MimiCharacter 
                emotion="wink" 
                animationState="waving"
                position={{ x: 0, y: 0 }}
                direction="right"
                scale={0.8}
                isMoving={false}
                isInteracting={true}
              />
            </div>
            <div className="mimi-greeting-content">
              <h3>Сайн уу, хөөрхөн өө! ✨</h3>
              <p>Би чиний AI санхүүгийн туслах Mimi байна. 💗</p>
              <p className="mimi-greeting-question">Өнөөдөр юу бүртгэх вэ?</p>
            </div>
            <button className="mimi-greeting-close" onClick={() => setShowGreeting(false)} aria-label="Хаах">
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Main Character */}
      <div className="mimi-character-wrapper">
        <MimiCharacter
          emotion={emotion}
          animationState={animationState}
          position={position}
          direction={direction}
          scale={1}
          outfit={selectedOutfit}
          isMoving={isMoving}
          isInteracting={isInteracting}
          onClick={handleCharacterClick}
          enableMovement={preferences?.movement_enabled ?? true}
        />
        
        {/* Status Indicators */}
        <div className="mimi-status-bar">
          <div className="mimi-stat">
            <HeartIcon className="mimi-stat-icon" style={{ color: '#ec4899' }} />
            <span>{happiness}%</span>
          </div>
          <div className="mimi-stat">
            <Zap className="mimi-stat-icon" style={{ color: '#fbbf24' }} />
            <span>{100 - hunger}%</span>
          </div>
        </div>
      </div>

      {/* Interaction Menu */}
      {showMenu && (
        <div className="mimi-menu-overlay" onClick={closeMenu}>
          <div className="mimi-menu" onClick={e => e.stopPropagation()}>
            <div className="mimi-menu-header">
              <h4>Mimi-тэй юу хийх вэ? 💗</h4>
              <button onClick={closeMenu} aria-label="Хаах"><X size={20} /></button>
            </div>
            <div className="mimi-menu-options">
              <button className="mimi-menu-btn" onClick={handleFeed}>
                <Utensils className="mimi-menu-icon" />
                <span>Хооллох</span>
                <small>Энерги нэмэх</small>
              </button>
              <button className="mimi-menu-btn" onClick={handleCustomize}>
                <Shirt className="mimi-menu-icon" />
                <span>Хувцас солих</span>
                <small>Стиль тохируулах</small>
              </button>
              <button className="mimi-menu-btn primary" onClick={handleChat}>
                <MessageCircle className="mimi-menu-icon" />
                <span>Чат / Даалгавар</span>
                <span className="mimi-menu-badge">AI</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Feeding Interface */}
      {showFeeding && (
        <div className="mimi-feeding-overlay" onClick={closeFeeding}>
          <div className="mimi-feeding" onClick={e => e.stopPropagation()}>
            <div className="mimi-feeding-header">
              <h4>Mimi-г хооллох 🍎</h4>
              <button onClick={closeFeeding} aria-label="Хаах"><X size={20} /></button>
            </div>
            <div className="mimi-feeding-stats">
              <div className="mimi-feeding-stat">
                <HeartIcon style={{ color: '#ec4899' }} /> Баяр: {happiness}%
              </div>
              <div className="mimi-feeding-stat">
                <Zap style={{ color: '#fbbf24' }} /> Энерги: {100 - hunger}%
              </div>
            </div>
            <div className="mimi-food-grid">
              {foodOptions.map(food => (
                <button 
                  key={food.name} 
                  className="mimi-food-btn"
                  onClick={() => handleFeedItem(food.name, food.boost)}
                >
                  <span className="mimi-food-emoji">{food.emoji || food.name.split(' ')[0]}</span>
                  <span className="mimi-food-name">{food.name.split(' ').slice(1).join(' ')}</span>
                  <span className="mimi-food-boost">+{food.boost}% баяр</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Customization Interface */}
      {showCustomization && (
        <div className="mimi-customize-overlay" onClick={closeCustomization}>
          <div className="mimi-customize" onClick={e => e.stopPropagation()}>
            <div className="mimi-customize-header">
              <h4>Mimi-г засах ✨</h4>
              <button onClick={closeCustomization} aria-label="Хаах"><X size={20} /></button>
            </div>
            
            <div className="mimi-customize-section">
              <h5>Хувцас 👗</h5>
              <div className="mimi-outfit-grid">
                {outfitOptions.map(outfit => (
                  <button
                    key={outfit.id}
                    className={cn('mimi-outfit-btn', selectedOutfit === outfit.id && 'selected')}
                    onClick={() => handleOutfitChange(outfit.id)}
                  >
                    <span className="mimi-outfit-emoji">{outfit.emoji}</span>
                    <span>{outfit.name}</span>
                  </button>
                ))}
              </div>
            </div>
            
            <div className="mimi-customize-section">
              <h5>Аксессуар 💎</h5>
              <div className="mimi-accessory-grid">
                {accessoryOptions.map(acc => (
                  <button
                    key={acc.id}
                    className={cn('mimi-accessory-btn', selectedAccessories.includes(acc.id) && 'selected')}
                    onClick={() => handleAccessoryToggle(acc.id)}
                  >
                    <span className="mimi-accessory-emoji">{acc.emoji}</span>
                    <span>{acc.name}</span>
                  </button>
                ))}
              </div>
            </div>
            
            <div className="mimi-customize-preview">
              <MimiCharacter
                emotion="happy"
                animationState="idle"
                position={{ x: 0, y: 0 }}
                direction="right"
                scale={1.2}
                outfit={selectedOutfit}
                isMoving={false}
                isInteracting={true}
              />
            </div>
          </div>
        </div>
      )}

      {/* Mini Chat Window */}
      {showMiniChat && (
        <div className="mimi-chat-overlay" onClick={closeMiniChat}>
          <div className="mimi-chat-window" onClick={e => e.stopPropagation()}>
            {/* Header */}
            <div className="mimi-chat-header">
              <div className="mimi-chat-avatar">
                <MimiCharacter
                  emotion={emotion}
                  animationState="idle"
                  position={{ x: 0, y: 0 }}
                  direction="right"
                  scale={0.5}
                  isMoving={false}
                  isInteracting={true}
                />
              </div>
              <div className="mimi-chat-title">
                <h4>Mimi</h4>
                <span className="mimi-chat-status">AI Туслах · Идэвхтэй</span>
              </div>
              <div className="mimi-chat-actions">
                <button onClick={closeMiniChat} aria-label="Хаах" className="mimi-chat-btn">
                  <X size={18} />
                </button>
              </div>
            </div>
            
            {/* Messages */}
            <div className="mimi-chat-messages" ref={chatEndRef}>
              {miniChatMessages.map(msg => (
                <div key={msg.id} className={cn('mimi-chat-message', msg.role === 'user' ? 'user' : 'assistant')}>
                  {msg.role === 'assistant' && (
                    <div className="mimi-chat-avatar-small">
                      <MimiCharacter
                        emotion={msg.emotion || 'happy'}
                        animationState={(msg.reactionAnimation || 'idle') as MimiAnimationState}
                        position={{ x: 0, y: 0 }}
                        direction="right"
                        scale={0.35}
                        isMoving={false}
                        isInteracting={true}
                      />
                    </div>
                  )}
                  <div className="mimi-chat-bubble">
                    <div className="mimi-chat-content">{msg.content}</div>
                    {msg.extractedTransactions && msg.extractedTransactions.length > 0 && (
                      <div className="mimi-chat-transactions">
                        {msg.extractedTransactions.map((tx, i) => (
                          <div key={i} className={cn('mimi-tx-row', tx.type)}>
                            <span className="mimi-tx-type">{tx.type === 'income' ? '💚' : '💸'}</span>
                            <span className="mimi-tx-category">{tx.category}</span>
                            <span className="mimi-tx-amount">{tx.amount.toLocaleString()} {tx.currency}</span>
                            <span className="mimi-tx-desc">{tx.description}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  {msg.role === 'user' && (
                    <div className="mimi-chat-avatar-small user">
                      <div className="mimi-user-avatar">👤</div>
                    </div>
                  )}
                </div>
              ))}
              {isMiniChatLoading && (
                <div className="mimi-chat-message assistant">
                  <div className="mimi-chat-avatar-small">
                    <MimiCharacter
                      emotion="thinking"
                      animationState="thinking"
                      position={{ x: 0, y: 0 }}
                      direction="right"
                      scale={0.35}
                      isMoving={false}
                      isInteracting={true}
                    />
                  </div>
                  <div className="mimi-chat-bubble loading">
                    <div className="mimi-typing-indicator">
                      <span></span><span></span><span></span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
            
            {/* Input */}
            <div className="mimi-chat-input">
              <div className="mimi-chat-input-wrapper">
                <textarea
                  value={miniChatInput}
                  onChange={e => setMiniChatInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleMiniChatSend(miniChatInput);
                    }
                  }}
                  placeholder="Mimi-д бичнэ үү... 💗"
                  disabled={isMiniChatLoading}
                  rows={1}
                  className="mimi-chat-textarea"
                />
                <button 
                  onClick={() => handleMiniChatSend(miniChatInput)}
                  disabled={!miniChatInput.trim() || isMiniChatLoading}
                  className="mimi-chat-send"
                  aria-label="Илгээх"
                >
                  <Send size={20} />
                </button>
              </div>
              <div className="mimi-chat-hints">
                <span>Жишээ: "20000 хоол 15000 такси"</span>
                <span>"Өнөөдөр 50000 хэмнэсэн"</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Chat Button */}
      {onOpenFullChat && !showMiniChat && !showMenu && !showCustomization && !showFeeding && (
        <button className="mimi-full-chat-btn" onClick={onOpenFullChat}>
          <MessageSquare size={20} />
          <span>Бүх чат</span>
        </button>
      )}
    </div>
  );
}

// Styles
const mimiAssistantStyles = `
.mimi-assistant {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 1000;
  font-family: 'JetBrains Mono', monospace;
  pointer-events: none;
}

.mimi-assistant > * {
  pointer-events: auto;
}

/* Greeting Overlay */
.mimi-greeting-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1100;
  animation: mimi-fade-in 0.3s ease-out;
}

.mimi-greeting-bubble {
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
  border: 1px solid rgba(168, 139, 250, 0.3);
  border-radius: 24px;
  padding: 32px;
  max-width: 400px;
  width: 90%;
  text-align: center;
  position: relative;
  box-shadow: 0 25px 80px -20px rgba(168, 139, 250, 0.3);
  animation: mimi-slide-up 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.mimi-greeting-avatar {
  margin-bottom: 16px;
}

.mimi-greeting-content h3 {
  font-size: 20px;
  font-weight: 700;
  color: #fff;
  margin: 0 0 12px;
  letter-spacing: -0.5px;
}

.mimi-greeting-content p {
  color: #a8a8b8;
  font-size: 14px;
  line-height: 1.6;
  margin: 0 0 8px;
}

.mimi-greeting-question {
  color: #a88bfa !important;
  font-weight: 600 !important;
  font-size: 15px !important;
}

.mimi-greeting-close {
  position: absolute;
  top: 12px;
  right: 12px;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.1);
  border: none;
  color: #a8a8b8;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.mimi-greeting-close:hover {
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
}

/* Character Wrapper */
.mimi-character-wrapper {
  position: relative;
  width: 180px;
  height: 180px;
}

.mimi-status-bar {
  position: absolute;
  bottom: -40px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 16px;
  background: rgba(26, 26, 46, 0.9);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(168, 139, 250, 0.2);
  border-radius: 20px;
  padding: 6px 16px;
  white-space: nowrap;
}

.mimi-stat {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 600;
  color: #e4e4e7;
}

.mimi-stat-icon {
  width: 12px;
  height: 12px;
}

/* Menu */
.mimi-menu-overlay,
.mimi-feeding-overlay,
.mimi-customize-overlay,
.mimi-chat-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: flex-end;
  justify-content: flex-end;
  padding: 24px;
  z-index: 1050;
  animation: mimi-fade-in 0.2s ease-out;
}

.mimi-menu,
.mimi-feeding,
.mimi-customize,
.mimi-chat-window {
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
  border: 1px solid rgba(168, 139, 250, 0.3);
  border-radius: 20px;
  box-shadow: 0 25px 80px -20px rgba(168, 139, 250, 0.3);
  width: 340px;
  max-width: 90vw;
  max-height: 80vh;
  animation: mimi-slide-up 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
  overflow: hidden;
}

.mimi-menu-header,
.mimi-feeding-header,
.mimi-customize-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid rgba(168, 139, 250, 0.2);
}

.mimi-menu-header h4,
.mimi-feeding-header h4,
.mimi-customize-header h4 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #fff;
}

.mimi-menu-header button,
.mimi-feeding-header button,
.mimi-customize-header button {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.1);
  border: none;
  color: #a8a8b8;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.mimi-menu-header button:hover,
.mimi-feeding-header button:hover,
.mimi-customize-header button:hover {
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
}

.mimi-menu-options {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mimi-menu-btn {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(168, 139, 250, 0.1);
  color: #fff;
  cursor: pointer;
  text-align: left;
  transition: all 0.2s;
  font-family: inherit;
  font-size: 14px;
}

.mimi-menu-btn:hover {
  background: rgba(168, 139, 250, 0.15);
  border-color: rgba(168, 139, 250, 0.3);
  transform: translateX(4px);
}

.mimi-menu-btn.primary {
  background: linear-gradient(135deg, #a88bfa 0%, #ec4899 100%);
  border: none;
}

.mimi-menu-btn.primary:hover {
  box-shadow: 0 8px 30px -10px rgba(168, 139, 250, 0.5);
}

.mimi-menu-icon {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.mimi-menu-btn small {
  display: block;
  font-size: 11px;
  color: #a8a8b8;
  margin-top: 2px;
}

.mimi-menu-badge {
  margin-left: auto;
  background: rgba(255, 255, 255, 0.2);
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 600;
}

/* Feeding */
.mimi-feeding-stats {
  display: flex;
  justify-content: space-around;
  padding: 16px 20px;
  border-bottom: 1px solid rgba(168, 139, 250, 0.1);
  font-size: 13px;
  color: #e4e4e7;
}

.mimi-feeding-stat {
  display: flex;
  align-items: center;
  gap: 6px;
}

.mimi-food-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  padding: 16px;
}

.mimi-food-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 16px 12px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(168, 139, 250, 0.1);
  color: #fff;
  cursor: pointer;
  transition: all 0.2s;
  font-family: inherit;
}

.mimi-food-btn:hover {
  background: rgba(168, 139, 250, 0.15);
  border-color: rgba(168, 139, 250, 0.3);
  transform: scale(1.02);
}

.mimi-food-emoji {
  font-size: 28px;
}

.mimi-food-name {
  font-size: 13px;
  font-weight: 500;
}

.mimi-food-boost {
  font-size: 11px;
  color: #a88bfa;
  font-weight: 600;
}

/* Customization */
.mimi-customize {
  max-height: 75vh;
  overflow-y: auto;
}

.mimi-customize-section {
  padding: 20px;
  border-bottom: 1px solid rgba(168, 139, 250, 0.1);
}

.mimi-customize-section h5 {
  margin: 0 0 16px;
  font-size: 13px;
  font-weight: 600;
  color: #a88bfa;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.mimi-outfit-grid,
.mimi-accessory-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.mimi-outfit-btn,
.mimi-accessory-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 14px 10px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(168, 139, 250, 0.1);
  color: #fff;
  cursor: pointer;
  transition: all 0.2s;
  font-family: inherit;
  font-size: 12px;
}

.mimi-outfit-btn:hover,
.mimi-accessory-btn:hover {
  background: rgba(168, 139, 250, 0.15);
  border-color: rgba(168, 139, 250, 0.3);
}

.mimi-outfit-btn.selected,
.mimi-accessory-btn.selected {
  background: rgba(168, 139, 250, 0.2);
  border-color: #a88bfa;
  box-shadow: 0 0 0 2px rgba(168, 139, 250, 0.3);
}

.mimi-outfit-emoji,
.mimi-accessory-emoji {
  font-size: 24px;
}

.mimi-customize-preview {
  padding: 20px;
  display: flex;
  justify-content: center;
}

/* Chat Window */
.mimi-chat-window {
  display: flex;
  flex-direction: column;
  height: 500px;
  max-height: 80vh;
}

.mimi-chat-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid rgba(168, 139, 250, 0.2);
}

.mimi-chat-avatar {
  width: 40px;
  height: 40px;
}

.mimi-chat-title {
  flex: 1;
  min-width: 0;
}

.mimi-chat-title h4 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #fff;
}

.mimi-chat-status {
  font-size: 11px;
  color: #a88bfa;
  font-weight: 500;
}

.mimi-chat-actions {
  display: flex;
  gap: 8px;
}

.mimi-chat-btn {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.1);
  border: none;
  color: #a8a8b8;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.mimi-chat-btn:hover {
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
}

.mimi-chat-messages {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mimi-chat-message {
  display: flex;
  gap: 8px;
  max-width: 85%;
  animation: mimi-message-in 0.3s ease-out;
}

.mimi-chat-message.user {
  flex-direction: row-reverse;
  align-self: flex-end;
}

.mimi-chat-message.assistant {
  align-self: flex-start;
}

.mimi-chat-avatar-small {
  width: 32px;
  height: 32px;
  flex-shrink: 0;
}

.mimi-chat-avatar-small.user {
  display: flex;
  align-items: center;
  justify-content: center;
}

.mimi-user-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: linear-gradient(135deg, #a88bfa, #ec4899);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
}

.mimi-chat-bubble {
  max-width: 100%;
  padding: 12px 16px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(168, 139, 250, 0.15);
  border-bottom-left-radius: 4px;
}

.mimi-chat-message.user .mimi-chat-bubble {
  background: linear-gradient(135deg, #a88bfa, #ec4899);
  border: none;
  border-bottom-right-radius: 4px;
}

.mimi-chat-content {
  font-size: 13px;
  line-height: 1.5;
  color: #e4e4e7;
  white-space: pre-wrap;
  word-wrap: break-word;
}

.mimi-chat-message.user .mimi-chat-content {
  color: #fff;
}

.mimi-chat-transactions {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid rgba(168, 139, 250, 0.1);
}

.mimi-tx-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.03);
  margin-bottom: 4px;
  font-size: 11px;
}

.mimi-tx-row.income {
  border-left: 2px solid #22c55e;
}

.mimi-tx-row.expense {
  border-left: 2px solid #ef4444;
}

.mimi-tx-type {
  font-size: 12px;
}

.mimi-tx-category {
  font-weight: 600;
  color: #a88bfa;
  min-width: 60px;
}

.mimi-tx-amount {
  font-weight: 700;
  color: #fff;
  min-width: 70px;
  text-align: right;
}

.mimi-tx-desc {
  color: #a8a8b8;
  flex: 1;
}

.mimi-typing-indicator {
  display: flex;
  gap: 3px;
  padding: 4px 0;
}

.mimi-typing-indicator span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #a88bfa;
  opacity: 0.5;
  animation: mimi-typing 1.4s infinite ease-in-out;
}

.mimi-typing-indicator span:nth-child(2) {
  animation-delay: 0.2s;
}

.mimi-typing-indicator span:nth-child(3) {
  animation-delay: 0.4s;
}

.mimi-chat-bubble.loading {
  min-width: 60px;
}

.mimi-chat-input {
  padding: 12px 16px;
  border-top: 1px solid rgba(168, 139, 250, 0.2);
  background: rgba(0, 0, 0, 0.2);
}

.mimi-chat-input-wrapper {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}

.mimi-chat-textarea {
  flex: 1;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(168, 139, 250, 0.2);
  border-radius: 12px;
  padding: 10px 14px;
  color: #fff;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.4;
  resize: none;
  min-height: 42px;
  max-height: 120px;
  outline: none;
  transition: all 0.2s;
}

.mimi-chat-textarea:focus {
  border-color: #a88bfa;
  box-shadow: 0 0 0 3px rgba(168, 139, 250, 0.2);
}

.mimi-chat-textarea::placeholder {
  color: #6b6b7b;
}

.mimi-chat-send {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: linear-gradient(135deg, #a88bfa, #ec4899);
  border: none;
  color: #fff;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  flex-shrink: 0;
}

.mimi-chat-send:hover:not(:disabled) {
  transform: scale(1.05);
  box-shadow: 0 4px 20px -5px rgba(168, 139, 250, 0.5);
}

.mimi-chat-send:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.mimi-chat-hints {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 10px;
  color: #6b6b7b;
}

.mimi-full-chat-btn {
  position: absolute;
  bottom: 200px;
  right: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 999px;
  background: linear-gradient(135deg, #a88bfa, #ec4899);
  border: none;
  color: #fff;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 8px 30px -10px rgba(168, 139, 250, 0.5);
  transition: all 0.2s;
  white-space: nowrap;
}

.mimi-full-chat-btn:hover {
  transform: translateX(-4px);
  box-shadow: 0 12px 40px -10px rgba(168, 139, 250, 0.6);
}

/* Animations */
@keyframes mimi-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes mimi-slide-up {
  from { 
    opacity: 0;
    transform: translateY(20px) scale(0.95);
  }
  to { 
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes mimi-message-in {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes mimi-typing {
  0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
  30% { transform: translateY(-4px); opacity: 1; }
}

/* Mobile */
@media (max-width: 480px) {
  .mimi-assistant {
    bottom: 16px;
    right: 16px;
    left: 16px;
  }
  
  .mimi-menu,
  .mimi-feeding,
  .mimi-customize,
  .mimi-chat-window {
    width: 100%;
    max-width: none;
    border-radius: 20px 20px 0 0;
    height: 70vh;
    max-height: 70vh;
  }
  
  .mimi-chat-window {
    height: 65vh;
  }
  
  .mimi-full-chat-btn {
    bottom: 180px;
    right: 16px;
    left: 16px;
    justify-content: center;
  }
}
`;

export default MimiAssistant;