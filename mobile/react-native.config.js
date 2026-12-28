const ads = require("./ads.config.json");

// With ads off the SDK stays out of the build, and so does its advertising ID permission.
module.exports = {
  dependencies: {
    "react-native-google-mobile-ads": { platforms: { ios: null, ...(ads.enabled ? {} : { android: null }) } }
  }
};
