import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import gsap from 'gsap';
import { buildRose } from './roseGeometry';
import { buildPhraseAtlas } from './textAtlas';
import { createSceneUniforms, RoseParticles } from './RoseParticles';
import { CameraRig } from './CameraRig';
import { MessageLayer } from './MessageLayer';
import { Dust } from './Dust';
import { createInteraction } from './interaction';

type PhasePayload = { index: number; label: string; progress: number; final: boolean };

type Props = {
  onPhase?: (info: PhasePayload) => void;
};

function Scene({ uniforms, interaction, onPhase }: {
  uniforms: ReturnType<typeof createSceneUniforms>;
  interaction: React.MutableRefObject<ReturnType<typeof createInteraction>>;
  onPhase?: (info: PhasePayload) => void;
}) {
  const build = useMemo(() => buildRose(), []);
  const atlas = useMemo(() => buildPhraseAtlas(), []);

  useEffect(() => {
    return () => {
      atlas.dispose();
      build.geometry.dispose();
      build.glowGeometry.dispose();
    };
  }, [atlas, build]);

  return (
    <>
      <color attach="background" args={['#030303']} />
      <CameraRig uniforms={uniforms} interaction={interaction} onPhase={onPhase} />
      <RoseParticles build={build} uniforms={uniforms} atlas={atlas} />
      <MessageLayer uniforms={uniforms} />
      <Dust uniforms={uniforms} />
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <Bloom
          intensity={0.95}
          luminanceThreshold={0.34}
          luminanceSmoothing={0.42}
          mipmapBlur
          radius={0.62}
        />
        <Vignette offset={0.24} darkness={0.78} eskil={false} />
      </EffectComposer>
    </>
  );
}

export function RoseExperience({ onPhase }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const interaction = useRef(createInteraction());
  const uniforms = useMemo(() => createSceneUniforms(), []);
  const tapTimer = useRef<number | null>(null);
  const lastTap = useRef(0);
  const pinching = useRef(false);
  const pinchDist = useRef(0);

  const scatter = () => {
    const ui = interaction.current;
    gsap.killTweensOf(ui, 'scatterPulse');
    ui.scatterPulse = 1;
    gsap.to(ui, {
      scatterPulse: 0,
      duration: 3.4,
      ease: 'power2.out',
      overwrite: true,
    });
  };

  const bloom = () => {
    const ui = interaction.current;
    gsap.killTweensOf(ui, 'bloomPulse');
    ui.bloomPulse = 1;
    gsap.to(ui, {
      bloomPulse: 0,
      duration: 2.4,
      ease: 'power2.out',
      overwrite: true,
    });
    if (ui.scatterPulse > 0.01) {
      gsap.killTweensOf(ui, 'scatterPulse');
      gsap.to(ui, {
        scatterPulse: 0,
        duration: 0.4,
        ease: 'power2.out',
        overwrite: true,
      });
    }
  };

  // Pause the render loop while the hero is scrolled out of view.
  const [active, setActive] = useState(true);
  useEffect(() => {
    const el = container.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setActive(entry ? entry.isIntersecting : true);
      },
      { threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const el = container.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const ui = interaction.current;
      ui.targetZoom = THREE.MathUtils.clamp(
        ui.targetZoom * Math.exp(e.deltaY * 0.00115),
        0.55,
        1.9,
      );
      ui.lastInteract = performance.now();
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pinching.current = true;
        interaction.current.dragging = false;
        const a = e.touches[0];
        const b = e.touches[1];
        pinchDist.current = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const a = e.touches[0];
        const b = e.touches[1];
        const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        if (pinchDist.current > 0) {
          const ratio = dist / pinchDist.current;
          const ui = interaction.current;
          ui.targetZoom = THREE.MathUtils.clamp(ui.targetZoom / ratio, 0.55, 1.9);
          ui.lastInteract = performance.now();
        }
        pinchDist.current = dist;
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinching.current = false;
        pinchDist.current = 0;
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      if (tapTimer.current) window.clearTimeout(tapTimer.current);
    };
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pinching.current) return;
    const ui = interaction.current;
    if (ui.pointerId !== null) return;
    ui.pointerId = e.pointerId;
    ui.dragging = true;
    ui.lastX = e.clientX;
    ui.lastY = e.clientY;
    ui.downX = e.clientX;
    ui.downY = e.clientY;
    ui.downTime = performance.now();
    ui.moved = 0;
    ui.lastInteract = performance.now();
    if (e.pointerType === 'mouse') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ui = interaction.current;
    if (!ui.dragging || ui.pointerId !== e.pointerId || pinching.current) return;
    const dx = e.clientX - ui.lastX;
    const dy = e.clientY - ui.lastY;
    ui.lastX = e.clientX;
    ui.lastY = e.clientY;
    ui.moved += Math.abs(dx) + Math.abs(dy);
    if (e.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx) * 1.6) {
      return;
    }
    ui.yaw -= dx * 0.0048;
    ui.pitch = THREE.MathUtils.clamp(ui.pitch + dy * 0.0032, -0.55, 0.75);
    ui.lastInteract = performance.now();
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    const ui = interaction.current;
    if (ui.pointerId !== e.pointerId) return;
    const wasTap = !cancelled && ui.moved < 12 && performance.now() - ui.downTime < 520;
    ui.dragging = false;
    ui.pointerId = null;
    ui.lastInteract = performance.now();
    if (!wasTap) return;

    const now = performance.now();
    if (now - lastTap.current < 340) {
      lastTap.current = 0;
      if (tapTimer.current) {
        window.clearTimeout(tapTimer.current);
        tapTimer.current = null;
      }
      bloom();
    } else {
      lastTap.current = now;
      if (tapTimer.current) window.clearTimeout(tapTimer.current);
      tapTimer.current = window.setTimeout(() => {
        scatter();
        tapTimer.current = null;
      }, 300);
    }
  };

  return (
    <div
      ref={container}
      className="scene-shell"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => endDrag(e)}
      onPointerCancel={(e) => endDrag(e, true)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Canvas
        frameloop={active ? 'always' : 'never'}
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.4, 10], fov: 35, near: 0.02, far: 90 }}
        gl={{
          antialias: false,
          alpha: false,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.14,
        }}
        onCreated={({ gl }) => {
          gl.setClearColor('#030303', 1);
        }}
      >
        <Scene uniforms={uniforms} interaction={interaction} onPhase={onPhase} />
      </Canvas>
    </div>
  );
}
