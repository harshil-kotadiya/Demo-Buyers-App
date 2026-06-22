import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Checkbox } from '@/components/Checkbox';
import { LabeledDatePicker } from '@/components/LabeledDatePicker';
import { LabeledDropdown } from '@/components/LabeledDropdown';
import { LabeledInput } from '@/components/LabeledInput';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { SectionTitle } from '@/components/SectionTitle';
import type { StartJourneyRequest } from '@/models/borrower';
import { startJourney } from '@/services/aarthikLabsApi';
import { useAuthStore } from '@/state/authStore';
import { useJourneyStore } from '@/state/journeyStore';
import {
  isNonEmpty,
  isPositiveNumber,
  isValidContactNumber,
  isValidEmail,
  isValidPan,
  isValidPincode,
} from '@/utils/validators';

const GENDER_OPTIONS = [
  { label: 'Male', value: 'male' },
  { label: 'Female', value: 'female' },
  { label: 'Other', value: 'other' },
];

const EMPLOYMENT_OPTIONS = [
  { label: 'Salaried', value: 'salaried' },
  { label: 'Self-employed', value: 'self-employed' },
];

const INCOME_TYPE_OPTIONS = [
  { label: 'Monthly', value: 'monthly' },
  { label: 'Annual', value: 'annual' },
];

const END_USE_OPTIONS = [
  { label: 'Travel', value: 'travel' },
  { label: 'Medical', value: 'medical' },
  { label: 'Education', value: 'education' },
  { label: 'Home Renovation', value: 'home-renovation' },
  { label: 'Wedding', value: 'wedding' },
  { label: 'Debt Consolidation', value: 'debt-consolidation' },
  { label: 'Other', value: 'other' },
];

type FormState = {
  contactNumber: string;
  pan: string;
  panName: string;
  dob: string;
  gender: string;
  personalemail: string;
  employmentType: string;
  income: string;
  companyName: string;
  officialemail: string;
  incomeType: string;
  addressL1: string;
  addressL2: string;
  city: string;
  state: string;
  pincode: string;
  endUse: string;
  bureauConsent: boolean;
}

const INITIAL_STATE: FormState = {
  contactNumber: '9876543210',
  pan: 'ABCPE1234F',
  panName: 'John Doe',
  dob: '1970-01-01',
  gender: 'male',
  personalemail: 'john_doe@foobar.com',
  employmentType: 'salaried',
  income: '75000',
  companyName: 'Acme Pvt. Ltd.',
  officialemail: 'john.doe@company.com',
  incomeType: 'monthly',
  addressL1: '101, Sunshine Heights',
  addressL2: 'Gold Coast Road',
  city: 'Rajkot',
  state: 'Gujarat',
  pincode: '360001',
  endUse: 'travel',
  bureauConsent: false,
};

type Errors = Partial<Record<keyof FormState, string>>;

export default function BorrowerFormScreen() {
  const router = useRouter();
  const borrowerProviderId = useAuthStore((s) => s.borrowerProviderId);
  const startJourneyInStore = useJourneyStore((s) => s.startJourney);

  const [form, setForm] = useState<FormState>(INITIAL_STATE);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  function validate(): Errors {
    const next: Errors = {};
    if (!isValidContactNumber(form.contactNumber)) next.contactNumber = 'Enter a valid 10-digit number';
    if (!isValidPan(form.pan)) next.pan = 'Enter a valid PAN (e.g. ABCPE1234F)';
    if (!isNonEmpty(form.panName)) next.panName = 'Required';
    if (!form.dob) next.dob = 'Required';
    if (!form.gender) next.gender = 'Required';
    if (!isValidEmail(form.personalemail)) next.personalemail = 'Enter a valid email';

    if (!form.employmentType) next.employmentType = 'Required';
    if (!isPositiveNumber(form.income)) next.income = 'Enter a valid amount';
    if (!isNonEmpty(form.companyName)) next.companyName = 'Required';
    if (!isValidEmail(form.officialemail)) next.officialemail = 'Enter a valid email';
    if (!form.incomeType) next.incomeType = 'Required';

    if (!isNonEmpty(form.addressL1)) next.addressL1 = 'Required';
    if (!isNonEmpty(form.city)) next.city = 'Required';
    if (!isNonEmpty(form.state)) next.state = 'Required';
    if (!isValidPincode(form.pincode)) next.pincode = 'Enter a valid 6-digit pincode';

    if (!form.endUse) next.endUse = 'Required';
    if (!form.bureauConsent) next.bureauConsent = 'Bureau consent is required to proceed';

    return next;
  }

  async function handleSubmit() {
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      Alert.alert('Check the form', 'Please fix the highlighted fields.');
      return;
    }
    if (!borrowerProviderId) {
      Alert.alert('Error', 'No borrowerProviderId resolved for the current user.');
      return;
    }

    const body: StartJourneyRequest = {
      personal: {
        contactNumber: form.contactNumber,
        pan: form.pan.toUpperCase(),
        panName: form.panName,
        dob: form.dob,
        gender: form.gender as StartJourneyRequest['personal']['gender'],
        personalemail: form.personalemail,
      },
      work: {
        employmentType: form.employmentType as StartJourneyRequest['work']['employmentType'],
        income: Number(form.income),
        companyName: form.companyName,
        officialemail: form.officialemail,
        incomeType: form.incomeType as StartJourneyRequest['work']['incomeType'],
      },
      address: {
        addressL1: form.addressL1,
        addressL2: form.addressL2,
        city: form.city,
        state: form.state,
        pincode: form.pincode,
      },
      journey: {
        endUse: form.endUse as StartJourneyRequest['journey']['endUse'],
        bureauConsent: form.bureauConsent,
      },
    };

    setSubmitting(true);
    try {
      const response = await startJourney(borrowerProviderId, body);
      if (response.error) {
        Alert.alert('Submission failed', JSON.stringify(response.error));
        return;
      }
      // The API signals success with operation.status values like "ACCEPTED"
      // (phase "DISCOVERY_PENDING"), not "SUCCESS" - treat the journey as
      // started whenever a journey id comes back with no error.
      if (!response.data?.journey?.id) {
        Alert.alert(
          'Journey not started',
          `Operation ${response.data?.operation?.type ?? 'unknown'} status: ${response.data?.operation?.status ?? 'unknown'}`,
        );
        return;
      }
      await startJourneyInStore(response.correlation_id, response.data.journey.id, response.data.operation.polling);
      router.replace('/polling');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      Alert.alert('Network error', message, [
        { text: 'Retry', onPress: handleSubmit },
        { text: 'Cancel', style: 'cancel' },
      ]);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScreenContainer>
      <SectionTitle title="Personal" />
      <LabeledInput
        label="Contact Number"
        value={form.contactNumber}
        onChangeText={(v) => update('contactNumber', v)}
        keyboardType="number-pad"
        maxLength={10}
        error={errors.contactNumber}
      />
      <LabeledInput
        label="PAN"
        value={form.pan}
        onChangeText={(v) => update('pan', v.toUpperCase())}
        autoCapitalize="characters"
        maxLength={10}
        error={errors.pan}
      />
      <LabeledInput
        label="Name as per PAN"
        value={form.panName}
        onChangeText={(v) => update('panName', v)}
        error={errors.panName}
      />
      <LabeledDatePicker
        label="Date of Birth"
        valueIso={form.dob}
        onChange={(v) => update('dob', v)}
        error={errors.dob}
      />
      <LabeledDropdown
        label="Gender"
        value={form.gender}
        options={GENDER_OPTIONS}
        onChange={(v) => update('gender', v)}
        error={errors.gender}
      />
      <LabeledInput
        label="Personal Email"
        value={form.personalemail}
        onChangeText={(v) => update('personalemail', v)}
        autoCapitalize="none"
        keyboardType="email-address"
        error={errors.personalemail}
      />

      <SectionTitle title="Work" />
      <LabeledDropdown
        label="Employment Type"
        value={form.employmentType}
        options={EMPLOYMENT_OPTIONS}
        onChange={(v) => update('employmentType', v)}
        error={errors.employmentType}
      />
      <LabeledInput
        label="Income"
        value={form.income}
        onChangeText={(v) => update('income', v)}
        keyboardType="numeric"
        error={errors.income}
      />
      <LabeledInput
        label="Company Name"
        value={form.companyName}
        onChangeText={(v) => update('companyName', v)}
        error={errors.companyName}
      />
      <LabeledInput
        label="Official Email"
        value={form.officialemail}
        onChangeText={(v) => update('officialemail', v)}
        autoCapitalize="none"
        keyboardType="email-address"
        error={errors.officialemail}
      />
      <LabeledDropdown
        label="Income Type"
        value={form.incomeType}
        options={INCOME_TYPE_OPTIONS}
        onChange={(v) => update('incomeType', v)}
        error={errors.incomeType}
      />

      <SectionTitle title="Address" />
      <LabeledInput
        label="Address Line 1"
        value={form.addressL1}
        onChangeText={(v) => update('addressL1', v)}
        error={errors.addressL1}
      />
      <LabeledInput
        label="Address Line 2"
        value={form.addressL2}
        onChangeText={(v) => update('addressL2', v)}
      />
      <LabeledInput
        label="City"
        value={form.city}
        onChangeText={(v) => update('city', v)}
        error={errors.city}
      />
      <LabeledInput
        label="State"
        value={form.state}
        onChangeText={(v) => update('state', v)}
        error={errors.state}
      />
      <LabeledInput
        label="Pincode"
        value={form.pincode}
        onChangeText={(v) => update('pincode', v)}
        keyboardType="number-pad"
        maxLength={6}
        error={errors.pincode}
      />

      <SectionTitle title="Journey" />
      <LabeledDropdown
        label="End Use"
        value={form.endUse}
        options={END_USE_OPTIONS}
        onChange={(v) => update('endUse', v)}
        error={errors.endUse}
      />
      <Checkbox
        label="I consent to a credit bureau pull"
        value={form.bureauConsent}
        onChange={(v) => update('bureauConsent', v)}
        error={errors.bureauConsent}
      />

      <PrimaryButton title="Submit" onPress={handleSubmit} loading={submitting} />
    </ScreenContainer>
  );
}
