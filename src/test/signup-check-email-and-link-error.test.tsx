/**
 * Signup fixes 3 and 4 on the Auth page.
 *
 * Fix 3: a signup that must confirm its email shows one clear "check your
 * email" panel naming the address, with resend, "Use a different email" and
 * "Sign in", instead of a success line inside a disabled form.
 *
 * Fix 4: an emailed link that comes back with the auth server's error (for
 * example `error_code=otp_expired`, which GoTrue uses for expired and for
 * already-used links) explains itself on the sign-in tab instead of a silent
 * bounce. The message comes only from the error on the return URL.
 */
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "@/lib/react-router-compat";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  signUp: vi.fn(),
  resend: vi.fn(),
  signInWithOtp: vi.fn(),
}));

vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));
vi.mock("@/hooks/usePageSeo", () => ({ usePageSeo: () => {} }));
vi.mock("@/lib/pricingAnalytics", () => ({ trackPricingEvent: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      signUp: (...args: unknown[]) => mocks.signUp(...args),
      resend: (...args: unknown[]) => mocks.resend(...args),
      signInWithPassword: vi.fn(),
      signInWithOtp: (...args: unknown[]) => mocks.signInWithOtp(...args),
      resetPasswordForEmail: vi.fn(),
    },
  },
}));
vi.mock("@/integrations/lovable/index", () => ({
  lovable: { auth: { signInWithOAuth: vi.fn() } },
}));

import Auth from "@/pages/Auth";
import { SIGNUP_CHECK_EMAIL_COPY } from "@/constants/signupVerificationCopy";
import { AUTH_LINK_ERROR_COPY } from "@/constants/authLinkErrorCopy";
import { classifyAuthLinkReturnHash } from "@/lib/authLinkErrorRules";
import { resetAuthLinkErrorAcknowledgement } from "@/lib/authLinkErrorNoticeService";
import {
  clearOAuthReturnHashRetention,
  OAUTH_RETURN_HASH_STASH_KEY,
} from "@/lib/oauthHashSessionConsumeRules";

const holder = () => window as unknown as Record<string, unknown>;
const EXPIRED =
  "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired";

beforeEach(() => {
  mocks.signUp.mockReset();
  mocks.signUp.mockResolvedValue({ data: { user: { id: "pending" }, session: null }, error: null });
  mocks.resend.mockReset();
  mocks.resend.mockResolvedValue({ data: {}, error: null });
  mocks.signInWithOtp.mockReset();
  mocks.signInWithOtp.mockResolvedValue({ data: {}, error: null });
  window.sessionStorage.clear();
  delete holder()[OAUTH_RETURN_HASH_STASH_KEY];
  clearOAuthReturnHashRetention();
  resetAuthLinkErrorAcknowledgement();
});

afterEach(() => {
  delete holder()[OAUTH_RETURN_HASH_STASH_KEY];
  clearOAuthReturnHashRetention();
});

function renderAuth(path = "/auth?mode=signup") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/auth" element={<Auth />} />
      </Routes>
    </MemoryRouter>,
  );
}

function submitSignup(email = "grower@example.com") {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "correct-horse-battery-staple" },
  });
  fireEvent.click(screen.getByLabelText(/I agree to the Terms of Service/));
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
}

describe("check-your-email panel (fix 3)", () => {
  it("replaces the signup form and names the address the link went to", async () => {
    renderAuth();
    submitSignup();
    const panel = await screen.findByTestId("signup-check-email");
    expect(
      within(panel).getByRole("heading", { name: SIGNUP_CHECK_EMAIL_COPY.heading }),
    ).toBeInTheDocument();
    expect(panel).toHaveTextContent("grower@example.com");
    expect(panel).toHaveTextContent(SIGNUP_CHECK_EMAIL_COPY.next);
    expect(screen.queryByRole("form", { name: "Create account" })).not.toBeInTheDocument();
  });

  it("resends the confirmation to the same address", async () => {
    renderAuth();
    submitSignup();
    const panel = await screen.findByTestId("signup-check-email");
    fireEvent.click(within(panel).getByRole("button", { name: /resend/i }));
    await waitFor(() => expect(mocks.resend).toHaveBeenCalledTimes(1));
    expect(mocks.resend).toHaveBeenCalledWith({ type: "signup", email: "grower@example.com" });
  });

  it("'Use a different email' brings the form back", async () => {
    renderAuth();
    submitSignup();
    const panel = await screen.findByTestId("signup-check-email");
    fireEvent.click(
      within(panel).getByRole("button", { name: SIGNUP_CHECK_EMAIL_COPY.differentEmail }),
    );
    expect(await screen.findByRole("form", { name: "Create account" })).toBeInTheDocument();
    expect(screen.queryByTestId("signup-check-email")).not.toBeInTheDocument();
  });

  it("'Sign in' moves to the sign-in tab", async () => {
    renderAuth();
    submitSignup();
    const panel = await screen.findByTestId("signup-check-email");
    fireEvent.click(
      within(panel).getByRole("button", { name: SIGNUP_CHECK_EMAIL_COPY.signInAction }),
    );
    expect(await screen.findByRole("form", { name: "Sign in" })).toBeInTheDocument();
  });

  it("does not show the panel when signup returns a session", async () => {
    mocks.signUp.mockResolvedValue({
      data: { user: { id: "u" }, session: { access_token: "test-only" } },
      error: null,
    });
    renderAuth();
    submitSignup();
    await waitFor(() => expect(mocks.signUp).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId("signup-check-email")).not.toBeInTheDocument();
  });
});

describe("classifyAuthLinkReturnHash (fix 4)", () => {
  it("reads otp_expired as expired or already used", () => {
    expect(classifyAuthLinkReturnHash(EXPIRED)).toBe("expired_or_used");
  });

  it("reads any other auth error as a failed link", () => {
    expect(classifyAuthLinkReturnHash("#error=server_error&error_code=unexpected_failure")).toBe(
      "failed",
    );
  });

  it("ignores session returns, plain anchors and recovery returns", () => {
    expect(
      classifyAuthLinkReturnHash(
        "#access_token=fixture-access-token-0123456789&refresh_token=fixture-refresh-0123",
      ),
    ).toBeNull();
    expect(classifyAuthLinkReturnHash("#pricing")).toBeNull();
    expect(classifyAuthLinkReturnHash("")).toBeNull();
    expect(classifyAuthLinkReturnHash(null)).toBeNull();
    expect(
      classifyAuthLinkReturnHash("#error=access_denied&error_code=otp_expired&type=recovery"),
    ).toBeNull();
  });
});

describe("expired or used link notice on the sign-in page (fix 4)", () => {
  it("explains an expired or already-used link", async () => {
    holder()[OAUTH_RETURN_HASH_STASH_KEY] = EXPIRED;
    renderAuth("/auth");
    const notice = await screen.findByTestId("auth-link-error");
    expect(notice).toHaveAttribute("role", "alert");
    expect(notice).toHaveTextContent(AUTH_LINK_ERROR_COPY.expired_or_used);
  });

  it("shows nothing when the return carried no error", async () => {
    renderAuth("/auth");
    await screen.findByRole("form", { name: "Sign in" });
    expect(screen.queryByTestId("auth-link-error")).not.toBeInTheDocument();
  });

  it("clears after a new sign-in link is requested", async () => {
    holder()[OAUTH_RETURN_HASH_STASH_KEY] = EXPIRED;
    renderAuth("/auth");
    await screen.findByTestId("auth-link-error");
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "grower@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));
    await waitFor(() => expect(mocks.signInWithOtp).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByTestId("auth-link-error")).not.toBeInTheDocument());
  });

  it("stays dismissed for the same return after Dismiss", async () => {
    holder()[OAUTH_RETURN_HASH_STASH_KEY] = EXPIRED;
    const first = renderAuth("/auth");
    fireEvent.click(await screen.findByRole("button", { name: "Dismiss" }));
    expect(screen.queryByTestId("auth-link-error")).not.toBeInTheDocument();
    first.unmount();
    renderAuth("/auth");
    await screen.findByRole("form", { name: "Sign in" });
    expect(screen.queryByTestId("auth-link-error")).not.toBeInTheDocument();
  });
});
