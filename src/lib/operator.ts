import { cookies } from "next/headers";

export const OPERATOR_COOKIE = "voteroll_operator";
export const DEFAULT_OPERATOR = "Registry Administrator";

/** Name of the person using the system (self-declared until user accounts exist). */
export async function getOperator(): Promise<string> {
  const v = (await cookies()).get(OPERATOR_COOKIE)?.value;
  return v && v.trim().length >= 2 ? v.trim().slice(0, 60) : DEFAULT_OPERATOR;
}
