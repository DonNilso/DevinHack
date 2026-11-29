export function demoWritesEnabled() {
  return process.env.DEMO_ALLOW_WRITES === "true";
}
export function requireDemoWrites() {
  if (!demoWritesEnabled()) throw new Error("This shared demo is read-only.");
}
