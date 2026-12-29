# Android APK বানানো ও ইনস্টল করা

দুটি পথ আছে:

| | ক. নিজের কম্পিউটারে | খ. EAS (Expo-র ক্লাউড) |
|---|---|---|
| কাজে লাগে | নিজের ফোনে পরীক্ষা | কাস্টমারের জন্য অ্যাপ ও Google Play |
| কী লাগে | Android Studio | বিনামূল্যের Expo অ্যাকাউন্ট |
| সই (signing key) | সবার জানা debug key | আপনার নিজের key, EAS-এ রাখা |

## ক. নিজের কম্পিউটারে (Windows)

**একবারের প্রস্তুতি**

1. [Android Studio](https://developer.android.com/studio) ইনস্টল করে একবার খুলুন।
2. More Actions → SDK Manager → SDK Tools → "Show Package Details": **NDK**, **CMake 3.31.6** ও **Platform-Tools** টিক দিন।
3. প্রজেক্টের ড্রাইভে প্রায় ২০ GB খালি জায়গা রাখুন।
4. `mobile-app` ফোল্ডারে `npm ci` চালান।

**বিল্ড** (`mobile-app` ফোল্ডারে)

| কমান্ড | কী তৈরি হয় | কোন সার্ভারে যায় |
|---|---|---|
| `npm run apk` | `restaurant-dk-1.0.0.apk` | `https://restaurant.starpay.dk` |
| `npm run apk:test` | `restaurant-dk-test-1.0.0.apk`, ফোনে নাম "Restaurant DK Test" | এই কম্পিউটারের ব্যাকএন্ড |
| `npm run apk -- -ApiUrl https://staging.example.dk` | `restaurant-dk-1.0.0.apk` | আপনার দেওয়া ঠিকানা |

ফাইল আসে `mobile-app`-এর পাশের `apk` ফোল্ডারে। প্রথমবার, আর টেস্ট থেকে লাইভে বা উল্টো দিকে গেলে, ১৫–২০ মিনিট লাগে। শুধু কোড বদলালে কয়েক মিনিট। বিল্ড হয় একই ড্রাইভের `\rdk-apk` ফোল্ডারে, সেটা যেকোনো সময় মুছে ফেলা যায়।

সার্ভারের ঠিকানা APK-র ভেতরে বসানো থাকে। ঠিকানা বদলাতে হলে আবার বিল্ড করতে হবে।

**ফোনে ইনস্টল**

1. APK ফাইলটা ফোনে পাঠিয়ে খুলুন।
2. ফোন চাইলে "অজানা উৎস থেকে ইনস্টল" অনুমতি দিন।
3. Play Protect সতর্ক করলে "তবু ইনস্টল করুন" দিন। নিজের বানানো অ্যাপে এটা স্বাভাবিক।

**টেস্ট অ্যাপ চালানো।** এটা USB তারের মাধ্যমে কম্পিউটারের ব্যাকএন্ড ব্যবহার করে:

1. কম্পিউটারে Docker, API ও worker চালু রাখুন।
2. ফোনে Developer options → USB debugging চালু করে তার লাগান।
3. PowerShell-এ চালান। তার খুললে বা ফোন রিস্টার্ট করলে আবার চালাতে হবে।

```powershell
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb install -r ..\apk\restaurant-dk-test-1.0.0.apk
& $adb reverse tcp:4000 tcp:4000     # API
& $adb reverse tcp:3000 tcp:3000     # ওয়েবের পেজ (শর্তাবলি, প্রাইভেসি)
& $adb reverse tcp:19000 tcp:19000   # ছবি
```

ইমেইলের কোড দেখবেন `http://localhost:18025`-এ, SMS-এর কোড API-র টার্মিনালে (`[dev SMS]`)।

## খ. EAS: আসল প্রকাশের জন্য

```bash
npx eas-cli@latest login
npx eas-cli@latest init                                        # একবার
npx eas-cli@latest build --platform android --profile preview     # APK
npx eas-cli@latest build --platform android --profile production  # Google Play-র AAB
```

- `preview` শেষ হলে একটা লিংক পাবেন। ফোনে খুললেই APK ইনস্টল করা যায়।
- `production` দেয় `.aab`। এটা শুধু Play Console-এ আপলোডের জন্য, ফোনে সরাসরি ইনস্টল হয় না।
- প্রথম বিল্ডে EAS নতুন keystore বানাতে বললে "yes" দিন। তারপর `npx eas-cli@latest credentials` দিয়ে একটা ব্যাকআপ নামিয়ে নিরাপদ জায়গায় রাখুন, কখনো git-এ নয়।
- একই অ্যাপের আপডেট সবসময় একই key দিয়ে সই হতে হয়। তাই ক-পথের APK-র ওপর EAS-এর APK বসবে না, আগেরটা আনইনস্টল করতে হবে।

## পুশ নোটিফিকেশন

Android-এ বন্ধ অ্যাপে নোটিফিকেশন পেতে Firebase লাগে। এটা না করলেও বাকি সব চলে, অ্যাপ খোলা থাকলে লাইভ আপডেটও আসে।

1. Firebase Console-এ প্রজেক্ট খুলে `dk.starpay.restaurant` নামে Android অ্যাপ যোগ করুন। `google-services.json` নামিয়ে `mobile-app`-এ রাখুন।
2. `app.json`-এর `expo.android`-এ যোগ করুন: `"googleServicesFile": "./google-services.json"`।
3. Firebase → Settings → Service accounts → Generate new private key। ফাইলটা `npx eas-cli@latest credentials` → Android → production → Google Service Account → FCM V1-এ আপলোড করুন। এটা গোপন ফাইল, git-এ রাখবেন না।
4. EAS দিয়ে আবার বিল্ড করুন। `eas init`-এর project ID ছাড়াও পুশ কাজ করে না।

## সমস্যা হলে

| সমস্যা | সমাধান |
|---|---|
| `Filename longer than 260 characters` | SDK Manager থেকে CMake 3.31.6 ইনস্টল করুন |
| মেমরি শেষ (`paging file is too small`) বা বিল্ড আটকে যায় | এমুলেটর, ব্রাউজার ও dev সার্ভার বন্ধ করে আবার চালান। তাতেও না হলে একসাথে কম কাজ করান: `npm run apk -- -Jobs 2` (সাধারণত ৩)। ৩২ GB বা বেশি মেমোরিতে `-Jobs 8` দিলে দ্রুত হয় |
| `App not installed` | ফোনের পুরোনো কপিটা আনইনস্টল করুন, সেটা অন্য key-তে সই করা |
| লাইভ অ্যাপ কম্পিউটারের এমুলেটরে খুলেই বন্ধ হয়ে যায় | লাইভ APK শুধু ফোনের (ARM) জন্য। এমুলেটরের জন্য আলাদা বানান: `npm run apk -- -Abi x86_64`। এটা আগের `restaurant-dk-1.0.0.apk` বদলে দেয়, তাই পরে `npm run apk` আবার চালান |
| অ্যাপ খোলে কিন্তু ডেটা আসে না | লাইভ অ্যাপে: ফোনের ব্রাউজারে `https://restaurant.starpay.dk/api/v1/status` খোলে কি না দেখুন। টেস্ট অ্যাপে: `adb reverse` লাইনগুলো আবার চালান |

সূত্র: [APK](https://docs.expo.dev/build-reference/apk/) · [Credentials](https://docs.expo.dev/app-signing/app-credentials/) · [FCM](https://docs.expo.dev/push-notifications/fcm-credentials/)
