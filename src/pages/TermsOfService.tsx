import { TERMS_PAGE_COPY_LAST_UPDATED } from "@/constants/agreements";
import { LegalPageShell } from "./legal/LegalPageShell";

export default function TermsOfService() {
  return (
    <LegalPageShell
      title="Terms of Service"
      lastUpdated={TERMS_PAGE_COPY_LAST_UPDATED}
      path="/terms"
      description="Terms of Service for Verdant Grow Diary — seller identity, Paddle Merchant of Record disclosure, acceptable use, and plain-language liability terms."
    >
      <h2>1. Who you are contracting with</h2>
      <p>
        Verdant Grow Diary ("Verdant", "the Service", "we", "us") is operated by{" "}
        <strong>Matthew Tyler Cheek</strong>, an individual sole proprietor (the "Seller"). By
        creating an account or using the Service, you agree to these Terms of Service.
      </p>

      <h2>2. Acceptance</h2>
      <p>
        Your continued use of the Service constitutes your acceptance of these Terms. If you do not
        agree, do not use the Service. You must be of legal age in your jurisdiction, and if you use
        the Service on behalf of an organization, you represent that you have authority to bind it.
      </p>

      <h2>3. What Verdant is</h2>
      <p>
        Verdant is a software-only grow-diary and sensor-truth platform for cultivators. Verdant is
        not a physical product, does not sell cannabis, seeds, or cultivation equipment, and reads
        data only. It does not control lights, fans, irrigation or any other connected hardware.
      </p>

      <h2>4. Acceptable use</h2>
      <p>You must not misuse the Service. In particular you must not:</p>
      <ul>
        <li>use the Service in violation of any applicable law;</li>
        <li>attempt fraud, spam, or abusive activity;</li>
        <li>infringe intellectual property or privacy rights;</li>
        <li>
          probe, scan, scrape, or interfere with the security or integrity of the Service or its
          infrastructure;
        </li>
        <li>upload malware or harmful code.</li>
        <li>
          use the Service to plan, record or support any cultivation that is not lawful where you
          grow. You are responsible for following the laws that apply to you.
        </li>
      </ul>

      <h2>5. Account credentials and accuracy</h2>
      <p>
        You are responsible for keeping your credentials confidential and for all activity under
        your account. You agree to provide accurate information and to keep it up to date.
      </p>

      <h2>6. Intellectual property</h2>
      <p>
        The Seller retains all right, title, and interest in the Service, including its software,
        documentation, and branding. You are granted a limited, non-exclusive, non-transferable
        right to use the Service within the plan you have selected. You must not reverse engineer,
        resell, redistribute, or circumvent technical limits.
      </p>

      <h2>7. Your content</h2>
      <p>
        You retain ownership of the diary entries, photos, sensor data, and other content you
        upload. You grant the Seller a limited license to host and process that content solely to
        provide the Service to you.
      </p>

      <h2>8. Payments, subscriptions, and taxes</h2>
      <p>
        Our order process is conducted by our online reseller{" "}
        <a href="https://www.paddle.com" target="_blank" rel="noopener noreferrer">
          Paddle.com
        </a>
        . Paddle.com is the Merchant of Record for all our orders. Paddle provides all customer
        service inquiries and handles returns.
      </p>
      <p>
        Payment, billing, tax, cancellation, and refund mechanics are governed by{" "}
        <a
          href="https://www.paddle.com/legal/checkout-buyer-terms"
          target="_blank"
          rel="noopener noreferrer"
        >
          Paddle's Checkout Buyer Terms
        </a>
        . Subscriptions renew automatically for the same period unless canceled before renewal.
      </p>

      <h2>9. Service level</h2>
      <p>
        The Service is provided on an "as is" and "as available" basis. We do not guarantee that the
        Service will be uninterrupted, error-free, or that any specific result will be achieved. To
        the fullest extent permitted by law, all implied warranties (including merchantability and
        fitness for a particular purpose) are disclaimed.
      </p>

      <h2>10. AI features and cautious guidance</h2>
      <p>
        Verdant offers optional AI-assisted plant-care suggestions (for example "AI Plant Check" and
        "AI Coach"). Outputs may be inaccurate, incomplete, or outdated. They are informational
        only, are not professional agricultural or horticultural advice, and never give advice about
        human health or medical use. You are responsible for verifying outputs before acting on
        them. Verdant does not control lights, fans, irrigation or any other connected hardware.
      </p>
      <p>
        You must not use the AI features to generate illegal content, hate speech, malware, or
        content that infringes another person's rights. You are responsible for your prompts, your
        uploaded content, and how you use any output. We may filter or refuse outputs and may
        suspend accounts for repeated misuse.
      </p>

      <h2>11. Suspension and termination</h2>
      <p>
        We may suspend or terminate access for material breach, non-payment, security or fraud risk,
        or repeated or serious policy violations. You may cancel your subscription at any time via
        the payment provider's customer portal.
      </p>

      <h2>12. Liability</h2>
      <p>
        To the fullest extent permitted by law, our aggregate liability to you for any claim arising
        out of or related to the Service is limited to the fees you paid us in the twelve (12)
        months preceding the event giving rise to the claim. We are not liable for indirect,
        consequential, or special damages, including loss of profits, data, crop yield, or goodwill.
        Nothing in these Terms limits liability that cannot be excluded by applicable law (such as
        liability for fraud, death, or personal injury caused by negligence).
      </p>

      <h2>13. Indemnity</h2>
      <p>
        You agree to indemnify the Seller against third-party claims arising from your content, your
        unlawful use of the Service, or your breach of these Terms.
      </p>

      <h2>14. Consequences of termination</h2>
      <p>
        On termination, your access to the Service ends. You may request an export of your grow data
        for a reasonable period before deletion.
      </p>

      <h2>15. Governing law</h2>
      <p>
        These Terms are governed by the laws of the Seller's jurisdiction (United States). Any
        dispute will be resolved in the courts of that jurisdiction, unless applicable
        consumer-protection law provides otherwise.
      </p>

      <h2>16. Assignment and force majeure</h2>
      <p>
        You may not assign these Terms without our consent. We may assign them in connection with a
        merger, acquisition, or reorganization. We are not liable for delays or failures caused by
        events beyond our reasonable control.
      </p>

      <h2>17. Changes to these Terms</h2>
      <p>
        We may update these Terms from time to time. Material changes will be communicated in-app or
        by email. Continued use after the effective date constitutes acceptance.
      </p>

      <h2>18. Contact</h2>
      <p>
        Matthew Tyler Cheek — Verdant Grow Diary. Email:{" "}
        <a href="mailto:support@verdantgrowdiary.com">support@verdantgrowdiary.com</a>.
      </p>
    </LegalPageShell>
  );
}
