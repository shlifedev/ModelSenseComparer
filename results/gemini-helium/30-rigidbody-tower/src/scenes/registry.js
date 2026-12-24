// Scene catalog registry (1..8)

import { buildScene1Tower } from './scene1_tower.js';
import { buildScene2Jenga } from './scene2_jenga.js';
import { buildScene3Dominoes } from './scene3_dominoes.js';
import { buildScene4Bridge } from './scene4_bridge.js';
import { buildScene5Ragdoll } from './scene5_ragdoll.js';
import { buildScene6Bullets } from './scene6_bullets.js';
import { buildScene7THandle } from './scene7_thandle.js';
import { buildScene8Bowl } from './scene8_bowl.js';

export const SCENES = [
  { id: 1, short: '탑', name: '20층 박스 탑', demoSeconds: 7.5, build: buildScene1Tower },
  { id: 2, short: '젠가', name: '젠가 타워', demoSeconds: 6.5, build: buildScene2Jenga },
  { id: 3, short: '도미노', name: '도미노 200개', demoSeconds: 9.0, build: buildScene3Dominoes },
  { id: 4, short: '다리', name: '출렁다리', demoSeconds: 7.0, build: buildScene4Bridge },
  { id: 5, short: '래그돌', name: '계단 래그돌', demoSeconds: 6.5, build: buildScene5Ragdoll },
  { id: 6, short: '총알', name: '총알 100발', demoSeconds: 6.5, build: buildScene6Bullets },
  { id: 7, short: 'T-손잡이', name: 'T자 손잡이', demoSeconds: 7.5, build: buildScene7THandle },
  { id: 8, short: '3,000개', name: '그릇 3,000개', demoSeconds: 8.5, build: buildScene8Bowl },
];
