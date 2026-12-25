/**
 * app.json plus the AdMob app ids. Without ADMOB_APP_ID_IOS / ADMOB_APP_ID_ANDROID (EAS environment, store
 * builds only) Google's sample app ids from app.json stay: the SDK crashes at start without one.
 */
module.exports = ({ config }) => {
  const own = { iosAppId: process.env.ADMOB_APP_ID_IOS, androidAppId: process.env.ADMOB_APP_ID_ANDROID };
  for (const [unit, id] of [["EXPO_PUBLIC_ADMOB_REWARDED_IOS", "iosAppId"], ["EXPO_PUBLIC_ADMOB_REWARDED_ANDROID", "androidAppId"]]) {
    // Our ad unit under Google's sample app: AdMob would refuse every ad. Better to find out here.
    if (process.env[unit] && !own[id]) throw new Error(`${unit} is set, but the AdMob app id for it is not (ADMOB_APP_ID_${id === "iosAppId" ? "IOS" : "ANDROID"}).`);
  }
  config.plugins = config.plugins.map((p) => {
    if (!Array.isArray(p) || p[0] !== "react-native-google-mobile-ads") return p;
    return [p[0], { ...p[1], ...(own.iosAppId && { iosAppId: own.iosAppId }), ...(own.androidAppId && { androidAppId: own.androidAppId }) }];
  });
  return config;
};
