# 🎮 현실 지도 기반 3D 게임 - 전체 설계 및 아키텍처

## 📋 프로젝트 개요

본 프로젝트는 Mapbox 기반 현실 지도를 3D 게임 월드로 변환하고, Three.js 캐릭터가 물리 엔진을 통해 도로를 따라 움직이는 **네비게이션 스타일의 3D 게임**입니다.

### 🎯 핵심 목표
- 실시간 GPS 데이터 → 캐릭터 이동 동기화
- Mapbox 좌표계 → Three.js 월드 좌표 정확한 변환
- 캐릭터 뒤에서 바라보는 "네비게이션 카메라" 구현
- 경로 기반 물리 이동 및 애니메이션 시스템
- Mobile GPU 기준 고성능 렌더링

---

## 🏗️ 시스템 아키텍처

### 핵심 계층 구조

```
┌─────────────────────────────────────────────────────┐
│              React Application Layer                 │
│  (GameManager.tsx - State 관리 및 라이프사이클)      │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│          Core Integration Layer                      │
│  ├─ MapboxManager (지도 초기화/타일 관리)          │
│  ├─ ThreeManager (렌더러/씬 관리)                  │
│  └─ PhysicsManager (Rapier 통합)                   │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│         Game Systems Layer                          │
│  ├─ CameraSystem (네비게이션 카메라)               │
│  ├─ RouteSystem (경로/길찾기)                      │
│  ├─ PlayerSystem (캐릭터 제어)                     │
│  └─ AnimationSystem (애니메이션 제어)              │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│           External APIs & Libraries                  │
│  ├─ Mapbox GL JS (지도 렌더링)                     │
│  ├─ Three.js (3D 장면 렌더링)                      │
│  ├─ Rapier.js (물리 시뮬레이션)                    │
│  └─ REST APIs (Directions, Elevation)               │
└─────────────────────────────────────────────────────┘
```

---

## 🎥 렌더링 구조 비교 & 추천

### (A) Mapbox Custom Layer + Three.js
**방식**: Mapbox가 main canvas, Three.js를 custom layer로 삽입

**장점**:
- Mapbox 네이티브 줌/팬 애니메이션 활용 가능
- 상호작용 관리 단순
- 지도 타일 자동 관리

**단점**:
- 좌표 동기화 복잡 (floating-point 정밀도 문제)
- 성능: Mapbox + Three.js 두 렌더링 루프 경합
- 모바일 메모리 압박

### (B) Mapbox → Canvas Texture → Three.js 완전 통합
**방식**: Mapbox를 offscreen canvas에 렌더링, Three.js 평면 텍스처로 표현

**장점**:
- 좌표계 통일 (완벽한 동기화)
- 렌더링 최적화 (단일 Three.js 루프)

**단점**:
- 텍스처 업데이트 오버헤드 높음
- Mapbox 줌/팬 기능 상실
- 복잡한 구현

### (C) Mapbox 2D UI + Three.js 메인 (✅ **추천**)
**방식**: Mapbox는 미니맵/UI용, Three.js는 메인 게임 뷰

**장점**:
- 아키텍처 분리 명확
- 렌더링 성능 최적 (Three.js만 집중)
- 확장 용이
- 모바일 최적화 가능

**단점**:
- 좌표 변환 로직 필요
- 두 시스템 동기화 필수

### **최종 추천: (C) + 개선된 좌표 동기화**
Mapbox는 미니맵, Three.js는 메인 뷰로 구성하되, 정확한 좌표 변환 공식으로 완벽 동기화합니다.

---

## 🧮 좌표 변환 핵심 공식

### 1. Mapbox LngLat → Mercator (0~1 정규화)
```
const mercatorCoord = mapboxgl.MercatorCoordinate.fromLngLat([lng, lat], elev);
// {x: 0~1, y: 0~1, z: 고도(미터)}
```

### 2. Mercator → Three.js World (상대 좌표)
```javascript
// 중심점 기준 offset 계산
const worldX = (mercatorCoord.x - centerMercator.x) * 2^zoomLevel * TILE_SIZE;
const worldZ = (mercatorCoord.y - centerMercator.y) * 2^zoomLevel * TILE_SIZE;
const worldY = mercatorCoord.z; // 고도
```

### 3. Elevation 처리
```javascript
// Mapbox Elevation API로 고도 데이터 확보
const elevation = await getElevationData(lng, lat);
const adjustedWorldY = elevation * ELEVATION_SCALE;
```

---

## 🚗 캐릭터 이동 및 물리 시스템

### 입력 흐름
```
GPS 위치 → LngLat 좌표 → Mercator → Three.js World
   ↓
PhysicsEngine (Rapier)
   ↓
캐릭터 Mesh 업데이트 + 애니메이션 재생
   ↓
CameraSystem (추적 및 보간)
```

### 물리 엔진 선택: **Rapier.js**
- 장점: WASM 기반 고성능, 2D/3D 모두 지원, TypeScript 친화적
- 단점: 러닝 커브 가파름

### Rapier 세팅
```javascript
const gravity = [0, -9.81, 0]; // 현실적인 중력
const player_mass = 70; // kg
const max_velocity = 1.5; // m/s (보행 속도)
```

---

## 📍 네비게이션 카메라 시스템

### 카메라 위치 공식
```
카메라 = 캐릭터 위치 + offset
offset = {
  x: -sin(heading) * 3,      // 뒤쪽으로 3m
  y: 2,                        // 위쪽으로 2m (시야각)
  z: -cos(heading) * 3
}
```

### 카메라 회전 보간 (Lerp)
```javascript
// 부드러운 회전을 위한 선형 보간
targetRotation = calculateHeading(route);
currentRotation = lerp(currentRotation, targetRotation, 0.1); // 10% per frame
```

### 지형 따라가기 (Hill Detection)
```javascript
// 경로상 전방 지형 높이 샘플링
const lookAheadElevation = getElevationAhead(currentPos, heading, 10);
const cameraDip = (lookAheadElevation - currentElevation) * 0.5;
```

---

## 🛣️ 경로 시스템 (Directions API)

### Mapbox Directions API 통합
```javascript
const response = await fetch(
  `https://api.mapbox.com/directions/v5/mapbox/driving/${start};${end}?...`
);
// geometry.coordinates: [[lng, lat], ...]
```

### 경로 시각화 (TubeGeometry)
```javascript
const pathPoints = directionsGeometry.coordinates.map(coord => 
  convertToThreeWorld(coord)
);
const curve = new THREE.CatmullRomCurve3(pathPoints);
const tubeGeometry = new THREE.TubeGeometry(curve, 20, 0.5, 8);
```

### 경로 추종 알고리즘
```javascript
// 가장 가까운 경로 포인트 찾기
const closestPoint = findNearestRoutePoint(playerPos);
const nextTarget = getNextRoutePoint(closestPoint);
// 캐릭터를 nextTarget 방향으로 가속
```

---

## 🎭 애니메이션 시스템

### glTF 모델 로딩 및 클립 관리
```javascript
// 로드
const gltf = await loader.loadAsync(modelPath);
const animations = gltf.animations;

// 클립 인덱싱
const idleClip = animations.find(c => c.name === 'Idle');
const walkClip = animations.find(c => c.name === 'Walk');
const mixer = new THREE.AnimationMixer(gltf.scene);
```

### 상태 머신 (State Machine)
```
IDLE → WALK (속도 > 0.1)
WALK → IDLE (속도 < 0.05)
WALK ↔ RUN (속도 > 0.8)
```

---

## 📁 프로젝트 폴더 구조

```
src/
├── core/
│   ├── map/
│   │   └── MapboxManager.ts          # 지도 초기화, 좌표 변환
│   ├── three/
│   │   └── ThreeManager.ts           # renderer, scene 관리
│   └── physics/
│       └── PhysicsManager.ts         # Rapier 월드 초기화
│
├── systems/
│   ├── camera/
│   │   └── CameraSystem.ts           # 네비게이션 카메라
│   ├── route/
│   │   └── RouteSystem.ts            # 경로 로딩/시각화
│   ├── player/
│   │   └── PlayerSystem.ts           # 캐릭터 제어/물리
│   └── animation/
│       └── AnimationSystem.ts        # glTF 애니메이션
│
├── ui/
│   ├── GameManager.tsx               # 메인 React 컴포넌트
│   └── HUD.tsx                       # 미니맵, UI 요소
│
├── utils/
│   ├── coordinates.ts                # 좌표 변환 헬퍼
│   ├── math.ts                       # 벡터/기하학 유틸
│   ├── performance.ts                # 성능 모니터링
│   └── config.ts                     # 상수 설정
│
└── types/
    └── index.ts                      # TypeScript 인터페이스
```

### 각 폴더별 책임

| 폴더 | 책임 |
|------|------|
| `/core/map` | Mapbox GL JS 래핑, LngLat ↔ World 좌표 변환 |
| `/core/three` | Three.js renderer/scene 라이프사이클 |
| `/core/physics` | Rapier 월드 초기화 및 시뮬레이션 루프 |
| `/systems/camera` | 카메라 위치/회전 계산, 보간 |
| `/systems/route` | 경로 로딩, 라인 메시 생성, 추종 알고리즘 |
| `/systems/player` | 캐릭터 모델, 물리바디, 이동 명령 |
| `/systems/animation` | glTF 애니메이션 믹서, 상태 머신 |
| `/ui` | React 컴포넌트, 상태 관리 |
| `/utils` | 재사용 가능한 헬퍼 함수 |

---

## 🔄 게임 루프 흐름

```javascript
const gameLoop = () => {
  // 1️⃣ 입력 수집 (GPS, 사용자 명령)
  const gpsInput = updateGPSPosition();
  
  // 2️⃣ 물리 시뮬레이션
  physicsWorld.step();
  
  // 3️⃣ 캐릭터 업데이트
  playerSystem.update();
  
  // 4️⃣ 애니메이션 업데이트
  animationMixer.update(deltaTime);
  
  // 5️⃣ 카메라 업데이트
  cameraSystem.update(playerPos, playerHeading);
  
  // 6️⃣ 렌더링
  renderer.render(scene, camera);
  
  // 7️⃣ Mapbox 미니맵 동기화
  mapboxMap.getCanvas().style.opacity = 0.3;
  
  requestAnimationFrame(gameLoop);
};
```

---

## 📊 데이터 흐름 다이어그램

```
┌──────────────┐
│  GPS Input   │
└──────┬───────┘
       ↓
┌──────────────────────────────────────┐
│ CoordinateConverter                  │
│ LngLat → Mercator → Three.js World   │
└──────┬───────────────────────────────┘
       ↓
┌──────────────────────────────────────┐
│ PlayerSystem                         │
│ ├─ Physics Body 위치 업데이트        │
│ ├─ 애니메이션 상태 전환              │
│ └─ 메시 위치 동기화                  │
└──────┬───────────────────────────────┘
       ↓
┌──────────────────────────────────────┐
│ CameraSystem                         │
│ ├─ 카메라 위치 계산                  │
│ ├─ LookAt 대상 결정                  │
│ └─ 보간(Lerp) 적용                   │
└──────┬───────────────────────────────┘
       ↓
┌──────────────────────────────────────┐
│ ThreeManager.render()                │
│ ├─ Scene 렌더링                      │
│ ├─ Shadow 계산                       │
│ └─ Post-processing                   │
└──────────────────────────────────────┘
```

---

## 🚀 확장성 및 미래 계획

### Phase 1 (필수)
- ✅ 기본 경로 따라가기
- ✅ 네비게이션 카메라
- ✅ 애니메이션 블렌딩

### Phase 2 (권장)
- NPC 시스템 (여러 캐릭터)
- 지형 콜라이더 (Terrain Mesh)
- 음향 시스템 (3D Audio)

### Phase 3 (고급)
- 날씨 시스템
- 동적 라이팅
- 멀티플레이어 동기화

---

## ⚡ 성능 목표

| 메트릭 | 목표값 |
|------|------|
| FPS (Mobile) | 60 FPS |
| 메모리 (Mobile) | < 200MB |
| 초기 로딩 | < 3초 |
| 물리 Tick | 60Hz |
| 경로 샘플 간격 | 10~20m |

이후 상세한 구현 코드와 최적화 전략이 따릅니다.
