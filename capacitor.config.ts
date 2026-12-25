import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.jinenmodi.vachanamrutsathi",
  appName: "Vachanamrut Sathi",
  webDir: "dist",
  ios: { contentInset: "never", backgroundColor: "#f3f7fb" },
  plugins: { LocalNotifications: { iconColor: "#ff8a2a" } },
};
export default config;
