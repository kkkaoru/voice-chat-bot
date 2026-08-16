// Runs with bun.

interface RepoPaths {
  root: string;
  fleetPath: string;
  fleetExamplePath: string;
  runtimeDir: string;
  openclawConfigPath: string;
  hermesRuntimeDir: string;
}

const FLEET_RELATIVE: string = "config/fleet.json";
const FLEET_EXAMPLE_RELATIVE: string = "config/fleet.example.json";
const RUNTIME_RELATIVE: string = "deploy/runtime";
const OPENCLAW_CONFIG_NAME: string = "openclaw.json";
const HERMES_RUNTIME_RELATIVE: string = "deploy/runtime/hermes";

export type { RepoPaths };

export function resolveRepoPaths(root: string): RepoPaths {
  return {
    root,
    fleetPath: `${root}/${FLEET_RELATIVE}`,
    fleetExamplePath: `${root}/${FLEET_EXAMPLE_RELATIVE}`,
    runtimeDir: `${root}/${RUNTIME_RELATIVE}`,
    openclawConfigPath: `${root}/${RUNTIME_RELATIVE}/${OPENCLAW_CONFIG_NAME}`,
    hermesRuntimeDir: `${root}/${HERMES_RUNTIME_RELATIVE}`,
  };
}
