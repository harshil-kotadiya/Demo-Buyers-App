import { forwardRef, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import WebView, { type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';

import { Colors } from '@/constants/theme';
import type { BridgeEvent } from '@/models/bridge';
import { parseBridgeMessage } from '@/models/bridge';
import { useSettingsStore } from '@/state/settingsStore';

import { AARTHIK_LABS_BRIDGE_INJECTED_JS } from './bridge';
import { WebViewFallback } from './WebViewFallback';

type Props = Omit<WebViewProps, 'source' | 'onMessage'> & {
  url: string;
  onBridgeEvent: (event: BridgeEvent) => void;
}

type LoadStartEvent = Parameters<NonNullable<WebViewProps['onLoadStart']>>[0];
type LoadEndEvent = Parameters<NonNullable<WebViewProps['onLoadEnd']>>[0];
type ErrorEvent = Parameters<NonNullable<WebViewProps['onError']>>[0];
type HttpErrorEvent = Parameters<NonNullable<WebViewProps['onHttpError']>>[0];
type NavigationState = Parameters<NonNullable<WebViewProps['onNavigationStateChange']>>[0];

let nextWebViewId = 1;

function stringify(value: unknown) {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function logWebView(id: number, message: string, payload?: unknown) {
  if (!useSettingsStore.getState().verboseLogging) return;
  if (payload == null) {
    // console.log(`[AarthikLabs:WebView:${id}] ${message}`);
    return;
  }
  // console.log(`[AarthikLabs:WebView:${id}] ${message}`, stringify(payload));
}

export const AarthikLabsWebView = forwardRef<WebView, Props>(
  (
    {
      url,
      onBridgeEvent,
      onLoadStart,
      onLoadEnd,
      onError,
      onHttpError,
      onNavigationStateChange,
      ...rest
    },
    ref,
  ) => {
    const webViewIdRef = useRef(nextWebViewId);
    const webViewId = webViewIdRef.current;
    if (webViewId === nextWebViewId) nextWebViewId += 1;

    // react-native-webview has no web implementation. On web, open the URL in a
    // new tab and let the user continue manually (the JS bridge can't message
    // back across a separate tab), reusing each screen's "exit" handling.
    if (Platform.OS === 'web') {
      return (
        <WebViewFallback
          url={url}
          onContinue={() => {
            const event: BridgeEvent = { type: 'aarthik-labs:exit', version: 1, payload: {} };
            logWebView(webViewId, 'web fallback synthetic bridge event', event);
            onBridgeEvent(event);
          }}
        />
      );
    }

    const handleMessage = (e: WebViewMessageEvent) => {
      logWebView(webViewId, 'bridge raw message', e.nativeEvent.data);
      const event = parseBridgeMessage(e.nativeEvent.data);
      if (event) {
        logWebView(webViewId, 'bridge parsed event', event);
        onBridgeEvent(event);
      } else {
        logWebView(webViewId, 'bridge message ignored');
      }
    };

    const handleLoadStart = (event: LoadStartEvent) => {
      logWebView(webViewId, 'load start', event.nativeEvent);
      onLoadStart?.(event);
    };

    const handleLoadEnd = (event: LoadEndEvent) => {
      logWebView(webViewId, 'load end', event.nativeEvent);
      onLoadEnd?.(event);
    };

    const handleError = (event: ErrorEvent) => {
      logWebView(webViewId, 'load error', event.nativeEvent);
      onError?.(event);
    };

    const handleHttpError = (event: HttpErrorEvent) => {
      logWebView(webViewId, 'http error', event.nativeEvent);
      onHttpError?.(event);
    };

    const handleNavigationStateChange = (state: NavigationState) => {
      logWebView(webViewId, 'navigation state', state);
      onNavigationStateChange?.(state);
    };

    return (
      <View style={styles.container}>
        <WebView
          ref={ref}
          source={{ uri: url }}
          injectedJavaScriptBeforeContentLoaded={AARTHIK_LABS_BRIDGE_INJECTED_JS}
          onMessage={handleMessage}
          onLoadStart={handleLoadStart}
          onLoadEnd={handleLoadEnd}
          onError={handleError}
          onHttpError={handleHttpError}
          onNavigationStateChange={handleNavigationStateChange}
          javaScriptEnabled
          domStorageEnabled
          originWhitelist={['*']}
          {...rest}
        />
      </View>
    );
  },
);
AarthikLabsWebView.displayName = 'AarthikLabsWebView';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
});
