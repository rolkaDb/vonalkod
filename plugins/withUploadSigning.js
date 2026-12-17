/**
 * Helyi Play-build: a release változatot a feltöltési kulccsal írja alá.
 *
 * Az `android/` mappát a `expo prebuild` mindig újragenerálja, ezért kézi
 * szerkesztés helyett ez a bővítmény illeszti be az aláírást a build.gradle-be.
 *
 * A kulcs adatait csak környezeti változókból olvassa (a `tools/play-aab.ps1`
 * állítja be őket, a jelszót bekérve), így semmi titok nem kerül a repóba:
 *   UPLOAD_STORE_FILE, UPLOAD_STORE_PASSWORD, UPLOAD_KEY_ALIAS, UPLOAD_KEY_PASSWORD
 *
 * Ha nincsenek beállítva, minden a régiben marad: a release a debug kulccsal
 * készül (helyi próba-APK-hoz ez elég, a Play viszont elutasítaná).
 *
 * Az ANDROID_VERSION_CODE változóval a versionCode is felülírható — erre ott
 * van szükség, ahol a verziószámot az EAS tartja nyilván (appVersionSource: remote).
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const JELOLO = 'UPLOAD_STORE_FILE';

const FELTOLTESI_CONFIG = `
        upload {
            def uploadStore = System.getenv('UPLOAD_STORE_FILE')
            if (uploadStore) {
                storeFile file(uploadStore)
                storePassword System.getenv('UPLOAD_STORE_PASSWORD')
                keyAlias System.getenv('UPLOAD_KEY_ALIAS')
                keyPassword System.getenv('UPLOAD_KEY_PASSWORD')
            }
        }`;

function beillesztes(gradle) {
  if (gradle.includes(JELOLO)) return gradle;

  const signing = /signingConfigs\s*\{/;
  const release = /(release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
  const verzio = /versionCode (\d+)/;
  if (!signing.test(gradle) || !release.test(gradle) || !verzio.test(gradle)) {
    throw new Error(
      'withUploadSigning: a build.gradle szerkezete megváltozott, az aláírást nem lehet beilleszteni.'
    );
  }

  return gradle
    .replace(signing, (m) => m + FELTOLTESI_CONFIG)
    .replace(
      release,
      "$1signingConfig System.getenv('UPLOAD_STORE_FILE') ? signingConfigs.upload : signingConfigs.debug"
    )
    .replace(
      verzio,
      (_, szam) => `versionCode((System.getenv('ANDROID_VERSION_CODE') ?: '${szam}').toInteger())`
    );
}

module.exports = function withUploadSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = beillesztes(cfg.modResults.contents);
    return cfg;
  });
};

module.exports.beillesztes = beillesztes;
