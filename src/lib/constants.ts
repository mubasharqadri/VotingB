export const ELECTION_NAME = "General Election 2026";
export const MIN_VOTING_AGE = 18;
export const PAGE_SIZE = 15;

export const STATUSES = ["active", "pending", "suspended", "removed", "deceased"] as const;
export type VoterStatus = (typeof STATUSES)[number];

export const GENDERS = ["male", "female", "other"] as const;
export const CONSTITUENCY_TYPES = ["National", "Provincial", "Municipal"] as const;

export const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  pending: "Pending verification",
  suspended: "Suspended",
  removed: "Removed",
  deceased: "Deceased",
};

export const STATUS_STYLE: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  suspended: "bg-orange-50 text-orange-700 ring-orange-600/20",
  removed: "bg-rose-50 text-rose-700 ring-rose-600/20",
  deceased: "bg-slate-100 text-slate-700 ring-slate-500/30",
};

export const AGE_BUCKETS = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"] as const;

export const EDUCATION_LEVELS = [
  "No formal education",
  "Primary",
  "Middle",
  "Matriculation (SSC)",
  "Intermediate (HSSC)",
  "Diploma / Vocational",
  "Bachelor's",
  "Master's",
  "MPhil / PhD",
  "Madrassa / Dars-e-Nizami",
] as const;

export const DISABILITY_TYPES = [
  "Visual impairment",
  "Hearing impairment",
  "Physical / mobility",
  "Speech impairment",
  "Intellectual",
  "Multiple",
  "Other",
] as const;

export const FAMILY_RELATIONS = [
  "Father",
  "Mother",
  "Husband",
  "Wife",
  "Son",
  "Daughter",
  "Brother",
  "Sister",
  "Grandfather",
  "Grandmother",
  "Other",
] as const;

export const TRANSFER_REASONS = [
  "Relocation / change of residence",
  "Marriage",
  "Employment / business",
  "Correction of registry error",
  "Constituency re-delimitation",
  "Other",
] as const;

export const COUNTRIES = [
  "Saudi Arabia",
  "United Arab Emirates",
  "United Kingdom",
  "United States",
  "Canada",
  "Qatar",
  "Oman",
  "Kuwait",
  "Bahrain",
  "Malaysia",
  "Australia",
  "Germany",
  "Italy",
  "Turkey",
  "China",
] as const;

export const NADRA_STYLE: Record<string, string> = {
  verified: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  unverified: "bg-slate-100 text-slate-600 ring-slate-500/20",
  failed: "bg-rose-50 text-rose-700 ring-rose-600/20",
};
export const NADRA_LABEL: Record<string, string> = {
  verified: "NADRA verified",
  unverified: "Not verified",
  failed: "Verification failed",
};

export const BIO_LABEL: Record<string, string> = {
  not_enrolled: "Not enrolled",
  partial: "Partially enrolled",
  enrolled: "Enrolled",
  verified: "Biometric verified",
  mismatch: "Mismatch",
};
export const BIO_STYLE: Record<string, string> = {
  not_enrolled: "bg-slate-100 text-slate-600 ring-slate-500/20",
  partial: "bg-amber-50 text-amber-700 ring-amber-600/20",
  enrolled: "bg-sky-50 text-sky-700 ring-sky-600/20",
  verified: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  mismatch: "bg-rose-50 text-rose-700 ring-rose-600/20",
};
