// Mimi Character Canvas Component
// Renders the animated Mimi character using Canvas API

'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { SpriteSheet, AnimationController, EMOTION_TO_ANIMATION, DEFAULT_SPRITE_CONFIG } from '@/lib/mimi/sprites';
import type { MimiEmotion, MimiAnimationState, MimiCharacterState, MimiOutfit } from '@/lib/mimi/types';

interface MimiCharacterProps {
  // Character state
  emotion: MimiEmotion;
  animationState: MimiAnimationState;
  position: { x: number; y: number };
  direction: 'left' | 'right';
  scale?: number;
  outfit?: MimiOutfit;
  
  // Behavior
  isMoving: boolean;
  isInteracting: boolean;
  
  // Callbacks
  onClick?: () => void;
  onAnimationEnd?: (animation: MimiAnimationState) => void;
  
  // Options
  enableMovement?: boolean;
  respectReducedMotion?: boolean;
}

export function MimiCharacter({
  emotion,
  animationState,
  position,
  direction,
  scale = 1,
  outfit = 'default',
  isMoving,
  isInteracting,
  onClick,
  onAnimationEnd,
  enableMovement = true,
  respectReducedMotion = true,
}: MimiCharacterProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spriteSheetRef = useRef<SpriteSheet | null>(null);
  const animationControllerRef = useRef<AnimationController | null>(null);
  const animationFrameRef = useRef<number | undefined>(undefined);
  const lastTimeRef = useRef<number>(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  // Initialize sprite sheet and animation controller
  useEffect(() => {
    // Check for reduced motion preference
    if (respectReducedMotion) {
      const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      setPrefersReducedMotion(mediaQuery.matches);
      const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
      mediaQuery.addEventListener('change', handler);
      return () => mediaQuery.removeEventListener('change', handler);
    }
  }, [respectReducedMotion]);

  // Initialize sprite sheet
  useEffect(() => {
    const spriteSheet = new SpriteSheet(`/mimi-sprites/${outfit}.png`);
    spriteSheetRef.current = spriteSheet;
    
    const animationController = new AnimationController(DEFAULT_SPRITE_CONFIG);
    animationControllerRef.current = animationController;

    spriteSheet.load().then(() => {
      setIsLoaded(true);
      // Start with idle animation
      animationController.setAnimation('idle', true);
    }).catch((err) => {
      console.warn('Sprite sheet failed to load, using fallback rendering:', err);
      setLoadFailed(true);
      setIsLoaded(true); // Still set loaded to trigger fallback rendering
      animationController.setAnimation('idle', true);
    });

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [outfit]);

  // Animation loop
  useEffect(() => {
    if (!isLoaded || prefersReducedMotion) return;

    const animate = (currentTime: number) => {
      const deltaTime = currentTime - lastTimeRef.current;
      lastTimeRef.current = currentTime;

      const ctx = canvasRef.current?.getContext('2d');
      if (!ctx || !canvasRef.current) return;

      // Clear canvas
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);

      // Update animation controller
      animationControllerRef.current?.update(deltaTime);

      // Determine current animation based on state
      const controller = animationControllerRef.current;
      if (controller) {
        let targetAnimation: keyof typeof DEFAULT_SPRITE_CONFIG = 'idle';
        
        if (isInteracting) {
          targetAnimation = EMOTION_TO_ANIMATION[emotion] || 'idle';
        } else if (isMoving && enableMovement) {
          targetAnimation = 'walking';
        } else {
          targetAnimation = EMOTION_TO_ANIMATION[emotion] || 'idle';
        }

        // Only change animation if different
        if (controller.getCurrentAnimation() !== targetAnimation) {
          const isLooping = targetAnimation !== 'celebrating' && 
                           targetAnimation !== 'eating' && 
                           targetAnimation !== 'waving' &&
                           targetAnimation !== 'blinking' &&
                           targetAnimation !== 'surprised' &&
                           targetAnimation !== 'shy';
         
          controller.setAnimation(targetAnimation, isLooping, () => {
            // Animation ended, return to idle/emotion state
            if (!isInteracting) {
              controller.setAnimation(EMOTION_TO_ANIMATION[emotion] || 'idle', true);
            }
            onAnimationEnd?.(targetAnimation as MimiAnimationState);
          });
        }
      }

      // Draw character (sprite or fallback)
      drawCharacter(ctx);

      // Continue animation loop
      animationFrameRef.current = requestAnimationFrame(animate);
    };

    lastTimeRef.current = performance.now();
    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isLoaded, emotion, isMoving, isInteracting, enableMovement, position, direction, prefersReducedMotion, onAnimationEnd]);

  const drawCharacter = useCallback((ctx: CanvasRenderingContext2D) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const controller = animationControllerRef.current;
    if (!controller) return;

    const anim = controller.getCurrentAnimation();
    const frameIndex = controller.getCurrentFrame();
    const spriteAnim = DEFAULT_SPRITE_CONFIG[anim];

    // Fallback rendering when sprites failed to load
    if (loadFailed || !spriteAnim || spriteAnim.frames.length === 0) {
      drawFallbackCharacter(ctx, canvas, anim, frameIndex, emotion, scale, position, direction);
      return;
    }

    // Sprite-based rendering
    const frame = spriteAnim.frames[frameIndex % spriteAnim.frames.length];
    if (!frame) return;
    const frameWidth = frame.width;
    const frameHeight = frame.height;

    // Calculate draw position (center the character)
    const drawScale = scale;
    const drawWidth = frameWidth * drawScale;
    const drawHeight = frameHeight * drawScale;
    const drawX = (canvas.width - drawWidth) / 2 + position.x;
    const drawY = canvas.height - drawHeight + position.y;

    // Draw with flip for direction
    const img = spriteSheetRef.current?.getImage();
    if (!img) return;
    
    ctx.save();
    
    if (direction === 'left') {
      ctx.scale(-1, 1);
      ctx.drawImage(
        img,
        frame.x, frame.y, frameWidth, frameHeight,
        -drawX - drawWidth, drawY, drawWidth, drawHeight
      );
    } else {
      ctx.drawImage(
        img,
        frame.x, frame.y, frameWidth, frameHeight,
        drawX, drawY, drawWidth, drawHeight
      );
    }
    
    ctx.restore();
  }, [scale, position, direction, loadFailed, emotion]);

  // Fallback character drawing using canvas primitives
  const drawFallbackCharacter = useCallback((
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    anim: keyof typeof DEFAULT_SPRITE_CONFIG,
    frameIndex: number,
    emotion: string,
    scale: number,
    position: { x: number; y: number },
    direction: 'left' | 'right'
  ) => {
    const drawScale = scale;
    const centerX = canvas.width / 2 + position.x;
    const bottomY = canvas.height - 20;
    
    ctx.save();
    
    if (direction === 'left') {
      ctx.scale(-1, 1);
      ctx.translate(-canvas.width, 0);
    }
    
    // Body color based on emotion
    const bodyColors: Record<string, string> = {
      happy: '#a88bfa',
      very_happy: '#ec4899',
      excited: '#fbbf24',
      celebrating: '#ec4899',
      sad: '#6366f1',
      concerned: '#ef4444',
      thinking: '#3b82f6',
      talking: '#a88bfa',
      neutral: '#a88bfa',
      sleepy: '#6366f1',
      wink: '#ec4899',
      blush: '#ec4899',
    };
    
    const bodyColor = bodyColors[emotion] || '#a88bfa';
    const eyeColor = '#1a1a2e';
    const blushColor = '#ec4899';
    
    const s = 40 * drawScale;
    const cx = centerX;
    const cy = bottomY - 60 * drawScale;
    
    // Breathing animation offset
    const breathOffset = Math.sin(Date.now() * 0.003) * 2 * drawScale;
    
    // Body (rounded rectangle)
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.roundRect(cx - 25 * drawScale, cy - 40 * drawScale + breathOffset, 50 * drawScale, 60 * drawScale, 15 * drawScale);
    ctx.fill();
    
    // Head (circle)
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.arc(cx, cy - 45 * drawScale + breathOffset, 28 * drawScale, 0, Math.PI * 2);
    ctx.fill();
    
    // Hair (dark, long)
    ctx.fillStyle = '#1a1a2e';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 55 * drawScale + breathOffset, 32 * drawScale, 40 * drawScale, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Bangs
    ctx.fillStyle = '#1a1a2e';
    ctx.beginPath();
    ctx.moveTo(cx - 20 * drawScale, cy - 55 * drawScale + breathOffset);
    ctx.bezierCurveTo(cx - 25 * drawScale, cy - 60 * drawScale, cx + 5 * drawScale, cy - 65 * drawScale, cx + 20 * drawScale, cy - 50 * drawScale);
    ctx.bezierCurveTo(cx + 10 * drawScale, cy - 45 * drawScale, cx - 10 * drawScale, cy - 45 * drawScale, cx - 20 * drawScale, cy - 55 * drawScale);
    ctx.fill();
    
    // Eyes
    const eyeY = cy - 48 * drawScale + breathOffset;
    const eyeSpacing = 10 * drawScale;
    
    // Eye whites
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(cx - eyeSpacing, eyeY, 7 * drawScale, 9 * drawScale, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + eyeSpacing, eyeY, 7 * drawScale, 9 * drawScale, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Pupils (animated based on emotion)
    const pupilSize = emotion === 'surprised' ? 6 * drawScale : 
                      emotion === 'wink' ? 0 : 
                      emotion === 'sleepy' ? 2 * drawScale : 4 * drawScale;
    
    ctx.fillStyle = eyeColor;
    if (emotion !== 'wink' && emotion !== 'sleepy') {
      ctx.beginPath();
      ctx.arc(cx - eyeSpacing, eyeY, pupilSize, 0, Math.PI * 2);
      ctx.arc(cx + eyeSpacing, eyeY, pupilSize, 0, Math.PI * 2);
      ctx.fill();
    } else if (emotion === 'wink') {
      // Left eye closed, right eye open
      ctx.beginPath();
      ctx.moveTo(cx - eyeSpacing - 7 * drawScale, eyeY);
      ctx.lineTo(cx - eyeSpacing + 7 * drawScale, eyeY);
      ctx.strokeStyle = eyeColor;
      ctx.lineWidth = 2 * drawScale;
      ctx.stroke();
      
      ctx.beginPath();
      ctx.arc(cx + eyeSpacing, eyeY, pupilSize, 0, Math.PI * 2);
      ctx.fill();
    } else if (emotion === 'sleepy') {
      // Both eyes closed lines
      ctx.strokeStyle = eyeColor;
      ctx.lineWidth = 2 * drawScale;
      ctx.beginPath();
      ctx.moveTo(cx - eyeSpacing - 7 * drawScale, eyeY);
      ctx.lineTo(cx - eyeSpacing + 7 * drawScale, eyeY);
      ctx.moveTo(cx + eyeSpacing - 7 * drawScale, eyeY);
      ctx.lineTo(cx + eyeSpacing + 7 * drawScale, eyeY);
      ctx.stroke();
    }
    
    // Blush
    if (['happy', 'very_happy', 'excited', 'celebrating', 'blush', 'wink'].includes(emotion)) {
      ctx.fillStyle = blushColor;
      ctx.globalAlpha = 0.4;
      ctx.beginPath();
      ctx.arc(cx - 22 * drawScale, eyeY + 8 * drawScale, 6 * drawScale, 0, Math.PI * 2);
      ctx.arc(cx + 22 * drawScale, eyeY + 8 * drawScale, 6 * drawScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    
    // Mouth
    const mouthY = cy - 30 * drawScale + breathOffset;
    ctx.strokeStyle = eyeColor;
    ctx.lineWidth = 2 * drawScale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    
    if (['happy', 'very_happy', 'excited', 'celebrating'].includes(emotion)) {
      // Big smile
      ctx.moveTo(cx - 12 * drawScale, mouthY);
      ctx.quadraticCurveTo(cx, mouthY - 8 * drawScale, cx + 12 * drawScale, mouthY);
    } else if (['sad', 'concerned'].includes(emotion)) {
      // Frown
      ctx.moveTo(cx - 10 * drawScale, mouthY);
      ctx.quadraticCurveTo(cx, mouthY + 6 * drawScale, cx + 10 * drawScale, mouthY);
    } else if (emotion === 'surprised') {
      // O shape
      ctx.arc(cx, mouthY, 5 * drawScale, 0, Math.PI * 2);
    } else if (emotion === 'talking') {
      // Talking animation
      const talkOpenness = Math.sin(Date.now() * 0.02) * 4 * drawScale + 4 * drawScale;
      ctx.moveTo(cx - 6 * drawScale, mouthY);
      ctx.quadraticCurveTo(cx, mouthY - talkOpenness, cx + 6 * drawScale, mouthY);
    } else {
      // Neutral small line
      ctx.moveTo(cx - 6 * drawScale, mouthY);
      ctx.lineTo(cx + 6 * drawScale, mouthY);
    }
    ctx.stroke();
    
    // Legs (simple)
    ctx.fillStyle = '#1a1a2e';
    const legY = cy + 20 * drawScale + breathOffset;
    ctx.beginPath();
    ctx.roundRect(cx - 15 * drawScale, legY, 12 * drawScale, 25 * drawScale, 5 * drawScale);
    ctx.roundRect(cx + 3 * drawScale, legY, 12 * drawScale, 25 * drawScale, 5 * drawScale);
    ctx.fill();
    
    // Arms (animated for certain emotions)
    if (['celebrating', 'excited', 'very_happy', 'waving'].includes(anim)) {
      const armAngle = Math.sin(Date.now() * 0.01) * 0.5;
      ctx.fillStyle = bodyColor;
      // Left arm up
      ctx.save();
      ctx.translate(cx - 25 * drawScale, cy - 30 * drawScale + breathOffset);
      ctx.rotate(-0.8 - armAngle);
      ctx.beginPath();
      ctx.roundRect(-5 * drawScale, 0, 10 * drawScale, 35 * drawScale, 5 * drawScale);
      ctx.fill();
      ctx.restore();
      // Right arm up
      ctx.save();
      ctx.translate(cx + 25 * drawScale, cy - 30 * drawScale + breathOffset);
      ctx.rotate(0.8 + armAngle);
      ctx.beginPath();
      ctx.roundRect(-5 * drawScale, 0, 10 * drawScale, 35 * drawScale, 5 * drawScale);
      ctx.fill();
      ctx.restore();
    }
    
    ctx.restore();
  }, []);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      const container = canvas.parentElement;
      if (container) {
        canvas.width = container.clientWidth;
        canvas.height = container.clientHeight;
      }
    };

    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  // Handle click
  const handleClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    onClick?.();
  }, [onClick]);

  if (!isLoaded) {
    return (
      <div className="mimi-character-loading" style={{ width: 128 * scale, height: 128 * scale }}>
        <div className="mimi-loading-spinner" />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      className="mimi-character-canvas"
      onClick={handleClick}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'auto',
        cursor: onClick ? 'pointer' : 'default',
        zIndex: 10,
      }}
      aria-label="Mimi AI Assistant"
      role="img"
      aria-roledescription="Animated AI assistant character"
    />
  );
}

// CSS for loading state
export const mimiCharacterStyles = `
.mimi-character-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
}

.mimi-loading-spinner {
  width: 24px;
  height: 24px;
  border: 2px solid rgba(168, 139, 250, 0.3);
  border-top-color: #a88bfa;
  border-radius: 50%;
  animation: mimi-spin 1s linear infinite;
}

@keyframes mimi-spin {
  to { transform: rotate(360deg); }
}

.mimi-character-canvas {
  image-rendering: pixelated;
  image-rendering: crisp-edges;
}
`;