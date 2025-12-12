# 🧮 좌표 변환 및 수학 공식 상세 가이드

## 1. 좌표 시스템 이해

### 1.1 Mapbox 좌표계
Mapbox는 **Web Mercator Projection**을 사용합니다.

```
LngLat: [longitude, latitude]
  └─ 범위: lng ∈ [-180, 180], lat ∈ [-85.051129, 85.051129]
  └─ 지리상 위치를 나타냄
```

### 1.2 Mercator 정규화 좌표
```
MercatorCoordinate: {x, y, z}
  └─ x, y ∈ [0, 1] (줌 레벨 기준)
  └─ z: 해발고도 (미터)
```

### 1.3 Three.js World 좌표계
```
Position: {x, y, z}
  └─ x: 동쪽(+) / 서쪽(-)
  └─ y: 위쪽(+) / 아래쪽(-)
  └─ z: 남쪽(+) / 북쪽(-)
  └─ 단위: 미터 (현실 미터와 1:1 매핑)
```

---

## 2. 핵심 변환 공식

### 2.1 LngLat → Mercator (Mapbox API)
```javascript
const lngLat = [127.1086, 37.4050]; // 서울 시청
const mercator = mapboxgl.MercatorCoordinate.fromLngLat(lngLat, elevation);

// mercator = {
//   x: 0.5359...,    // 0~1 사이 (동쪽 방향)
//   y: 0.3401...,    // 0~1 사이 (남쪽 방향)
//   z: 38.5           // 고도 (미터)
// }
```

### 2.2 상대 Mercator → Three.js World

**핵심 개념**: 지도의 중심을 원점(0,0)으로 설정하여 상대 좌표 계산

```javascript
// 지도 중심의 Mercator 좌표 (리전던던시 기준)
const centerMercator = mapboxgl.MercatorCoordinate.fromLngLat(mapCenter);

// 타겟 포인트의 Mercator 좌표
const targetMercator = mapboxgl.MercatorCoordinate.fromLngLat(targetPos);

// 줌 레벨에 따른 스케일 팩터
const zoomLevel = map.getZoom(); // 예: 16.5
const scale = Math.pow(2, zoomLevel); // 2^16.5

// TILE_SIZE: Mapbox 타일 해상도
const TILE_SIZE = 512; // 또는 256, 512, 1024

// Three.js World 좌표 (상대)
const worldX = (targetMercator.x - centerMercator.x) * scale * TILE_SIZE;
const worldZ = (targetMercator.y - centerMercator.y) * scale * TILE_SIZE;
const worldY = targetMercator.z; // 고도는 그대로 사용
```

### 2.3 상세 계산 예시

**입력**:
- 맵박스 중심: [127.1086, 37.4050]
- 타겟 위치: [127.1100, 37.4040]
- 줌 레벨: 16
- 타겟 고도: 40m

**계산 단계**:

```javascript
// Step 1: Mercator 변환
centerMercator = fromLngLat([127.1086, 37.4050]);
// x: 0.5359, y: 0.3401, z: 38.5

targetMercator = fromLngLat([127.1100, 37.4040]);
// x: 0.5360, y: 0.3400, z: 40.0

// Step 2: 상대 오프셋
deltaX = 0.5360 - 0.5359 = 0.0001
deltaY = 0.3400 - 0.3401 = -0.0001

// Step 3: 줌 스케일 적용
scale = 2^16 = 65536
TILE_SIZE = 512

worldX = 0.0001 * 65536 * 512 ≈ 3355.4m
worldZ = -0.0001 * 65536 * 512 ≈ -3355.4m
worldY = 40.0m

// Three.js 월드: (3355.4, 40.0, -3355.4)
```

---

## 3. Floating-Point 안정화 전략

### 문제점
- Mercator 스케일이 커지면 좌표가 매우 커짐 (예: 2^20 * 512)
- 부동소수점 정밀도 손실 발생

### 해결 방안: **상대 좌표계 유지**

```javascript
class CoordinateSystem {
  private centerMercator: {x: number, y: number};
  private scale: number;
  private TILE_SIZE = 512;
  
  // 중심점 설정 (주기적으로 갱신)
  setCenter(lngLat: [number, number]) {
    this.centerMercator = mapboxgl.MercatorCoordinate.fromLngLat(lngLat);
    this.scale = Math.pow(2, this.zoomLevel);
  }
  
  // LngLat → 상대 World 좌표
  toWorldPosition(lngLat: [number, number], elevation: number): Vector3 {
    const merc = mapboxgl.MercatorCoordinate.fromLngLat(lngLat, elevation);
    const deltaX = merc.x - this.centerMercator.x;
    const deltaY = merc.y - this.centerMercator.y;
    
    return new THREE.Vector3(
      deltaX * this.scale * this.TILE_SIZE,
      elevation,
      deltaY * this.scale * this.TILE_SIZE
    );
  }
  
  // 역변환: World → LngLat
  toLngLat(worldPos: Vector3): [number, number] {
    const normX = worldPos.x / (this.scale * this.TILE_SIZE) + this.centerMercator.x;
    const normY = worldPos.z / (this.scale * this.TILE_SIZE) + this.centerMercator.y;
    
    // Mercator 정규화 좌표 → LngLat 변환
    const lng = normX * 360 - 180;
    const merc_y_in_degrees = normY * 360 - 180;
    const lat = 2 * Math.atan(Math.exp(merc_y_in_degrees * Math.PI / 180)) - 
                Math.PI / 2;
    
    return [lng, lat * 180 / Math.PI];
  }
}
```

### 중심점 재설정 (Principal Relative Offset Correction, PROC)
```javascript
// 일정 거리 이상 벗어나면 중심점 재설정
if (playerDistance > 1000) {
  // 중심점을 플레이어 근처로 이동
  coordinateSystem.setCenter(playerLngLat);
  
  // 모든 오브젝트 좌표 재계산 (한 번만)
  scene.traverse(obj => {
    const lngLat = toLngLat(obj.position);
    obj.position.copy(toWorldPosition(lngLat));
  });
}
```

---

## 4. 고도(Elevation) 처리

### 4.1 고도 데이터 소스

#### Option A: Mapbox Raster Tiles (권장)
```javascript
async function getElevation(lngLat: [number, number]): Promise<number> {
  // AWS Terrain RGB 타일 사용
  const tileUrl = getTileURL(lngLat);
  const response = await fetch(tileUrl);
  const tile = await response.arrayBuffer();
  
  // RGB 채널에서 고도 디코딩
  // elevation = (R * 256 + G + B / 256) - 32768
  const elevation = decodeElevation(tile);
  return elevation;
}
```

#### Option B: Mapbox API (여러 요청)
```javascript
async function getElevationAPI(lngLat: [number, number]): Promise<number> {
  // DEM source API (유료, 요청 제한 있음)
  const url = `https://api.mapbox.com/raster/v1/elevation?...`;
  const response = await fetch(url);
  const data = await response.json();
  return data.elevation;
}
```

#### Option C: Local Elevation Model (최고 성능)
```javascript
// 초기화 시 한 번만 로드
const elevationModel = new THREE.Mesh(
  new TerrainGeometry(mapBounds, resolution),
  terrainMaterial
);
scene.add(elevationModel);

// 런타임: Raycasting으로 고도 확인
const raycaster = new THREE.Raycaster();
raycaster.set(new Vector3(x, 1000, z), new Vector3(0, -1, 0));
const intersects = raycaster.intersectObject(elevationModel);
const terrainHeight = intersects[0]?.point.y || 0;
```

### 4.2 고도 보간 (Smooth Interpolation)

```javascript
class TerrainSampler {
  private elevationCache = new Map<string, number>();
  
  async getSmoothedElevation(
    lngLat: [number, number],
    useCache: boolean = true
  ): Promise<number> {
    const key = `${lngLat[0].toFixed(5)},${lngLat[1].toFixed(5)}`;
    
    if (useCache && this.elevationCache.has(key)) {
      return this.elevationCache.get(key)!;
    }
    
    // 주변 4개 포인트 샘플링 (쌍선형 보간)
    const offset = 0.0001; // 약 10m
    const elevations = await Promise.all([
      this.getRawElevation([lngLat[0], lngLat[1]]),
      this.getRawElevation([lngLat[0] + offset, lngLat[1]]),
      this.getRawElevation([lngLat[0], lngLat[1] + offset]),
      this.getRawElevation([lngLat[0] + offset, lngLat[1] + offset])
    ]);
    
    // 쌍선형 보간
    const x = lngLat[0] % offset / offset;
    const y = lngLat[1] % offset / offset;
    const elevation = 
      elevations[0] * (1-x) * (1-y) +
      elevations[1] * x * (1-y) +
      elevations[2] * (1-x) * y +
      elevations[3] * x * y;
    
    this.elevationCache.set(key, elevation);
    return elevation;
  }
}
```

---

## 5. 거리 및 베어링(Heading) 계산

### 5.1 Haversine 거리 공식

```javascript
function getDistance(lngLat1: [number, number], lngLat2: [number, number]): number {
  const R = 6371000; // 지구 반지름 (미터)
  const lat1 = lngLat1[1] * Math.PI / 180;
  const lat2 = lngLat2[1] * Math.PI / 180;
  const deltaLat = (lngLat2[1] - lngLat1[1]) * Math.PI / 180;
  const deltaLng = (lngLat2[0] - lngLat1[0]) * Math.PI / 180;
  
  const a = Math.sin(deltaLat / 2) ** 2 +
            Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) ** 2;
  const c = 2 * Math.asin(Math.sqrt(a));
  
  return R * c; // 미터
}
```

### 5.2 베어링(Bearing) 계산

```javascript
function getBearing(from: [number, number], to: [number, number]): number {
  const lat1 = from[1] * Math.PI / 180;
  const lat2 = to[1] * Math.PI / 180;
  const deltaLng = (to[0] - from[0]) * Math.PI / 180;
  
  const y = Math.sin(deltaLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) -
            Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLng);
  
  const bearing = Math.atan2(y, x) * 180 / Math.PI;
  return (bearing + 360) % 360; // 0~360도
}

// 이를 Three.js 회전(라디안)으로 변환
const headingRadians = bearing * Math.PI / 180;
// 그런데 Three.js의 z축이 북쪽이므로, 90도 회전 필요
const quaternion = new THREE.Quaternion();
quaternion.setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2 - headingRadians);
```

---

## 6. 카메라 계산 공식

### 6.1 네비게이션 카메라 위치

```javascript
interface CameraOffset {
  distance: number;      // 뒤쪽 거리 (미터)
  height: number;        // 높이 (미터)
  lookAheadDistance: number; // 앞쪽 시야 (미터)
}

function calculateCameraPosition(
  playerPos: Vector3,
  playerHeading: number,
  offset: CameraOffset
): Vector3 {
  // playerHeading: 라디안, 0 = 북쪽(+Z), π/2 = 동쪽(+X)
  const cos = Math.cos(playerHeading);
  const sin = Math.sin(playerHeading);
  
  // 뒤쪽 오프셋
  const backOffsetX = -sin * offset.distance;
  const backOffsetZ = -cos * offset.distance;
  
  return new Vector3(
    playerPos.x + backOffsetX,
    playerPos.y + offset.height,
    playerPos.z + backOffsetZ
  );
}

function calculateLookAtTarget(
  playerPos: Vector3,
  playerHeading: number,
  offset: CameraOffset
): Vector3 {
  const cos = Math.cos(playerHeading);
  const sin = Math.sin(playerHeading);
  
  const lookAheadX = sin * offset.lookAheadDistance;
  const lookAheadZ = cos * offset.lookAheadDistance;
  
  return new Vector3(
    playerPos.x + lookAheadX,
    playerPos.y + 1.5, // 눈 높이
    playerPos.z + lookAheadZ
  );
}
```

### 6.2 카메라 보간 (Linear Interpolation)

```javascript
function lerpCameraTransform(
  current: {position: Vector3, rotation: Quaternion},
  target: {position: Vector3, rotation: Quaternion},
  alpha: number // 0~1
): {position: Vector3, rotation: Quaternion} {
  // 선형 보간 (위치)
  const posLerp = new Vector3().lerpVectors(
    current.position,
    target.position,
    alpha
  );
  
  // 구면 선형 보간 (회전)
  const rotSlerp = new Quaternion().slerpQuaternions(
    current.rotation,
    target.rotation,
    alpha
  );
  
  return {position: posLerp, rotation: rotSlerp};
}

// 게임 루프에서
const alpha = 1 - Math.exp(-5 * deltaTime); // 지수 감쇠
const interpolated = lerpCameraTransform(currentCamera, targetCamera, alpha);
camera.position.copy(interpolated.position);
camera.quaternion.copy(interpolated.rotation);
```

---

## 7. 경로 추종 알고리즘

### 7.1 가장 가까운 경로 포인트 찾기

```javascript
class PathFollower {
  private pathPoints: Vector3[];
  
  findClosestSegment(playerPos: Vector3): {
    index: number;
    t: number; // 0~1 (선분 상 위치)
    point: Vector3;
  } {
    let minDist = Infinity;
    let closestSegment = {index: 0, t: 0, point: playerPos};
    
    for (let i = 0; i < this.pathPoints.length - 1; i++) {
      const p1 = this.pathPoints[i];
      const p2 = this.pathPoints[i + 1];
      
      // 선분 위의 가장 가까운 점 계산
      const v = p2.clone().sub(p1);
      const w = playerPos.clone().sub(p1);
      
      let t = Math.max(0, Math.min(1, w.dot(v) / v.dot(v)));
      const closest = p1.clone().add(v.multiplyScalar(t));
      
      const dist = playerPos.distanceTo(closest);
      if (dist < minDist) {
        minDist = dist;
        closestSegment = {index: i, t, point: closest};
      }
    }
    
    return closestSegment;
  }
  
  // 다음 목표 지점 반환
  getNextWaypoint(playerPos: Vector3, lookaheadDist: number): Vector3 {
    const segment = this.findClosestSegment(playerPos);
    let accum = 0;
    let currentIndex = segment.index;
    
    while (currentIndex < this.pathPoints.length - 1) {
      const p1 = this.pathPoints[currentIndex];
      const p2 = this.pathPoints[currentIndex + 1];
      const segmentDist = p1.distanceTo(p2);
      
      if (accum + segmentDist >= lookaheadDist) {
        // 이 선분 위에 목표점이 있음
        const ratio = (lookaheadDist - accum) / segmentDist;
        return p1.clone().lerp(p2, ratio);
      }
      
      accum += segmentDist;
      currentIndex++;
    }
    
    return this.pathPoints[this.pathPoints.length - 1];
  }
}
```

### 7.2 경로 미스 보정 (Steering Correction)

```javascript
function calculateSteeringForce(
  playerPos: Vector3,
  playerHeading: number,
  targetWaypoint: Vector3,
  maxSteeringAngle: number = Math.PI / 6 // 30도
): number {
  // 플레이어 → 목표점 방향
  const direction = targetWaypoint.clone().sub(playerPos).normalize();
  const targetHeading = Math.atan2(direction.x, direction.z);
  
  // 현재 헤딩과 목표 헤딩의 차이
  let diff = targetHeading - playerHeading;
  
  // -π ~ π 범위로 정규화
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  
  // 최대 스티어링 각도로 제한
  const steeringAngle = Math.max(-maxSteeringAngle, Math.min(maxSteeringAngle, diff));
  
  return steeringAngle;
}
```

---

## 8. 성능 최적화된 배치 계산

### 배치 좌표 변환

```javascript
/**
 * 여러 좌표를 한 번에 변환 (배치)
 * GPU 또는 Worker에서 처리 가능
 */
function batchConvertCoordinates(
  lngLatArray: Array<[number, number]>,
  centerMercator: {x: number, y: number},
  scale: number,
  TILE_SIZE: number
): Vector3[] {
  return lngLatArray.map(lngLat => {
    const merc = mapboxgl.MercatorCoordinate.fromLngLat(lngLat);
    return new Vector3(
      (merc.x - centerMercator.x) * scale * TILE_SIZE,
      merc.z || 0,
      (merc.y - centerMercator.y) * scale * TILE_SIZE
    );
  });
}
```

---

## 📋 공식 요약표

| 변환 | 공식 |
|------|------|
| LngLat → Mercator | Mapbox API |
| Mercator → World | (mercator - center) * scale * TILE_SIZE |
| World → LngLat | 역 Mercator + 역스케일 |
| 거리 | Haversine 공식 |
| 베어링 | atan2(sin(Δλ)·cos(φ2), cos(φ1)·sin(φ2) - sin(φ1)·cos(φ2)·cos(Δλ)) |
| 고도 | 타일 RGB / Raycast / API |
| 카메라 위치 | playerPos + sin(heading)·distance + height |

이러한 공식들을 정확히 구현하면 완벽한 좌표 동기화가 가능합니다.
