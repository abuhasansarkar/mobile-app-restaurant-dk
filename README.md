# Restaurant DK · React Native ও Expo 58

ডিফল্ট চালু হয় ব্যাকএন্ড-সংযুক্ত গ্রাহক অ্যাপ। [সব স্ক্রিন](design/auth/index.html) · [অনবোর্ডিং](design/auth/01.png) · [রেজিস্ট্রেশন](design/auth/04.png) · [লগইন](design/auth/05.png) · [রেস্টুরেন্ট](design/auth/06.png) · [কার্ট](design/auth/07.png)

## চালানো

- এই ফোল্ডারে `npm ci` এবং `npm start`। লোকাল API ও worker চালু রাখতে হবে। Android emulator থেকে `http://10.0.2.2:4000`, iOS simulator ও ওয়েব থেকে `http://localhost:4000` ব্যবহৃত হয়। আসল ফোনে `.env.example` থেকে `.env.local` বানিয়ে `EXPO_PUBLIC_API_URL`-এ কম্পিউটারের নেটওয়ার্ক ঠিকানা দিন। শেষে /api/v1 যোগ করবেন না। এখানে কোনো সিক্রেট রাখবেন না।
- ওয়েবে (`npm run web`) refresh ও guest token মেমরিতে থাকে, রিলোড করলে হারায়। ফোনে এগুলো SecureStore-এ থাকে।
- অফলাইন ডেমো ও নকশা: [গ্যালারি](design/gallery.html), [স্ক্রিন প্ল্যান](design/plan-bn.md), `EXPO_PUBLIC_DESIGN_PREVIEW=true`।

## কোড ও পরিধি

- `src/app` রাউটিং, `src/auth` অ্যাকাউন্ট ও যাচাই, `src/live` সার্ভারের ডেটা ব্যবহারকারী স্ক্রিন, `src/logic` আলাদা পরীক্ষাযোগ্য নিয়ম, `src/api` সেশন, লাইভ আপডেট, পুশ ও অফলাইন কিউ, `src/ui.tsx` সাধারণ নিয়ন্ত্রণ। API বদলালে `npm run api:sync` চালান। schema.d.ts সরাসরি সম্পাদনা করবেন না।
- গ্রাহক: অতিথি বা অ্যাকাউন্টে অর্ডার, কুপন, মেনু অফার, নির্ধারিত সময়, দরজায় বা অনলাইনে পেমেন্ট, লাইভ ট্র্যাকিং, বাতিল, আবার অর্ডার, রিভিউ, অভিযোগ, ইনবক্স, প্রাইভেসি।
- ড্রাইভার: শিফট, কাজ, নেভিগেশন, নগদ/কার্ড/ভাগ করা টাকা, ব্যর্থ ডেলিভারি, ইতিহাস, অফলাইনে জমা ধাপ। অবস্থান শেয়ার হয় শুধু কাজের স্ক্রিন খোলা থাকলে।

## যাচাই

`npm run check` (টাইপ, lint, টেস্ট) ও `npx expo-doctor`।

আসল API-তে পুরো পথ: `npm run smoke:live`। এটি ওয়েব এক্সপোর্ট করে ডেমো গ্রাহক দিয়ে লোকাল ডেটাবেসে একটি পিকআপ অর্ডার দেয় ও বাতিল করে। API, worker, seed-dev ডেটা এবং পাশের frontend-এর Playwright লাগে। `scripts/smoke.cjs` শুধু ডেমো এক্সপোর্টের জন্য।

## প্রকাশ

APK বানানো ও ফোনে ইনস্টল: [APK-GUIDE.md](APK-GUIDE.md)।

1. `npx eas-cli login`, তারপর `npx eas-cli init`। এতে `app.json`-এ project ID বসে; এটি ছাড়া পুশ কাজ করে না।
2. `app.json`-এর `dk.starpay.restaurant` ঠিক আছে কি না দেখুন। প্রথম প্রকাশের পর এটি আর বদলানো যায় না।
3. ওয়েবের env-এ `IOS_CUSTOMER_APP_ID`, `ANDROID_CUSTOMER_PACKAGE`, `ANDROID_CUSTOMER_SHA256` দিন (`npx eas-cli credentials` থেকে), যাতে ইমেইল ও অর্ডারের লিংক অ্যাপে খোলে।
4. ব্যাকএন্ডে `EXPO_PUSH_ENABLED=true` ও `DELIVERY_GPS_ENABLED=true` রাখুন।
5. `npx eas-cli build --profile preview` দিয়ে আসল ফোনে পরীক্ষা, তারপর `--profile production`। ঠিকানা `https://restaurant.starpay.dk` আসে `eas.json` থেকে।

[ব্যাকএন্ডের ধাপ B1–B7](../docs/17-mobile-backend-plan-bn.md) · [ওয়েব](../docs/19-web-improvement-plan-bn.md)

## আগের প্রস্তাব: দুটি আলাদা অ্যাপ

এখন একটিই অ্যাপ। নিচের অংশ ভবিষ্যতে আলাদা করার পরিকল্পনা।

একটি mobile-app workspace-এ দুটি আলাদা Expo অ্যাপের প্রস্তাব। প্রথমে Customer, তারপর Driver। এতে গ্রাহকের ফোনে ড্রাইভারের background location অনুমতি লাগবে না। Merchant, Kitchen ও Admin আপাতত ওয়েবে থাকবে।

```text
mobile-app/
  README.md
  apps/
    customer/
      app/                 Expo Router, স্ক্রিন ও navigation
        (auth)/
        (tabs)/
        restaurant/
        checkout/
        orders/
        account/
      src/
        features/          search, menu, cart, payment, reviews
        components/        গ্রাহকের নিজস্ব UI
        providers/         session, query, locale
      assets/
      app.config.ts
      eas.json
    driver/
      app/
        (auth)/
        shift/
        tasks/
        history/
      src/
        features/          task, GPS, cash, offline queue
        components/
        providers/
      assets/
      app.config.ts
      eas.json
  packages/
    api/                   OpenAPI types, client, error mapping
    auth/                  SecureStore, refresh, logout
    realtime/              Socket.IO ও পুনঃসংযোগ
    notifications/         push registration ও deep link
    ui/                    রং, typography, button, form
    i18n/                  da/en, DKK, Copenhagen সময়
    testing/               fixtures ও test helpers
  tests/
    e2e/
      customer/
      driver/
  docs/                    setup, build, release ও rollback
```

এটি ভবিষ্যতের ফাইল বিন্যাস। আলাদা অ্যাপের build ID, push credentials ও release channel থাকবে। উভয়েই একই backend ব্যবহার করবে।

## ডেটা যেভাবে চলবে

স্ক্রিন → ফিচারের hook → shared API client → Express API। TanStack Query সার্ভারের ডেটা রাখবে। Zustand শুধু অস্থায়ী UI ও স্থানীয় নির্বাচন রাখবে। কার্টের চূড়ান্ত মূল্য, অনুমতি এবং অর্ডারের অবস্থা সার্ভার নির্ধারণ করবে।

- Access token মেমরিতে ও refresh token SecureStore-এ থাকবে। একাধিক 401 এলে একবার refresh হবে। logout-এ স্থানীয় ডেটা, subscription ও socket পরিষ্কার হবে।
- Socket বা push পেলে সংশ্লিষ্ট অর্ডার পুনরায় পড়ুন। অ্যাপ পুনরায় খুললে সার্ভারের সঙ্গে মিলিয়ে নিন। offline অবস্থায় পেমেন্ট বা অর্ডার সফল দেখাবেন না।
- ফোনে পৌঁছানো যায় এমন HTTPS staging URL ব্যবহার করুন। private key বা server secret অ্যাপের bundle-এ যাবে না।

## বাস্তবায়নের ক্রম

| ধাপ | নির্ভরতা | কাজ ও সম্পন্ন হওয়ার প্রমাণ |
|---|---|---|
| M1 · ভিত্তি | B1 | workspace, Expo Router, TypeScript, shared types, DA/EN, থিম ও development build। দুটি প্ল্যাটফর্মে staging-এর মেনু খুলবে |
| M2 · পরিচয় | B2 | অতিথি, নিবন্ধন, লগইন, Google, OTP, পাসওয়ার্ড রিসেট, saved address ও logout। অ্যাপ বন্ধ করে খুললে সঠিক সেশন থাকবে |
| M3 · প্রথম অর্ডার | B3 | লোকেশন বা হাতে লেখা ঠিকানা, সার্চ, রেস্টুরেন্ট, মেনু, অ্যালার্জেন, extras, combo, coupon, cart, schedule, delivery/pickup ও হাতে পেমেন্ট। অতিথির cart লগইনে একবার merge হবে |
| M4 · অর্ডারের পরে | B3–B4 | লাইভ স্ট্যাটাস, push, history, cancel, complaint, favourite, reorder, review, notification settings ও privacy। ভুল অ্যাকাউন্টে অর্ডারের তথ্য খুলবে না |
| M5 · অনলাইন পেমেন্ট | B6 | hosted checkout থেকে app link-এ ফেরা, পৃথক দোকানের সাফল্য বা ব্যর্থতা, সময়সীমা ও refund। অ্যাপ বন্ধ হলেও ফিরে এসে বাকি ধাপ শেষ করা যাবে |
| M6 · ড্রাইভার | B2, B4–B5 | shift, assignment, navigation, pickup, GPS, delivery, cash, failure, history ও offline retry। পুনঃসংযোগে একই কাজ বা টাকা দুবার রেকর্ড হবে না |
| M7 · প্রকাশের প্রস্তুতি | B7 | development, preview ও production build আলাদা করা, crash reporting, অনুমতির ভাষা, privacy disclosure, স্টোরের উপকরণ, সীমিত পাইলট ও rollback পরীক্ষা |

## ফোনে গ্রহণযোগ্যতা পরীক্ষা

- [ ] বাস্তব Android ও iPhone-এ ছোট পর্দা, বড় লেখা, screen reader, ড্যানিশ অক্ষর, DKK ও ডেনমার্কের সময় পরীক্ষা করুন।
- [ ] GPS বা push প্রত্যাখ্যান করলেও হাতে ঠিকানা, অর্ডার ও স্ট্যাটাস দেখা যাবে। ড্রাইভারে প্রয়োজনীয় অনুমতি না থাকলে সীমাবদ্ধতা স্পষ্ট থাকবে।
- [ ] নেটওয়ার্ক বদল, ডাবল ট্যাপ, ফোন লক, token expiry ও অ্যাপ পুনরায় খোলার পর একটিই অর্ডার থাকবে।
- [ ] একাধিক রেস্টুরেন্টে আলাদা ফি, সময়, চার্জ ও রিফান্ড দেখাবে। কোনো একটি পেমেন্ট ব্যর্থ হলে সফলটির জন্য আবার চার্জ করবে না।
- [ ] ড্রাইভারের দায়িত্ব শেষ বা বাতিল হলে অবস্থান শেয়ারিং বন্ধ হবে। অবস্থান পুরোনো হলে গ্রাহককে শেষ আপডেটের সময় দেখাবে।

**ভবিষ্যতের ঐচ্ছিক কাজ** — এক্সটার্নাল কুরিয়ার ও প্রিমিয়াম সাবস্ক্রিপশনের জন্য এখন কোনো স্ক্রিন, SDK বা checkout বিকল্প রাখা হবে না।
