const ads = require("./ads.config.json");

const GOOGLE_TEST_PUBLISHER = "ca-app-pub-3940256099942544";
if (ads.enabled && process.env.EAS_BUILD_PROFILE === "production" && JSON.stringify(ads).includes(GOOGLE_TEST_PUBLISHER)) {
  throw new Error("Ads are on, but ads.config.json still has Google's test IDs. Put in the AdMob app ID and banner unit ID.");
}

module.exports = {
  name: "Tirana Transport",
  slug: "tirana-transport",
  version: "2.1.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  newArchEnabled: true,
  owner: "phoenixkola",
  ios: {
    supportsTablet: true
  },
  android: {
    edgeToEdgeEnabled: true,
    predictiveBackGestureEnabled: false,
    package: "com.phoenixkola.tiranatransport2",
    permissions: ["ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION"],
    blockedPermissions: [
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.SYSTEM_ALERT_WINDOW"
    ],
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundImage: "./assets/adaptive-background.png",
      monochromeImage: "./assets/monochrome-icon.png",
      backgroundColor: "#C4202E"
    }
  },
  plugins: [
    ...(ads.enabled ? [["react-native-google-mobile-ads", { androidAppId: ads.androidAppId }]] : []),
    "@maplibre/maplibre-react-native",
    "expo-font",
    [
      "expo-location",
      { locationWhenInUsePermission: "Tirana Transport uses your location on this phone to show the stops around you." }
    ],
    [
      "expo-splash-screen",
      {
        image: "./assets/splash.png",
        imageWidth: 160,
        backgroundColor: "#F1F3F6",
        dark: { image: "./assets/splash.png", backgroundColor: "#0D1015" }
      }
    ]
  ],
  extra: {
    eas: {
      projectId: "1952e30d-f7be-4da2-83ac-59afafe969f5"
    }
  }
};
