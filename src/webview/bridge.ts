// Exposes a native bridge object named `AarthikLabs` on `window` before the
// page's own scripts run, mirroring the named-handler bridge described in the
// Aarthik Labs Mobile App Bridge spec. The page calls
// `window.AarthikLabs.postMessage(jsonStringOrObject)`, which we forward to
// React Native's single onMessage channel for parsing.
export const AARTHIK_LABS_BRIDGE_INJECTED_JS = `
(function () {
  if (window.AarthikLabs) return;
  window.AarthikLabs = {
    postMessage: function (message) {
      try {
        var payload = typeof message === 'string' ? message : JSON.stringify(message);
        window.ReactNativeWebView.postMessage(payload);
      } catch (e) {
        // swallow - nothing native-side can do with a serialization error
      }
    },
  };
})();
true;
`;
