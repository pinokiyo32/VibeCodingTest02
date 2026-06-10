/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Flame, Trophy, RotateCcw, Volume2, VolumeX, AlertTriangle, Sparkles, HelpCircle, Utensils, Zap } from 'lucide-react';
import { GameState, PancakePhysics, CookingProgress, GameScore } from './types';

// Web Audio API Sound Generator for juicy feedback
class AudioSynthHelper {
  private ctx: AudioContext | null = null;
  private sizzleNode: ScriptProcessorNode | null = null;
  private sizzleGain: GainNode | null = null;
  private isMuted: boolean = false;

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.createSizzle();
    } catch (e) {
      console.warn('AudioContext not supported by your browser.', e);
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.sizzleGain) {
      this.sizzleGain.gain.setValueAtTime(this.isMuted ? 0 : 0.04, this.ctx?.currentTime || 0);
    }
    return this.isMuted;
  }

  getMute() {
    return this.isMuted;
  }

  private createSizzle() {
    if (!this.ctx) return;

    const bufferSize = 4096;
    // Creates high pitch crackles mimicking dynamic sizzling oil
    this.sizzleNode = this.ctx.createScriptProcessor(bufferSize, 1, 1);
    this.sizzleNode.onaudioprocess = (e) => {
      const output = e.outputBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        // high frequency crackle simulator
        output[i] = white * 0.55;
      }
    };

    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 7500;
    bandpass.Q.value = 1.8;

    this.sizzleGain = this.ctx.createGain();
    this.sizzleGain.gain.value = this.isMuted ? 0 : 0.01; // subtle resting sizzle

    this.sizzleNode.connect(bandpass);
    bandpass.connect(this.sizzleGain);
    this.sizzleGain.connect(this.ctx.destination);
  }

  setSizzleIntensity(intensity: number) {
    if (this.isMuted || !this.sizzleGain || !this.ctx) return;
    // Boost cooking volume if sitting on heat
    const targetVolume = intensity > 0 ? 0.035 + intensity * 0.045 : 0.005;
    this.sizzleGain.gain.setTargetAtTime(targetVolume, this.ctx.currentTime, 0.15);
  }

  playFlip() {
    if (this.isMuted || !this.ctx) return;
    this.init();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(700, this.ctx.currentTime + 0.12);
    osc.frequency.exponentialRampToValueAtTime(320, this.ctx.currentTime + 0.3);

    gain.gain.setValueAtTime(0.18, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.3);
  }

  playSplat() {
    if (this.isMuted || !this.ctx) return;
    this.init();
    // Splat effect using low decay oscillator
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(30, this.ctx.currentTime + 0.35);

    gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.4);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.45);
  }

  playWin(score: number) {
    if (this.isMuted || !this.ctx) return;
    this.init();
    const now = this.ctx.currentTime;
    // Celebrate with elegant major chord arpeggio based on final cooking score
    const notes = score >= 85 ? [261.63, 329.63, 392.00, 523.25] : [261.63, 329.63, 392.00]; // C, E, G, High C
    const duration = 0.12;

    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * duration);

      gain.gain.setValueAtTime(0, now + idx * duration);
      gain.gain.linearRampToValueAtTime(0.12, now + idx * duration + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * duration + 0.45);

      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.start(now + idx * duration);
      osc.stop(now + idx * duration + 0.5);
    });
  }

  playChirp() {
    if (this.isMuted || !this.ctx) return;
    this.init();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(2900, now + 0.08);

    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(now + 0.15);
  }
}

// Global instance of safe audio engine
const audio = new AudioSynthHelper();

const PECK_BITES_PERCENT = [
  // cx, cy, r
  [ {cx: 0.5, cy: 0.05, r: 0.1}, {cx: 0.44, cy: 0.03, r: 0.07}, {cx: 0.56, cy: 0.03, r: 0.07} ], // 1: 真上
  [ {cx: 0.82, cy: 0.18, r: 0.1}, {cx: 0.76, cy: 0.13, r: 0.07}, {cx: 0.87, cy: 0.24, r: 0.07} ], // 2: 右上
  [ {cx: 0.95, cy: 0.5, r: 0.1}, {cx: 0.93, cy: 0.43, r: 0.07}, {cx: 0.93, cy: 0.57, r: 0.07} ], // 3: 真右
  [ {cx: 0.82, cy: 0.82, r: 0.1}, {cx: 0.87, cy: 0.76, r: 0.07}, {cx: 0.76, cy: 0.87, r: 0.07} ], // 4: 右下
  [ {cx: 0.5, cy: 0.95, r: 0.1}, {cx: 0.56, cy: 0.97, r: 0.07}, {cx: 0.44, cy: 0.97, r: 0.07} ], // 5: 真下
  [ {cx: 0.18, cy: 0.82, r: 0.1}, {cx: 0.13, cy: 0.76, r: 0.07}, {cx: 0.24, cy: 0.87, r: 0.07} ], // 6: 左下
  [ {cx: 0.05, cy: 0.5, r: 0.1}, {cx: 0.07, cy: 0.57, r: 0.07}, {cx: 0.07, cy: 0.43, r: 0.07} ], // 7: 真左
  [ {cx: 0.18, cy: 0.18, r: 0.1}, {cx: 0.24, cy: 0.13, r: 0.07}, {cx: 0.13, cy: 0.24, r: 0.07} ], // 8: 左上
  [ {cx: 0.66, cy: 0.08, r: 0.1}, {cx: 0.60, cy: 0.05, r: 0.07}, {cx: 0.72, cy: 0.13, r: 0.07} ], // 9: 斜め上
  [ {cx: 0.34, cy: 0.92, r: 0.1}, {cx: 0.28, cy: 0.87, r: 0.07}, {cx: 0.40, cy: 0.97, r: 0.07} ], // 10: 斜め下
];

export default function App() {
  // Game state representation
  const [gameState, setGameState] = useState<GameState>('START');
  const [sideACook, setSideACook] = useState<number>(0);
  const [sideBCook, setSideBCook] = useState<number>(0);
  const [activeSide, setActiveSide] = useState<'A' | 'B'>('A');
  const [isFlipping, setIsFlipping] = useState<boolean>(false);
  const [heatIntensity, setHeatIntensity] = useState<number>(0); // 0 to 100%
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [finalScore, setFinalScore] = useState<GameScore | null>(null);
  const [keysActive, setKeysActive] = useState({ w: false, a: false, s: false, d: false });
  const [isBaconDropped, setIsBaconDropped] = useState<boolean>(false);
  const [isPancakeSlipping, setIsPancakeSlipping] = useState<boolean>(false);
  const [trailPositions, setTrailPositions] = useState<{ id: string; x: number; y: number; opacity: number }[]>([]);
  const [birdList, setBirdList] = useState<{ id: string; x: number; y: number; emoji: string; scaleX: number }[]>([]);
  const [birdPeckCount, setBirdPeckCount] = useState<number>(0);

  // References to directly render properties at 60fps for seamless gameplay without heavy react re-renders
  const pancakeRef = useRef<HTMLDivElement>(null);
  const baconRef = useRef<HTMLDivElement>(null);
  const frypanRef = useRef<HTMLDivElement>(null);
  const gameLoopRef = useRef<number | null>(null);

  // Bacon obstacle properties
  const baconPhysics = useRef<PancakePhysics>({ x: 50, y: -50, vx: 0, vy: 0, rotation: 0 });
  const baconDropped = useRef<boolean>(false);
  const baconTrail = useRef<{ x: number, y: number, time: number }[]>([]);

  // Bird obstacle properties
  const birdPeckCountRef = useRef<number>(0);
  const activeBirdsRef = useRef<{
    id: string;
    x: number;
    y: number;
    vx: number;
    vy: number;
    state: 'flying_in' | 'escaping';
    emoji: string;
    pecked: boolean;
    scaleX: number;
    speed: number;
  }[]>([]);

  // Physics constants and live mechanics state
  const PAN_RADIUS = 135; // px boundary from center
  const CAKE_RADIUS = 35;  // px size of pancake
  const TILT_SPEED = 1.1; // degrees increment per frame
  const MAX_TILT = 13;    // maximum tilt angle degrees
  const TILT_RETURN = 0.12; // speed to return to 0 tilt automatically

  const kPressed = useRef({ w: false, a: false, s: false, d: false });
  const tilt = useRef({ x: 0, y: 0 }); // current X, Y tilt angles
  const physics = useRef<PancakePhysics>({ x: 0, y: 0, vx: 0, vy: 0, rotation: 0 });
  const activeSideRef = useRef<'A' | 'B'>('A');
  const isFlippingRef = useRef<boolean>(false);

  // Static cook value tracking to feed live UI updates at throttled frames
  const cookA = useRef<number>(0);
  const cookB = useRef<number>(0);
  const framesTickRef = useRef<number>(0);

  // Live particle arrays (drawn on simple state overlays to avoid canvas complexities)
  const [steamParticles, setSteamParticles] = useState<{ id: number; left: number; top: number; size: number; delay: number }[]>([]);

  // チャージ用の ref & state
  const isSpaceChargingRef = useRef(false);
  const spaceChargeStartRef = useRef(0);
  const fallSlippinessBonusRef = useRef(0); // 着地時のボーナス蓄積
  const [chargePower, setChargePower] = useState(0); // 0.0 to 2.0 (seconds)

  // Configure user interaction sounds
  const handleToggleMute = () => {
    const nextMuted = audio.toggleMute();
    setIsMuted(nextMuted);
  };

  // Keyboard binding controllers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'PLAYING') return;
      const key = e.key.toLowerCase();
      if (key === 'w' || key === 'y') {
        kPressed.current.w = true;
        setKeysActive(prev => ({ ...prev, w: true }));
      }
      if (key === 'a') {
        kPressed.current.a = true;
        setKeysActive(prev => ({ ...prev, a: true }));
      }
      if (key === 's') {
        kPressed.current.s = true;
        setKeysActive(prev => ({ ...prev, s: true }));
      }
      if (key === 'd') {
        kPressed.current.d = true;
        setKeysActive(prev => ({ ...prev, d: true }));
      }

      // Spacebar to start charging (on KeyDown)
      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        if (!isFlippingRef.current && !isSpaceChargingRef.current) {
          isSpaceChargingRef.current = true;
          spaceChargeStartRef.current = Date.now();
        }
      }

      // Enter to finish and plate
      if (e.key === 'Enter') {
        e.preventDefault();
        handlePlatePancake();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'w' || key === 'y') {
        kPressed.current.w = false;
        setKeysActive(prev => ({ ...prev, w: false }));
      }
      if (key === 'a') {
        kPressed.current.a = false;
        setKeysActive(prev => ({ ...prev, a: false }));
      }
      if (key === 's') {
        kPressed.current.s = false;
        setKeysActive(prev => ({ ...prev, s: false }));
      }
      if (key === 'd') {
        kPressed.current.d = false;
        setKeysActive(prev => ({ ...prev, d: false }));
      }

      // Spacebar to flip pancake (on KeyUp)
      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        if (isSpaceChargingRef.current) {
          isSpaceChargingRef.current = false;
          const elapsed = Date.now() - spaceChargeStartRef.current;
          const chargeSec = Math.min(2.0, elapsed / 1000);
          triggerFlip(chargeSec);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [gameState, isFlipping]);

  // Synchronize dynamic reference changes to React state safely
  useEffect(() => {
    activeSideRef.current = activeSide;
  }, [activeSide]);

  useEffect(() => {
    isFlippingRef.current = isFlipping;
  }, [isFlipping]);

  // Main high performance Game Loop
  const runPhysicsLoop = () => {
    if (gameState !== 'PLAYING') return;

    framesTickRef.current += 1;

    // スペースキー長押しによるチャージ量を計算して、メーターの描画用にステートに反映
    let currentCharge = 0;
    if (isSpaceChargingRef.current) {
      const elapsed = (Date.now() - spaceChargeStartRef.current) / 1000;
      currentCharge = Math.min(2.0, elapsed);
    }

    // 1. Process Tilt Angles (Interpolation based on keyboard)
    let targetX = 0;
    let targetY = 0;

    if (kPressed.current.d) targetX = MAX_TILT;
    else if (kPressed.current.a) targetX = -MAX_TILT;

    if (kPressed.current.s) targetY = MAX_TILT;
    else if (kPressed.current.w) targetY = -MAX_TILT;

    // Smooth transition tilt
    tilt.current.x += (targetX - tilt.current.x) * TILT_SPEED * 0.15;
    tilt.current.y += (targetY - tilt.current.y) * TILT_SPEED * 0.15;

    // Apply 3D CSS transform to the frying pan visually based on tilt
    if (frypanRef.current) {
      frypanRef.current.style.transform = `rotateX(${tilt.current.y}deg) rotateY(${tilt.current.x}deg) translateZ(0)`;
    }

    // 2. Physics calculation for Pancake sliding
    const p = physics.current;
    let slipping = false;
    let dist = Math.sqrt(p.x * p.x + p.y * p.y);
    
    // 空中に浮いている場合（isFlippingRef.current が真）は、パンケーキのスリップ移動や焼き進行、余分な物理演算は行いません。
    if (!isFlippingRef.current) {
      // Tilt accelerates pancake (direction tilt is tilted)
      // Extra passive stove wobbles sweep (creates active balancing gameplay)
      const swayX = Math.sin(framesTickRef.current * 0.015) * 0.22;
      const swayY = Math.cos(framesTickRef.current * 0.02) * 0.22;

      // Track bacon trail positions & slipping factor
      const now = Date.now();
      if (!baconDropped.current) {
        baconTrail.current.push({ x: baconPhysics.current.x, y: baconPhysics.current.y, time: now });
      }
      baconTrail.current = baconTrail.current.filter(pt => now - pt.time <= 1000);

      for (const pt of baconTrail.current) {
        const dx = p.x - pt.x;
        const dy = p.y - pt.y;
        if (Math.sqrt(dx * dx + dy * dy) < 42.5) {
          slipping = true;
          break;
        }
      }

      // パンケーキがフライパンに落ちた時、フライパンが傾いていた場合は落ちた瞬間だけ溜めた秒数倍滑りやすくします
      let userSlipBoost = 1.0;
      if (fallSlippinessBonusRef.current > 0) {
        const isTilted = Math.abs(tilt.current.x) > 0.5 || Math.abs(tilt.current.y) > 0.5;
        if (isTilted) {
          userSlipBoost = Math.max(1.0, fallSlippinessBonusRef.current);
        }
        // 落ちた瞬間限定のブーストなので、適用後に即時リセット
        fallSlippinessBonusRef.current = 0;
      }

      const slipMultiplier = (slipping ? 1.25 : 1.0) * userSlipBoost;
      const accX = ((tilt.current.x * 0.052) + (swayX * 0.02)) * slipMultiplier * 0.75;
      const accY = ((tilt.current.y * 0.052) + (swayY * 0.02)) * slipMultiplier * 0.75;

      p.vx += accX;
      p.vy += accY;

      // Friction on hot greased frying pan surface
      p.vx *= 0.952;
      p.vy *= 0.952;

      p.x += p.vx;
      p.y += p.vy;

      // Distance calculation from standard center point (0, 0)
      dist = Math.sqrt(p.x * p.x + p.y * p.y);

      // 3. Rim sliding physics: if pancake center leaves the pan radius, visual sliding accelerates off the frame!
      if (dist > PAN_RADIUS) {
        const pullForce = 0.58;
        p.vx += (p.x / dist) * pullForce;
        p.vy += (p.y / dist) * pullForce;
      }

      // Dynamic rotation shift depending on sliding vectors
      p.rotation += p.vx * 0.65;

      // Set interactive pancake style directly for absolute instant hardware responsiveness
      if (pancakeRef.current) {
        pancakeRef.current.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.rotation}deg) scale(1)`;
      }
    } else {
      // 空中に浮いている間はパンケーキの蓄積速度を0にして、スライド移動しないようにします
      p.vx = 0;
      p.vy = 0;
    }

    // Update Bacon Physics if active
    const b = baconPhysics.current;
    if (!baconDropped.current) {
      if (!isFlippingRef.current) {
        const bSwayX = Math.sin(framesTickRef.current * 0.02) * 0.25;
        const bSwayY = Math.cos(framesTickRef.current * 0.025) * 0.25;
        const bAccX = ((tilt.current.x * 0.062) + (bSwayX * 0.02)) * (0.75 * 1.1);
        const bAccY = ((tilt.current.y * 0.062) + (bSwayY * 0.02)) * (0.75 * 1.1);
        
        b.vx += bAccX;
        b.vy += bAccY;
        b.vx *= 0.96;
        b.vy *= 0.96;
        b.x += b.vx;
        b.y += b.vy;

        const bDist = Math.sqrt(b.x * b.x + b.y * b.y);

        // Rim pulling
        if (bDist > PAN_RADIUS) {
          const pullForce = 0.58;
          b.vx += (b.x / bDist) * pullForce;
          b.vy += (b.y / bDist) * pullForce;
        }
        b.rotation += b.vx * 0.8;

        if (bDist > (PAN_RADIUS + 30)) {
          baconDropped.current = true;
          setIsBaconDropped(true);
          audio.playSplat();
        }
      } else {
        // Spacebar flight is active: bacon sliding speed is 0
        b.vx = 0;
        b.vy = 0;
      }
    }

    // Render Bacon
    if (baconRef.current) {
      if (baconDropped.current) {
        baconRef.current.style.display = 'none';
      } else {
        baconRef.current.style.display = 'block';
        if (!isFlippingRef.current) {
          baconRef.current.style.transform = `translate(${b.x}px, ${b.y}px) rotate(${b.rotation}deg) scale(1)`;
        }
      }
    }

    // --- Bird Spawning & Physics Flight Loop ---
    // 鳥は画面上に上限1匹までとする
    if (activeBirdsRef.current.length === 0 && framesTickRef.current % 110 === 0 && Math.random() < 0.6) {
      const randAngle = Math.random() * Math.PI * 2;
      const spawnDist = 260; // Spawn outside pan center bounds
      const birdX = Math.cos(randAngle) * spawnDist;
      const birdY = Math.sin(randAngle) * spawnDist;
      const flySpeed = (1.6 + Math.random() * 2.2) * 1.5;
      const birdEmojisList = ['🐦', '🕊️', '🐤', '🦅', '🦆'];
      const chosenEmoji = birdEmojisList[Math.floor(Math.random() * birdEmojisList.length)];

      // 初期位置 (birdX, birdY) から、現在のパンケーキ (p.x, p.y) の方向に向けて一直線に飛ぶ速度ベクトルを決定
      const targetX = p.x;
      const targetY = p.y;
      const dx = targetX - birdX;
      const dy = targetY - birdY;
      const distToTarget = Math.sqrt(dx * dx + dy * dy);

      let vx = 0;
      let vy = 0;
      if (distToTarget > 0) {
        vx = (dx / distToTarget) * flySpeed;
        vy = (dy / distToTarget) * flySpeed;
      } else {
        vx = -birdX / spawnDist * flySpeed;
        vy = -birdY / spawnDist * flySpeed;
      }

      activeBirdsRef.current.push({
        id: `bird-${Date.now()}-${Math.random()}`,
        x: birdX,
        y: birdY,
        vx: vx,
        vy: vy,
        state: 'flying_in',
        emoji: chosenEmoji,
        pecked: false,
        scaleX: vx > 0 ? -1 : 1,
        speed: flySpeed,
      });
    }

    // Update active birds positions & collision checks
    const currentActiveBirds: typeof activeBirdsRef.current = [];
    let isPeckedThisFrame = false;

    for (const bird of activeBirdsRef.current) {
      if (bird.state === 'flying_in') {
        const diffX = p.x - bird.x;
        const diffY = p.y - bird.y;
        const distToPancake = Math.sqrt(diffX * diffX + diffY * diffY);

        if (distToPancake < 35 && !bird.pecked && !isFlippingRef.current) {
          // Bird touches the pancake!
          bird.pecked = true;
          bird.state = 'escaping';
          isPeckedThisFrame = true;

          // つついだら、少し速度を上げたままで一直線にそのまま逃げていく
          bird.vx = bird.vx * 1.5;
          bird.vy = bird.vy * 1.5;
        } else {
          // 一直線にそのまま進む！
          bird.x += bird.vx;
          bird.y += bird.vy;
        }
      } else {
        // Escaped flight
        bird.x += bird.vx;
        bird.y += bird.vy;
      }

      // Flip sprite representation based on velocity direction
      bird.scaleX = bird.vx > 0 ? -1 : 1;

      // Keep birds active if they are reasonably close to cooking screen view bounds
      const distFromPanCenter = Math.sqrt(bird.x * bird.x + bird.y * bird.y);
      if (distFromPanCenter < 380) {
        currentActiveBirds.push(bird);
      }
    }
    activeBirdsRef.current = currentActiveBirds;

    if (isPeckedThisFrame) {
      birdPeckCountRef.current += 1;
      audio.playChirp();

      // Trigger 10-pecks immediate Forced GameOver
      if (birdPeckCountRef.current >= 10) {
        audio.setSizzleIntensity(0);
        audio.playSplat();
        setGameState('GAMEOVER_EATEN');
        setBirdPeckCount(10);
        if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
        return;
      }
    }

    // 4. Force GameOver conditions if completely fell off of cooking area
    if (dist > (PAN_RADIUS + CAKE_RADIUS + 4)) {
      audio.setSizzleIntensity(0);
      audio.playSplat();
      setGameState('GAMEOVER_FALLEN');
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
      return;
    }

    // 5. Normal Cooking calculations
    let activeHeat = 0;
    if (!isFlippingRef.current) {
      // Heat distribution: Hottest center point, drops near rim
      const proximity = Math.max(0.12, 1 - (dist / PAN_RADIUS));
      activeHeat = proximity;

      // Cook corresponding surface based on active face-down state
      const cookRatio = proximity * 0.17; // cooks in ~9.5 seconds of clean centering heat
      if (activeSideRef.current === 'A') {
        cookA.current = Math.min(180, cookA.current + cookRatio);
      } else {
        cookB.current = Math.min(180, cookB.current + cookRatio);
      }

      // Update sound sizzle feedback based on temperature intensity
      audio.setSizzleIntensity(proximity);
    } else {
      audio.setSizzleIntensity(0);
    }

    // Throttle React state commits (every 4 frames) to maintain maximum rendering performance
    if (framesTickRef.current % 4 === 0) {
      setSideACook(cookA.current);
      setSideBCook(cookB.current);
      setHeatIntensity(Math.round(activeHeat * 100));
      setIsPancakeSlipping(slipping);
      setBirdPeckCount(birdPeckCountRef.current);
      setChargePower(currentCharge);
      
      // Update bird visuals state
      setBirdList(activeBirdsRef.current.map(b => ({
        id: b.id,
        x: b.x,
        y: b.y,
        emoji: b.emoji,
        scaleX: b.scaleX,
      })));

      // Create visual trail Positions for translucent rendering
      const visualTrail = baconTrail.current
        .filter((_, idx) => idx % 4 === 0)
        .map((pt, idx) => ({
          id: `${pt.time}-${idx}`,
          x: pt.x,
          y: pt.y,
          opacity: Math.max(0.1, 1 - (Date.now() - pt.time) / 1000) * 0.45,
        }));
      setTrailPositions(visualTrail);

      // Periodically trigger steam particles if cooking is active and pancake hot
      const activeCookVal = activeSideRef.current === 'A' ? cookA.current : cookB.current;
      if (activeCookVal > 25 && Math.random() > 0.65) {
        const id = Date.now();
        const randX = p.x + (Math.random() * 40 - 20);
        const randY = p.y + (Math.random() * 40 - 20);
        setSteamParticles(prev => [
          ...prev.slice(-12), // keep length bounded
          { id, left: randX, top: randY, size: Math.random() * 12 + 8, delay: 0 }
        ]);
      }
    }

    gameLoopRef.current = requestAnimationFrame(runPhysicsLoop);
  };

  // Start Loop
  useEffect(() => {
    if (gameState === 'PLAYING') {
      audio.init();
      gameLoopRef.current = requestAnimationFrame(runPhysicsLoop);
    }
    return () => {
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    };
  }, [gameState]);

  // Initialize a new match
  const handleStartGame = () => {
    audio.init();
    // Initialize sound sizzle
    audio.setSizzleIntensity(0.1);
    
    // Reset positions, velocity, cooks
    physics.current = { x: 0, y: 0, vx: 0, vy: 0, rotation: 0 };
    tilt.current = { x: 0, y: 0 };
    cookA.current = 0;
    cookB.current = 0;
    setSideACook(0);
    setSideBCook(0);
    setActiveSide('A');
    setIsFlipping(false);
    setHeatIntensity(0);
    setFinalScore(null);
    setSteamParticles([]);
    framesTickRef.current = 0;

    // Reset bacon properties properly
    baconPhysics.current = { x: 50, y: -50, vx: 0, vy: 0, rotation: 0 };
    baconDropped.current = false;
    baconTrail.current = [];
    setIsBaconDropped(false);
    setIsPancakeSlipping(false);
    setTrailPositions([]);

    // Reset charging variables
    isSpaceChargingRef.current = false;
    spaceChargeStartRef.current = 0;
    fallSlippinessBonusRef.current = 0;
    setChargePower(0);

    // Reset bird properties properly
    birdPeckCountRef.current = 0;
    activeBirdsRef.current = [];
    setBirdPeckCount(0);
    setBirdList([]);

    setGameState('PLAYING');
  };

  // Trigger Pancake Flip toss motion animation
  const triggerFlip = (chargeSec: number = 0) => {
    if (isFlipping || gameState !== 'PLAYING') return;

    audio.playFlip();
    setIsFlipping(true);

    let frame = 0;
    // 溜めた秒数（chargeSec）分空中に浮かびますが、操作ミスなどの短押し時も考えて最低滞空時間を0.2秒に設定します
    const durationSec = Math.max(0.2, chargeSec);
    const totalDuration = Math.round(durationSec * 60); // 60fpsベースのフレーム数

    const animateFlip = () => {
      frame++;
      const t = frame / totalDuration;

      // Parabolic jump arc scale (弾み係数も滞空時間に少し比例するとよりダイナミック）
      const peakScale = 0.22 + durationSec * 0.15;
      const scale = 1 + Math.sin(t * Math.PI) * Math.min(0.65, peakScale);
      
      // 滞空時間に合わせて余分にスピン（大技回転！）
      // 例：0.2秒＝180度、1秒＝540度、2秒＝900度（回転数は増えますが必ず対面にひっくり返ります）
      const spinExtraStages = Math.floor(durationSec * 1.5) * 360;
      const rotationAngle = physics.current.rotation + (t * (180 + spinExtraStages));

      if (pancakeRef.current) {
        pancakeRef.current.style.transform = `translate(${physics.current.x}px, ${physics.current.y}px) rotate(${rotationAngle}deg) scale(${scale})`;
      }

      // Bacon also flies!
      const b = baconPhysics.current;
      const bRotationAngle = b.rotation + (t * (180 + spinExtraStages));
      if (!baconDropped.current && baconRef.current) {
        baconRef.current.style.transform = `translate(${b.x}px, ${b.y}px) rotate(${bRotationAngle}deg) scale(${scale})`;
      }

      if (frame < totalDuration) {
        requestAnimationFrame(animateFlip);
      } else {
        // Landed: Swap the hot active side face-down on pan!
        setActiveSide(prev => (prev === 'A' ? 'B' : 'A'));
        setIsFlipping(false);

        // Update rotations permanently to prevent visual snapping in the next frame
        physics.current.rotation = rotationAngle;
        if (!baconDropped.current) {
          b.rotation = bRotationAngle;
        }

        // 落ちた瞬間にフライパンが傾いていたら溜めた秒数倍滑りやすくなる
        fallSlippinessBonusRef.current = durationSec;

        // Landing visual scale wobble
        if (pancakeRef.current) {
          pancakeRef.current.style.transform = `translate(${physics.current.x}px, ${physics.current.y}px) rotate(${rotationAngle}deg) scale(1)`;
        }
        if (!baconDropped.current && baconRef.current) {
          baconRef.current.style.transform = `translate(${b.x}px, ${b.y}px) rotate(${bRotationAngle}deg) scale(1)`;
        }
      }
    };

    animateFlip();
  };

  // Serve pancake onto target dining plate and score the results
  const handlePlatePancake = () => {
    if (gameState !== 'PLAYING') return;

    audio.setSizzleIntensity(0);

    // Score calculations evaluated against the 100 points maximum limit
    // Ideal cooking target points values is 100. Over 100 is burnt, below is undercooked.
    const calculateSideScore = (cookVal: number) => {
      if (cookVal === 0) return 0;
      if (cookVal <= 100) {
        // Less is undercooked: linearly scale points down (reaches 0 is raw)
        return Math.max(0, Math.round(100 - (100 - cookVal) * 1.55));
      } else {
        // More is burnt: deduct aggressively past ideal limit
        return Math.max(0, Math.round(100 - (cookVal - 100) * 2.3));
      }
    };

    const scoreA = calculateSideScore(cookA.current);
    const scoreB = calculateSideScore(cookB.current);

    // If Side B was never turned over, scoreB is automatically 0 points (it's completely raw!)
    const reachedDoubleCook = cookB.current > 0;
    const rawPenalty = reachedDoubleCook ? 1 : 0.5; // cuts score in half if never cooked side B!
    
    let combinedScore = reachedDoubleCook 
      ? Math.round((scoreA + scoreB) / 2)
      : Math.round(scoreA * 0.5);

    const isPenaltyActive = baconDropped.current;
    if (isPenaltyActive) {
      combinedScore = Math.max(0, combinedScore - 20);
    }

    // Deduct bird peck penalty (5 points per peck)
    const peckCount = birdPeckCountRef.current;
    if (peckCount > 0) {
      combinedScore = Math.max(0, combinedScore - (peckCount * 5));
    }

    // Compute comments based on performance
    let grade = '新手シェフ';
    let comment = 'まだまだ修行が必要です！まずは両面をよく焼く練習をしてみましょう。';

    if (combinedScore >= 96) {
      grade = 'SSS+ 神級三つ星スターシェフ';
      comment = '完璧を具現化した奇跡 of 焼き加減！ふわり乗せたバターが最高のハーモニーを奏でています。文句なしの職人技！';
    } else if (combinedScore >= 88) {
      grade = 'S級 達人シェフ';
      comment = '素晴らしい出来栄え！見事な黄金色、外はサクッと中はしっとり、お客様からも笑みがこぼれる一級品です。';
    } else if (combinedScore >= 75) {
      grade = 'A級 一流シェフ';
      comment = '十分美味しい合格点のパンケーキです！もう少しだけ両面のバランスを整えれば神の領域に到達します！';
    } else if (combinedScore >= 55) {
      grade = 'B級 見習い職人';
      comment = 'なかなかの健闘です。しかし、少し生焼けか、焦げが目立ちます。バランシングしながら温度計をよく見てみましょう！';
    } else {
      if (!reachedDoubleCook) {
        comment = '片面が完全に生のままです！フライパンからお皿に盛る前に、スペースキーで一度ひっくり返して裏面も焼きましょう！';
      } else if (cookA.current > 135 || cookB.current > 135) {
        comment = '表面か裏面が真っ黒に焦げてしまいました！火が通り過ぎる前にプレートに避難しましょう。';
      } else {
        comment = '焼き加減が全体的に少々生焼けになってしまいました。もう少し火を入れて焼き色をつけてみましょう。';
      }
    }

    if (isPenaltyActive) {
      comment += ' 【⚠️おじゃまベーコン減点：美味しく焼けるはずだったベーコンを落としてしまったため、最終スコアから20ポイントが差し引かれました。次は両方落とさないよう慎重にフライパンを操りましょう！】';
    }

    if (peckCount > 0) {
      comment += ` 【🐦鳥のつまみ食い：焼きながら野鳥にパンケーキを ${peckCount} 回突っつかれてしまいました。つままれるごとに形が欠け、合計 ${peckCount * 5} ポイントが引かれました。フリップ（SPACE）で上空に跳ね上げて鳥を避けるのがコツです！】`;
    }

    setFinalScore({
      scoreA,
      scoreB: reachedDoubleCook ? scoreB : 0,
      finalScore: combinedScore,
      grade,
      comment,
      baconPenalty: isPenaltyActive,
      birdPecks: peckCount
    });

    audio.playWin(combinedScore);
    setGameState('RESULTS');
  };

  // Helper properties to render reactive cooked details of visible surface side
  // When activeSide (cooking) is 'A', the visible Side facing UP is 'B'
  // When activeSide (cooking) is 'B', the visible Side facing UP is 'A'
  const visibleSide = activeSide === 'A' ? 'B' : 'A';
  const visibleCookValue = visibleSide === 'A' ? sideACook : sideBCook;

  // Render pancake dynamic background color based on computed doneness points
  const getPancakeRGBColors = (val: number) => {
    if (val === 0) return 'bg-[#FFF5E1] border-[#EADFC7] shadow-[inset_0_-8px_16px_rgba(218,196,160,0.4)]'; // Pale cream batter (var(--pancake-raw))
    if (val < 50) {
      // Transitioning Pale yellow to pale golden
      return 'bg-[#FEEBB4] border-[#E6D4A5] shadow-[inset_0_-8px_16px_rgba(202,176,120,0.4)]';
    }
    if (val < 85) {
      // Warm medium raw
      return 'bg-[#E39D4E] border-[#C37E32] shadow-[inset_0_-8px_16px_rgba(140,85,30,0.5)]';
    }
    if (val <= 115) {
      // PERFECT GOLDEN BROWN (var(--pancake-gold))
      return 'bg-[#F2C464] border-[#DDA329] shadow-[inset_0_-10px_20px_rgba(110,75,20,0.65)] ring-4 ring-[#A67C52]/30';
    }
    if (val <= 145) {
      // Overdone singed chocolate
      return 'bg-[#824E26] border-[#5D4037] shadow-[inset_0_-10px_20px_rgba(75,35,10,0.7)]';
    }
    // Deep carbonized black charcoal (var(--pancake-burnt))
    return 'bg-[#3A241C] border-[#22130F] shadow-[inset_0_-10px_20px_rgba(0,0,0,0.85)]';
  };

  // Pancake face expressions mapper based on status and distance
  const getFaceExpression = () => {
    if (isFlipping) return '( @_@ )'; // Spinning in air

    const dist = Math.sqrt(physics.current.x * physics.current.x + physics.current.y * physics.current.y);
    const activeCookVal = activeSide === 'A' ? sideACook : sideBCook;

    // Falling / close to rim tension
    if (dist > PAN_RADIUS - 10) return '( >_< )';
    if (dist > PAN_RADIUS - 35) return '(；ﾟДﾟ)';

    // Overcooking alerts
    if (activeCookVal > 140) return '( T_T )';
    if (activeCookVal > 115) return '(；´Д｀)';

    // Perfect Sweet Gold baked smile
    if (activeCookVal >= 85 && activeCookVal <= 115) return '(*^_^*)';

    // Normal happy state
    return '(・∀・)';
  };

  // Labels explaining cooking rate status
  const getCookRatingLabel = (val: number) => {
    if (val === 0) return '生 (未加熱)';
    if (val < 45) return 'かなり生焼け';
    if (val < 85) return '生焼け (もう少し)';
    if (val <= 115) return '極上の焼き加減！✨';
    if (val <= 140) return 'やや焦げ気味';
    return '焦げ (黒焦げ)';
  };

  return (
    <div className="min-h-screen bg-natural-bg text-stone-700 flex flex-col font-sans select-none relative overflow-hidden" id="pancake-game-root">
      
      {/* Decorative Natural Kitchen Background Soft Glows */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-natural-olive/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-1/4 w-96 h-96 bg-natural-caramel/5 rounded-full blur-3xl pointer-events-none" />

      {/* Styled Fixed Header bar */}
      <header className="border-b border-[#E6DDD0] bg-[#FAF7F2]/80 py-3.5 px-6 backdrop-blur-md z-10 flex justify-between items-center shrink-0 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="bg-natural-olive text-white p-2.5 rounded-xl shadow-md">
            <Utensils className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-serif italic font-bold tracking-tight text-natural-olive flex items-center gap-2">
              極上パンケーキ・チルト
            </h1>
            <p className="text-xs text-stone-500 font-medium">フライパンを操り魔法の黄金比率で両面を焼き上げよう</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={handleToggleMute}
            className="p-2.5 rounded-xl bg-white hover:bg-stone-50 transition-all text-stone-600 border border-[#E6DDD0] shadow-xs cursor-pointer"
            title={isMuted ? 'ミュート解除' : 'ミュート'}
            id="sound-mute-btn"
          >
            {isMuted ? <VolumeX className="h-4 w-4 text-natural-caramel" /> : <Volume2 className="h-4 w-4 text-natural-olive" />}
          </button>
        </div>
      </header>

      {/* Primary Workspace screen */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 md:p-6 z-0">
        <AnimatePresence mode="wait">
          {/* 1. START PANEL */}
          {gameState === 'START' && (
            <motion.div
              key="start-screen"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="max-w-xl w-full glass-card rounded-3xl p-8 text-center flex flex-col items-center relative overflow-hidden"
              id="start-card"
            >
              {/* Splat Pancake Background Visual Decorator */}
              <div className="absolute -top-12 -right-12 w-32 h-32 bg-natural-caramel/10 rounded-full blur-2xl pointer-events-none" />
              
              <div className="relative mb-6">
                {/* Simulated Floating pancake illustration */}
                <motion.div
                  animate={{ y: [0, -8, 0] }}
                  transition={{ repeat: Infinity, duration: 3.5, ease: 'easeInOut' }}
                  className="w-24 h-24 bg-[#F2C464] rounded-full mx-auto flex items-center justify-center shadow-lg border-4 border-[#A67C52] font-bold text-stone-850 text-xl relative"
                >
                  🥞
                  <div className="absolute top-3 left-4 w-6 h-6 bg-yellow-100 rounded shadow-md transform rotate-12" />
                </motion.div>
                <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-20 h-2 bg-stone-900/10 blur-xs rounded-full" />
              </div>

              <h2 className="text-2xl md:text-3xl font-serif italic font-bold text-natural-olive mb-2">
                パンケーキ・チルト焼き！
              </h2>
              <p className="text-stone-600 text-sm mb-6 max-w-sm font-semibold leading-relaxed">
                WASDキーを使ってフライパンを巧みに傾け、滑り落ちるパンケーキを絶妙なコントロールで焼き上げるアクションゲーム。
              </p>

              {/* Cooking Guide Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full mb-8 text-left text-xs bg-white/60 p-5 rounded-2xl border border-[#E6DDD0]">
                <div className="space-y-2 border-b md:border-b-0 md:border-r border-[#E6DDD0] pb-3 md:pb-0 md:pr-4">
                  <div className="font-bold text-natural-olive flex items-center gap-1.5 font-sans">
                    <span className="bg-natural-olive/10 px-2 py-0.5 rounded text-[10px] tracking-wide font-extrabold uppercase">操作方法</span>
                  </div>
                  <p className="text-stone-700 flex items-center gap-1.5 font-bold">
                    <kbd className="px-1.5 py-0.5 bg-stone-100 rounded font-mono text-[10px] border border-[#D5CBB5] shadow-xs text-stone-700">W</kbd>
                    <kbd className="px-1.5 py-0.5 bg-stone-100 rounded font-mono text-[10px] border border-[#D5CBB5] shadow-xs text-stone-700">A</kbd>
                    <kbd className="px-1.5 py-0.5 bg-stone-100 rounded font-mono text-[10px] border border-[#D5CBB5] shadow-xs text-stone-700">S</kbd>
                    <kbd className="px-1.5 py-0.5 bg-stone-100 rounded font-mono text-[10px] border border-[#D5CBB5] shadow-xs text-stone-700">D</kbd>
                    <span className="font-medium font-sans">: パン傾け</span>
                  </p>
                  <p className="text-stone-700 flex items-center gap-1.5 font-semibold">
                    <kbd className="px-1.5 py-0.5 bg-stone-100 rounded font-mono text-[10px] border border-[#D5CBB5] shadow-xs text-stone-700">SPACE</kbd>
                    <span className="font-medium font-sans">: フリップ(ひっくり返す)</span>
                  </p>
                  <p className="text-stone-700 flex items-center gap-1.5 font-semibold">
                    <kbd className="px-1.5 py-0.5 bg-stone-100 rounded font-mono text-[10px] border border-[#D5CBB5] shadow-xs text-stone-700">ENTER</kbd>
                    <span className="font-medium font-sans">: お皿に盛る(ゲーム終了)</span>
                  </p>
                </div>

                <div className="space-y-2 md:pl-2">
                  <div className="font-bold text-natural-caramel flex items-center gap-1.5 font-sans">
                    <span className="bg-natural-caramel/10 px-2 py-0.5 rounded text-[10px] tracking-wide font-extrabold uppercase">調理のコツ ＆ おじゃま要素</span>
                  </div>
                  <p className="text-stone-600 leading-relaxed font-semibold">
                    ・フライパンは<span className="text-natural-caramel font-bold">中心付近が最も高温</span>です。<br />
                    ・両面をひっくり返して<span className="text-natural-olive font-bold">100% (極上)</span>を目指しましょう！<br />
                    ・おじゃま要素の<span className="text-rose-500 font-bold">🥓ベーコン</span>を落とすと<span className="text-rose-600 font-bold">20点減点</span>！<br />
                    ・ベーコンの跡は、滑りやすさが一時的に<span className="text-amber-600 font-bold">1.25倍</span>になります！<br />
                    ・空から<span className="text-teal-600 font-bold">🐦小鳥</span>がパンケーキをかじりにやって来ます。つつかれるとパンケーキが欠けて<span className="text-rose-600 font-bold">5点減点</span>！さらに<span className="text-rose-700 font-bold">10回</span>かじられると強制ゲームオーバーとなります。
                  </p>
                </div>
              </div>

              <button
                onClick={handleStartGame}
                className="w-full py-4 px-8 bg-natural-olive hover:bg-natural-olive-hover text-white font-extrabold text-md rounded-2xl border-b-4 border-[#3D422E] active:border-b-0 active:translate-y-1 transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer animate-pulse"
                id="start-cooking-btn"
              >
                🍳 キッチンに立つ（スタート）
              </button>
            </motion.div>
          )}

          {/* 2. PLAYING GAMEPLAY SCREEN */}
          {gameState === 'PLAYING' && (
            <div className="max-w-4xl w-full flex flex-col md:flex-row gap-6 items-center" key="gameplay-area" id="cooking-stage">
              
              {/* Gameplay side: The Stove Burner, Frying Pan and physical Pancake */}
              <div className="flex-1 flex flex-col items-center">
                
                {/* 3D Perspective Cook Stage container */}
                <div 
                  className="relative flex items-center justify-center h-[350px] w-full max-w-[350px] md:h-[400px] md:w-full md:max-w-[400px] bg-[#EBE4D5]/70 rounded-[40px] border-2 border-[#DCD3C1] shadow-[inset_0_4px_30px_rgba(92,99,71,0.08)] overflow-hidden"
                  style={{ perspective: '800px' }}
                >
                  {/* Floating Spacebar Power Charge Bar Overlay */}
                  {chargePower > 0 && (
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-stone-900/90 border border-[#DCD3C1]/20 px-4 py-2 rounded-2xl z-50 flex flex-col items-center gap-1.5 shadow-2xl backdrop-blur-md min-w-[180px]">
                      <div className="flex justify-between w-full text-[10px] font-bold text-[#EBE4D5]">
                        <span className="uppercase tracking-wider">⚡ FLIP POWER</span>
                        <span className="font-mono">{chargePower.toFixed(2)}s / 2.0s</span>
                      </div>
                      <div className="w-full h-2 bg-stone-800 rounded-full overflow-hidden border border-white/5 relative">
                        {/* Dynamic colorful bar */}
                        <div 
                          className={`h-full transition-all duration-75 ${chargePower > 1.6 ? 'bg-orange-500 shadow-[0_0_8px_#f97316]' : 'bg-yellow-400'}`}
                          style={{ width: `${(chargePower / 2.0) * 100}%` }}
                        />
                      </div>
                      {chargePower >= 2.0 ? (
                        <span className="text-[8px] text-red-400 font-extrabold tracking-widest uppercase animate-pulse">MAX LIMIT REACHED</span>
                      ) : (
                        <span className="text-[8px] text-stone-400 font-bold uppercase tracking-wider">RELEASE TO FLIP</span>
                      )}
                    </div>
                  )}

                  {/* Glowing Induction Flame Elements and Burner Grates representation */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0">
                    {/* Pulsating Burner Grid circle */}
                    <div className="w-56 h-56 rounded-full border border-[#D5CBB5]/60 flex items-center justify-center">
                      {/* Fire Burner center */}
                      <motion.div
                        animate={{ 
                          scale: [0.96, 1.05, 0.96],
                          opacity: [0.45, 0.65, 0.45]
                        }}
                        transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
                        className="w-36 h-36 rounded-full bg-radial from-orange-500/20 via-orange-600/5 to-transparent blur-md"
                      />
                    </div>
                    {/* Hottest heating red-hot target bounds circle */}
                    <div className="absolute w-20 h-20 rounded-full border border-orange-500/20 bg-orange-500/5 flex items-center justify-center">
                      <div className="w-4 h-4 bg-orange-500/30 rounded-full animate-ping" />
                    </div>
                  </div>

                  {/* Dynamic Tiltable Interactive Frying Pan */}
                  <div
                    ref={frypanRef}
                    className="relative w-[280px] h-[280px] rounded-full border-[10px] border-[#3A3835] bg-natural-pan shadow-2xl z-10 transition-transform duration-75 ease-out origin-center flex items-center justify-center"
                    style={{
                      transformStyle: 'preserve-3d',
                      boxShadow: '0 25px 50px -12px rgba(92, 99, 71, 0.25)',
                      background: 'radial-gradient(circle at 40% 40%, #766E65, #35302B 95%)',
                    }}
                    id="frying-pan-element"
                  >
                    {/* Safe cooking surface boundaries visual helper ring */}
                    <div className="absolute inset-2 rounded-full border border-[#FAF7F2]/10 pointer-events-none" />

                    {/* Frying pan metallic handle protruding downwards */}
                    <div 
                      className="absolute bottom-[-130px] left-1/2 -translate-x-1/2 w-5 h-[130px] rounded-b-xl z-20 origin-top shadow-md flex justify-center items-end pb-3 text-[10px] text-stone-500 font-bold"
                      style={{
                        background: 'linear-gradient(to bottom, #2C2723, #1F1915 15%, #4C4035 85%, #1F1915)',
                        transform: 'translateZ(-10px)'
                      }}
                    >
                      <div className="w-2.5 h-6 bg-stone-900 rounded-md" />
                    </div>

                    {/* Sizzling butter drops sliding visually on pan for extra physical realism */}
                    <motion.div 
                      animate={{ opacity: [0.2, 0.6, 0.2] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                      className="absolute w-3 h-3 bg-white/30 rounded-full blur-[1px] top-12 left-16" 
                    />
                    <motion.div 
                      animate={{ opacity: [0.5, 0.1, 0.5] }}
                      transition={{ duration: 2.1, repeat: Infinity }}
                      className="absolute w-2 h-2 bg-white/20 rounded-full blur-[1px] bottom-16 right-16" 
                    />

                    {/* Visual Grease Slipperiness Trails from Bacon */}
                    {trailPositions.map(pt => (
                      <div
                        key={pt.id}
                        className="absolute w-[36px] h-[16px] rounded-full bg-yellow-250/50 blur-[3px] pointer-events-none z-15"
                        style={{
                          left: `calc(50% + ${pt.x}px - 18px)`,
                          top: `calc(50% + ${pt.y}px - 8px)`,
                          opacity: pt.opacity,
                          transform: 'rotate(15deg)',
                        }}
                      />
                    ))}

                    {/* BACON ACTIVE GAME OBJECT */}
                    <div
                      ref={baconRef}
                      className="absolute w-[75px] h-[28px] z-20 pointer-events-none select-none rounded-md"
                      style={{
                        background: 'repeating-linear-gradient(45deg, #e05d44, #e05d44 10px, #f2c9b6 10px, #f2c9b6 15px)',
                        boxShadow: '0 4px 6px rgba(0,0,0,0.15)',
                      }}
                    >
                      <div className="absolute inset-0 border border-[#b23724]/30 rounded-md flex items-center justify-center text-[10px] text-white font-extrabold tracking-tight select-none font-sans">
                        🥓 Bacon
                      </div>
                    </div>

                    {/* PANCAKE ACTIVE GAME OBJECT */}
                    <div
                      ref={pancakeRef}
                      className="absolute w-[70px] h-[70px] z-30 pointer-events-none select-none transition-shadow rounded-full"
                      style={{
                        mask: 'url(#pancake-bite-mask)',
                        WebkitMask: 'url(#pancake-bite-mask)',
                      }}
                    >
                      {/* Interactive Pancake Visual element depending on doneness color and face */}
                      <div
                        className={`w-full h-full rounded-full flex flex-col items-center justify-center transition-colors duration-200 border border-transparent shadow-lg text-center relative ${getPancakeRGBColors(visibleCookValue)}`}
                        style={{
                          transformStyle: 'preserve-3d',
                        }}
                      >
                        {/* Dynamic Pancake Bubbles that appear as it bakes */}
                        {visibleCookValue > 15 && (
                          <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none">
                            <div className="absolute w-2.5 h-2.5 rounded-full bg-stone-950/20 top-4 left-5" />
                            {visibleCookValue > 40 && (
                              <div className="absolute w-3 h-3 rounded-full bg-stone-950/20 bottom-5 left-4" />
                            )}
                            {visibleCookValue > 65 && (
                              <div className="absolute w-2 h-2 rounded-full bg-stone-950/25 top-6 right-5" />
                            )}
                            {visibleCookValue > 90 && (
                              <div className="absolute w-2.5 h-2.5 rounded-full bg-stone-950/30 bottom-4 right-6" />
                            )}
                          </div>
                        )}

                        {/* Melting Butter dollop at peak of pancake */}
                        {!isFlipping && visibleCookValue > 30 && visibleCookValue < 140 && (
                          <motion.div
                            animate={{ scale: [1, 1.05, 1], rotate: [5, -5, 5] }}
                            transition={{ repeat: Infinity, duration: 2.5 }}
                            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 bg-yellow-250 rounded shadow-md border border-amber-300"
                            style={{ opacity: Math.min(1, (130 - visibleCookValue) / 30) }}
                          />
                        )}

                        {/* Expressive face character representation */}
                        <span className="font-sans text-[10px] text-[#422C1A] py-0.5 bg-white/20 px-1.5 rounded-full font-bold z-10 transition-all">
                          {getFaceExpression()}
                        </span>

                        {/* Mini Face side indicator text */}
                        <span className="absolute bottom-1 font-mono text-[8px] tracking-widest text-[#422C1A]/40 font-extrabold z-10">
                          SIDE {visibleSide}
                        </span>
                      </div>
                    </div>

                    {/* Steam overlay generated dynamically behind baking pancake */}
                    {steamParticles.map(p => (
                      <motion.div
                        key={p.id}
                        initial={{ opacity: 0.7, scale: 0.1, y: 0 }}
                        animate={{ opacity: 0, scale: 1.4, y: -25 }}
                        transition={{ duration: 1.1, ease: 'easeOut' }}
                        className="absolute text-stone-400/40 pointer-events-none font-mono text-center select-none"
                        style={{
                          left: `calc(50% + ${p.left}px - 10px)`,
                          top: `calc(50% + ${p.top}px - 10px)`,
                          fontSize: `${p.size}px`
                        }}
                      >
                        ~
                      </motion.div>
                    ))}

                    {/* ACTIVE WILD BIRDS ON SCREEN */}
                    {birdList.map(b => (
                      <div
                        key={b.id}
                        className="absolute text-2xl z-40 pointer-events-none select-none transition-all duration-75 ease-out"
                        style={{
                          left: `calc(50% + ${b.x}px - 14px)`,
                          top: `calc(50% + ${b.y}px - 14px)`,
                          transform: `scaleX(${b.scaleX})`,
                          textShadow: '0 4px 6px rgba(0,0,0,0.15)',
                        }}
                      >
                        {b.emoji}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Direct action panel right below pan for mobile/click users */}
                <div className="flex gap-4 w-full mt-5">
                  <button
                    onClick={() => {
                      if (!isFlipping) triggerFlip(0);
                    }}
                    disabled={isFlipping}
                    className={`flex-1 py-3 px-4 border text-center transition-all font-semibold text-xs flex items-center justify-center gap-1.5 shadow-xs rounded-2xl active:scale-95 disabled:opacity-50 cursor-pointer ${
                      chargePower > 0 
                        ? 'bg-orange-50 border-orange-200 text-orange-600 font-bold scale-[1.02]' 
                        : 'bg-white hover:bg-stone-50 border-[#DCD3C1] text-natural-olive'
                    }`}
                  >
                    <Zap className={`h-4 w-4 ${chargePower > 0 ? 'text-orange-500 animate-bounce' : 'text-natural-caramel'}`} />
                    {chargePower > 0 ? `チャージ中... (${chargePower.toFixed(1)}秒)` : 'SPACE: ひっくり返す'}
                  </button>
                  <button
                    onClick={handlePlatePancake}
                    className="flex-1 py-3 px-4 bg-natural-caramel hover:bg-natural-caramel-hover transition-all font-bold text-xs flex items-center justify-center gap-1.5 rounded-2xl active:scale-95 text-white cursor-pointer shadow-md"
                  >
                    <Trophy className="h-4 w-4 text-amber-100" />
                    ENTER: お皿に盛る！
                  </button>
                </div>
              </div>

              {/* HUD / Mechanics Progress Panel */}
              <div className="w-full md:w-80 glass-card rounded-3xl p-5 flex flex-col gap-4 text-stone-700">
                <div className="flex items-center gap-2 border-b border-[#E6DDD0] pb-3">
                  <Flame className="h-4 w-4 text-orange-500 animate-pulse" />
                  <h3 className="font-bold text-sm tracking-wide text-natural-olive flex-1 font-sans">
                    クッキング・インジケータ
                  </h3>
                  <div className="text-right">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${heatIntensity > 80 ? 'bg-orange-500/10 text-orange-600' : 'bg-natural-caramel/10 text-natural-caramel'}`}>
                      火力: {heatIntensity}%
                    </span>
                  </div>
                </div>

                {/* Main active side status */}
                <div className="py-2.5 px-3.5 bg-white/70 border border-[#E6DDD0]/70 rounded-2xl flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-stone-500 block uppercase tracking-wider">
                      現在焼いている面
                    </span>
                    <span className="text-md font-extrabold text-stone-850">
                      {activeSide === 'A' ? '表面 (Side A)' : '裏面 (Side B)'}
                    </span>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-natural-caramel/10 flex items-center justify-center text-natural-caramel font-black">
                    {activeSide}
                  </div>
                </div>

                {/* Position balance guide helper */}
                <div className="bg-white/80 p-3 rounded-2xl border border-[#E6DDD0]/60">
                  <div className="flex justify-between items-center text-[10px] font-bold text-stone-600 mb-1.5">
                    <span>バランスメーター</span>
                    <span className="font-mono text-stone-400">（中心付近を保とう！）</span>
                  </div>
                  <div className="relative h-4 bg-[#FAF7F2] rounded-full border border-[#E6DDD0] flex items-center justify-center overflow-hidden">
                    <div className="absolute inset-y-0 w-8 bg-natural-olive/10 rounded-full" />
                    <div className="absolute w-[1px] h-full bg-[#E6DDD0]" />
                    
                    {/* Dynamic position crosshair dot */}
                    <motion.div
                      animate={{
                        x: Math.min(60, Math.max(-60, physics.current.x * 0.45)),
                        y: Math.min(6, Math.max(-6, physics.current.y * 0.05)),
                      }}
                      className="absolute w-3 h-3 bg-natural-caramel rounded-full border-2 border-white shadow shadow-natural-caramel/40"
                    />
                  </div>
                </div>

                {/* BACON HUD CONTROLS */}
                <div className="py-2.5 px-3.5 bg-white/70 border border-[#E6DDD0]/70 rounded-2xl flex flex-col gap-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold text-stone-500 block uppercase tracking-wider">
                      🥓 おじゃまベーコン
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${isBaconDropped ? 'bg-rose-500/10 text-rose-600 animate-pulse' : 'bg-emerald-500/10 text-emerald-600'}`}>
                      {isBaconDropped ? '落下済 (20点減点)' : '安全 (フライパン内)'}
                    </span>
                  </div>
                  {isPancakeSlipping && (
                    <motion.div
                      animate={{ opacity: [0.6, 1, 0.6] }}
                      transition={{ duration: 0.8, repeat: Infinity }}
                      className="text-[9px] text-amber-700 bg-amber-500/10 px-2 py-1 rounded border border-amber-300/30 font-bold flex items-center justify-center gap-1 mt-1 text-center"
                    >
                      ⚠️ 脂の上を滑り中！ 速度1.25倍
                    </motion.div>
                  )}
                </div>

                {/* SIDE A Progress status */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold flex items-center gap-1.5 text-stone-700">
                      表面 (Side A) の焼き具合
                      {activeSide === 'A' && <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-ping" title="加熱中" />}
                    </span>
                    <span className="font-mono text-[10px] text-stone-500 font-bold">
                      {Math.round(sideACook)}% / 100%
                    </span>
                  </div>
                  <div className="relative h-6 bg-[#FAF7F2] rounded-xl border border-[#E6DDD0] overflow-hidden flex items-center">
                    {/* Golden optimal range highlight marker box */}
                    <div className="absolute left-[85%] right-[15%] w-[30%] inset-y-0 bg-natural-olive/10 border-x border-natural-olive/20 flex items-center justify-center text-[8px] font-bold tracking-tighter text-natural-olive pointer-events-none">
                      極上
                    </div>
                    {/* Dynamic colored progress bar filler */}
                    <div 
                      className="h-full transition-all duration-100"
                      style={{ 
                        width: `${Math.min(100, (sideACook / 150) * 100)}%`,
                        background: sideACook > 115 ? '#5D4037' : sideACook >= 85 ? '#F2C464' : '#FFEEC2'
                      }}
                    />
                    <div className="absolute right-2 font-bold text-[9px] pointer-events-none text-stone-850 z-10 bg-white/70 px-1.5 py-0.5 rounded border border-[#E6DDD0]/40">
                      {getCookRatingLabel(sideACook)}
                    </div>
                  </div>
                </div>

                {/* SIDE B Progress status */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold flex items-center gap-1.5 text-stone-700">
                      裏面 (Side B) の焼き具合
                      {activeSide === 'B' && <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-ping" title="加熱中" />}
                    </span>
                    <span className="font-mono text-[10px] text-stone-500 font-bold">
                      {Math.round(sideBCook)}% / 100%
                    </span>
                  </div>
                  <div className="relative h-6 bg-[#FAF7F2] rounded-xl border border-[#E6DDD0] overflow-hidden flex items-center">
                    {/* Golden optimal range highlight marker box */}
                    <div className="absolute left-[85%] right-[15%] w-[30%] inset-y-0 bg-natural-olive/10 border-x border-natural-olive/20 flex items-center justify-center text-[8px] font-bold tracking-tighter text-natural-olive pointer-events-none">
                      極上
                    </div>
                    {/* Dynamic colored progress bar filler */}
                    <div 
                      className="h-full transition-all duration-100"
                      style={{ 
                        width: `${Math.min(100, (sideBCook / 150) * 100)}%`,
                        background: sideBCook > 115 ? '#5D4037' : sideBCook >= 85 ? '#F2C464' : '#FFEEC2'
                      }}
                    />
                    <div className="absolute right-2 font-bold text-[9px] pointer-events-none text-stone-850 z-10 bg-white/70 px-1.5 py-0.5 rounded border border-[#E6DDD0]/40">
                      {getCookRatingLabel(sideBCook)}
                    </div>
                  </div>
                </div>

                {/* Live WASD Key Map display representing physical input mapping */}
                <div className="bg-white/95 p-3.5 rounded-2xl border border-[#E6DDD0] mt-1 flex flex-col items-center justify-center shadow-xs">
                  <div className="text-[10px] font-bold text-[#8B7E66] uppercase tracking-wider mb-2.5 text-center">
                    リアルタイム入力マップ
                  </div>
                  <div className="flex flex-col items-center gap-1.5">
                    <div className={`wasd-key ${keysActive.w ? 'wasd-key-active' : ''}`}>W</div>
                    <div className="flex gap-1.5">
                      <div className={`wasd-key ${keysActive.a ? 'wasd-key-active' : ''}`}>A</div>
                      <div className={`wasd-key ${keysActive.s ? 'wasd-key-active' : ''}`}>S</div>
                      <div className={`wasd-key ${keysActive.d ? 'wasd-key-active' : ''}`}>D</div>
                    </div>
                  </div>
                  <div className="text-[10px] text-stone-400 font-semibold mt-2.5">
                    長押し・連打でフライパンを傾ける
                  </div>
                </div>

                <div className="mt-2 text-[11px] leading-relaxed text-stone-500 text-center bg-[#FAF7F2]/60 p-3 rounded-xl border border-[#E6DDD0]/40 font-medium">
                  <div className="font-bold text-natural-olive mb-1 flex items-center justify-center gap-1">
                    <HelpCircle className="h-3 w-3 text-natural-caramel" />
                    <span>ゲームの目的と攻略法則</span>
                  </div>
                  両面の焼き加減を<span className="text-natural-olive font-bold">100%付近</span>にしてお皿に盛る（ENTER）と高得点。加熱しながらバランスを崩さないよう小刻みにWASDキーをタップ！
                </div>
              </div>
            </div>
          )}

          {/* 3. GAME OVER - FALLEN SCREEN */}
          {gameState === 'GAMEOVER_FALLEN' && (
            <motion.div
              key="gameover-fallen"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="max-w-md w-full glass-card border border-[#E6DDD0] rounded-3xl p-8 text-center flex flex-col items-center"
              id="gameover-card"
            >
              <div className="w-16 h-16 rounded-full bg-orange-500/10 text-natural-caramel flex items-center justify-center mb-4">
                <AlertTriangle className="h-8 w-8 animate-bounce" />
              </div>

              <h2 className="text-2xl font-serif italic font-bold text-natural-caramel mb-2">落ちてしまいました！</h2>
              <p className="text-stone-600 text-sm mb-6 max-w-sm font-semibold leading-relaxed">
                フライパンを傾けすぎて、大事なパンケーキが床の上に滑ってぐしゃっと落ちてしまいました...。
              </p>

              {/* Decorative splattered pancake visual representation */}
              <div className="w-24 h-16 bg-[#F2C464]/80 rounded-[40px] border-4 border-[#A67C52] scale-x-125 mb-8 shadow-inner flex items-center justify-center relative">
                <div className="absolute inset-0 bg-amber-900/10 rounded-full blur-[1px] m-1" />
                <span className="font-mono text-xs text-stone-800 font-bold tracking-widest">{"( >_< )"}</span>
              </div>

              <button
                onClick={handleStartGame}
                className="w-full py-4 px-6 bg-natural-olive hover:bg-natural-olive-hover text-white font-extrabold text-sm rounded-2xl border-b-4 border-[#3D422E] active:border-b-0 active:translate-y-1 transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                id="gameover-retry-btn"
              >
                <RotateCcw className="h-4 w-4" /> もう一度焼き直す（リトライ）
              </button>
            </motion.div>
          )}

          {/* 4. RESULTS / EVALUATION DISPLAY SCREEN */}
          {gameState === 'RESULTS' && finalScore && (
            <motion.div
              key="results-screen"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="max-w-2xl w-full glass-card rounded-[32px] p-8 flex flex-col items-center relative"
              id="results-card"
            >
              {/* Dynamic Confetti Star sparkles if scored divine Master */}
              {finalScore.finalScore >= 88 && (
                <div className="absolute top-4 left-6 animate-pulse text-natural-caramel">
                  <Sparkles className="h-6 w-6" />
                </div>
              )}

              <h2 className="text-stone-500 text-xs font-bold uppercase tracking-wider mb-1">
                ー クッキング判定結果 ー
              </h2>
              <div className="text-[11px] px-3 py-1 rounded bg-natural-olive/10 border border-natural-olive/20 text-natural-olive font-extrabold flex items-center gap-1 mb-4 uppercase tracking-wide">
                <Trophy className="h-3 w-3" />
                {finalScore.grade}
              </div>

              {/* Big Score circle indicator */}
              <div className="relative mb-6">
                <div className="w-32 h-32 rounded-full border-[6px] border-[#FAF7F2] flex flex-col items-center justify-center bg-white shadow-md">
                  <motion.span 
                    initial={{ scale: 0.5 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 120 }}
                    className="text-4xl font-serif italic font-bold text-natural-olive"
                  >
                    {finalScore.finalScore}
                  </motion.span>
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mt-1">
                    score / 100
                  </span>
                </div>
              </div>

              {/* Visual simulated final plated pancake */}
              <div className="w-full flex justify-center mb-6">
                <div className="relative w-48 h-28 bg-[#FAF7F2] rounded-[60px] border border-[#E6DDD0] flex items-center justify-center shadow-md">
                  {/* Porcelain Plate Rim reflection */}
                  <div className="absolute inset-2.5 rounded-[50px] border border-[#E6DDD0]/55 flex items-center justify-center">
                    {/* PLATED COOKED PANCAKE */}
                    <div 
                      className={`w-28 h-12 rounded-[40px] flex items-center justify-center border shadow-md font-sans text-xs font-bold text-[#422C1A] ${getPancakeRGBColors(sideACook)}`}
                      style={{
                        transform: 'scale(1.1)',
                        mask: 'url(#pancake-bite-mask-result)',
                        WebkitMask: 'url(#pancake-bite-mask-result)'
                      }}
                    >
                      {finalScore.birdPecks && finalScore.birdPecks >= 10 ? '(*>_<*) Eaten...' : '(*^_^*) Perfect!'}
                    </div>
                  </div>
                  <span className="absolute bottom-1.5 text-[8px] font-bold text-[#8B7E66] uppercase tracking-wider">
                    DINING PLATE
                  </span>
                </div>
              </div>

              {/* Cooking assessment details breakdown card */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full mb-6">
                <div className="bg-white/80 border border-[#E6DDD0] p-4 rounded-2xl flex flex-col text-center shadow-xs">
                  <span className="text-[11px] font-bold text-stone-500 mb-1">表面 (Side A) 焼き加減</span>
                  <div className="flex flex-col items-center justify-center">
                    <span className="text-xl font-bold text-stone-850 font-sans">{Math.round(sideACook)}%</span>
                    <span className="text-[10px] text-stone-500 mt-0.5 font-bold">
                      {getCookRatingLabel(sideACook)}
                    </span>
                    <span className="text-[10px] text-natural-caramel font-bold mt-1.5 bg-natural-caramel/10 px-2.5 py-1 rounded-lg">
                      得点: {Math.max(0, Math.round(sideACook <= 100 ? 100 - (100 - sideACook) * 1.55 : 100 - (sideACook - 100) * 2.3))}点
                    </span>
                  </div>
                </div>

                <div className="bg-white/80 border border-[#E6DDD0] p-4 rounded-2xl flex flex-col text-center shadow-xs">
                  <span className="text-[11px] font-bold text-stone-500 mb-1">裏面 (Side B) 焼き加減</span>
                  <div className="flex flex-col items-center justify-center">
                    <span className="text-xl font-bold text-stone-850 font-sans">{Math.round(sideBCook)}%</span>
                    <span className="text-[10px] text-stone-500 mt-0.5 font-bold">
                      {getCookRatingLabel(sideBCook)}
                    </span>
                    <span className="text-[10px] text-natural-caramel font-bold mt-1.5 bg-natural-caramel/10 px-2.5 py-1 rounded-lg">
                      得点: {sideBCook > 0 ? Math.max(0, Math.round(sideBCook <= 100 ? 100 - (100 - sideBCook) * 1.55 : 100 - (sideBCook - 100) * 2.3)) : 0}点
                    </span>
                  </div>
                </div>
              </div>

              {finalScore.baconPenalty && (
                <div className="w-full bg-rose-50 border border-rose-200 rounded-2xl p-3.5 mb-6 flex items-center justify-between text-left">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">🥓</span>
                    <div>
                      <h4 className="text-xs font-bold text-rose-800">おじゃまベーコン落下処分ペナルティ</h4>
                      <p className="text-[10px] text-rose-600 font-semibold mt-0.5">調理中のフライパンからベーコンを落としてしまいました</p>
                    </div>
                  </div>
                  <div className="text-sm font-black text-rose-600">-20 点</div>
                </div>
              )}

              {/* Chef Comment message box */}
              <div className="bg-white/50 rounded-2xl border border-[#E6DDD0] p-4.5 w-full mb-8 text-left">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-stone-500 mb-1 block">シェフのアドバイスコメント</span>
                <p className="text-sm text-stone-700 leading-relaxed font-medium">
                  {finalScore.comment}
                </p>
              </div>

              {/* Try again controllers button */}
              <button
                onClick={handleStartGame}
                className="w-full py-4 px-8 bg-natural-olive hover:bg-natural-olive-hover font-extrabold text-white text-sm rounded-2xl border-b-4 border-[#3D422E] active:border-b-0 active:translate-y-1 transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                id="results-restart-btn"
              >
                <RotateCcw className="h-4 w-4" /> もう一枚最高の一枚を焼く！
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 隠しSVGマスク（パンケーキの齧られたイラスト用） */}
        <svg width="0" height="0" style={{ position: 'absolute', pointerEvents: 'none' }}>
          <defs>
            <mask id="pancake-bite-mask" maskContentUnits="objectBoundingBox">
              <circle cx="0.5" cy="0.5" r="0.5" fill="white" />
              {Array.from({ length: Math.min(10, birdPeckCount) }).map((_, biteIdx) => {
                const circles = PECK_BITES_PERCENT[biteIdx];
                return circles.map((c, cIdx) => (
                  <circle
                    key={`bite-${biteIdx}-${cIdx}`}
                    cx={c.cx}
                    cy={c.cy}
                    r={c.r}
                    fill="black"
                  />
                ));
              })}
            </mask>
            {finalScore && (
              <mask id="pancake-bite-mask-result" maskContentUnits="objectBoundingBox">
                <circle cx="0.5" cy="0.5" r="0.5" fill="white" />
                {Array.from({ length: Math.min(10, finalScore.birdPecks || 0) }).map((_, biteIdx) => {
                  const circles = PECK_BITES_PERCENT[biteIdx];
                  return circles.map((c, cIdx) => (
                    <circle
                      key={`bite-res-${biteIdx}-${cIdx}`}
                      cx={c.cx}
                      cy={c.cy}
                      r={c.r}
                      fill="black"
                    />
                  ));
                })}
              </mask>
            )}
          </defs>
        </svg>
      </main>

      {/* Styled Footer */}
      <footer className="py-4 text-center text-[10px] text-stone-500 border-t border-[#E6DDD0] bg-[#FAF7F2]/60 z-10 shrink-0 select-none font-medium">
        <p>© 2026 Pancake Cooker Arcade. Crafted with physical tilt engines.</p>
      </footer>
    </div>
  );
}
