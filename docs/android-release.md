# Android builds and the release key

`.github/workflows/android.yml` builds an APK in two situations, and the two files are not the same thing.

| Build                      | Signed with                           | Where it goes                            |
| -------------------------- | ------------------------------------- | ---------------------------------------- |
| A branch, or a run by hand | The debug key of the Expo template    | A workflow artifact, `…-debug-key.apk`   |
| A version tag (`v1.2.0`)   | The release key, in the `release` job | The GitHub release, `griplog-v1.2.0.apk` |

The debug key is public: it ships with every React Native project. Android accepts an update when it is signed with the same key as the installed app, so anyone can produce an "update" for a build signed with it. That is fine for trying a build on your own phone and wrong for a file other people download. So the release job refuses to publish unless it can sign with the release key, and after signing it checks that the file carries that certificate and no other.

The build job has no access to the key. It installs dependencies and runs their scripts, which is exactly the code that should not see a signing key. The release job only downloads the finished file, signs it and uploads it.

## One-time setup

1. Create the key. Keep the file and its password somewhere safe: an app installed from one key cannot be updated by another.

   ```sh
   keytool -genkeypair -storetype PKCS12 -keystore griplog-release.p12 -alias griplog \
     -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=GripLog"
   ```

2. Read the certificate's fingerprint in the form the workflow compares:

   ```sh
   keytool -list -v -keystore griplog-release.p12 -alias griplog |
     sed -n 's/^\s*SHA256: //p' | tr -d ':' | tr 'A-F' 'a-f'
   ```

3. In the repository settings, create the environment `release` and limit its "Deployment branches and tags" to the tag pattern `v*`. Give it:
   - secret `ANDROID_KEYSTORE`: the output of `base64 -w0 griplog-release.p12`
   - secret `ANDROID_KEYSTORE_PASSWORD`: the password from step 1
   - variable `ANDROID_CERTIFICATE_SHA256`: the fingerprint from step 2
   - variable `ANDROID_KEY_ALIAS`, only if the alias is not `griplog`

4. Tag a version: `git tag v1.0.0 && git push origin v1.0.0`.
