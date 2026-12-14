import type { CapacitorConfig } from "@capacitor/cli";
const config: CapacitorConfig = {
  appId: "com.citywalk.app",
  appName: "CityWalk",
  webDir: process.env.CITYWALK_PERSONAL === "1" ? ".local/personal" : "dist",
};
export default config;
