export function developmentOrdersEnabled(nodeEnv: string | undefined): boolean {
  return nodeEnv !== "production";
}
