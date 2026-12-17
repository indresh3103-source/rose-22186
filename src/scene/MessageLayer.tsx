import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { FEATURED } from '../data/phrases';
import { buildMessageTexture } from './textAtlas';
import type { SceneUniforms } from './RoseParticles';

type Props = {
  uniforms: SceneUniforms;
};

type Slot = {
  material: THREE.MeshBasicMaterial;
  texture: THREE.CanvasTexture;
  backdropMaterial: THREE.ShaderMaterial;
  /** horizontal offset as a fraction of the visible half-width */
  fx: number;
  /** vertical offset as a fraction of the visible half-height */
  fy: number;
  distance: number;
  start: number;
  duration: number;
};

/**
 * Six featured translations. They live inside the 3D scene, floating in front
 * of the lens while the camera is inside the bloom. Offsets are normalised
 * (-1..1) inside the space left over by the billboard, so messages stay in the
 * central safe area on every aspect ratio and never touch the corner UI.
 */
const SLOT_LAYOUT = [
  { fx: -0.86, fy: 0.58, d: 1.35 }, // Hindi — upper left
  { fx: 0.86, fy: 0.12, d: 1.6 }, // French — right
  { fx: -0.76, fy: -0.44, d: 1.85 }, // Spanish — lower left
  { fx: 0.8, fy: 0.52, d: 1.45 }, // German — upper right
  { fx: 0.24, fy: -0.52, d: 1.7 }, // Japanese — lower centre
  { fx: -0.42, fy: 0.02, d: 2.0 }, // Korean — mid left
];

/** Texture aspect: 1024 × 320 */
const MESSAGE_ASPECT = 0.3125;

const backdropVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const backdropFragment = /* glsl */ `
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * vec2(1.0, 1.25);
    float d = length(p);
    // soft-edged dark pool: opaque behind the glyphs, vanishing at the rim
    float a = 1.0 - smoothstep(0.16, 0.5, d);
    a = a * a * (3.0 - 2.0 * a);
    gl_FragColor = vec4(0.004, 0.003, 0.004, a * uOpacity);
  }
`;

export function MessageLayer({ uniforms }: Props) {
  const { camera, size } = useThree();
  const groups = useRef<(THREE.Group | null)[]>([]);
  const forward = useRef(new THREE.Vector3());
  const right = useRef(new THREE.Vector3());
  const up = useRef(new THREE.Vector3());
  const desired = useRef(new THREE.Vector3());

  const slots = useMemo<Slot[]>(() => {
    return FEATURED.map((item, i) => {
      const texture = buildMessageTexture(item.text, item.language);
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        color: new THREE.Color('#ffffff'),
        toneMapped: false,
      });
      const backdropMaterial = new THREE.ShaderMaterial({
        uniforms: { uOpacity: { value: 0 } },
        vertexShader: backdropVertex,
        fragmentShader: backdropFragment,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
      });
      const layout = SLOT_LAYOUT[i];
      return {
        material,
        texture,
        backdropMaterial,
        fx: layout.fx,
        fy: layout.fy,
        distance: layout.d,
        start: 36.2 + i * 1.48,
        duration: 3.5,
      };
    });
  }, []);

  useEffect(() => {
    return () => {
      slots.forEach((slot) => {
        slot.material.dispose();
        slot.texture.dispose();
        slot.backdropMaterial.dispose();
      });
    };
  }, [slots]);

  useFrame(() => {
    const t = uniforms.uCycle.value;
    const env = uniforms.uMessage.value;

    camera.getWorldDirection(forward.current);
    right.current.set(1, 0, 0).applyQuaternion(camera.quaternion);
    up.current.set(0, 1, 0).applyQuaternion(camera.quaternion);

    const tanHalf = Math.tan((((camera as THREE.PerspectiveCamera).fov || 44) * Math.PI) / 360);
    const aspect = size.width / Math.max(1, size.height);
    // Width of each phrase as a fraction of the full frame. Portrait screens
    // get a bolder billboard; landscape keeps breathing room around it.
    const widthFraction = aspect < 0.85 ? 0.66 : 0.46;
    const worldPerHalfWidth = 2 * tanHalf * aspect;

    slots.forEach((slot, i) => {
      const group = groups.current[i];
      if (!group) return;
      const x = (t - slot.start) / slot.duration;
      const wave = x > 0 && x < 1 ? Math.sin(Math.PI * x) : 0;
      const opacity = Math.pow(wave, 0.85) * env;
      group.visible = opacity > 0.004;
      if (!group.visible) return;

      const dist = slot.distance + Math.sin(t * 0.35 + i * 1.7) * 0.035;
      const s = dist * worldPerHalfWidth * widthFraction;
      // Slide inside whatever horizontal / vertical room the billboard leaves.
      const worldX = slot.fx * (1 - widthFraction) * 0.5 * worldPerHalfWidth * dist;
      const worldY = slot.fy * 0.5 * (1 - MESSAGE_ASPECT * aspect * widthFraction) * 2 * tanHalf * dist;
      desired.current
        .copy(camera.position)
        .addScaledVector(forward.current, dist)
        .addScaledVector(right.current, worldX)
        .addScaledVector(up.current, worldY);

      group.position.copy(desired.current);
      group.quaternion.copy(camera.quaternion);
      group.rotateZ(Math.sin(i * 2.2 + t * 0.16) * 0.024);

      const text = group.children[1];
      const plate = group.children[0];
      if (text) text.scale.set(s, s * MESSAGE_ASPECT, 1);
      if (plate) plate.scale.set(s * 2.6, s * MESSAGE_ASPECT * 2.8, 1);

      slot.material.opacity = opacity;
      slot.backdropMaterial.uniforms.uOpacity.value = opacity * 0.96;
    });
  });

  return (
    <group renderOrder={20}>
      {slots.map((slot, i) => (
        <group
          key={i}
          visible={false}
          ref={(el) => {
            groups.current[i] = el;
          }}
        >
          <mesh
            material={slot.backdropMaterial}
            renderOrder={18}
            frustumCulled={false}
            position={[0, 0, -0.04]}
          >
            <planeGeometry args={[1, 1]} />
          </mesh>
          <mesh material={slot.material} renderOrder={21} frustumCulled={false}>
            <planeGeometry args={[1, 1]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
