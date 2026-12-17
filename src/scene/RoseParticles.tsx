import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { RoseBuild } from './roseGeometry';
import { ATLAS_COLS, ATLAS_ROWS } from './textAtlas';

export type SceneUniforms = {
  uTime: { value: number };
  uFormation: { value: number };
  uBloom: { value: number };
  uScatter: { value: number };
  uOpacity: { value: number };
  uSizeFactor: { value: number };
  uMessage: { value: number };
  uCycle: { value: number };
};

export function createSceneUniforms(): SceneUniforms {
  return {
    uTime: { value: 0 },
    uFormation: { value: 0 },
    uBloom: { value: 0.04 },
    uScatter: { value: 0 },
    uOpacity: { value: 0 },
    uSizeFactor: { value: 500 },
    uMessage: { value: 0 },
    uCycle: { value: 0 },
  };
}

const textVertex = /* glsl */ `
  uniform float uTime;
  uniform float uFormation;
  uniform float uBloom;
  uniform float uScatter;
  uniform float uOpacity;

  attribute vec3 aPosO;
  attribute vec3 aPosC;
  attribute vec3 aNrmO;
  attribute vec3 aNrmC;
  attribute vec3 aTanO;
  attribute vec3 aTanC;
  attribute vec3 aColor;
  attribute float aPhrase;
  attribute float aSeed;
  attribute float aScale;
  attribute vec3 aScatter;
  attribute float aDelay;

  varying vec2 vUv;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vAlpha;
  varying float vSeed;

  const float COLS = ${ATLAS_COLS.toFixed(1)};
  const float ROWS = ${ATLAS_ROWS.toFixed(1)};

  void main() {
    float form = clamp((uFormation - aDelay * 0.38) / 0.62, 0.0, 1.0);
    form = form * form * (3.0 - 2.0 * form);

    vec3 target = mix(aPosC, aPosO, uBloom);
    vec3 n = normalize(mix(aNrmC, aNrmO, uBloom));
    vec3 t = normalize(mix(aTanC, aTanO, uBloom));

    // formation: a slow vortex pulling the cloud into the rose
    float sw = (1.0 - form) * (1.8 + aSeed * 3.4);
    float cs = cos(sw);
    float ss = sin(sw);
    vec3 scat = vec3(
      aScatter.x * cs - aScatter.z * ss,
      aScatter.y,
      aScatter.x * ss + aScatter.z * cs
    );
    vec3 pos = mix(scat, target, form);

    // dispersion
    float sc = uScatter * (0.35 + aSeed * 1.7);
    vec3 dir = normalize(vec3(
      sin(aSeed * 31.0 + 1.3),
      cos(aSeed * 17.0 + 2.1) * 0.85,
      cos(aSeed * 23.0 + 4.2)
    ));
    pos += dir * sc * (1.5 + aSeed * 4.8);
    pos.x += sin(uTime * 0.7 + aSeed * 19.0) * sc * 0.45;
    pos.y += cos(uTime * 0.55 + aSeed * 23.0) * sc * 0.45;

    // breathing
    pos += n * sin(uTime * 1.05 + aSeed * 30.0 + target.y * 1.4) * 0.0045 * (1.0 - sc);

    // lay the text along the surface, with a little hand-set rotation
    float ra = (aSeed - 0.5) * 0.26;
    float cr = cos(ra);
    float sr = sin(ra);
    vec3 t2 = normalize(t * cr + cross(n, t) * sr);
    vec3 b2 = normalize(cross(n, t2));

    float w = aScale;
    vec3 world = pos + t2 * (position.x * w) + b2 * (position.y * w * 0.25);

    vec4 mv = modelViewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mv;

    float col = mod(aPhrase, COLS);
    float row = floor(aPhrase / COLS);
    vUv = (vec2(col, row) + vec2(uv.x, 1.0 - uv.y)) / vec2(COLS, ROWS);

    vColor = aColor;
    vNormal = normalize(mat3(modelMatrix) * n);
    vWorldPos = (modelMatrix * vec4(world, 1.0)).xyz;
    vAlpha = uOpacity * smoothstep(0.0, 0.24, form) * (1.0 - uScatter * 0.12);
    vSeed = aSeed;
  }
`;

const textFragment = /* glsl */ `
  uniform sampler2D uAtlas;

  varying vec2 vUv;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vAlpha;
  varying float vSeed;

  void main() {
    float a = texture2D(uAtlas, vUv).a;
    if (a < 0.025) discard;

    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n;
    vec3 viewDir = normalize(cameraPosition - vWorldPos);

    float key = max(dot(n, normalize(vec3(-0.45, 0.82, 0.55))), 0.0);
    float rim = pow(1.0 - clamp(abs(dot(n, viewDir)), 0.0, 1.0), 2.1);
    float fill = 0.56 + 0.66 * key;

    vec3 col = vColor * fill;
    col += vec3(1.0, 0.70, 0.79) * rim * 0.38;
    col *= 0.90 + 0.20 * vSeed;
    col += vColor * 0.18;

    float alpha = a * vAlpha;
    gl_FragColor = vec4(col, alpha);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const glowVertex = /* glsl */ `
  uniform float uTime;
  uniform float uFormation;
  uniform float uBloom;
  uniform float uScatter;
  uniform float uOpacity;
  uniform float uSizeFactor;

  attribute vec3 aPosC;
  attribute vec3 aScatter;
  attribute vec3 aColor;
  attribute float aSeed;
  attribute float aScale;
  attribute float aDelay;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float form = clamp((uFormation - aDelay * 0.38) / 0.62, 0.0, 1.0);
    form = form * form * (3.0 - 2.0 * form);

    vec3 target = mix(aPosC, position, uBloom);
    float sw = (1.0 - form) * (1.8 + aSeed * 3.4);
    float cs = cos(sw);
    float ss = sin(sw);
    vec3 scat = vec3(
      aScatter.x * cs - aScatter.z * ss,
      aScatter.y,
      aScatter.x * ss + aScatter.z * cs
    );
    vec3 pos = mix(scat, target, form);

    float sc = uScatter * (0.35 + aSeed * 1.7);
    vec3 dir = normalize(vec3(
      sin(aSeed * 31.0 + 1.3),
      cos(aSeed * 17.0 + 2.1) * 0.85,
      cos(aSeed * 23.0 + 4.2)
    ));
    pos += dir * sc * (1.5 + aSeed * 4.8);

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(aScale * uSizeFactor / max(0.35, -mv.z), 1.0, 46.0);

    vColor = aColor;
    vAlpha = uOpacity * smoothstep(0.0, 0.28, form) * (1.0 - uScatter * 0.18);
  }
`;

const glowFragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    float a = smoothstep(0.5, 0.0, d);
    a = pow(a, 2.4);
    gl_FragColor = vec4(vColor * 1.15, a * vAlpha * 0.20);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

type Props = {
  build: RoseBuild;
  uniforms: SceneUniforms;
  atlas: THREE.Texture;
};

export function RoseParticles({ build, uniforms, atlas }: Props) {
  const textMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          ...uniforms,
          uAtlas: { value: atlas },
        },
        vertexShader: textVertex,
        fragmentShader: textFragment,
        transparent: true,
        depthWrite: true,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: true,
      }),
    [uniforms, atlas],
  );

  const glowMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: glowVertex,
        fragmentShader: glowFragment,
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
      textMaterial.dispose();
      glowMaterial.dispose();
    };
  }, [textMaterial, glowMaterial]);

  const textRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Points>(null);

  useFrame(() => {
    if (textRef.current) textRef.current.visible = uniforms.uOpacity.value > 0.002;
    if (glowRef.current) glowRef.current.visible = uniforms.uOpacity.value > 0.002;
  });

  return (
    <group>
      <mesh ref={textRef} geometry={build.geometry} material={textMaterial} frustumCulled={false} />
      <points ref={glowRef} geometry={build.glowGeometry} material={glowMaterial} frustumCulled={false} />
    </group>
  );
}
