// Mimi Animation Controller
// Manages Spine animation state, blending, priorities, and transitions

import type {
  MimiSpineAnimation,
  AnimationPriority,
  AnimationState,
  EmotionAnimationMapping,
  IMimiAnimationController,
} from './types';
import { APPROVED_ANIMATIONS } from './types';

// Spine runtime types (loaded dynamically)
interface SpineAnimationState {
  getCurrent(trackIndex: number): SpineTrackEntry | null;
  setAnimation(trackIndex: number, animationName: string, loop: boolean): SpineTrackEntry | null;
  clearTracks(): void;
  update(delta: number): void;
  apply(skeleton: SpineSkeleton): void;
  getSkeleton(): SpineSkeleton | null;
  data: SpineAnimationStateData;
}

interface SpineTrackEntry {
  animationEnd: number;
  trackTime: number;
  loop: boolean;
  mixDuration: number;
  listener?: {
    complete?: (entry: SpineTrackEntry) => void;
    end?: (entry: SpineTrackEntry) => void;
  };
}

interface SpineSkeleton {
  data: SpineSkeletonData;
  setSkin(skin: SpineSkin): void;
  setSlotsToSetupPose(): void;
}

interface SpineSkeletonData {
  findSkin(name: string): SpineSkin | null;
}

interface SpineSkin {
  name: string;
}

interface SpineAnimationStateData {
  setMix(from: string, to: string, duration: number): void;
}

export class MimiAnimationController implements IMimiAnimationController {
  private spineAnimationState: SpineAnimationState | null = null;
  private currentSkin: string = 'casual';
  private emotionMappings: Map<string, EmotionAnimationMapping> = new Map();
  private state: AnimationState = {
    currentAnimation: 'idle',
    targetAnimation: null,
    isPlaying: false,
    isLooping: true,
    progress: 0,
    duration: 0,
    priority: 'idle',
    mixDuration: 300,
  };
  private pendingHighPriorityAnimation: { animation: MimiSpineAnimation; loop: boolean; onComplete?: () => void } | null = null;
  private isPaused = false;

  constructor(
    private getSpineState: () => spine.AnimationState | null,
    emotionMappings: EmotionAnimationMapping[] = []
  ) {
    this.loadEmotionMappings(emotionMappings);
  }

  private loadEmotionMappings(mappings: EmotionAnimationMapping[]): void {
    this.emotionMappings.clear();
    for (const mapping of mappings) {
      this.emotionMappings.set(mapping.emotion, mapping);
    }
  }

  // Play an animation with priority handling
  play(
    animation: MimiSpineAnimation,
    loop: boolean = true,
    priority: AnimationPriority = 'action',
    onComplete?: () => void
  ): void {
    const animState = this.getSpineState();
    if (!animState) {
      console.warn('[MimiAnimationController] Spine animation state not available');
      return;
    }

    // Validate animation name
    if (!APPROVED_ANIMATIONS.has(animation)) {
      console.warn(`[MimiAnimationController] Unapproved animation: ${animation}`);
      return;
    }

    // Check if we should interrupt current animation
    const currentTrack = animState.getCurrent(0);
    const currentPriority = this.state.priority;

    if (currentTrack && !this.canInterrupt(currentPriority, priority)) {
      // Queue high priority animation
      if (priority === 'forced' || priority === 'reaction') {
        this.pendingHighPriorityAnimation = { animation, loop, onComplete };
      }
      return;
    }

    // Apply mix duration
    const mapping = this.emotionMappings.get(animation) || 
                    Array.from(this.emotionMappings.values()).find(m => m.animation === animation);
    const mixDuration = mapping?.blendDuration ?? 300;

    // Set the animation
    const trackEntry = animState.setAnimation(0, animation, loop);
    if (trackEntry) {
      trackEntry.mixDuration = mixDuration / 1000; // Convert to seconds
      trackEntry.listener = {
        complete: (entry) => {
          this.state.isPlaying = false;
          onComplete?.();
          this.checkPendingAnimation();
        },
        end: (entry) => {
          if (!loop) {
            this.state.isPlaying = false;
            onComplete?.();
            this.checkPendingAnimation();
          }
        },
      };
    }

    this.state = {
      ...this.state,
      currentAnimation: animation,
      targetAnimation: null,
      isPlaying: true,
      isLooping: loop,
      progress: 0,
      duration: trackEntry?.animationEnd ?? 0,
      priority,
      mixDuration,
      onComplete,
    };
  }

  // Stop current animation
  stop(): void {
    const animState = this.getSpineState();
    if (!animState) return;

    animState.clearTracks();
    this.state = {
      ...this.state,
      isPlaying: false,
      targetAnimation: null,
    };
    this.pendingHighPriorityAnimation = null;
  }

  // Change skin
  async setSkin(skinName: string): Promise<void> {
    const animState = this.getSpineState();
    if (!animState) return;

    const skeleton = animState.getSkeleton();
    if (!skeleton) return;

    // Find the skin
    const skin = skeleton.data.findSkin(skinName);
    if (!skin) {
      console.warn(`[MimiAnimationController] Skin not found: ${skinName}`);
      return;
    }

    skeleton.setSkin(skin);
    skeleton.setSlotsToSetupPose();
    animState.apply(skeleton);
    this.currentSkin = skinName;
  }

  // Set crossfade mix duration
  setMix(from: MimiSpineAnimation, to: MimiSpineAnimation, duration: number): void {
    const animState = this.getSpineState();
    if (!animState) return;

    animState.data.setMix(from, to, duration / 1000);
  }

  // Update animation state (called each frame)
  update(deltaTime: number): void {
    const animState = this.getSpineState();
    if (!animState || this.isPaused) return;

    const deltaSeconds = deltaTime / 1000;
    animState.update(deltaSeconds);
    animState.apply(animState.getSkeleton()!);

    // Update progress
    const trackEntry = animState.getCurrent(0);
    if (trackEntry) {
      this.state.progress = trackEntry.trackTime / trackEntry.animationEnd;
      this.state.duration = trackEntry.animationEnd * 1000;
    }
  }

  // Set emotion (maps to animation)
  setEmotion(emotion: string): void {
    const mapping = this.emotionMappings.get(emotion);
    if (!mapping) {
      console.warn(`[MimiAnimationController] No mapping for emotion: ${emotion}`);
      return;
    }

    this.play(mapping.animation, mapping.duration === 0 || mapping.duration === undefined, mapping.priority);
  }

  // Get current state
  getState(): AnimationState {
    return { ...this.state };
  }

  // Check if current animation can be interrupted by new priority
  private canInterrupt(current: AnimationPriority, incoming: AnimationPriority): boolean {
    const priorityOrder: Record<AnimationPriority, number> = {
      idle: 0,
      ambient: 1,
      action: 2,
      reaction: 3,
      forced: 4,
    };
    return priorityOrder[incoming] >= priorityOrder[current];
  }

  // Check and play pending high-priority animation
  private checkPendingAnimation(): void {
    if (this.pendingHighPriorityAnimation) {
      const { animation, loop, onComplete } = this.pendingHighPriorityAnimation;
      this.pendingHighPriorityAnimation = null;
      this.play(animation, loop, 'reaction', onComplete);
    }
  }

  // Pause/resume
  pause(): void {
    this.isPaused = true;
  }

  resume(): void {
    this.isPaused = false;
  }

  // Set the Spine animation state reference (called after load)
  setSpineAnimationState(animState: spine.AnimationState): void {
    this.spineAnimationState = animState;
  }

  // Initialize default mixes
  initializeMixes(): void {
    const animState = this.getSpineState();
    if (!animState) return;

    const animations: MimiSpineAnimation[] = [
      'idle', 'idle_blink', 'idle_look_around', 'walk', 'walk_left', 'walk_right',
      'run', 'stop', 'turn', 'sit', 'stand_up', 'wave', 'talking', 'thinking',
      'happy', 'very_happy', 'excited', 'celebrating', 'sad', 'crying',
      'disappointed', 'angry', 'confused', 'surprised', 'sleeping', 'wake_up',
      'feeding', 'hug', 'love_reaction',
    ];

    // Default mix duration of 0.3s between all animations
    for (const from of animations) {
      for (const to of animations) {
        if (from !== to) {
          animState.data.setMix(from, to, 0.3);
        }
      }
    }

    // Specific faster/slower mixes
    animState.data.setMix('idle', 'walk', 0.2);
    animState.data.setMix('walk', 'idle', 0.2);
    animState.data.setMix('idle', 'idle_blink', 0.1);
    animState.data.setMix('idle_blink', 'idle', 0.1);
    animState.data.setMix('celebrating', 'idle', 0.5);
    animState.data.setMix('sad', 'idle', 0.5);
    animState.data.setMix('crying', 'idle', 0.6);
    animState.data.setMix('surprised', 'idle', 0.3);
    animState.data.setMix('talking', 'idle', 0.2);
  }
}