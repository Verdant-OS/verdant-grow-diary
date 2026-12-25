import { createFileRoute } from "@tanstack/react-router";
import PhoneTestReport from "@/components/PhoneTestReport";

export const Route = createFileRoute("/phone-test-report")({
  head: () => ({
    meta: [
      { title: "Week 1 Phone-Test Report | Verdant" },
      {
        name: "description",
        content:
          "Fill out Verdant’s Week 1 phone checklist and copy your report. Reports are not stored.",
      },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Week 1 Phone-Test Report | Verdant" },
      { property: "og:description", content: "A copy-only phone testing checklist for Verdant." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PhoneTestReport,
});
