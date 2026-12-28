# Turning ads on

Ads are off. The switch and the IDs are in `ads.config.json`. While `enabled` is `false`, the ad SDK and its advertising ID permission are left out of the build.

1. In AdMob, link the app to its Google Play listing (`com.phoenixkola.tiranatransport2`) once it is public, and wait for approval.
2. In AdMob, under Privacy & messaging, publish a European regulations message for the app.
3. In `ads.config.json`, set `"enabled": true`. The AdMob app ID and banner unit ID are already there.
4. Raise `version` in `app.config.js`.
5. Replace the Advertising section of `privacy-policy.md` with the text below, and update its date.
6. Build the AAB. The switch is read at build time, so turning ads on or off always needs a new release.
7. In Play Console, change Ads to Yes, Advertising ID to Yes (advertising), and add what AdMob collects to Data safety. Check that Trader status still fits.

The banner appears on the Lines and Stop screens. Both use the same ad unit. Development builds always show Google's test ads. Never tap your own live ads.

## Privacy policy text

> ## Advertising
> The App shows banner ads from Google AdMob. To serve and measure ads and prevent fraud, Google may collect and share your IP address (which can indicate your approximate location), advertising ID and other device identifiers, how you interact with ads, and diagnostic information about the App.
>
> Where the law requires it, the App asks for your consent first. You can change your answer at any time in Settings → Ad choices. You can also reset or delete your advertising ID in your device settings.
>
> The App does not pass your favourites, trips or GPS location to Google. See [how Google uses information from apps that use its services](https://policies.google.com/technologies/partner-sites).
