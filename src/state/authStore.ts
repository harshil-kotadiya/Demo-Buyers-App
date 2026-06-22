import { create } from 'zustand';

import { getItem, getJson, setItem, setJson } from '@/storage/storage';
import { StorageKeys } from '@/storage/keys';
import { generateBorrowerProviderId } from '@/utils/uuid';

type AuthState = {
  hydrated: boolean;
  isLoggedIn: boolean;
  email: string | null;
  borrowerProviderId: string | null;
  hydrate: () => Promise<void>;
  login: (email: string) => Promise<string>;
  logout: () => Promise<void>;
}

// Matches a canonical UUID. Borrower provider IDs should be UUIDs, so any
// previously stored non-UUID id is migrated to a fresh UUID.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function resolveBorrowerProviderId(email: string): Promise<string> {
  const key = `${StorageKeys.borrowerProviderIdPrefix}${email.toLowerCase()}`;
  const existing = await getJson<string>(key);
  if (existing && UUID_RE.test(existing)) return existing;
  const fresh = generateBorrowerProviderId();
  await setJson(key, fresh);
  return fresh;
}

export const useAuthStore = create<AuthState>((set) => ({
  hydrated: false,
  isLoggedIn: false,
  email: null,
  borrowerProviderId: null,

  hydrate: async () => {
    const email = await getItem(StorageKeys.loggedInUserEmail);
    if (!email) {
      set({ hydrated: true });
      return;
    }
    const borrowerProviderId = await resolveBorrowerProviderId(email);
    set({ hydrated: true, isLoggedIn: true, email, borrowerProviderId });
  },

  login: async (email: string) => {
    const normalized = email.trim().toLowerCase();
    const borrowerProviderId = await resolveBorrowerProviderId(normalized);
    await setItem(StorageKeys.loggedInUserEmail, normalized);
    set({ isLoggedIn: true, email: normalized, borrowerProviderId });
    return borrowerProviderId;
  },

  logout: async () => {
    await setItem(StorageKeys.loggedInUserEmail, '');
    set({ isLoggedIn: false, email: null, borrowerProviderId: null });
  },
}));
