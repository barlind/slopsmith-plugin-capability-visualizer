# Slopsmith Capability Visualizer

Capability Visualizer is a Slopsmith plugin for inspecting runtime capability pipelines.

It renders active pipelines, participants, ordering conflicts, recent command decisions, missing providers, compatibility shims, and user overrides from the public `window.slopsmith.capabilities.snapshotDiagnostics()` API.

## Development

Install this repository next to `slopsmith` and expose it through the normal Slopsmith plugin loading path.

```bash
cd /Users/barlind/Code/barlind/ss/slopsmith
node --check ../slopsmith-plugin-capability-visualizer/screen.js
```

The plugin intentionally owns only visualization. Capability registration, dispatch, and diagnostics snapshots stay in Slopsmith core.