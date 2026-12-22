// inAppBrowser.test — the in-app browsers Google blocks are caught, real browsers and allowed app tabs are not, and the escape links are well formed
import { describe, expect, it } from "vitest";
import {
  chromeIntentUrl,
  detectInAppBrowser,
  devicePlatform,
  safariUrl,
} from "../app/cat-prep/lib/inAppBrowser";

const UA = {
  instagramAndroid:
    "Mozilla/5.0 (Linux; Android 14; SM-A546E Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36 Instagram 360.0.0.52.192 Android (34/14; 450dpi; 1080x2340; samsung; SM-A546E; a54x; s5e8835; en_IN; 672535977)",
  instagramIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 345.0.4.20.95 (iPhone14,7; iOS 17_5; en_IN; en; scale=3.00; 1170x2532; 634108168)",
  facebookAndroid:
    "Mozilla/5.0 (Linux; Android 13; RMX3511 Build/TP1A.220905.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.6723.107 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/489.0.0.66.81;]",
  facebookIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/470.0.0.39.106;FBBV/621409434;FBDV/iPhone13,2;FBMD/iPhone;FBSN/iOS;FBSV/17.4;FBSS/3;FBCR/;FBID/phone;FBLC/en_US;FBOP/80]",
  linkedinAndroid:
    "Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/128.0.6613.127 Mobile Safari/537.36 [LinkedInApp]/4.1.1005",
  linkedinIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.30.1500",
  telegramAndroid:
    "Mozilla/5.0 (Linux; Android 14; 2201116PI Build/UKQ1.230804.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.104 Mobile Safari/537.36 Telegram-Android/11.5.3 (Xiaomi 2201116PI; Android 14; SDK 34; AVERAGE)",
  telegramIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Telegram-iOS/11.4",
  otherAndroidWebView:
    "Mozilla/5.0 (Linux; Android 12; M2101K6P Build/SKQ1.210908.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/119.0.6045.163 Mobile Safari/537.36",
  chromeAndroid:
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  samsungInternet:
    "Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
  safariIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  chromeIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  googleAppIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/343.0.695551749 Mobile/15E148 Safari/604.1",
  chromeDesktop:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  safariMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
};

describe("detectInAppBrowser", () => {
  it.each([
    ["instagramAndroid", "instagram"],
    ["instagramIos", "instagram"],
    ["facebookAndroid", "facebook"],
    ["facebookIos", "facebook"],
    ["linkedinAndroid", "linkedin"],
    ["linkedinIos", "linkedin"],
    ["telegramAndroid", "telegram"],
    ["telegramIos", "telegram"],
    ["otherAndroidWebView", "webview"],
  ] as const)("catches %s", (key, expected) => {
    expect(detectInAppBrowser(UA[key])).toBe(expected);
  });

  it.each([
    "chromeAndroid",
    "samsungInternet",
    "safariIos",
    "chromeIos",
    "googleAppIos",
    "chromeDesktop",
    "safariMac",
  ] as const)("leaves %s alone", (key) => {
    expect(detectInAppBrowser(UA[key])).toBeNull();
  });
});

describe("iPadOS, which sends a Mac user agent", () => {
  const ipadInApp =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)";

  it("catches an in-app browser on an iPad by its touch screen, and leaves a Mac alone", () => {
    expect(detectInAppBrowser(ipadInApp, 5)).toBe("webview");
    expect(detectInAppBrowser(ipadInApp, 0)).toBeNull();
    expect(detectInAppBrowser(UA.safariMac, 5)).toBeNull();
    expect(devicePlatform(ipadInApp, 5)).toBe("ios");
    expect(devicePlatform(ipadInApp, 0)).toBe("other");
  });
});

describe("devicePlatform", () => {
  it("tells Android from iOS from everything else", () => {
    expect(devicePlatform(UA.instagramAndroid)).toBe("android");
    expect(devicePlatform(UA.linkedinIos)).toBe("ios");
    expect(devicePlatform(UA.chromeDesktop)).toBe("other");
  });
});

describe("escape links", () => {
  const href = "https://studynaksha.com/cat-prep/pyq?utm_source=instagram&utm_medium=bio#q3";

  it("opens the same page in Chrome without the fragment (Android splits the intent at the last #), falling back to the full URL", () => {
    expect(chromeIntentUrl(href)).toBe(
      "intent://studynaksha.com/cat-prep/pyq?utm_source=instagram&utm_medium=bio" +
        "#Intent;scheme=https;package=com.android.chrome;" +
        `S.browser_fallback_url=${encodeURIComponent(href)};end`
    );
  });

  it("opens the same URL in Safari", () => {
    expect(safariUrl(href)).toBe(
      "x-safari-https://studynaksha.com/cat-prep/pyq?utm_source=instagram&utm_medium=bio#q3"
    );
  });
});
