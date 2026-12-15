/* Compatibility stub (2026-12-15): Monaco 0.44 path, removed in the 0.58
   upgrade. Stale cached clients (release 293) still request this module;
   a no-op setupMode lets their editor mount with basic highlighting and
   no Sentry error until the update toast refresh moves them to 0.58.
   Current code never requests this path (hashed chunks). */
define(["exports"], function (exports) {
  "use strict";
  function setupMode() { return { dispose: function () {} }; }
  exports.setupMode = setupMode;
  exports.setupMode1 = setupMode;
});
