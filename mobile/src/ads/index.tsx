import React from "react";
import { Keyboard, Platform, StyleSheet, View } from "react-native";
import mobileAds, {
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
  BannerAd,
  BannerAdSize,
  MaxAdContentRating,
  TestIds
} from "react-native-google-mobile-ads";
import config from "../../ads.config.json";
import { useTheme } from "../theme";

const ADS_ON = config.enabled && Platform.OS === "android";

type AdMode = "none" | "allowed" | "nonPersonalized";

async function prepareAds(): Promise<AdMode> {
  let consentFailed = false;
  try {
    await AdsConsent.gatherConsent();
  } catch {
    consentFailed = true;
  }
  const info = await AdsConsent.getConsentInfo().catch(() => null);
  // A failed consent check (offline, or no message published in AdMob) falls back to non-personalized ads.
  const mode: AdMode = info?.canRequestAds ? "allowed" : consentFailed ? "nonPersonalized" : "none";
  if (mode !== "none") {
    await mobileAds().setRequestConfiguration({ maxAdContentRating: MaxAdContentRating.T });
    await mobileAds().initialize();
  }
  return mode;
}

let prepared: Promise<AdMode> | null = null;
const adsReady = () => (prepared ??= prepareAds().catch(() => "none" as const));

function Banner({ bottomInset }: { bottomInset: number }) {
  const { c } = useTheme();
  const [mode, setMode] = React.useState<AdMode>("none");
  const [loaded, setLoaded] = React.useState(false);
  const [typing, setTyping] = React.useState(false);

  React.useEffect(() => {
    let alive = true;
    adsReady().then((m) => alive && setMode(m));
    const subs = [
      Keyboard.addListener("keyboardDidShow", () => setTyping(true)),
      Keyboard.addListener("keyboardDidHide", () => setTyping(false))
    ];
    return () => {
      alive = false;
      subs.forEach((x) => x.remove());
    };
  }, []);

  if (mode === "none") return null;
  return (
    <View
      style={[
        s.bar,
        loaded
          ? { paddingTop: 8, paddingBottom: bottomInset + 8, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.card }
          : s.waiting,
        typing && s.hidden
      ]}
    >
      <BannerAd
        unitId={__DEV__ ? TestIds.ADAPTIVE_BANNER : config.bannerUnitId}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: mode === "nonPersonalized" }}
        onAdLoaded={() => setLoaded(true)}
        onAdFailedToLoad={() => setLoaded(false)}
      />
    </View>
  );
}

/** Takes no space until an ad has loaded, and nothing at all while ads are off in ads.config.json. */
export const AdBanner = ({ bottomInset = 0 }: { bottomInset?: number }) => (ADS_ON ? <Banner bottomInset={bottomInset} /> : null);

/** Whether the law where the user is requires a way to change their ad consent. */
export async function adChoicesRequired() {
  if (!ADS_ON) return false;
  const info = await AdsConsent.requestInfoUpdate().catch(() => null);
  return info?.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
}

export const openAdChoices = () => {
  AdsConsent.showPrivacyOptionsForm().catch(() => {});
};

const s = StyleSheet.create({ bar: { alignItems: "center" }, waiting: { height: 0, overflow: "hidden" }, hidden: { display: "none" } });
