// src/utils/config.ts

import type {
  MapboxConfig,
  RenderConfig,
  PhysicsConfig,
  CameraConfig
} from '../types';

/**
 * 기본 Mapbox 설정
 */
export const DEFAULT_MAPBOX_CONFIG: MapboxConfig = {
  accessToken: import.meta.env.VITE_MAPBOX_TOKEN || '',
  center: [127.1086, 37.4050], // 서울 시청
  zoom: 16,
  pitch: 45, // 기울임 각도
  bearing: 0,
  style: 'mapbox://styles/mapbox/streets-v12'
};

/**
 * 기본 렌더링 설정
 */
export const DEFAULT_RENDER_CONFIG: RenderConfig = {
  antialias: true,
  shadowMap: true,
  shadowMapSize: 2048,
  pixelRatio: Math.min(window.devicePixelRatio, 2),
  exposureTone: 1.0
};

/**
 * 기본 물리 엔진 설정
 */
export const DEFAULT_PHYSICS_CONFIG: PhysicsConfig = {
  gravity: [0, -9.81, 0], // 현실적 중력
  maxVelocity: 2.0, // 최대 이동 속도 (m/s)
  acceleration: 1.5, // 가속도 (m/s²)
  friction: 0.8
};

/**
 * 기본 카메라 설정 (네비게이션 스타일)
 */
export const DEFAULT_CAMERA_CONFIG: CameraConfig = {
  distance: 4.0, // 캐릭터 뒤 4m
  height: 2.0, // 높이 2m (눈 위치)
  lookAheadDistance: 8.0, // 앞 8m 지점 바라보기
  lerpAlpha: 0.1, // 보간 강도 (낮을수록 부드러움)
  verticalAngle: -0.3 // 약간 위에서 아래로 보기 (-17도)
};

/**
 * 성능 설정 (모바일 최적화)
 */
export const PERFORMANCE_CONFIG = {
  // 렌더링
  maxDrawCalls: 500,
  enableInstancing: true,
  frustumCulling: true,
  shadowMapUpdate: 'dynamic' as const,

  // 물리
  physicsFPS: 60,
  physicsTick: 1 / 60,
  solverIterations: 4,

  // 메모리
  maxCachedCoordinates: 1000,
  textureCacheSize: 100 * 1024 * 1024, // 100MB

  // 애니메이션
  animationFPS: 60,
  blendDuration: 0.3, // 애니메이션 블렌드 시간

  // Mapbox
  mapRenderInterval: 10, // 10프레임마다 업데이트 (6fps)
  mapTextureResolution: 512
};

/**
 * 문자 관련 상수
 */
export const CHARACTER_CONFIG = {
  height: 1.8, // 캐릭터 높이 (미터)
  mass: 70, // 무게 (kg)
  radius: 0.3, // 충돌 반지름 (미터)
  walkSpeed: 1.4, // 보행 속도 (m/s)
  runSpeed: 2.5, // 달리기 속도 (m/s)
  turnSpeed: Math.PI * 2 // 회전 속도 (rad/s)
};

/**
 * 경로 설정
 */
export const ROUTE_CONFIG = {
  sampleInterval: 20, // 경로 샘플링 간격 (미터)
  tubeRadius: 0.5, // 경로 라인 반지름 (미터)
  tubeTesselation: 8, // 경로 세그먼트 분할
  lineColor: 0x00ff00, // 초록색
  lineOpacity: 0.6,
  pathLookahead: 10 // 다음 목표점 거리 (미터)
};

/**
 * 카메라 제약
 */
export const CAMERA_CONSTRAINTS = {
  minDistance: 2.0, // 최소 거리
  maxDistance: 20.0, // 최대 거리
  minHeight: 0.5, // 최소 높이
  maxHeight: 10.0, // 최대 높이
  maxPitch: Math.PI / 2, // 최대 위아래 각도
  minPitch: -Math.PI / 3
};

/**
 * 라이팅 설정
 */
export const LIGHTING_CONFIG = {
  ambient: {
    color: 0xffffff,
    intensity: 0.6
  },
  directional: {
    color: 0xffffff,
    intensity: 0.8,
    position: [100, 100, 50],
    castShadow: true,
    shadowSize: 200,
    shadowNear: 0.1,
    shadowFar: 1000
  },
  fog: {
    color: 0xcccccc,
    near: 50,
    far: 500
  }
};

/**
 * 디버그 모드 설정
 */
export const DEBUG_CONFIG = {
  enabled: import.meta.env.DEV,
  showCoordinateAxis: true,
  showCameraCone: true,
  showPhysicsDebug: true,
  showPathDebug: true,
  logPerformanceMetrics: true,
  fpsTarget: 60
};

/**
 * 고도 샘플링 설정
 */
export const ELEVATION_CONFIG = {
  useTerrainModel: true, // 지형 모델 사용 (최고 성능)
  terrainResolution: 64, // 고도 타일 해상도
  elevationScale: 1.0, // 고도 배율 (100 = 100배 과장)
  smoothing: true, // 쌍선형 보간
  cacheSize: 500 // 고도 캐시 크기
};

/**
 * 네트워크 설정
 */
export const NETWORK_CONFIG = {
  directionsAPITimeout: 10000, // 10초
  elevationAPITimeout: 5000, // 5초
  maxRetries: 3,
  retryDelay: 1000 // ms
};

/**
 * 애니메이션 상태 임계값
 */
export const ANIMATION_THRESHOLDS = {
  walkStartVelocity: 0.1, // 보행 시작 속도
  walkToRunVelocity: 0.8, // 달리기 전환 속도
  idleStopVelocity: 0.05 // 정지 속도
};

/**
 * GPS 데이터 필터링 설정
 */
export const GPS_FILTER_CONFIG = {
  minAccuracy: 30, // 최소 정확도 (미터)
  maxAccuracy: 200, // 최대 정확도
  kalmanQ: 0.1, // 프로세스 노이즈
  kalmanR: 0.1, // 측정 노이즈
  updateInterval: 500 // ms
};

/**
 * 환경설정 병합 함수
 */
export function mergeConfigs<T extends object>(defaults: T, overrides?: Partial<T>): T {
  return {
    ...defaults,
    ...overrides
  } as T;
}

/**
 * 모바일 장치 감지
 */
export function isMobileDevice(): boolean {
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  );
}

/**
 * 모바일 최적화 설정 반환
 */
export function getMobileOptimizedConfig(): {
  render: RenderConfig;
  physics: PhysicsConfig;
  performance: typeof PERFORMANCE_CONFIG;
} {
  return {
    render: {
      ...DEFAULT_RENDER_CONFIG,
      shadowMap: false, // 모바일: 그림자 비활성화
      pixelRatio: 1 // 해상도 감소
    },
    physics: {
      ...DEFAULT_PHYSICS_CONFIG,
      maxVelocity: 1.5 // 속도 제한
    },
    performance: {
      ...PERFORMANCE_CONFIG,
      maxDrawCalls: 200,
      enableInstancing: true,
      mapRenderInterval: 20 // 더 적게 업데이트
    }
  };
}
