// Mimi Roaming Controller
// Manages autonomous character movement within safe viewport areas

import type {
  RoamingConfig,
  RoamingState,
  IMimiRoamingController,
} from './types';

export class MimiRoamingController implements IMimiRoamingController {
  private config: RoamingConfig;
  private state: RoamingState;
  private animationController: { play: (anim: string, loop: boolean, priority: string) => void } | null = null;
  private actionTimer: ReturnType<typeof setTimeout> | null = null;
  private moveAnimationFrame: number | null = null;
  private moveStartTime = 0;
  private moveDuration = 0;
  private moveStartPos = { x: 0, y: 0 };
  private moveTargetPos = { x: 0, y: 0 };
  private isChatOpen = false;
  private isInteracting = false;

  constructor(config: Partial<RoamingConfig> = {}) {
    this.config = {
      enabled: true,
      bounds: { minX: 0, maxX: 300, minY: 0, maxY: 300 },
      idleDurationRange: [8000, 20000],
      walkDurationRange: [2000, 5000],
      walkSpeedRange: [50, 100],
      pauseOnChatOpen: true,
      pauseOnInteraction: true,
      respectReducedMotion: true,
      ...config,
    };

    this.state = {
      isRoaming: false,
      currentTarget: null,
      currentPosition: { x: this.config.bounds.minX + 50, y: this.config.bounds.maxY - 100 },
      direction: 'right',
      state: 'idle',
      nextActionTime: 0,
    };
  }

  // Set animation controller reference
  setAnimationController(controller: { play: (anim: string, loop: boolean, priority: string) => void }): void {
    this.animationController = controller;
  }

  // Start roaming
  start(): void {
    if (!this.config.enabled) return;
    if (this.state.isRoaming) return;
    if (this.isChatOpen || this.isInteracting) return;
    if (this.config.respectReducedMotion && this.prefersReducedMotion()) return;

    this.state.isRoaming = true;
    this.scheduleNextAction();
  }

  // Stop roaming completely
  stop(): void {
    this.state.isRoaming = false;
    this.cancelAction();
    this.cancelMoveAnimation();
    this.state.state = 'idle';
    this.animationController?.play('idle', true, 'idle');
  }

  // Pause roaming (keeps state)
  pause(): void {
    this.cancelAction();
    this.cancelMoveAnimation();
    this.state.state = 'paused';
    this.animationController?.play('idle', true, 'idle');
  }

  // Resume from pause
  resume(): void {
    if (!this.state.isRoaming) return;
    if (this.isChatOpen || this.isInteracting) return;
    this.scheduleNextAction();
  }

  // Set movement bounds
  setBounds(bounds: RoamingConfig['bounds']): void {
    this.config.bounds = bounds;
    // Clamp current position
    this.state.currentPosition.x = Math.max(bounds.minX, Math.min(bounds.maxX, this.state.currentPosition.x));
    this.state.currentPosition.y = Math.max(bounds.minY, Math.min(bounds.maxY, this.state.currentPosition.y));
  }

  // Update roaming state (called each frame)
  update(deltaTime: number, characterPosition: { x: number; y: number }): RoamingState {
    // Sync position
    this.state.currentPosition = { ...characterPosition };

    // Handle movement animation
    if (this.state.state === 'walking' && this.moveAnimationFrame !== null) {
      const elapsed = Date.now() - this.moveStartTime;
      const progress = Math.min(elapsed / this.moveDuration, 1);
      const eased = this.easeInOutQuad(progress);

      this.state.currentPosition.x = this.moveStartPos.x + (this.moveTargetPos.x - this.moveStartPos.x) * eased;
      this.state.currentPosition.y = this.moveStartPos.y + (this.moveTargetPos.y - this.moveStartPos.y) * eased;

      if (progress >= 1) {
        this.cancelMoveAnimation();
        this.state.currentPosition = { ...this.moveTargetPos };
        this.state.state = 'idle';
        this.animationController?.play('idle', true, 'idle');
        this.scheduleNextAction();
      }
    }

    // Check for next action
    if (this.state.isRoaming && 
        this.state.state === 'idle' && 
        Date.now() >= this.state.nextActionTime &&
        !this.isChatOpen && 
        !this.isInteracting) {
      this.executeNextAction();
    }

    return { ...this.state };
  }

  // Get current state
  getState(): RoamingState {
    return { ...this.state };
  }

  // Chat opened - pause roaming
  onChatOpen(): void {
    this.isChatOpen = true;
    if (this.config.pauseOnChatOpen) {
      this.pause();
      // Store return position
      this.state.returnPosition = { ...this.state.currentPosition };
    }
  }

  // Chat closed - resume roaming
  onChatClose(): void {
    this.isChatOpen = false;
    if (this.config.pauseOnChatOpen) {
      // Move back to return position if far away
      if (this.state.returnPosition) {
        const dist = this.distance(this.state.currentPosition, this.state.returnPosition);
        if (dist > 50) {
          this.moveTo(this.state.returnPosition.x, this.state.returnPosition.y);
        }
      }
      this.resume();
    }
  }

  // Interaction started
  onInteractionStart(): void {
    this.isInteracting = true;
    if (this.config.pauseOnInteraction) {
      this.pause();
    }
  }

  // Interaction ended
  onInteractionEnd(): void {
    this.isInteracting = false;
    if (this.config.pauseOnInteraction) {
      this.resume();
    }
  }

  // Schedule next random action
  private scheduleNextAction(): void {
    this.cancelAction();
    
    const [minIdle, maxIdle] = this.config.idleDurationRange;
    const idleDuration = minIdle + Math.random() * (maxIdle - minIdle);
    this.state.nextActionTime = Date.now() + idleDuration;
    this.state.state = 'idle';
    
    this.actionTimer = setTimeout(() => {
      if (this.state.isRoaming && !this.isChatOpen && !this.isInteracting) {
        this.executeNextAction();
      }
    }, idleDuration);
  }

  // Execute next action (idle, walk, look around)
  private executeNextAction(): void {
    const actions = ['walk', 'look_around', 'idle'];
    const weights = [0.6, 0.2, 0.2];
    const action = this.weightedRandom(actions, weights);

    switch (action) {
      case 'walk':
        this.startWalking();
        break;
      case 'look_around':
        this.lookAround();
        break;
      case 'idle':
      default:
        this.scheduleNextAction();
        break;
    }
  }

  // Start walking to random position
  private startWalking(): void {
    const target = this.getRandomSafePosition();
    this.moveTo(target.x, target.y);
  }

  // Move to specific position
  private moveTo(x: number, y: number): void {
    // Clamp to bounds
    x = Math.max(this.config.bounds.minX, Math.min(this.config.bounds.maxX, x));
    y = Math.max(this.config.bounds.minY, Math.min(this.config.bounds.maxY, y));

    const distance = this.distance(this.state.currentPosition, { x, y });
    if (distance < 10) {
      this.scheduleNextAction();
      return;
    }

    // Determine direction
    this.state.direction = x > this.state.currentPosition.x ? 'right' : 'left';

    // Calculate duration based on speed
    const [minSpeed, maxSpeed] = this.config.walkSpeedRange;
    const speed = minSpeed + Math.random() * (maxSpeed - minSpeed);
    this.moveDuration = (distance / speed) * 1000;

    // Clamp to walk duration range
    const [minWalk, maxWalk] = this.config.walkDurationRange;
    this.moveDuration = Math.max(minWalk, Math.min(maxWalk, this.moveDuration));

    // Start movement animation
    this.moveStartPos = { ...this.state.currentPosition };
    this.moveTargetPos = { x, y };
    this.moveStartTime = Date.now();
    this.state.state = 'walking';
    this.state.currentTarget = { x, y };
    this.animationController?.play('walk', true, 'ambient');

    // Animate movement
    this.animateMove();
  }

  // Animate movement frame by frame
  private animateMove(): void {
    this.moveAnimationFrame = requestAnimationFrame(() => this.animateMove());
  }

  // Look around animation
  private lookAround(): void {
    this.state.state = 'idle';
    this.animationController?.play('idle_look_around', false, 'ambient');
    // Schedule next action after look around duration
    setTimeout(() => this.scheduleNextAction(), 2000);
  }

  // Get random safe position within bounds
  private getRandomSafePosition(): { x: number; y: number } {
    const padding = 50;
    return {
      x: this.config.bounds.minX + padding + Math.random() * (this.config.bounds.maxX - this.config.bounds.minX - 2 * padding),
      y: this.config.bounds.minY + padding + Math.random() * (this.config.bounds.maxY - this.config.bounds.minY - 2 * padding),
    };
  }

  // Cancel pending action timer
  private cancelAction(): void {
    if (this.actionTimer) {
      clearTimeout(this.actionTimer);
      this.actionTimer = null;
    }
  }

  // Cancel movement animation
  private cancelMoveAnimation(): void {
    if (this.moveAnimationFrame !== null) {
      cancelAnimationFrame(this.moveAnimationFrame);
      this.moveAnimationFrame = null;
    }
  }

  // Easing function
  private easeInOutQuad(t: number): number {
    return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
  }

  // Distance between two points
  private distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  // Weighted random selection
  private weightedRandom<T>(items: T[], weights: number[]): T {
    const total = weights.reduce((sum, w) => sum + w, 0);
    let random = Math.random() * total;
    for (let i = 0; i < items.length; i++) {
      random -= weights[i];
      if (random <= 0) return items[i];
    }
    return items[items.length - 1]!;
  }

  // Check reduced motion preference
  private prefersReducedMotion(): boolean {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
}