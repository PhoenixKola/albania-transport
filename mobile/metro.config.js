const { getDefaultConfig } = require("expo/metro-config");
const ads = require("./ads.config.json");

const config = getDefaultConfig(__dirname);
const resolve = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, name, platform) => {
  if (name === "react-native-google-mobile-ads" && !(ads.enabled && platform === "android")) return { type: "empty" };
  return (resolve ?? context.resolveRequest)(context, name, platform);
};

module.exports = config;
