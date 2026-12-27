// Ridgefront 3D — Atmospheric Sky Dome Fragment Shader (GLSL)
uniform vec3 uTopColor;
uniform vec3 uHorizonColor;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
varying vec3 vWorldPos;

void main() {
  vec3 dir = normalize(vWorldPos);
  float h = clamp(dir.y * 0.92 + 0.08, 0.0, 1.0);
  vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.58));
  float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
  col += uSunColor * pow(sunAmt, 38.0) * 0.85;
  col += uSunColor * smoothstep(0.996, 0.999, sunAmt) * 1.4;
  gl_FragColor = vec4(col, 1.0);
}