<script setup>
// Deterministic pen strokes keep the ridgelines stable across edits.
let state = 173
function rand() {
  state = (state * 16807) % 2147483647
  return state / 2147483647
}
const layers = [
  [94, 80, 65, 80, 85, 78, 55, 63, 76, 84, 67, 62, 84, 76, 70, 63, 56],
  [70, 62, 70, 96, 110, 97, 83, 92, 106, 115, 99, 88, 75, 59, 71, 79, 70],
  [83, 88, 90, 104, 112, 123, 117, 111, 117, 133, 123, 106, 98, 94, 82, 76, 72],
  [
    109, 115, 125, 123, 134, 146, 151, 144, 132, 139, 141, 131, 124, 112, 98,
    91, 89,
  ],
  [
    122, 129, 134, 144, 153, 156, 166, 158, 160, 171, 157, 144, 147, 137, 124,
    115, 105,
  ],
  [
    147, 158, 167, 175, 179, 188, 188, 196, 197, 188, 183, 175, 162, 156, 152,
    132, 118,
  ],
]
function ridge(points, i) {
  const path = []
  for (let x = 0; x < 800; x++) {
    const k = Math.floor(x / 50),
      f = x / 50 - k
    const y =
      points[k] * (1 - f) +
      points[k + 1] * f +
      Math.sin(x / 12 + i) * 2 +
      Math.sin(x / 5) * 0.7 +
      rand() * 2
    path.push(x + ',' + y.toFixed(1))
    if (i > 1 && rand() < 0.35) {
      const h = rand() ** 3 * (i - 1) ** 2 * (0.5 + Math.abs(x - 400) / 260) + 3
      path.push(
        x - h * 0.17 + ',' + y,
        x + ',' + (y - h),
        x + h * 0.17 + ',' + y,
      )
    }
  }
  return 'M0 200 L' + path.join(' ') + ' L800 200Z'
}
const paths = layers.map(ridge)
</script>
<template>
  <svg viewBox="0 0 800 190" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="sky" x2="0" y2="1">
        <stop stop-color="#d4e1d6" />
        <stop offset=".58" stop-color="#fff0ce" />
      </linearGradient>
      <filter id="grain">
        <feTurbulence
          type="fractalNoise"
          baseFrequency=".52"
          numOctaves="3"
          stitchTiles="stitch"
        />
      </filter>
    </defs>
    <path d="M0 0H800V190H0Z" fill="url(#sky)" />
    <circle cx="516" cy="55" r="30" fill="#fffbdf" />
    <path
      v-for="(path, i) in paths"
      :key="i"
      :d="path"
      :fill="
        ['#c2ccae', '#a4b79c', '#7d9f8a', '#507e70', '#326456', '#183f39'][i]
      "
    />
    <g fill="none" stroke="#344f47" stroke-width="1.5" stroke-linecap="round">
      <path
        d="M205 42q6 -1 10 4q3 -6 10 -7M241 30q4 0 7 3q2 -4 7 -5M239 55q4 0 6 3q2 -4 6 -4"
      />
    </g>
    <rect
      width="100%"
      height="100%"
      filter="url(#grain)"
      opacity=".24"
      style="mix-blend-mode: multiply"
    />
  </svg>
</template>
