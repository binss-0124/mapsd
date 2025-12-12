// src/ui/GameManager.tsx

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { MapboxManager } from '../core/map/MapboxManager';
import { ThreeManager } from '../core/three/ThreeManager';
import { CameraSystem } from '../systems/camera/CameraSystem';
import { RouteSystem } from '../systems/route/RouteSystem';
import { PlayerSystem } from '../systems/player/PlayerSystem';
import { CoordinateSystem } from '../utils/coordinates';
import type { LngLat, GameState, CameraConfig } from '../types';
import {
  DEFAULT_MAPBOX_CONFIG,
  DEFAULT_RENDER_CONFIG,
  DEFAULT_CAMERA_CONFIG,
  PERFORMANCE_CONFIG,
  isMobileDevice,
  getMobileOptimizedConfig
} from '../utils/config';

interface GameManagerProps {
  mapboxToken: string;
  characterModelPath: string;
  startPosition?: LngLat;
  endPosition?: LngLat;
}

/**
 * 게임 매니저 - 메인 React 컴포넌트
 * 모든 시스템을 통합하고 게임 루프를 관리합니다.
 */
const GameManager: React.FC<GameManagerProps> = ({
  mapboxToken,
  characterModelPath,
  startPosition = [127.1086, 37.4050], // 서울 시청
  endPosition = [127.1100, 37.4040]
}) => {
  // DOM 참조
  const gameContainerRef = useRef<HTMLDivElement>(null);
  const minimapContainerRef = useRef<HTMLDivElement>(null);

  // 시스템 매니저
  const threeManagerRef = useRef<ThreeManager | null>(null);
  const mapboxManagerRef = useRef<MapboxManager | null>(null);
  const cameraSystemRef = useRef<CameraSystem | null>(null);
  const routeSystemRef = useRef<RouteSystem | null>(null);
  const playerSystemRef = useRef<PlayerSystem | null>(null);

  // 게임 상태
  const [gameState, setGameState] = useState<GameState>({
    isInitialized: false,
    isRunning: false,
    isPaused: false,
    currentTime: 0,
    deltaTime: 0
  });

  const [fps, setFps] = useState(0);
  const [status, setStatus] = useState<string>('초기화 중...');

  // 게임 루프 제어
  const gameLoopRef = useRef<number | null>(null);
  const previousTimeRef = useRef<number>(0);
  const fpsMeterRef = useRef<{count: number; lastTime: number}>({
    count: 0,
    lastTime: performance.now()
  });

  // 모의 GPS 데이터 (실제로는 실제 GPS 사용)
  const mockGpsRef = useRef<LngLat>(startPosition);
  const gpsDirectionRef = useRef<LngLat>([
    (endPosition[0] - startPosition[0]) / 100,
    (endPosition[1] - startPosition[1]) / 100
  ]);

  // 키보드 입력 추적
  const keysPressed = useRef<Set<string>>(new Set());
  const playerHeadingRef = useRef<number>(0);
  const wasdSpeedRef = useRef<number>(0.0003); // m/s를 좌표계로 변환

  /**
   * 초기화 함수
   */
  const initializeGame = useCallback(async () => {
    if (!gameContainerRef.current || !minimapContainerRef.current) {
      console.error('DOM 요소를 찾을 수 없습니다.');
      return;
    }

    try {
      setStatus('Three.js 초기화 중...');

      // 설정 선택
      const isMobile = isMobileDevice();
      const renderConfig = isMobile ? getMobileOptimizedConfig().render : DEFAULT_RENDER_CONFIG;

      // Three.js 초기화
      const threeManager = new ThreeManager(renderConfig);
      threeManager.initialize(gameContainerRef.current, renderConfig);
      threeManagerRef.current = threeManager;

      setStatus('Mapbox 초기화 중...');

      // Mapbox 초기화
      const mapboxConfig = {
        ...DEFAULT_MAPBOX_CONFIG,
        accessToken: mapboxToken,
        center: startPosition
      };

      const mapboxManager = new MapboxManager(mapboxConfig);
      await mapboxManager.initialize(minimapContainerRef.current);
      mapboxManagerRef.current = mapboxManager;

      setStatus('시스템 준비 중...');

      // 좌표 변환기 가져오기
      const coordinator = mapboxManager.getCoordinateConverter();
      const scene = threeManager.getScene();
      const camera = threeManager.getCamera();

      // 카메라 시스템 초기화
      const cameraSystem = new CameraSystem(camera, DEFAULT_CAMERA_CONFIG);
      cameraSystemRef.current = cameraSystem;

      // 경로 시스템 초기화
      const routeSystem = new RouteSystem(coordinator, mapboxToken);
      routeSystemRef.current = routeSystem;

      // 플레이어 시스템 초기화
      const playerSystem = new PlayerSystem(coordinator);
      await playerSystem.initialize(characterModelPath);
      playerSystemRef.current = playerSystem;

      // 플레이어 메시를 씬에 추가
      const playerMesh = playerSystem.getMesh();
      if (playerMesh) {
        playerMesh.position.copy(coordinator.lngLatToWorld(startPosition));
        scene.add(playerMesh);
      }

      setStatus('경로 로드 중...');

      // 경로 로드 및 시각화
      const route = await routeSystem.loadRoute(startPosition, endPosition);
      const routeMesh = routeSystem.visualizeRoute(route);
      scene.add(routeMesh);

      setStatus('준비 완료!');

      // 게임 상태 업데이트
      setGameState(prev => ({
        ...prev,
        isInitialized: true,
        isRunning: true
      }));

      // 게임 루프 시작
      startGameLoop();

      console.log('✅ 게임 초기화 완료');
    } catch (error) {
      console.error('❌ 초기화 실패:', error);
      setStatus(`오류: ${error}`);
    }
  }, [mapboxToken, characterModelPath, startPosition, endPosition]);

  /**
   * 게임 루프
   */
  const gameLoop = useCallback((currentTime: number) => {
    if (previousTimeRef.current === 0) {
      previousTimeRef.current = currentTime;
    }

    const deltaTime = (currentTime - previousTimeRef.current) / 1000;
    previousTimeRef.current = currentTime;

    // 게임 상태 업데이트
    setGameState(prev => ({
      ...prev,
      currentTime,
      deltaTime
    }));

    // WASD 입력 처리
    let moveX = 0;
    let moveY = 0;

    if (keysPressed.current.has('w') || keysPressed.current.has('W')) {
      moveY += 1; // 북쪽
    }
    if (keysPressed.current.has('s') || keysPressed.current.has('S')) {
      moveY -= 1; // 남쪽
    }
    if (keysPressed.current.has('a') || keysPressed.current.has('A')) {
      moveX -= 1; // 서쪽
    }
    if (keysPressed.current.has('d') || keysPressed.current.has('D')) {
      moveX += 1; // 동쪽
    }

    // 방향 벡터가 있으면 GPS 위치 업데이트
    if (moveX !== 0 || moveY !== 0) {
      // 대각선 이동 시 정규화
      const length = Math.sqrt(moveX * moveX + moveY * moveY);
      moveX /= length;
      moveY /= length;

      // 플레이어 헤딩 업데이트 (북쪽 = 0도)
      playerHeadingRef.current = Math.atan2(moveX, moveY);

      // GPS 위치 업데이트
      mockGpsRef.current[0] += moveX * wasdSpeedRef.current * deltaTime;
      mockGpsRef.current[1] += moveY * wasdSpeedRef.current * deltaTime;
    } else {
      // 입력이 없으면 GPS 이동 멈추기
      gpsDirectionRef.current = [0, 0];
    }

    // 모의 GPS 업데이트 (WASD 미사용 시만 자동 경로 따르기)
    mockGpsRef.current[0] += gpsDirectionRef.current[0] * deltaTime * 0.0001;
    mockGpsRef.current[1] += gpsDirectionRef.current[1] * deltaTime * 0.0001;

    // 플레이어 업데이트
    if (playerSystemRef.current) {
      playerSystemRef.current.update(mockGpsRef.current, deltaTime);
      // WASD 입력 시 플레이어 헤딩 설정
      if (moveX !== 0 || moveY !== 0) {
        playerSystemRef.current.setHeading(playerHeadingRef.current);
      }
    }

    // 카메라 업데이트
    if (cameraSystemRef.current && playerSystemRef.current) {
      const playerPos = playerSystemRef.current.getWorldPosition();
      const playerHeading = playerSystemRef.current.getHeading();
      cameraSystemRef.current.update(playerPos, playerHeading, deltaTime);
    }

    // 렌더링
    if (threeManagerRef.current) {
      threeManagerRef.current.render();

      // FPS 업데이트
      const fpsMeter = fpsMeterRef.current;
      fpsMeter.count++;

      const now = performance.now();
      if (now - fpsMeter.lastTime >= 1000) {
        setFps(fpsMeter.count);
        fpsMeter.count = 0;
        fpsMeter.lastTime = now;
      }
    }

    // 다음 프레임 요청
    gameLoopRef.current = requestAnimationFrame(gameLoop);
  }, []);

  /**
   * 게임 루프 시작
   */
  const startGameLoop = useCallback(() => {
    previousTimeRef.current = 0;
    gameLoopRef.current = requestAnimationFrame(gameLoop);
  }, [gameLoop]);

  /**
   * 게임 루프 정지
   */
  const stopGameLoop = useCallback(() => {
    if (gameLoopRef.current) {
      cancelAnimationFrame(gameLoopRef.current);
      gameLoopRef.current = null;
    }
  }, []);

  /**
   * 정리
   */
  const cleanup = useCallback(() => {
    stopGameLoop();

    playerSystemRef.current?.dispose();
    routeSystemRef.current?.clearRoutes();
    threeManagerRef.current?.dispose();
    mapboxManagerRef.current?.dispose();
  }, [stopGameLoop]);

  /**
   * 컴포넌트 마운트/언마운트
   */
  useEffect(() => {
    // DOM이 마운트될 때까지 약간의 딜레이 추가
    const timer = setTimeout(() => {
      if (gameContainerRef.current && minimapContainerRef.current) {
        initializeGame();
      }
    }, 100);

    return () => {
      clearTimeout(timer);
      cleanup();
    };
  }, [initializeGame, cleanup]);

  /**
   * 키보드 입력 처리
   */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysPressed.current.add(e.key);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current.delete(e.key);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  /**
   * 카메라 설정 조정 함수
   */
  const adjustCameraConfig = useCallback((config: Partial<CameraConfig>) => {
    if (cameraSystemRef.current) {
      cameraSystemRef.current.setCameraOffset(config);
    }
  }, []);

  return (
    <div style={{ width: '100%', height: '100vh', overflow: 'hidden', position: 'relative' }}>
      {/* 메인 게임 캔버스 */}
      <div
        ref={gameContainerRef}
        style={{
          width: '85%',
          height: '100%',
          float: 'left',
          backgroundColor: '#87ceeb'
        }}
      />

      {/* 미니맵 및 UI */}
      <div
        style={{
          width: '15%',
          height: '100%',
          float: 'right',
          backgroundColor: '#f0f0f0',
          display: 'flex',
          flexDirection: 'column',
          padding: '10px',
          boxSizing: 'border-box',
          borderLeft: '1px solid #ccc'
        }}
      >
        {/* Mapbox 미니맵 */}
        <div
          ref={minimapContainerRef}
          style={{
            flex: 1,
            marginBottom: '10px',
            borderRadius: '4px',
            overflow: 'hidden',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
          }}
        />

        {/* 상태 정보 */}
        <div
          style={{
            padding: '10px',
            backgroundColor: '#fff',
            borderRadius: '4px',
            fontSize: '12px',
            fontFamily: 'monospace',
            maxHeight: '200px',
            overflow: 'auto'
          }}
        >
          <div><strong>상태:</strong> {status}</div>
          <div><strong>FPS:</strong> {fps}</div>
          <div><strong>초기화:</strong> {gameState.isInitialized ? '✅' : '❌'}</div>
          <div><strong>실행:</strong> {gameState.isRunning ? '▶️' : '⏸️'}</div>

          <hr style={{margin: '8px 0'}} />
          <div style={{fontSize: '11px', color: '#666'}}>
            <strong>조작:</strong>
            <div>W - 앞으로 (북쪽)</div>
            <div>A - 왼쪽 (서쪽)</div>
            <div>S - 뒤로 (남쪽)</div>
            <div>D - 오른쪽 (동쪽)</div>
          </div>

          {playerSystemRef.current && (
            <>
              <hr style={{margin: '8px 0'}} />
              <div><strong>캐릭터:</strong></div>
              <div>위치: {mockGpsRef.current[0].toFixed(4)}, {mockGpsRef.current[1].toFixed(4)}</div>
              <div>속도: {playerSystemRef.current.getState().velocity.toFixed(2)} m/s</div>
              <div>애니: {playerSystemRef.current.getState().animationState}</div>
            </>
          )}

          {/* 디버그 버튼 */}
          <div style={{marginTop: '10px', display: 'flex', gap: '5px', flexWrap: 'wrap'}}>
            <button
              onClick={() => adjustCameraConfig({distance: 3, height: 1.5})}
              style={{padding: '4px 8px', fontSize: '11px'}}
            >
              카메라 근접
            </button>
            <button
              onClick={() => adjustCameraConfig({distance: 8, height: 3})}
              style={{padding: '4px 8px', fontSize: '11px'}}
            >
              카메라 원거리
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GameManager;
