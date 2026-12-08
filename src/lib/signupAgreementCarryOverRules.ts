import { CURRENT_AGREEMENT_LIST, type AgreementType, type AgreementVersion } from "@/constants/agreements";
import type { AgreementGap } from "@/lib/agreementConsent";

/**
 * Email signups that must confirm their address get no session from
 * `supabase.auth.signUp`, so the Terms/Privacy acceptance the grower just
 * ticked cannot be written (the RPC needs `auth.uid()`). Without a carry-over
 * the first signed-in load after the confirmation click shows the blocking
 * re-consent modal for the very versions they accepted moments earlier.
 *
 * The signup form records which versions were on screen in the user's own
 * auth metadata. On the first signed-in load, a gap is carried over only
 * when it is a first acceptance (no earlier version on record) and the
 * metadata names that exact type and version. Anything else — a version bump
 * since signup, missing or malformed metadata, a partial match — returns
 * null and the modal asks as before.
 *
 * The metadata is user-editable. That is acceptable here because it can only
 * record the user's own acceptance of the current agreements through the
 * same auth.uid()-scoped RPC the modal's Accept button calls; it grants no
 * role, plan, credit or access.
 */
export const SIGNUP_AGREEMENTS_METADATA_KEY = "signup_agreements" as const;

export interface SignupAgreementClaim {
  agreement_type: AgreementType;
  version: string;
}

export function buildSignupAgreementsMetadata(
  current: readonly AgreementVersion[] = CURRENT_AGREEMENT_LIST,
): SignupAgreementClaim[] {
  return current.map((a) => ({ agreement_type: a.type, version: a.version }));
}

function readClaims(userMetadata: unknown): SignupAgreementClaim[] {
  if (!userMetadata || typeof userMetadata !== "object") return [];
  const raw = (userMetadata as Record<string, unknown>)[SIGNUP_AGREEMENTS_METADATA_KEY];
  if (!Array.isArray(raw)) return [];
  const claims: SignupAgreementClaim[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const type = (entry as Record<string, unknown>).agreement_type;
    const version = (entry as Record<string, unknown>).version;
    if ((type === "terms" || type === "privacy") && typeof version === "string" && version) {
      claims.push({ agreement_type: type, version });
    }
  }
  return claims;
}

/**
 * Returns the agreements to record from the signup choice, or null when the
 * modal must ask. All-or-nothing: every gap must be a first acceptance that
 * the signup metadata names at the current version.
 */
export function resolveSignupAgreementCarryOver(
  gaps: readonly AgreementGap[] | null | undefined,
  userMetadata: unknown,
): AgreementVersion[] | null {
  if (!Array.isArray(gaps) || gaps.length === 0) return null;
  const claims = readClaims(userMetadata);
  if (claims.length === 0) return null;
  const carried: AgreementVersion[] = [];
  for (const gap of gaps) {
    if (gap.previouslyAcceptedVersion !== null) return null;
    const named = claims.some(
      (c) => c.agreement_type === gap.agreement.type && c.version === gap.agreement.version,
    );
    if (!named) return null;
    carried.push(gap.agreement);
  }
  return carried;
}
