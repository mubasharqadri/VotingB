import { DISABILITY_TYPES, EDUCATION_LEVELS, GENDERS, MIN_VOTING_AGE, STATUSES } from "./constants";
import { ageFromDob } from "./format";
import { normaliseCnic } from "./nadra";

export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
export const today = () => new Date().toISOString().slice(0, 10);

export const VOTER_FIELDS = [
  "nationalId", "cnicIssueDate", "cnicExpiryDate", "ntn", "firstName", "lastName", "fatherName", "gender",
  "dateOfBirth", "phone", "email", "permanentStreet", "permanentHouse", "permanentAddress", "sameAddress",
  "currentStreet", "currentHouse", "currentAddress", "residence", "abroadCountry", "abroadCity", "education",
  "occupation", "businessName", "isDisabled", "disabilityType", "disabilityNote", "familyNo", "constituencyId",
  "pollingStationId", "status", "dateOfDeath",
] as const;

export function normaliseMobile(raw: string): string | null {
  const s = raw.replace(/[\s()-]/g, "");
  const pk = s.match(/^(?:\+92|0092|92|0)?(3\d{2})(\d{7})$/);
  if (pk) return `0${pk[1]}-${pk[2]}`;
  if (/^\+\d{8,15}$/.test(s)) return s;
  return null;
}

/** Validates and normalises a voter record (shared by the web form and Excel upload). */
export function validateVoterValues(input: Record<string, string>) {
  const values: Record<string, string> = { ...input };
  if (!values.status) values.status = "pending";
  if (!values.residence) values.residence = "pakistan";
  const errors: Record<string, string> = {};
  const t = today();

  const cnic = normaliseCnic(values.nationalId ?? "");
  if (!cnic || !/^[1-7]/.test(cnic)) errors.nationalId = "Enter a valid 13-digit CNIC (e.g. 35202-1234567-1)";
  else values.nationalId = cnic;

  if (!values.firstName) errors.firstName = "First name is required";
  if (!values.lastName) errors.lastName = "Last name is required";
  if (!(GENDERS as readonly string[]).includes(values.gender)) errors.gender = "Select a gender";

  let dobOk = false;
  if (!isDate(values.dateOfBirth)) errors.dateOfBirth = "Enter a valid date of birth";
  else {
    const age = ageFromDob(values.dateOfBirth);
    if (age < MIN_VOTING_AGE) errors.dateOfBirth = `Voter must be at least ${MIN_VOTING_AGE} years old`;
    else if (age > 120) errors.dateOfBirth = "Date of birth is not plausible";
    else dobOk = true;
  }

  if (!isDate(values.cnicIssueDate)) errors.cnicIssueDate = "CNIC issue date is required";
  else if (values.cnicIssueDate > t) errors.cnicIssueDate = "Issue date cannot be in the future";
  else if (dobOk && values.cnicIssueDate < values.dateOfBirth) errors.cnicIssueDate = "Issue date cannot precede date of birth";
  if (!isDate(values.cnicExpiryDate)) errors.cnicExpiryDate = "CNIC expiry date is required";
  else if (!errors.cnicIssueDate && values.cnicExpiryDate <= values.cnicIssueDate) errors.cnicExpiryDate = "Expiry must be after the issue date";

  if (values.ntn && !/^(\d{7}-?\d|\d{5}-\d{7}-\d)$/.test(values.ntn)) errors.ntn = "NTN format: 1234567-8 (or the CNIC number)";

  if (values.phone) {
    const m = normaliseMobile(values.phone);
    if (!m) errors.phone = "Enter a Pakistani mobile (0300-1234567) or international number (+9715…)";
    else values.phone = m;
  }
  if (values.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email)) errors.email = "Enter a valid email address";

  if (!values.permanentStreet) errors.permanentStreet = "Street # is required";
  if (!values.permanentHouse) errors.permanentHouse = "House # is required";
  if (!values.permanentAddress) errors.permanentAddress = "Area / city is required";
  if (values.sameAddress === "on") {
    values.currentStreet = values.permanentStreet;
    values.currentHouse = values.permanentHouse;
    values.currentAddress = values.permanentAddress;
  } else {
    if (!values.currentStreet) errors.currentStreet = "Street # is required";
    if (!values.currentHouse) errors.currentHouse = "House # is required";
    if (!values.currentAddress) errors.currentAddress = "Area / city is required";
  }

  if (values.residence !== "pakistan" && values.residence !== "abroad") errors.residence = "Select residence";
  if (values.residence === "abroad") {
    if (!values.abroadCountry) errors.abroadCountry = "Country is required for overseas voters";
    if (!values.abroadCity) errors.abroadCity = "City is required for overseas voters";
  } else {
    values.abroadCountry = "";
    values.abroadCity = "";
  }

  if (values.education && !(EDUCATION_LEVELS as readonly string[]).includes(values.education)) errors.education = "Select a valid education level";

  if (values.isDisabled === "on") {
    if (!(DISABILITY_TYPES as readonly string[]).includes(values.disabilityType)) errors.disabilityType = "Select the type of disability";
  } else {
    values.disabilityType = "";
    values.disabilityNote = "";
  }

  if (!values.constituencyId) errors.constituencyId = "Select a constituency";
  if (!(STATUSES as readonly string[]).includes(values.status)) errors.status = "Select a status";
  if (values.status === "deceased") {
    if (!isDate(values.dateOfDeath)) errors.dateOfDeath = "Date of death is required";
    else if (values.dateOfDeath > t) errors.dateOfDeath = "Date of death cannot be in the future";
    else if (dobOk && values.dateOfDeath < values.dateOfBirth) errors.dateOfDeath = "Date of death precedes date of birth";
  } else values.dateOfDeath = "";

  return { values, errors };
}

export function dbFields(v: Record<string, string>) {
  const isDeceased = v.status === "deceased";
  return {
    nationalId: v.nationalId,
    cnicIssueDate: v.cnicIssueDate,
    cnicExpiryDate: v.cnicExpiryDate,
    ntn: v.ntn ?? "",
    firstName: v.firstName,
    lastName: v.lastName,
    fatherName: v.fatherName ?? "",
    gender: v.gender,
    dateOfBirth: v.dateOfBirth,
    phone: v.phone ?? "",
    email: v.email ?? "",
    permanentStreet: v.permanentStreet,
    permanentHouse: v.permanentHouse,
    permanentAddress: v.permanentAddress,
    currentStreet: v.currentStreet,
    currentHouse: v.currentHouse,
    currentAddress: v.currentAddress,
    residence: v.residence,
    abroadCountry: v.abroadCountry,
    abroadCity: v.abroadCity,
    education: v.education ?? "",
    occupation: v.occupation ?? "",
    businessName: v.businessName ?? "",
    isDisabled: v.isDisabled === "on",
    disabilityType: v.disabilityType,
    disabilityNote: v.disabilityNote,
    familyNo: v.familyNo ?? "",
    status: v.status,
    dateOfDeath: isDeceased ? v.dateOfDeath : null,
  };
}
