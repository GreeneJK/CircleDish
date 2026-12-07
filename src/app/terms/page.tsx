import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use">
      <p>Circle Dish is a private place for families and friends to keep and share recipes. By creating an account you agree to these terms.</p>
      <h2>Your recipes, your circles</h2>
      <ul>
        <li>You keep ownership of the recipes, stories and photos you add. You give Circle Dish permission to store them and show them to the members of the circles you share them with.</li>
        <li>When you add a recipe you choose <strong>Shareable</strong> (members may bring it into their other circles) or <strong>Private</strong> (it stays in the circles you put it in). Once a Shareable recipe is published it cannot be made Private again.</li>
        <li>Nothing you add is published on the open internet.</li>
      </ul>
      <h2>When you leave a circle or delete your account</h2>
      <ul>
        <li>If you leave a circle, the recipes you shared there stay in that circle. Its owner and admins can then edit or remove them.</li>
        <li>If you delete your account, your recipes are <strong>not deleted</strong>. They stay in the circles you shared them with, still visible only to those circles&apos; members, with your name kept as the person who added them.</li>
        <li>You can export your recipes at any time from your account page.</li>
      </ul>
      <h2>Be kind</h2>
      <p>Only add content you have the right to share, and don&apos;t use Circle Dish to harass anyone. Circle owners and admins can remove members and content from their circle.</p>
      <h2>No warranty</h2>
      <p>Circle Dish is provided as is. Keep your own copy of anything precious; the export on your account page makes that easy.</p>
    </LegalPage>
  );
}
