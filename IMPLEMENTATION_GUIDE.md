# 📖 구현 종합 가이드 & FAQ

## 🚀 설치부터 실행까지 5분 안내

### Step 1: 프로젝트 설정 (1분)
```bash
# 1. 저장소 클론
git clone <repo-url>
cd mapbox-3d-game

# 2. 의존성 설치
npm install

# 3. .env 파일 생성
cp .env.example .env
```

### Step 2: Mapbox Token 설정 (2분)
```bash
# .env 파일을 열고 다음을 추가
REACT_APP_MAPBOX_TOKEN=pk.eyJ1IjoieW91ciIsImEiOiJjbX...
```

[Mapbox Token 받기](https://www.mapbox.com/account/tokens)

### Step 3: 실행 (1분)
```bash
npm run dev

# 브라우저에서 http://localhost:3000 열기
```

### Step 4: 테스트 (1분)
- 우측 패널에서 FPS 확인
- 캐릭터가 경로를 따라 이동하는지 확인
- 카메라가 부드럽게 추적하는지 확인

---

## ❓ 자주 묻는 질문

### Q1: "Three.js 모델을 어떻게 로드하나요?"
**A**: glTF 형식을 사용합니다:

```typescript
// 1. 모델을 `public/models/` 폴더에 배치
// 2. GameManager에서 경로 지정
<GameManager
  characterModelPath="./models/character.gltf"
/>

// 3. 또는 PlayerSystem에서 직접
playerSystem.initialize('models/my-character.gltf');
```

**추천 소스**:
- [Sketchfab](https://sketchfab.com) - 무료 3D 모델
- [TurboSquid](https://www.turbosquid.com) - 프로페셔널 모델
- [Mixamo](https://www.mixamo.com) - 무료 애니메이션 캐릭터

### Q2: "실제 GPS를 어떻게 연결하나요?"
**A**: Geolocation API 사용:

```typescript
// src/ui/GameManager.tsx에 추가
useEffect(() => {
  navigator.geolocation.watchPosition(
    (position) => {
      const {latitude, longitude, accuracy} = position.coords;
      
      // GPS 필터링 (정확도 체크)
      if (accuracy < 20) {
        mockGpsRef.current = [longitude, latitude];
      }
    },
    (error) => console.error('GPS 오류:', error)
  );
}, []);
```

**주의**: HTTPS 또는 localhost에서만 작동합니다.

### Q3: "왜 좌표가 이상한가요?"
**A**: Mapbox Token이 없을 수 있습니다:

```typescript
// .env 파일 확인
REACT_APP_MAPBOX_TOKEN=pk.eyJ1Ijo... # 반드시 설정

// 또는 코드에서 확인
const token = import.meta.env.VITE_MAPBOX_TOKEN;
console.log('Token:', token ? '✅ 설정됨' : '❌ 미설정');
```

### Q4: "모바일에서 성능이 안 좋아요"
**A**: 모바일 최적화 활성화:

```typescript
// config.ts
export const DEBUG_CONFIG = {
  enabled: false // 프로덕션에서 비활성화
};

// 모바일 자동 감지
if (isMobileDevice()) {
  const config = getMobileOptimizedConfig();
  // 자동으로 그림자 비활성화, 텍스처 압축 등
}
```

### Q5: "경로가 표시되지 않아요"
**A**: Mapbox Directions API 활성화 확인:

```typescript
// RouteSystem.ts에서 URL 확인
const url = `https://api.mapbox.com/directions/v5/mapbox/driving/...`;

// 또는 console에서 확인
console.log('경로 로드:', route);
```

---

## 🔧 자주 변경하는 설정

### 카메라 거리 조정
```typescript
// src/utils/config.ts
export const DEFAULT_CAMERA_CONFIG = {
  distance: 4.0,  // 👈 조정
  height: 2.0,    // 👈 조정
  lookAheadDistance: 8.0 // 👈 조정
};
```

### 캐릭터 이동 속도
```typescript
export const CHARACTER_CONFIG = {
  walkSpeed: 1.4,  // m/s 👈 조정
  runSpeed: 2.5,   // m/s 👈 조정
};
```

### 지도 초기 위치
```typescript
// src/ui/GameManager.tsx
<GameManager
  startPosition={[127.1086, 37.4050]} // 👈 조정
  endPosition={[127.1100, 37.4040]}   // 👈 조정
/>
```

### 경로 선 스타일
```typescript
// src/utils/config.ts
export const ROUTE_CONFIG = {
  tubeRadius: 0.5,      // 두께 👈 조정
  lineColor: 0x00ff00,  // 색상 👈 조정 (16진수)
  lineOpacity: 0.6      // 투명도 👈 조정
};
```

---

## 🎯 커스터마이징 예제

### 예제 1: 캐릭터 색상 변경
```typescript
// src/systems/player/PlayerSystem.ts의 initialize()에 추가
const characterModel = await playerSystem.initialize(gltfPath);

// 캐릭터 색상 변경
characterModel.scene.traverse(obj => {
  if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
    obj.material.color.set(0xff0000); // 빨간색
  }
});
```

### 예제 2: 경로 색상을 속도에 따라 변경
```typescript
// 빠른 속도 = 초록색, 느린 속도 = 빨간색
const speedRatio = currentSpeed / maxSpeed;
const color = new THREE.Color().setHSL(speedRatio * 0.3, 1, 0.5);
routeMesh.material.color = color;
```

### 예제 3: 여러 캐릭터 추가
```typescript
const players = [];

for (let i = 0; i < 5; i++) {
  const playerSystem = new PlayerSystem(coordinator);
  await playerSystem.initialize('models/character.gltf');
  const mesh = playerSystem.getMesh();
  scene.add(mesh);
  players.push(playerSystem);
}

// 각자 다른 GPS 위치로 업데이트
players.forEach((player, i) => {
  const offsetLng = startPos[0] + i * 0.001;
  player.update([offsetLng, startPos[1]], deltaTime);
});
```

---

## 📊 성능 튜닝 체크리스트

### 렌더링 성능 (FPS)
- [ ] Frustum culling 활성화
- [ ] 불필요한 그림자 비활성화
- [ ] Texture atlas 사용
- [ ] LOD (Level of Detail) 적용

### 메모리 사용량
- [ ] 텍스처 해상도 확인
- [ ] 미사용 모델 언로드
- [ ] Object pooling 적용
- [ ] Geometry 재사용

### 물리 성능
- [ ] 물리 tick 빈도 조절
- [ ] 충돌 거리 제한
- [ ] 정적 바디는 제거

### 네트워크
- [ ] API 응답 시간 확인
- [ ] 모델 캐싱 활성화
- [ ] gzip 압축 사용

---

## 🐛 디버깅 팁

### 콘솔 로그 확인
```typescript
// 브라우저 개발자 도구 (F12) → Console 탭
// 다음 메시지 확인:
// ✅ MapboxManager 초기화 완료
// ✅ Three.js 초기화 완료
// ✅ 경로 로드: 1234m
```

### 성능 분석
```typescript
// Chrome DevTools → Performance 탭
// 1. 녹음 시작
// 2. 게임 플레이
// 3. 녹음 중지
// Frame rate, CPU 사용률 확인
```

### 좌표 확인
```typescript
// GameManager에서
console.log('플레이어 위치 (LngLat):', playerSystemRef.current?.getLngLat());
console.log('플레이어 위치 (World):', playerSystemRef.current?.getWorldPosition());
```

---

## 🔗 유용한 리소스

### Three.js
- [공식 문서](https://threejs.org/docs/)
- [예제 모음](https://threejs.org/examples/)
- [Three.js Editor](https://threejs.org/editor/)

### Mapbox
- [공식 문서](https://docs.mapbox.com/mapbox-gl-js/)
- [Directions API](https://docs.mapbox.com/api/navigation/directions/)
- [스타일 가이드](https://docs.mapbox.com/mapbox-gl-js/style-spec/)

### glTF/3D 모델
- [Sketchfab](https://sketchfab.com)
- [Mixamo](https://www.mixamo.com) - 애니메이션 캐릭터
- [Poly Haven](https://polyhaven.com) - 무료 3D 에셋

### 개발 도구
- [VS Code](https://code.visualstudio.com/)
- [Chrome DevTools](https://developer.chrome.com/docs/devtools/)
- [Blender](https://www.blender.org/) - 3D 모델 편집

---

## 📞 문제 해결

### 문제: "Mapbox 지도가 표시되지 않음"
```bash
# 1. Token 확인
echo $REACT_APP_MAPBOX_TOKEN

# 2. 브라우저 콘솔에서 에러 확인
# F12 → Console 탭

# 3. 토큰 재설정
# .env 파일 수정 후 npm run dev 다시 실행
```

### 문제: "모델 로드 실패"
```typescript
// 1. 파일 경로 확인
// public/models/character.gltf 존재 여부 확인

// 2. 브라우저 콘솔에서 에러 메시지 확인
// Network 탭에서 404 오류 확인

// 3. 상대 경로 수정
characterModelPath="./models/character.gltf" // ✅
characterModelPath="/models/character.gltf"  // 도 가능
```

### 문제: "FPS가 낮음"
```typescript
// 1. 성능 모니터링 활성화
export const DEBUG_CONFIG = {
  logPerformanceMetrics: true
};

// 2. 렌더링 최적화
// Frustum culling 활성화
// 그림자 비활성화
// 텍스처 압축

// 3. 모바일 최적화 적용
if (isMobileDevice()) {
  const config = getMobileOptimizedConfig();
}
```

---

## 🚀 배포

### Vercel (추천)
```bash
# 1. Vercel 가입
# https://vercel.com/signup

# 2. GitHub와 연결
# Settings → Integrations

# 3. 환경 변수 설정
# Project Settings → Environment Variables
# REACT_APP_MAPBOX_TOKEN=...

# 4. 배포
# git push → 자동 배포
```

### Netlify
```bash
# netlify.toml 생성
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

### Self-hosted (Docker)
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY . .
RUN npm install && npm run build
EXPOSE 3000
CMD ["npm", "run", "preview"]
```

---

## 💡 팁과 트릭

### 1. Mapbox 스타일 실시간 변경
```typescript
const styles = [
  'mapbox://styles/mapbox/streets-v12',
  'mapbox://styles/mapbox/satellite-v9',
  'mapbox://styles/mapbox/dark-v11'
];

const cycleStyle = () => {
  currentStyle = styles[(styles.indexOf(currentStyle) + 1) % styles.length];
  mapboxManager.setStyle(currentStyle);
};
```

### 2. 경로 분석
```typescript
const route = await routeSystem.loadRoute(start, end);
console.log(`거리: ${route.distance}m`);
console.log(`시간: ${route.duration}초`);
console.log(`평균 속도: ${(route.distance / route.duration).toFixed(1)}m/s`);
```

### 3. 캐릭터 통계
```typescript
const state = playerSystem.getState();
const speedKmh = state.velocity * 3.6;
console.log(`속도: ${speedKmh.toFixed(1)}km/h`);
console.log(`상태: ${state.animationState}`);
```

---

**문제가 있으면 README.md의 "GitHub Discussions"에서 질문하세요!**

Happy Coding! 🎮
