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
    }).catch(console.error);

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

      // Draw character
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
    if (!canvas || !spriteSheetRef.current?.isLoaded()) return;

    const controller = animationControllerRef.current;
    if (!controller) return;

    const anim = controller.getCurrentAnimation();
    const frameIndex = controller.getCurrentFrame();
    const spriteAnim = DEFAULT_SPRITE_CONFIG[anim];
    if (!spriteAnim || spriteAnim.frames.length === 0) return;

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
    ctx.save();
    
    if (direction === 'left') {
      ctx.scale(-1, 1);
      ctx.drawImage(
        spriteSheetRef.current.getImage()!,
        frame.x, frame.y, frameWidth, frameHeight,
        -drawX - drawWidth, drawY, drawWidth, drawHeight
      );
    } else {
      ctx.drawImage(
        spriteSheetRef.current.getImage()!,
        frame.x, frame.y, frameWidth, frameHeight,
        drawX, drawY, drawWidth, drawHeight
      );
    }
    
    ctx.restore();
  }, [scale, position, direction]);

  // Handle canvas resize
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