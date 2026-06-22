import { create } from 'zustand';

import { AppConfigDefaults } from '@/config/appConfig';
import { getItem, getSecureItem, setItem, setSecureItem } from '@/storage/storage';
import { SecureStorageKeys, StorageKeys } from '@/storage/keys';

type SettingsState = {
  baseUrl: string;
  bearerToken: string;
  verboseLogging: boolean;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setBaseUrl: (url: string) => Promise<void>;
  setBearerToken: (token: string) => Promise<void>;
  setVerboseLogging: (enabled: boolean) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  baseUrl: AppConfigDefaults.baseUrl,
  bearerToken: AppConfigDefaults.bearerToken,
  verboseLogging: AppConfigDefaults.verboseLogging,
  hydrated: false,

  hydrate: async () => {
    const [baseUrl, bearerToken, verboseLoggingRaw] = await Promise.all([
      getItem(StorageKeys.baseUrl),
      getSecureItem(SecureStorageKeys.bearerToken),
      getItem(StorageKeys.verboseLogging),
    ]);
    set({
      baseUrl: baseUrl ?? AppConfigDefaults.baseUrl,
      bearerToken: bearerToken ?? AppConfigDefaults.bearerToken,
      verboseLogging: verboseLoggingRaw != null ? verboseLoggingRaw === 'true' : AppConfigDefaults.verboseLogging,
      hydrated: true,
    });
  },

  setBaseUrl: async (url: string) => {
    await setItem(StorageKeys.baseUrl, url);
    set({ baseUrl: url });
  },

  setBearerToken: async (token: string) => {
    await setSecureItem(SecureStorageKeys.bearerToken, token);
    set({ bearerToken: token });
  },

  setVerboseLogging: async (enabled: boolean) => {
    await setItem(StorageKeys.verboseLogging, String(enabled));
    set({ verboseLogging: enabled });
  },
}));
