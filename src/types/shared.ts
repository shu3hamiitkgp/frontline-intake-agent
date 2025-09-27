export interface SmartMemoryState {
  patient_name?: string;
  dob?: string; // YYYY-MM-DD
  insurance_id?: string;
  carrier?: string;
  eligibility?: { eligible: boolean; copay: number; plan: string };
  appointment?: { time: string; confirmed: boolean };
}

export interface EligibilityResult {
  eligible: boolean;
  copay: number;
  plan: string;
}
