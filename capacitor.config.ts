import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.jinenmodi.amrut",
  appName: "Amrut",
  webDir: "dist",
  ios: { contentInset: "never", backgroundColor: "#0d0a14" },
  plugins: { LocalNotifications: { iconColor: "#ff8a2a" } },
};
export default config;
