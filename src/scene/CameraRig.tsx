import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CYCLE, cameraAt, timelineAt } from './timeline';
import type { InteractionState } from './interaction';
import type { SceneUniforms } from './RoseParticles';

type Props = {
  uniforms: SceneUniforms;
  interaction: React.MutableRefObject<InteractionState>;
  onPhase?: (info: { index: number; label: string; progress: number; final: boolean }) => void;
};

export function CameraRig({ uniforms, interaction, onPhase }: Props) {
  const { camera, size, viewport } = useThree();
  // Optional deep link for previewing a moment: ?t=40&freeze
  const debugRef = useRef<{ t: number; freeze: boolean } | null>(null);
  if (!debugRef.current) {
    const params = new URLSearchParams(window.location.search);
    const seed = Number(params.get('t'));
    debugRef.current = {
      t: Number.isFinite(seed) ? seed : 0,
      freeze: params.has('freeze'),
    };
  }
  const elapsed = useRef(debugRef.current.t);
  const smoothPos = useRef(new THREE.Vector3(0, 0.4, 10));
  const smoothTarget = useRef(new THREE.Vector3(0, -0.1, 0));
  const lastPhase = useRef(-1);
  const lastFinal = useRef(false);
  const phaseCb = useRef(onPhase);
  const tmpTarget = useRef(new THREE.Vector3());
  const desired = useRef(new THREE.Vector3());

  useEffect(() => {
    phaseCb.current = onPhase;
  }, [onPhase]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (!debugRef.current?.freeze) elapsed.current += delta;
    const t = elapsed.current % CYCLE;
    const values = timelineAt(t);
    const cam = cameraAt(t);
    const now = performance.now();
    const ui = interaction.current;

    if (!ui.dragging && now - ui.lastInteract > 4500) {
      const decay = Math.pow(0.32, delta);
      ui.yaw *= decay;
      ui.pitch *= decay;
    }
    ui.zoom += (ui.targetZoom - ui.zoom) * (1 - Math.exp(-7 * delta));

    const portrait = size.width / Math.max(1, size.height) < 0.85;
    const frame = portrait ? 1.2 : 1.0;
    const revealExtra = 1 + 0.05 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 47) / 12)));
    const radius =
      cam.r * frame * revealExtra * ui.zoom * (1 - 0.07 * ui.bloomPulse);
    const theta = cam.theta + ui.yaw;
    const phi = THREE.MathUtils.clamp(cam.phi + ui.pitch, -0.72, 0.92);
    const cosPhi = Math.cos(phi);

    tmpTarget.current.set(0, cam.ty, 0);
    desired.current.set(
      Math.sin(theta) * cosPhi * radius,
      cam.ty + Math.sin(phi) * radius,
      Math.cos(theta) * cosPhi * radius,
    );

    const follow = 1 - Math.exp(-7.5 * delta);
    smoothPos.current.lerp(desired.current, follow);
    smoothTarget.current.lerp(tmpTarget.current, follow);

    camera.position.copy(smoothPos.current);
    camera.lookAt(smoothTarget.current);

    const targetFov = cam.fov + (portrait ? 3 : 0);
    if (Math.abs((camera as THREE.PerspectiveCamera).fov - targetFov) > 0.01) {
      (camera as THREE.PerspectiveCamera).fov +=
        (targetFov - (camera as THREE.PerspectiveCamera).fov) * (1 - Math.exp(-5 * delta));
      (camera as THREE.PerspectiveCamera).updateProjectionMatrix();
    }

    const scatter = Math.min(1.1, values.scatter + ui.scatterPulse * 0.9);
    const bloom = Math.min(1.08, values.bloom + ui.bloomPulse * 0.16);

    uniforms.uTime.value = elapsed.current;
    uniforms.uFormation.value = values.formation;
    uniforms.uBloom.value = bloom;
    uniforms.uScatter.value = scatter;
    uniforms.uOpacity.value = values.opacity;
    uniforms.uMessage.value = values.messages;
    uniforms.uCycle.value = t;

    const fov = (camera as THREE.PerspectiveCamera).fov;
    uniforms.uSizeFactor.value =
      (size.height * viewport.dpr * 0.38) / (2 * Math.tan((fov * Math.PI) / 360));

    const final = values.final > 0.5;
    if (values.phase.index !== lastPhase.current || final !== lastFinal.current) {
      lastPhase.current = values.phase.index;
      lastFinal.current = final;
      phaseCb.current?.({
        index: values.phase.index,
        label: values.phase.label,
        progress: values.phase.progress,
        final,
      });
    }
  });

  return null;
}
