const measurementId = "G-L4V68DNKEW";
const productionHost = ["varsityvue.com", "www.varsityvue.com"].includes(location.hostname);

const analyticsWindow = window as Window & {
  dataLayer?: IArguments[];
  gtag?: (...args: unknown[]) => void;
  "ga-disable-G-L4V68DNKEW"?: boolean;
};

function isPrivateUrl(url: URL) {
  return /^\/(?:account(?:-suspended|-unavailable)?|admin|api|auth|contributors|email|forgot-password|internal|login|manage-roster|report-score|reset-password)(?:\/|$)/.test(url.pathname)
    || /(?:[?&#])(?:access_token|refresh_token|token|token_hash|code|email)=/i.test(url.search + url.hash);
}

function installAnalytics() {
  const dataLayer = analyticsWindow.dataLayer ??= [];
  const gtag: (...args: unknown[]) => void = function () {
    // eslint-disable-next-line prefer-rest-params -- gtag.js recognizes Arguments commands.
    dataLayer.push(arguments);
  };
  analyticsWindow.gtag = gtag;
  gtag("js", new Date());
  gtag("config", measurementId, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  const script = document.createElement("script");
  script.async = true;
  script.referrerPolicy = "origin";
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + measurementId;
  document.head.appendChild(script);
}

if (productionHost && !isPrivateUrl(new URL(location.href))
    && (!document.referrer || !isPrivateUrl(new URL(document.referrer)))) {
  installAnalytics();
}

export function onRouterTransitionStart(href: string) {
  // Stop before GA observes a private history entry or its URL as the next referrer.
  // A fresh public document will initialize its own tag.
  if (productionHost && isPrivateUrl(new URL(href, location.href))) {
    analyticsWindow["ga-disable-G-L4V68DNKEW"] = true;
  }
}
