import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "id.satupena.temanggung",
  appName: "Satupena Temanggung",
  webDir: "capacitor-web",
  server: {
    url: "https://satupenatmg.vercel.app",
    cleartext: false,
    androidScheme: "https",
    errorPath: "index.html",
    allowNavigation: [
      "satupenatmg.vercel.app",
      "*.satupenatmg.vercel.app",
      "*.firebaseapp.com",
      "*.googleapis.com",
      "firebasestorage.googleapis.com",
    ],
  },
  android: {
    backgroundColor: "#0756A8",
    allowMixedContent: false,
  },
  plugins: {
    StatusBar: {
      backgroundColor: "#0756A8",
      style: "DARK",
      overlaysWebView: false,
    },
  },
};

export default config;
