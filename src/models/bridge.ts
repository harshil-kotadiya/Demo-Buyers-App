export type BridgeEventType = 'aarthik-labs:open-external' | 'aarthik-labs:exit';

export type OpenExternalPayload = {
  external_url?: string;
  redirectUrl?: string;
  redirect_url?: string;
  resume_url: string | null;
  step?: 'E_KYC' | 'E_MANDATE' | 'E_SIGN' | 'LENDER_REDIRECTION' | string;
  journey_id?: string;
  offer_id?: string;
  lender_name?: string;
  title?: string;
  tenant_id?: string;
  application_id?: string;
  borrower_id?: string;
  timestamp?: string;
}

export type ExitPayload = {
  tenantID?: string;
  applicationID?: string;
  borrowerProviderID?: string;
  timestamp?: string;
}

export type OpenExternalEvent = {
  type: 'aarthik-labs:open-external';
  version: number;
  payload: OpenExternalPayload;
}

export type ExitEvent = {
  type: 'aarthik-labs:exit';
  version: number;
  payload: ExitPayload;
}

export type BridgeEvent = OpenExternalEvent | ExitEvent;

const SUPPORTED_VERSION = 1;

export function getExternalUrl(payload: OpenExternalPayload) {
  const candidates = [payload.external_url, payload.redirectUrl, payload.redirect_url];
  return candidates.find((value) => typeof value === 'string' && value.length > 0) ?? null;
}

export function isStatusRedirectPayload(payload: OpenExternalPayload) {
  return payload.step === 'LENDER_REDIRECTION' || !!payload.redirectUrl || !!payload.redirect_url;
}

export function parseBridgeMessage(raw: string | object): BridgeEvent | null {
  try {
    const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!obj || typeof obj !== 'object') return null;
    const { type, version } = obj as { type?: string; version?: number };
    if (version !== SUPPORTED_VERSION) {
      console.warn('[AarthikLabsBridge] unsupported version, ignoring', version);
      return null;
    }
    if (type === 'aarthik-labs:open-external' || type === 'aarthik-labs:exit') {
      return obj as BridgeEvent;
    }
    console.warn('[AarthikLabsBridge] unknown event type, ignoring', type);
    return null;
  } catch (err) {
    console.warn('[AarthikLabsBridge] failed to parse bridge message', err);
    return null;
  }
}
