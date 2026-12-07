import "server-only";
import { siteUrl } from "@/lib/env";

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/**
 * Sends an invite through Resend when RESEND_API_KEY and EMAIL_FROM are set.
 * Returns "skipped" when email is not configured yet, so the UI can show the link instead.
 */
export async function sendInviteEmail(opts: { to: string; token: string; circleName: string; inviterName: string }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM; // e.g. "Circle Dish <hello@circledish.com>"
  if (!key || !from) return "skipped" as const;

  const link = `${siteUrl()}/join/${opts.token}`;
  const circle = escapeHtml(opts.circleName);
  const inviter = escapeHtml(opts.inviterName || "Someone in your family");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [opts.to],
      subject: `${opts.inviterName || "Your family"} invited you to ${opts.circleName} on Circle Dish`,
      text: `${opts.inviterName || "Someone"} invited you to join "${opts.circleName}" on Circle Dish, a private home for your family's recipes.\n\nJoin here: ${link}\n`,
      html: `<div style="font-family:Georgia,serif;font-size:18px;color:#2B2420;background:#FBF7F0;padding:24px">
<p>${inviter} invited you to join <strong>${circle}</strong> on Circle Dish, a private home for your family's recipes and the stories behind them.</p>
<p><a href="${link}" style="display:inline-block;background:#B5452B;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-family:Arial,sans-serif">Join ${circle}</a></p>
<p style="font-size:14px;color:#5c514a">No password needed. If the button doesn't work, open this link: ${link}</p></div>`,
    }),
  });
  return res.ok ? ("sent" as const) : ("failed" as const);
}
