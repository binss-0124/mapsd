// src/utils/math.ts

import * as THREE from 'three';

/**
 * 선형 보간 (Lerp)
 */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

/**
 * 벡터 선형 보간
 */
export function lerpVector(a: THREE.Vector3, b: THREE.Vector3, t: number): THREE.Vector3 {
  return a.clone().lerp(b, Math.max(0, Math.min(1, t)));
}

/**
 * 사원수 구면 선형 보간
 */
export function slerpQuaternion(a: THREE.Quaternion, b: THREE.Quaternion, t: number): THREE.Quaternion {
  const result = a.clone();
  return result.slerp(b, Math.max(0, Math.min(1, t)));
}

/**
 * 지수 감쇠 보간 (smooth easing)
 * @param current 현재값
 * @param target 목표값
 * @param damping 감쇠 상수 (0~10, 클수록 빠름)
 * @param deltaTime 델타 시간
 */
export function exponentialSmoothing(
  current: number,
  target: number,
  damping: number,
  deltaTime: number
): number {
  const alpha = 1 - Math.exp(-damping * deltaTime);
  return lerp(current, target, alpha);
}

/**
 * 벡터 지수 감쇠 보간
 */
export function exponentialSmoothingVector(
  current: THREE.Vector3,
  target: THREE.Vector3,
  damping: number,
  deltaTime: number
): THREE.Vector3 {
  const alpha = 1 - Math.exp(-damping * deltaTime);
  return lerpVector(current, target, alpha);
}

/**
 * Easing: Ease-in-out cubic
 */
export function easeInOutCubic(t: number): number {
  t = Math.max(0, Math.min(1, t));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Easing: Ease-out cubic
 */
export function easeOutCubic(t: number): number {
  t = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - t, 3);
}

/**
 * 거리에 따른 감쇠 (1/r^2)
 */
export function attenuationByDistance(distance: number, maxDistance: number = 100): number {
  const t = Math.max(0, Math.min(1, distance / maxDistance));
  return 1 / (1 + t * t * 9); // 0~1 사이의 값
}

/**
 * 각도 보간 (최단 경로)
 */
export function slerpAngle(from: number, to: number, t: number): number {
  let diff = to - from;

  // -π ~ π 범위 정규화
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;

  return from + diff * t;
}

/**
 * 3D 점을 2D 평면에 투영
 */
export function projectPointOntoPlane(
  point: THREE.Vector3,
  planeNormal: THREE.Vector3,
  planPoint: THREE.Vector3
): THREE.Vector3 {
  const v = point.clone().sub(planPoint);
  const distance = v.dot(planeNormal);
  return point.clone().sub(planeNormal.clone().multiplyScalar(distance));
}

/**
 * 점이 삼각형 내부에 있는지 확인 (무게중심 좌표)
 */
export function isPointInTriangle(
  p: THREE.Vector3,
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3
): boolean {
  const ba = b.clone().sub(a);
  const ca = c.clone().sub(a);
  const pa = p.clone().sub(a);

  const baDot = ba.dot(ba);
  const caDot = ca.dot(ca);
  const baCa = ba.dot(ca);
  const baPa = ba.dot(pa);
  const caPa = ca.dot(pa);

  const denom = baDot * caDot - baCa * baCa;
  const v = (caDot * baPa - baCa * caPa) / denom;
  const w = (baDot * caPa - baCa * baPa) / denom;
  const u = 1 - v - w;

  return u >= 0 && v >= 0 && w >= 0;
}

/**
 * 광선과 평면의 교점
 */
export function rayPlaneIntersection(
  rayOrigin: THREE.Vector3,
  rayDirection: THREE.Vector3,
  planeNormal: THREE.Vector3,
  planPoint: THREE.Vector3
): THREE.Vector3 | null {
  const denom = rayDirection.dot(planeNormal);
  if (Math.abs(denom) < 1e-6) return null;

  const t = planPoint.clone().sub(rayOrigin).dot(planeNormal) / denom;
  if (t < 0) return null;

  return rayOrigin.clone().add(rayDirection.clone().multiplyScalar(t));
}

/**
 * 2개 선분의 최단 거리
 */
export function distanceBetweenSegments(
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  p3: THREE.Vector3,
  p4: THREE.Vector3
): number {
  const d1 = p2.clone().sub(p1);
  const d2 = p4.clone().sub(p3);
  const d3 = p3.clone().sub(p1);

  const a = d1.dot(d1);
  const b = d1.dot(d2);
  const c = d2.dot(d2);
  const d = d1.dot(d3);
  const e = d2.dot(d3);

  const denom = a * c - b * b;

  let s = 0, t = 0;

  if (Math.abs(denom) > 1e-6) {
    s = Math.max(0, Math.min(1, (b * e - c * d) / denom));
    t = Math.max(0, Math.min(1, (a * e - b * d) / denom));
  }

  const closest1 = p1.clone().add(d1.clone().multiplyScalar(s));
  const closest2 = p3.clone().add(d2.clone().multiplyScalar(t));

  return closest1.distanceTo(closest2);
}

/**
 * 쿼터니언으로부터 각도축 추출
 */
export function quaternionToAxisAngle(q: THREE.Quaternion): {axis: THREE.Vector3, angle: number} {
  const angle = 2 * Math.acos(Math.max(-1, Math.min(1, q.w)));
  const s = Math.sqrt(1 - q.w * q.w);

  const axis = new THREE.Vector3(q.x, q.y, q.z);
  if (s > 1e-6) {
    axis.divideScalar(s);
  }

  return { axis, angle };
}

/**
 * 벡터 배열의 평균 구하기
 */
export function averageVectors(vectors: THREE.Vector3[]): THREE.Vector3 {
  const sum = new THREE.Vector3();
  vectors.forEach(v => sum.add(v));
  return sum.divideScalar(vectors.length);
}

/**
 * 벡터 배열의 범위 (AABB)
 */
export function getBoundingBox(vectors: THREE.Vector3[]): {
  min: THREE.Vector3;
  max: THREE.Vector3;
  center: THREE.Vector3;
  size: THREE.Vector3;
} {
  const min = new THREE.Vector3(Infinity, Infinity, Infinity);
  const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);

  vectors.forEach(v => {
    min.min(v);
    max.max(v);
  });

  const center = min.clone().add(max).divideScalar(2);
  const size = max.clone().sub(min);

  return { min, max, center, size };
}

/**
 * 라디안을 도로 변환
 */
export function radiansToDegrees(radians: number): number {
  return radians * 180 / Math.PI;
}

/**
 * 도를 라디안으로 변환
 */
export function degreesToRadians(degrees: number): number {
  return degrees * Math.PI / 180;
}
