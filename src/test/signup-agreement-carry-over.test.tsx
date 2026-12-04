/**
 * Email-verification signups: the agreements ticked on the signup form are
 * recorded once on the first signed-in load instead of asking again.
 *
 * Without the carry-over, a confirmation-required signup (no session at
 * signUp time, so the acceptance RPC cannot run) meets the blocking
 * re-consent modal right after clicking the confirmation link.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import { AgreementReconsentGate } from "@/components/AgreementReconsentGate";
import { CURRENT_AGREEMENT_LIST } from "@/constants/agreements";
import { computeAgreementGaps } from "@/lib/agreementConsent";
import { RECORD_OWN_AGREEMENT_ACCEPTANCES_RPC } from "@/lib/agreementAcceptanceService";
import {
  buildSignupAgreementsMetadata,
  resolveSignupAgreementCarryOver,
  SIGNUP_AGREEMENTS_METADATA_KEY,
} from "@/lib/signupAgreementCarryOverRules";

const { eqSpy, rpcSpy, authValue } = vi.hoisted(() => ({
  eqSpy: vi.fn(),
  rpcSpy: vi.fn(),
  // Stable object identity across renders (see agreement-reconsent-gate.test.tsx).
  authValue: {
    user: { id: "u-new", email: "new@example.com", user_metadata: {} as unknown },
    loading: false,
    signOut: vi.fn(),
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: (column: string, value: string) => eqSpy(column, value),
      }),
    }),
    rpc: rpcSpy,
  },
}));

vi.mock("@/store/auth", () => ({
  useAuth: () => authValue,
}));

beforeEach(() => {
  eqSpy.mockReset();
  eqSpy.mockImplementation(() => Promise.resolve({ data: [], error: null }));
  rpcSpy.mockReset();
  rpcSpy.mockImplementation(() => Promise.resolve({ data: 2, error: null }));
  authValue.user.user_metadata = {};
});

function renderGate() {
  return render(
    <MemoryRouter initialEntries={["/onboarding"]}>
      <AgreementReconsentGate />
    </MemoryRouter>,
  );
}

const signupMetadata = () => ({
  [SIGNUP_AGREEMENTS_METADATA_KEY]: buildSignupAgreementsMetadata(),
});

describe("resolveSignupAgreementCarryOver", () => {
  const firstTimeGaps = computeAgreementGaps([]);

  it("carries every first-time gap the signup metadata names at the current version", () => {
    expect(resolveSignupAgreementCarryOver(firstTimeGaps, signupMetadata())).toEqual(
      CURRENT_AGREEMENT_LIST,
    );
  });

  it("returns null without metadata, with malformed metadata, or with no gaps", () => {
    expect(resolveSignupAgreementCarryOver(firstTimeGaps, {})).toBeNull();
    expect(resolveSignupAgreementCarryOver(firstTimeGaps, null)).toBeNull();
    expect(
      resolveSignupAgreementCarryOver(firstTimeGaps, { [SIGNUP_AGREEMENTS_METADATA_KEY]: "yes" }),
    ).toBeNull();
    expect(
      resolveSignupAgreementCarryOver(firstTimeGaps, {
        [SIGNUP_AGREEMENTS_METADATA_KEY]: [{ agreement_type: "admin", version: "x" }],
      }),
    ).toBeNull();
    expect(resolveSignupAgreementCarryOver([], signupMetadata())).toBeNull();
  });

  it("returns null when the signup named an older version than the current one", () => {
    const stale = {
      [SIGNUP_AGREEMENTS_METADATA_KEY]: CURRENT_AGREEMENT_LIST.map((a) => ({
        agreement_type: a.type,
        version: "1999-01-01",
      })),
    };
    expect(resolveSignupAgreementCarryOver(firstTimeGaps, stale)).toBeNull();
  });

  it("returns null when only some gaps are named (all-or-nothing)", () => {
    const termsOnly = {
      [SIGNUP_AGREEMENTS_METADATA_KEY]: buildSignupAgreementsMetadata().slice(0, 1),
    };
    expect(resolveSignupAgreementCarryOver(firstTimeGaps, termsOnly)).toBeNull();
  });

  it("never carries a re-consent after a version bump (an earlier version is on record)", () => {
    const bumped = computeAgreementGaps(
      CURRENT_AGREEMENT_LIST.map((a) => ({ agreement_type: a.type, version: "1999-01-01" })),
    );
    expect(resolveSignupAgreementCarryOver(bumped, signupMetadata())).toBeNull();
  });
});

describe("AgreementReconsentGate signup carry-over", () => {
  it("records the signup choice once and shows no modal for a just-confirmed signup", async () => {
    authValue.user.user_metadata = signupMetadata();
    renderGate();
    await waitFor(() => expect(rpcSpy).toHaveBeenCalledTimes(1));
    const [fn, args] = rpcSpy.mock.calls[0] as [string, { p_acceptances: unknown[] }];
    expect(fn).toBe(RECORD_OWN_AGREEMENT_ACCEPTANCES_RPC);
    expect(args.p_acceptances).toHaveLength(CURRENT_AGREEMENT_LIST.length);
    for (const payload of args.p_acceptances) {
      expect(payload).not.toHaveProperty("user_id");
    }
    await waitFor(() => expect(eqSpy).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("still shows the modal when the carry-over write fails", async () => {
    authValue.user.user_metadata = signupMetadata();
    rpcSpy.mockImplementation(() => Promise.resolve({ data: null, error: { message: "denied" } }));
    renderGate();
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(rpcSpy).toHaveBeenCalledTimes(1);
  });

  it("still shows the modal and writes nothing for an account without signup metadata", async () => {
    renderGate();
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(rpcSpy).not.toHaveBeenCalled();
  });
});
