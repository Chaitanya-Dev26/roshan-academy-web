import { after } from "next/server";
import { Resend } from "resend";
import { env } from "@/lib/env";

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

type Email = { to: string; subject: string; html: string; text: string };

async function deliver(email: Email) {
  if (!resend) {
    // Development fallback: print the email so links can be clicked from the terminal
    console.info(`\n✉️  [email] to=${email.to}\n   subject: ${email.subject}\n${email.text}\n`);
    return;
  }
  const { error } = await resend.emails.send({ from: env.EMAIL_FROM, ...email });
  if (error) console.error("[email] send failed", error);
}

/**
 * Send without blocking the response (Better Auth advises not awaiting sends, to avoid timing attacks).
 * `after` keeps serverless functions alive until the send finishes; outside a request we just fire it.
 */
export function sendEmail(email: Email) {
  const task = () => deliver(email).catch((e) => console.error("[email] send failed", e));
  try {
    after(task);
  } catch {
    void task();
  }
}

const brand = "Roshan Trading Academy";

function layout(heading: string, body: string, cta: { label: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#07080b;font-family:Inter,Arial,sans-serif;color:#f4f4f5">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 16px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#111318;border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:32px">
<tr><td style="font-size:13px;letter-spacing:.2em;font-weight:600">ROSHAN</td></tr>
<tr><td style="padding-top:24px;font-size:22px;font-weight:600">${heading}</td></tr>
<tr><td style="padding-top:12px;font-size:15px;line-height:1.6;color:#b4b8bf">${body}</td></tr>
<tr><td style="padding-top:28px"><a href="${cta.url}" style="display:inline-block;background:#2f5bff;color:#fff;text-decoration:none;padding:14px 24px;border-radius:999px;font-size:15px">${cta.label}</a></td></tr>
<tr><td style="padding-top:28px;font-size:12px;line-height:1.6;color:#7d828a">If the button doesn't work, paste this link into your browser:<br><span style="color:#b4b8bf;word-break:break-all">${cta.url}</span></td></tr>
</table>
<p style="font-size:12px;color:#7d828a;margin-top:20px">${brand}</p>
</td></tr></table></body></html>`;
}

export function verificationEmail(to: string, url: string): Email {
  return {
    to,
    subject: `Verify your email · ${brand}`,
    html: layout("Confirm your email", "Tap the button below to verify your email and finish creating your account. The link expires in 1 hour.", { label: "Verify email", url }),
    text: `Verify your email for ${brand}: ${url}\nThe link expires in 1 hour.`,
  };
}

export function resetPasswordEmail(to: string, url: string): Email {
  return {
    to,
    subject: `Reset your password · ${brand}`,
    html: layout("Reset your password", "We received a request to reset your password. If it wasn't you, you can ignore this email. The link expires in 1 hour.", { label: "Choose a new password", url }),
    text: `Reset your ${brand} password: ${url}\nIf you didn't ask for this, ignore this email.`,
  };
}

// ---------------- Billing (Phase 4) ----------------

export function paymentFailedEmail(to: string, planName: string, billingUrl: string): Email {
  return {
    to,
    subject: `Your payment didn't go through · ${brand}`,
    html: layout(
      "We couldn't renew your plan",
      `The renewal payment for your ${planName} plan failed. Razorpay will try again over the next few days and your lessons stay open meanwhile. Check that your card or UPI mandate is still active.`,
      { label: "Open billing", url: billingUrl },
    ),
    text: `The renewal payment for your ${planName} plan failed. Razorpay will retry over the next few days, and your access continues meanwhile.\nBilling: ${billingUrl}`,
  };
}

export function accessPausedEmail(to: string, planName: string, billingUrl: string): Email {
  return {
    to,
    subject: `Your plan is paused · ${brand}`,
    html: layout(
      "Your plan is paused",
      `We couldn't collect the payment for your ${planName} plan after several tries, so your access is paused. Choose a plan again any time to pick up where you left off. Your progress is saved.`,
      { label: "Choose a plan", url: billingUrl },
    ),
    text: `We couldn't collect the payment for your ${planName} plan, so your access is paused. Your progress is saved.\nChoose a plan: ${billingUrl}`,
  };
}

export function cancellationEmail(to: string, planName: string, endDate: string | null, billingUrl: string): Email {
  const until = endDate ? `You keep full access until ${endDate}, and you won't be charged again.` : "You won't be charged again.";
  return {
    to,
    subject: `Your plan is cancelled · ${brand}`,
    html: layout("Your plan is cancelled", `Your ${planName} plan has been cancelled. ${until} You can re-subscribe any time.`, { label: "Open billing", url: billingUrl }),
    text: `Your ${planName} plan has been cancelled. ${until}\nBilling: ${billingUrl}`,
  };
}
