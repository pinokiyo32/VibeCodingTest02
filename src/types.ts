/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type GameState = 'START' | 'PLAYING' | 'GAMEOVER_FALLEN' | 'GAMEOVER_EATEN' | 'RESULTS';

export interface PancakePhysics {
  x: number;      // offset X from center of pan (px)
  y: number;      // offset Y from center of pan (px)
  vx: number;     // velocity X (px/frame)
  vy: number;     // velocity Y (px/frame)
  rotation: number; // self-rotation angle
}

export interface CookingProgress {
  sideA: number; // cooking points of side A (0 to 180, where 100 is perfect)
  sideB: number; // cooking points of side B (0 to 180, where 100 is perfect)
  activeSide: 'A' | 'B';
}

export interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number; // 0 to 1
  size: number;
  color: string;
}

export interface GameScore {
  scoreA: number;
  scoreB: number;
  finalScore: number;
  grade: string;
  comment: string;
  baconPenalty?: boolean;
  birdPecks?: number;
}
