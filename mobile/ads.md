# Ads

Banner ads are on from version 2.1.0. The switch and the AdMob IDs are in `ads.config.json`. With `enabled` set to `false`, the ad SDK and its advertising ID permission are left out of the build. The switch is read at build time, so changing it always needs a new release.

The banner appears on the Lines and Stop screens. Both use the same ad unit. Development builds always show Google's test ads. Never tap your own live ads.

## When 2.1.0 is uploaded

1. In AdMob, link the app to its Google Play listing (`com.phoenixkola.tiranatransport2`) and wait for approval.
2. In Play Console, change Ads to Yes and Advertising ID to Yes (advertising), and add what AdMob collects to Data safety. Check that Trader status still fits.

The privacy policy already covers both versions.
