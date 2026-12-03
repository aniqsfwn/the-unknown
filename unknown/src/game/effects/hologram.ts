import * as THREE from "three";

export const hologramMaterial = (color: string, strength = 1) =>
  new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      color: { value: new THREE.Color(color) },
      opacity: { value: 1 },
      glitch: { value: 0 },
      strength: { value: strength },
    },
    vertexShader: `
      uniform float time; uniform float glitch;
      varying vec3 vNormal; varying vec3 vView; varying vec2 vUv; varying float vY;
      void main(){
        vUv = uv;
        vec3 p = position;
        p.x += glitch * 0.03 * sin(position.y * 40.0 + time * 60.0);
        vec4 world = modelMatrix * vec4(p, 1.0);
        vY = world.y;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - world.xyz);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float time; uniform vec3 color; uniform float opacity; uniform float glitch; uniform float strength;
      varying vec3 vNormal; varying vec3 vView; varying vec2 vUv; varying float vY;
      void main(){
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.2);
        float ribbons = 0.5 + 0.5 * sin(vUv.x * 64.0 + time * 1.4);
        float scan = 0.65 + 0.35 * sin(vY * 140.0 - time * 7.0);
        float band = smoothstep(0.0, 0.02, fract(vY * 1.6 - time * 0.35)) * 0.25 + 0.75;
        float flicker = 0.92 + 0.08 * sin(time * 31.0) + glitch * (fract(sin(time * 91.7) * 4375.5) - 0.5);
        float alpha = (fresnel * 0.95 + ribbons * 0.1 + 0.05) * scan * band * flicker * opacity * strength;
        gl_FragColor = vec4(color * (1.1 + fresnel * 1.6), alpha);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
