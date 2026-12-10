import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy notice">
      <ul>
        <li>We store your email address, your name, and what you add: recipes, stories, comments and photos.</li>
        <li>Your recipes and photos are visible only to members of the circles they are shared in. Photos are stored privately and shown through short-lived links.</li>
        <li>When you use &quot;Take a pic or upload recipes&quot;, the photo or PDF is sent to an AI model to read it. It is used only to draft your recipe.</li>
        <li>We use privacy-friendly page analytics (Vercel Web Analytics). There are no advertising trackers inside Circle Dish, and ads are never targeted on what your circles share.</li>
        <li>We don&apos;t sell your data.</li>
      </ul>
    </LegalPage>
  );
}
