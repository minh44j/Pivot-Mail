# Pivot Mail for Android

A small app that opens Pivot Mail full screen in the phone's own Chrome (a "Trusted Web Activity"). Everything a person sees comes from the
website, so a website push updates it; a new app file is needed only for changes in this folder. Google sign-in works because it
is the real Chrome (Google refuses sign-in inside ordinary app frames).

- Two private apps, one for each Google Workspace: `com.pivotscl.mail` (mail.pivotscl.com) and `com.pivottmc.mail` (mail.pivottmc.com).
- The address bar is gone only when `web/public/.well-known/assetlinks.json` on that website names the app and the SHA-256 of its signing certificate.
  If Google Play signs the app with a key of its own, its SHA-256 must be ADDED there (Play shows it under App integrity).
- The signing key is NEVER in this repository (public). Minhaj keeps `pivot-mail-android-key.zip`. Without it the app cannot be updated.
- Build: `ANDROID_HOME=<sdk> PIVOT_KEY=<folder>/key.properties gradle -p android assembleRelease` (raise `versionCode` each time). Java 17 or newer, Gradle 8.14.
- Check: the workflow "Android app" starts both on a pretend phone and keeps pictures.
- Publish: admin.google.com, Apps, Web and mobile apps, Add app, Add private Android app; once for each company.
