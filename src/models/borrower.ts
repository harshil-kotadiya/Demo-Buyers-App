import type { PollingInfo } from './offers';

export type Gender = 'male' | 'female' | 'other';
export type EmploymentType = 'salaried' | 'self-employed';
export type IncomeType = 'monthly' | 'annual';
export type EndUse =
  | 'travel'
  | 'medical'
  | 'education'
  | 'home-renovation'
  | 'wedding'
  | 'debt-consolidation'
  | 'other';

export type PersonalInfo = {
  contactNumber: string;
  pan: string;
  panName: string;
  dob: string; // ISO yyyy-MM-dd
  gender: Gender;
  personalemail: string;
}

export type WorkInfo = {
  employmentType: EmploymentType;
  income: number;
  companyName: string;
  officialemail: string;
  incomeType: IncomeType;
}

export type AddressInfo = {
  addressL1: string;
  addressL2: string;
  city: string;
  state: string;
  pincode: string;
}

export type JourneyConsent = {
  endUse: EndUse;
  bureauConsent: boolean;
}

export type BureauAccount = {
  id: string;
  status: string;
}

export type BureauInfo = {
  type: string;
  data: {
    score: number;
    accounts: BureauAccount[];
  };
  pulledAt: string;
  reportReference: string;
  consentReference: string;
}

export type StartJourneyRequest = {
  personal: PersonalInfo;
  work: WorkInfo;
  address: AddressInfo;
  journey: JourneyConsent;
  bureau?: BureauInfo;
}

export type StartJourneyResponse = {
  request_id: string;
  correlation_id: string;
  data: {
    profile: {
      personal: PersonalInfo;
      workProfile: WorkInfo;
      address: AddressInfo;
      bankingInformation?: Record<string, unknown>;
    };
    journey: {
      id: string;
      end_use: string;
      bureau_consent: boolean;
    };
    operation: {
      type: string;
      status: string;
      polling?: PollingInfo;
    };
  };
  error: unknown | null;
}
