# Slopsmith Capability Visualizer

Capability Visualizer is a Slopsmith plugin for inspecting and temporarily adjusting runtime capability pipelines.

It renders pipelines, participants, ordering conflicts, recent command decisions, missing providers, compatibility shims, and user overrides from the public `window.slopsmith.capabilities.snapshotDiagnostics()` API. Non-core participants can be enabled or disabled for the current browser runtime through the public pipeline command API.

## Development

Install this repository next to `slopsmith` and expose it through the normal Slopsmith plugin loading path.

```bash
cd /Users/barlind/Code/barlind/ss/slopsmith
node --check ../slopsmith-plugin-capability-visualizer/screen.js
```

The plugin intentionally owns only visualization and runtime controls. Capability registration, dispatch, persistence, and diagnostics snapshots stay in Slopsmith core.