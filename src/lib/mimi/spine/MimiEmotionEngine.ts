// Mimi Emotion Engine
// Maps emotions to animations, handles financial reactions, validates AI responses

import type {
  MimiEmotion,
  MimiSpineAnimation,
  FinancialReactionContext,
  EmotionAnimationMapping,
  IMimiEmotionEngine,
  APPROVED_ANIMATIONS,
  APPROVED_EMOTIONS,
  FINANCIAL_EMOTION_MAPPING,
} from './types';
import { APPROVED_ANIMATIONS as ANIMS, APPROVED_EMOTIONS as EMOTIONS, FINANCIAL_EMOTION_MAPPING as FIN_MAP } from './types';

export class MimiEmotionEngine implements IMimiEmotionEngine {
  private currentEmotion: MimiEmotion = 'neutral';
  private emotionMappings: Map<MimiEmotion, EmotionAnimationMapping> = new Map();
  private animationController: { play: (anim: string, loop: boolean, priority: string) => void; setEmotion: (emotion: string) => void } | null = null;
  private onEmotionChange?: (emotion: MimiEmotion, animation: MimiSpineAnimation) => void;

  constructor(emotionMappings: EmotionAnimationMapping[] = []) {
    this.loadEmotionMappings(emotionMappings);
  }

  private loadEmotionMappings(mappings: EmotionAnimationMapping[]): void {
    this.emotionMappings.clear();
    for (const mapping of mappings) {
      this.emotionMappings.set(mapping.emotion, mapping);
    }
  }

  // Set animation controller reference
  setAnimationController(controller: { play: (anim: string, loop: boolean, priority: string) => void; setEmotion: (emotion: string) => void }): void {
    this.animationController = controller;
  }

  // Set emotion change callback
  setOnEmotionChange(callback: (emotion: MimiEmotion, animation: MimiSpineAnimation) => void): void {
    this.onEmotionChange = callback;
  }

  // Set emotion directly
  setEmotion(emotion: MimiEmotion, context?: FinancialReactionContext): void {
    if (!this.validateEmotion(emotion)) {
      console.warn(`[MimiEmotionEngine] Invalid emotion: ${emotion}`);
      return;
    }

    this.currentEmotion = emotion;
    const mapping = this.emotionMappings.get(emotion);
    
    if (mapping && this.animationController) {
      const loop = mapping.duration === 0 || mapping.duration === undefined;
      this.animationController.play(mapping.animation, loop, mapping.priority);
      
      // Notify callback
      this.onEmotionChange?.(emotion, mapping.animation);
    } else if (this.animationController) {
      // Fallback to default idle
      this.animationController.play('idle', true, 'idle');
      this.onEmotionChange?.(emotion, 'idle');
    }
  }

  // Get current emotion
  getCurrentEmotion(): MimiEmotion {
    return this.currentEmotion;
  }

  // Process financial event and return appropriate emotion
  processFinancialEvent(context: FinancialReactionContext): MimiEmotion | null {
    // Only react if verified by backend
    if (!context.verified) {
      console.log('[MimiEmotionEngine] Financial event not verified, skipping reaction');
      return null;
    }

    const emotion = FIN_MAP[context.type];
    if (emotion) {
      this.setEmotion(emotion, context);
      return emotion;
    }
    return null;
  }

  // Process AI response from Nemotron
  processAIResponse(response: { message: string; emotion?: MimiEmotion; animation?: MimiSpineAnimation; duration?: number }): void {
    // Validate and use AI-provided emotion
    if (response.emotion && this.validateEmotion(response.emotion)) {
      this.setEmotion(response.emotion);
      return;
    }

    // Validate and use AI-provided animation
    if (response.animation && this.validateAnimation(response.animation)) {
      if (this.animationController) {
        const loop = response.duration === 0 || response.duration === undefined;
        this.animationController.play(response.animation, loop, 'reaction');
      }
      return;
    }

    // Fallback: analyze message for emotion keywords
    const detectedEmotion = this.analyzeMessageEmotion(response.message);
    if (detectedEmotion) {
      this.setEmotion(detectedEmotion);
    }
  }

  // Validate animation name against approved list
  validateAnimation(animation: string): boolean {
    return ANIMS.has(animation as MimiSpineAnimation);
  }

  // Validate emotion name against approved list
  validateEmotion(emotion: string): boolean {
    return EMOTIONS.has(emotion as MimiEmotion);
  }

  // Analyze message text for emotion keywords
  private analyzeMessageEmotion(message: string): MimiEmotion | null {
    const lower = message.toLowerCase();
    
    // Very happy / celebrating
    if (lower.includes('мүндаг') || lower.includes('🎉') || lower.includes('🥰') || 
        lower.includes('баярлалаа') || lower.includes('гоё') || lower.includes('амар') ||
        lower.includes('celebrat') || lower.includes('amazing') || lower.includes('wonderful')) {
      return 'very_happy';
    }
    
    // Excited
    if (lower.includes('🚀') || lower.includes('ашиг') || lower.includes('улдлаа') || 
        lower.includes('profit') || lower.includes('excited') || lower.includes('thrilled')) {
      return 'excited';
    }
    
    // Sad / crying
    if (lower.includes('алдсан') || lower.includes('алдагдал') || lower.includes('😢') || 
        lower.includes('🥺') || lower.includes('нарагдах') || lower.includes('sad') || 
        lower.includes('loss') || lower.includes('disappointed')) {
      return 'sad';
    }
    
    // Concerned / disappointed
    if (lower.includes('ерөнхийдөө') || lower.includes('уучлаарай') || lower.includes('concerned') || 
        lower.includes('worried') || lower.includes('overspend') || lower.includes('хэтэрсэн')) {
      return 'disappointed';
    }
    
    // Thinking
    if (lower.includes('хайж') || lower.includes('одоо') || lower.includes('thinking') || 
        lower.includes('processing') || lower.includes('бодож')) {
      return 'thinking';
    }
    
    // Happy
    if (lower.includes('😊') || lower.includes('😄') || lower.includes('баяр') || 
        lower.includes('happy') || lower.includes('good') || lower.includes('сайн')) {
      return 'happy';
    }
    
    // Surprised
    if (lower.includes('😲') || lower.includes('surprised') || lower.includes('wow') || 
        lower.includes('baas')) {
      return 'surprised';
    }

    return null;
  }

  // Get animation for emotion
  getAnimationForEmotion(emotion: MimiEmotion): MimiSpineAnimation | null {
    const mapping = this.emotionMappings.get(emotion);
    return mapping?.animation ?? null;
  }

  // Get all approved animations
  getApprovedAnimations(): ReadonlySet<MimiSpineAnimation> {
    return ANIMS;
  }

  // Get all approved emotions
  getApprovedEmotions(): ReadonlySet<MimiEmotion> {
    return EMOTIONS;
  }

  // Register custom emotion mapping (for dynamic updates)
  registerEmotionMapping(mapping: EmotionAnimationMapping): void {
    if (this.validateEmotion(mapping.emotion) && this.validateAnimation(mapping.animation)) {
      this.emotionMappings.set(mapping.emotion, mapping);
    }
  }
}