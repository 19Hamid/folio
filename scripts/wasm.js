import { copyFileSync } from 'node:fs';
copyFileSync(
  'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm',
  'public/model/runtime.wasm',
);
copyFileSync(
  'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs',
  'public/model/runtime.mjs',
);
