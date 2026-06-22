import { randomUUID } from 'expo-crypto';

export function generateUuid(): string {
  return randomUUID();
}

export function generateBorrowerProviderId(): string {
  return randomUUID();
}

export function generateIdempotencyKey(prefix: string): string {
  const today = new Date();
  const yyyymmdd = today.toISOString().slice(0, 10).replace(/-/g, '');
  return `${prefix}-${yyyymmdd}-${randomUUID()}`;
}
