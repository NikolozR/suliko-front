import { Resend } from "resend";
import { NextRequest, NextResponse } from "next/server";

const MAX_COMMENT = 1000;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/[\r\n]+/g, " ").trim().slice(0, max) : "";
}

/**
 * One NPS answer, mailed to the team (the same Resend setup as /api/contact).
 * Promoters 9-10, passives 7-8, detractors 0-6; the subject says which, so the
 * inbox can be filtered by it.
 */
export async function POST(request: NextRequest) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("RESEND_API_KEY is not configured");
    return NextResponse.json({ error: "Email service is not configured" }, { status: 500 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const score = body.score;
  if (typeof score !== "number" || !Number.isInteger(score) || score < 0 || score > 10) {
    return NextResponse.json({ error: "score must be an integer from 0 to 10" }, { status: 400 });
  }

  const comment = typeof body.comment === "string" ? body.comment.trim().slice(0, MAX_COMMENT) : "";
  const locale = clean(body.locale, 8);
  const page = clean(body.page, 200);
  const user = (body.user && typeof body.user === "object" ? body.user : {}) as Record<string, unknown>;
  const who = {
    id: clean(user.id, 80),
    name: clean(user.name, 120),
    email: clean(user.email, 160),
    phone: clean(user.phone, 40),
  };

  const category = score >= 9 ? "promoter" : score >= 7 ? "passive" : "detractor";
  const subject = `NPS ${score}/10 (${category})${who.name ? `: ${who.name}` : ""}`;

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev",
    to: [process.env.NPS_TO_EMAIL || process.env.RESEND_TO_EMAIL || "Info@suliko.ge"],
    ...(who.email ? { replyTo: who.email } : {}),
    subject,
    html: `
      <h2>NPS ${score}/10 (${category})</h2>
      <p>${comment ? escapeHtml(comment).replace(/\n/g, "<br>") : "<em>No comment</em>"}</p>
      <hr>
      <p><strong>User:</strong> ${escapeHtml(who.name || "unknown")} ${who.email ? `&lt;${escapeHtml(who.email)}&gt;` : ""}</p>
      <p><strong>Phone:</strong> ${escapeHtml(who.phone || "n/a")} &nbsp; <strong>Id:</strong> ${escapeHtml(who.id || "n/a")}</p>
      <p><strong>Language:</strong> ${escapeHtml(locale || "n/a")} &nbsp; <strong>Page:</strong> ${escapeHtml(page || "n/a")}</p>
    `,
    text: `NPS ${score}/10 (${category})\n\n${comment || "(no comment)"}\n\nUser: ${who.name || "unknown"} ${who.email}\nPhone: ${who.phone || "n/a"}\nId: ${who.id || "n/a"}\nLanguage: ${locale || "n/a"}\nPage: ${page || "n/a"}`,
  });

  if (error) {
    console.error("NPS email error:", error);
    return NextResponse.json({ error: "Failed to send" }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}
