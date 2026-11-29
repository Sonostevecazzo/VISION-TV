import type { CapacitorConfig } from "@capacitor/cli";
const config: CapacitorConfig = {
  appId: "it.visiontv.privacy",
  appName: "VISION TV",
  webDir: "dist",
  bundledWebRuntime: false,
  server: { androidScheme: "https" }
};
export default config;
