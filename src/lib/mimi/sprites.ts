// Mimi Character Sprite System
// Handles sprite sheet animations for the Mimi character

export interface SpriteFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SpriteAnimation {
  frames: SpriteFrame[];
  frameRate: number;
  loop: boolean;
}

export interface CharacterSprites {
  idle: SpriteAnimation;
  breathing: SpriteAnimation;
  walking: SpriteAnimation;
  running: SpriteAnimation;
  sitting: SpriteAnimation;
  sleeping: SpriteAnimation;
  eating: SpriteAnimation;
  celebrating: SpriteAnimation;
  thinking: SpriteAnimation;
  looking_around: SpriteAnimation;
  waving: SpriteAnimation;
  blinking: SpriteAnimation;
  head_tilt: SpriteAnimation;
  shy: SpriteAnimation;
  surprised: SpriteAnimation;
  // Emotion variations
  happy: SpriteAnimation;
  sad: SpriteAnimation;
  excited: SpriteAnimation;
  concerned: SpriteAnimation;
  talking: SpriteAnimation;
  wink: SpriteAnimation;
  blush: SpriteAnimation;
}

// Default sprite configuration (to be replaced with actual sprite sheet)
export const DEFAULT_SPRITE_CONFIG: CharacterSprites = {
  idle: { frames: [{ x: 0, y: 0, width: 128, height: 128 }], frameRate: 1, loop: true },
  breathing: { frames: [{ x: 0, y: 0, width: 128, height: 128 }, { x: 128, y: 0, width: 128, height: 128 }], frameRate: 0.5, loop: true },
  walking: { frames: Array.from({ length: 8 }, (_, i) => ({ x: i * 128, y: 128, width: 128, height: 128 })), frameRate: 12, loop: true },
  running: { frames: Array.from({ length: 6 }, (_, i) => ({ x: i * 128, y: 256, width: 128, height: 128 })), frameRate: 15, loop: true },
  sitting: { frames: [{ x: 0, y: 384, width: 128, height: 128 }], frameRate: 1, loop: true },
  sleeping: { frames: [{ x: 128, y: 384, width: 128, height: 128 }, { x: 256, y: 384, width: 128, height: 128 }], frameRate: 0.3, loop: true },
  eating: { frames: Array.from({ length: 4 }, (_, i) => ({ x: i * 128, y: 512, width: 128, height: 128 })), frameRate: 8, loop: false },
  celebrating: { frames: Array.from({ length: 8 }, (_, i) => ({ x: i * 128, y: 640, width: 128, height: 128 })), frameRate: 10, loop: false },
  thinking: { frames: [{ x: 0, y: 768, width: 128, height: 128 }, { x: 128, y: 768, width: 128, height: 128 }], frameRate: 1, loop: true },
  looking_around: { frames: Array.from({ length: 4 }, (_, i) => ({ x: i * 128, y: 896, width: 128, height: 128 })), frameRate: 2, loop: false },
  waving: { frames: Array.from({ length: 6 }, (_, i) => ({ x: i * 128, y: 1024, width: 128, height: 128 })), frameRate: 10, loop: false },
  blinking: { frames: [{ x: 0, y: 0, width: 128, height: 128 }, { x: 128, y: 0, width: 128, height: 128 }, { x: 0, y: 0, width: 128, height: 128 }], frameRate: 15, loop: false },
  head_tilt: { frames: [{ x: 0, y: 1152, width: 128, height: 128 }, { x: 128, y: 1152, width: 128, height: 128 }], frameRate: 3, loop: false },
  shy: { frames: Array.from({ length: 4 }, (_, i) => ({ x: i * 128, y: 1280, width: 128, height: 128 })), frameRate: 5, loop: false },
  surprised: { frames: [{ x: 0, y: 1408, width: 128, height: 128 }, { x: 128, y: 1408, width: 128, height: 128 }], frameRate: 12, loop: false },
  // Emotions
  happy: { frames: [{ x: 0, y: 1536, width: 128, height: 128 }], frameRate: 1, loop: true },
  sad: { frames: [{ x: 128, y: 1536, width: 128, height: 128 }], frameRate: 1, loop: true },
  excited: { frames: [{ x: 256, y: 1536, width: 128, height: 128 }], frameRate: 1, loop: true },
  concerned: { frames: [{ x: 384, y: 1536, width: 128, height: 128 }], frameRate: 1, loop: true },
  talking: { frames: Array.from({ length: 4 }, (_, i) => ({ x: i * 128, y: 1664, width: 128, height: 128 })), frameRate: 8, loop: true },
  wink: { frames: [{ x: 0, y: 1792, width: 128, height: 128 }, { x: 128, y: 1792, width: 128, height: 128 }], frameRate: 8, loop: false },
  blush: { frames: [{ x: 256, y: 1792, width: 128, height: 128 }], frameRate: 1, loop: true },
};

// Sprite sheet loader
export class SpriteSheet {
  private image: HTMLImageElement | null = null;
  private loaded = false;
  private loadPromise: Promise<void> | null = null;

  constructor(private src: string) {}

  async load(): Promise<void> {
    if (this.loaded) return;
    if (this.loadPromise) return this.loadPromise;

    this.loadPromise = new Promise((resolve, reject) => {
      this.image = new Image();
      this.image.onload = () => {
        this.loaded = true;
        resolve();
      };
      this.image.onerror = reject;
      this.image.src = this.src;
    });

    return this.loadPromise;
  }

  drawFrame(
    ctx: CanvasRenderingContext2D,
    animation: SpriteAnimation,
    frameIndex: number,
    x: number,
    y: number,
    scale: number = 1,
    flipX: boolean = false
  ): void {
    if (!this.image || !this.loaded) return;

    const frames = animation.frames;
    if (frames.length === 0) return;
    const frame = frames[frameIndex % frames.length];
    
    ctx.save();
    
    if (flipX) {
      ctx.scale(-1, 1);
      x = -x - frame.width * scale;
    }
    
    ctx.drawImage(
      this.image,
      frame.x, frame.y, frame.width, frame.height,
      x, y, frame.width * scale, frame.height * scale
    );
    
    ctx.restore();
  }

  isLoaded(): boolean {
    return this.loaded;
  }

  getImage(): HTMLImageElement | null {
    return this.image;
  }
}

// Animation controller for smooth transitions
export class AnimationController {
  private currentAnimation: keyof CharacterSprites = 'idle';
  private frameIndex = 0;
  private frameTimer = 0;
  private sprites: CharacterSprites;
  private onAnimationEnd?: () => void;

  constructor(private spriteConfig: CharacterSprites = DEFAULT_SPRITE_CONFIG) {
    this.sprites = spriteConfig;
  }

  setAnimation(animation: keyof CharacterSprites, loop: boolean = true, onEnd?: () => void): void {
    if (this.currentAnimation !== animation) {
      this.currentAnimation = animation;
      this.frameIndex = 0;
      this.frameTimer = 0;
    }
    this.onAnimationEnd = onEnd ?? (() => {});
    
    const anim = this.sprites[animation];
    if (anim && !anim.loop && !loop) {
      // Non-looping animation will trigger callback on last frame
    }
  }

  update(deltaTime: number): void {
    const anim = this.sprites[this.currentAnimation];
    if (!anim) return;

    this.frameTimer += deltaTime;
    const frameDuration = 1000 / anim.frameRate;

    if (this.frameTimer >= frameDuration) {
      this.frameTimer = 0;
      this.frameIndex++;

      if (this.frameIndex >= anim.frames.length) {
        if (anim.loop) {
          this.frameIndex = 0;
        } else {
          this.frameIndex = anim.frames.length - 1;
          if (this.onAnimationEnd) {
            this.onAnimationEnd();
            this.onAnimationEnd = undefined;
          }
        }
      }
    }
  }

  getCurrentFrame(): number {
    return this.frameIndex;
  }

  getCurrentAnimation(): keyof CharacterSprites {
    return this.currentAnimation;
  }

  isAnimationComplete(): boolean {
    const anim = this.sprites[this.currentAnimation];
    if (!anim || anim.loop) return false;
    return this.frameIndex >= anim.frames.length - 1;
  }
}

// Emotion to animation mapping
export const EMOTION_TO_ANIMATION: Record<string, keyof CharacterSprites> = {
  neutral: 'idle',
  happy: 'happy',
  very_happy: 'celebrating',
  excited: 'excited',
  celebrating: 'celebrating',
  sad: 'sad',
  disappointed: 'sad',
  concerned: 'concerned',
  thinking: 'thinking',
  confused: 'head_tilt',
  curious: 'looking_around',
  sleepy: 'sleeping',
  talking: 'talking',
  wink: 'wink',
  blush: 'blush',
};

// Movement animation mapping
export const MOVEMENT_TO_ANIMATION: Record<string, keyof CharacterSprites> = {
  idle: 'idle',
  walking: 'walking',
  running: 'running',
  sitting: 'sitting',
  sleeping: 'sleeping',
};