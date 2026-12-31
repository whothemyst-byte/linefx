# Performance budgets

The CI benchmark command is `npm run benchmark`. It checks the median of five
compiler runs and the mean of ten rendered frames after warm-up:

- Compile a 500-circle program, including semantic analysis, IR lowering,
  source-map creation, in under 500 ms.
- Execute a 500-circle frame against a no-op canvas context in under 33.33 ms
  (the processing budget for 30 frames per second).

The mock canvas isolates LineFX's interpreter and per-frame work from browser,
GPU, and display variability. These are regression ceilings, not claims about
browser rasterization performance. Cross-browser and real-canvas measurements
remain part of the later quality phase.
