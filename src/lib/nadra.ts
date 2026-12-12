import { ageFromDob } from "./format";

/**
 * CNIC / NADRA verification adapter.
 *
 * Live mode: set NADRA_API_URL and NADRA_API_KEY (provided under your NADRA
 * "Verisys"/e-Sahulat style integration agreement). The adapter POSTs
 * { cnic, name, dateOfBirth, issueDate, expiryDate } and expects
 * { verified: boolean, reference?: string, message?: string }.
 * Adjust `callLive` to match the contract of your NADRA gateway.
 *
 * Sandbox mode (default): applies local validity rules only. No NADRA record
 * is queried, and results are labelled "sandbox".
 */

export type NadraInput = {
  cnic: string;
  fullName: string;
  dateOfBirth: string;
  issueDate: string | null;
  expiryDate: string | null;
};

export type NadraResult = {
  status: "verified" | "failed" | "error";
  mode: "live" | "sandbox";
  reference: string;
  message: string;
};

export const nadraLive = () => Boolean(process.env.NADRA_API_URL && process.env.NADRA_API_KEY);

export function isValidCnic(c: string): boolean {
  return /^[1-7]\d{4}-\d{7}-\d$/.test(c);
}

export function normaliseCnic(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  if (d.length !== 13) return null;
  return `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`;
}

async function callLive(input: NadraInput): Promise<NadraResult> {
  try {
    const res = await fetch(process.env.NADRA_API_URL as string, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.NADRA_API_KEY}` },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return { status: "error", mode: "live", reference: "", message: `NADRA gateway responded with HTTP ${res.status}.` };
    const body = (await res.json()) as { verified?: boolean; reference?: string; message?: string };
    return {
      status: body.verified ? "verified" : "failed",
      mode: "live",
      reference: body.reference ?? "",
      message: body.message ?? (body.verified ? "CNIC verified by NADRA." : "NADRA could not verify this CNIC."),
    };
  } catch {
    return { status: "error", mode: "live", reference: "", message: "NADRA gateway is unreachable. Try again later." };
  }
}

export async function verifyCnicWithNadra(input: NadraInput): Promise<NadraResult> {
  if (nadraLive()) return callLive(input);

  const ref = `SBX-${Date.now().toString(36).toUpperCase()}`;
  const fail = (message: string): NadraResult => ({ status: "failed", mode: "sandbox", reference: ref, message });
  if (!isValidCnic(input.cnic)) return fail("CNIC number format is invalid (expected 12345-1234567-1).");
  if (!input.issueDate || !input.expiryDate) return fail("CNIC issue and expiry dates are required for verification.");
  if (input.expiryDate <= input.issueDate) return fail("CNIC expiry date must be after the issue date.");
  if (input.expiryDate < new Date().toISOString().slice(0, 10)) return fail("CNIC has expired. The voter must renew their CNIC.");
  if (ageFromDob(input.dateOfBirth) < 18) return fail("Voter is below the minimum voting age.");
  return {
    status: "verified",
    mode: "sandbox",
    reference: ref,
    message: "Sandbox check passed (format and validity rules). No NADRA record was queried — configure NADRA_API_URL / NADRA_API_KEY for live verification.",
  };
}

/** Optional biometric matching engine. Set BIOMETRIC_API_URL / BIOMETRIC_API_KEY. */
export const biometricLive = () => Boolean(process.env.BIOMETRIC_API_URL && process.env.BIOMETRIC_API_KEY);

export async function matchBiometrics(payload: {
  cnic: string;
  faceBase64: string | null;
  thumbBase64: string | null;
}): Promise<{ result: "verified" | "mismatch" | "error"; message: string }> {
  try {
    const res = await fetch(process.env.BIOMETRIC_API_URL as string, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.BIOMETRIC_API_KEY}` },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return { result: "error", message: `Biometric engine responded with HTTP ${res.status}.` };
    const body = (await res.json()) as { match?: boolean; score?: number };
    return {
      result: body.match ? "verified" : "mismatch",
      message: `Biometric engine ${body.match ? "confirmed a match" : "reported no match"}${body.score != null ? ` (score ${body.score})` : ""}.`,
    };
  } catch {
    return { result: "error", message: "Biometric engine is unreachable." };
  }
}
