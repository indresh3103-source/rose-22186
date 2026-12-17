import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { SceneUniforms } from './RoseParticles';

const vertex = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSizeFactor;
  attribute float aSeed;
  attribute float aSize;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.11 + aSeed * 27.0) * 0.55;
    p.y += cos(uTime * 0.08 + aSeed * 31.0) * 0.4;
    p.z += cos(uTime * 0.09 + aSeed * 19.0) * 0.55;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(aSize * uSizeFactor / max(0.4, -mv.z), 0.5, 12.0);
    vColor = aColor;
    vAlpha = uOpacity * (0.35 + 0.65 * fract(aSeed * 7.13));
  }
`;

const fragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    float a = smoothstep(0.5, 0.0, d);
    a = pow(a, 2.0);
    gl_FragColor = vec4(vColor, a * vAlpha * 0.22);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function Dust({ uniforms }: { uniforms: SceneUniforms }) {
  const geometry = useMemo(() => {
    const count = 620;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    const size = new Float32Array(count);
    const palette = [
      new THREE.Color('#ffb3c8'),
      new THREE.Color('#ff7ba2'),
      new THREE.Color('#ffd9e3'),
      new THREE.Color('#6fe0b5'),
      new THREE.Color('#3fae88'),
    ];
    for (let i = 0; i < count; i++) {
      const r = 2.5 + Math.random() * 7.5;
      const th = Math.random() * Math.PI * 2;
      const y = (Math.random() * 2 - 1) * 4.6 + 0.2;
      pos[i * 3] = Math.cos(th) * r;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = Math.sin(th) * r;
      const c = palette[Math.floor(Math.random() * palette.length)];
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
      seed[i] = Math.random();
      size[i] = 0.018 + Math.random() * 0.06;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 14);
    return g;
  }, []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        toneMapped: true,
      }),
    [uniforms],
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}
