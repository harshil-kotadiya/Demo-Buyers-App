export type LenderDetail = {
  lender_name: string;
  lender_gro_name?: string;
  lender_gro_email?: string;
  lender_customer_support_email?: string;
  [key: string]: unknown;
}

export type InstallmentLine = {
  [key: string]: unknown;
}

export type OfferDetail = {
  id: string;
  amountPrincipal: string;
  amountTotalInterestPayable: string;
  amountNetDisbursedAmount: string;
  offerTerm: string;
  interestRate: string;
  interestType: string;
  annualPercentageRate: string;
  numberOfInstallments: number;
  coolOffPeriod: string;
  termsAndConditionsLink: string;
  keyFactsStatementLink: string;
  processingFees: string;
  installments: InstallmentLine[];
}

export type HostedJourney = {
  id: string;
  type: string;
  status: string;
  kyc_status: string;
  emandate_status: string;
  esign_status: string;
  lender: LenderDetail;
  offer: OfferDetail;
}

export type HostedOfferResponse = {
  data: {
    hosted_url: string;
    expires_at: string;
    target_offer_id: string;
    target_journey_id: string;
    journey: HostedJourney;
  };
  error: unknown | null;
}

export type HostedOfferRequestContext = {
  borrowerProviderId: string;
  offerId: string;
  journeyId: string;
  correlationId: string;
}
