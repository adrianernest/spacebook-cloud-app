// Twelve-Factor Development / Environment Configuration (Factor III) for SpaceBook Front-End
// Override window.__SPACEBOOK_ENV__ in deployment or adjust per environment without editing app.js logic.
(function (global) {
  const isLocal =
    global.location.hostname === "127.0.0.1" ||
    global.location.hostname === "localhost" ||
    global.location.protocol === "file:";

  const overrides = global.__SPACEBOOK_ENV__ || {};

  global.SPACEBOOK_CONFIG = {
    APP_ENV: overrides.APP_ENV || (isLocal ? "development" : "production"),
    API_BASE_URL: overrides.API_BASE_URL || "http://127.0.0.1:5000/api",
    ENABLE_DEMO_FALLBACK:
      typeof overrides.ENABLE_DEMO_FALLBACK === "boolean"
        ? overrides.ENABLE_DEMO_FALLBACK
        : !isLocal,
  };
})(window);
