// Ridgefront 3D — Animated River Water Fragment Shader (GLSL)
uniform float uTime;
uniform vec3 uDeepColor;
uniform vec3 uShallowColor;
varying vec2 vUv;

void main() {
  float w1 = sin(vUv.x * 26.0 + uTime * 2.1) * cos(vUv.y * 42.0 - uTime * 1.4);
  float w2 = sin((vUv.x + vUv.y) * 34.0 - uTime * 2.8);
  float ripple = (w1 + w2) * 0.25 + 0.5;
  vec3 col = mix(uDeepColor, uShallowColor, ripple * 0.65);
  float glint = smoothstep(0.84, 0.99, ripple) * 0.35;
  gl_FragColor = vec4(col + vec3(glint), 0.86);
}