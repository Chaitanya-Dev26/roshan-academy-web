import { after } from "next/server";
import { Resend } from "resend";
import { env } from "@/lib/env";
import { inShort } from "@/lib/problem-mail";
import { emailTrouble } from "@/lib/problem-texts";
import { solved, tell } from "@/lib/problems";

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

type Email = {
  /** After "They didn't get …", for the admin when it can't be sent */
  about: string;
  to: string;
  subject: string;
  html: string;
  text: string;
};

async function deliver({ about, ...email }: Email, userId: string) {
  if (!resend) {
    // Development fallback: print the email so links can be clicked from the terminal
    console.info(`\n✉️  [email] to=${email.to}\n   subject: ${email.subject}\n${email.text}\n`);
    return;
  }
  const { error } = await resend.emails.send({ from: env.EMAIL_FROM, ...email }).catch((e: unknown) => ({ error: { name: "no_answer", message: inShort(e), statusCode: null } }));
  if (!error) return solved({ kinds: ["email-failed"], userId });
  tell("email-failed", { userId, details: { what: about, ...emailTrouble(error) }, technical: inShort(`Resend: ${error.statusCode ?? "no status"} ${error.name}: ${error.message}`) });
}

/**
 * Send without blocking the response (Better Auth advises not awaiting sends, to avoid timing attacks).
 * `after` keeps serverless functions alive until the send finishes; outside a request we just fire it.
 */
export function sendEmail(email: Email, userId: string) {
  const task = () => deliver(email, userId);
  try {
    after(task);
  } catch {
    void task();
  }
}

const brand = "Roshan Trading Academy";

/** Black on white, like the site. Tables and inline styles, because that's all that every mail program understands. */
function layout(heading: string, body: string, cta: { label: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f5f5f5;font-family:Inter,Arial,sans-serif;color:#0a0a0a">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 16px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e5e5e5;border-radius:12px;padding:32px;text-align:left">
<tr><td style="font-size:18px;font-weight:700">Roshan</td></tr>
<tr><td style="padding-top:24px;font-size:22px;font-weight:600">${heading}</td></tr>
<tr><td style="padding-top:12px;font-size:15px;line-height:1.6;color:#525252">${body}</td></tr>
<tr><td style="padding-top:28px"><a href="${cta.url}" style="display:inline-block;background:#0a0a0a;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-size:15px;font-weight:500">${cta.label}</a></td></tr>
<tr><td style="padding-top:28px;font-size:13px;line-height:1.6;color:#6b6b6b">If the button doesn't work, paste this link into your browser:<br><span style="color:#525252;word-break:break-all">${cta.url}</span></td></tr>
</table>
<p style="font-size:13px;color:#6b6b6b;margin-top:20px">${brand}</p>
</td></tr></table></body></html>`;
}

export function verificationEmail(to: string, url: string): Email {
  return {
    about: "the email to confirm their account",
    to,
    subject: `Verify your email · ${brand}`,
    html: layout("Confirm your email", "Tap the button below to verify your email and finish creating your account. The link expires in 1 hour.", { label: "Verify email", url }),
    text: `Verify your email for ${brand}: ${url}\nThe link expires in 1 hour.`,
  };
}

export function resetPasswordEmail(to: string, url: string): Email {
  return {
    about: "the email to choose a new password",
    to,
    subject: `Reset your password · ${brand}`,
    html: layout("Reset your password", "We received a request to reset your password. If it wasn't you, you can ignore this email. The link expires in 1 hour.", { label: "Choose a new password", url }),
    text: `Reset your ${brand} password: ${url}\nIf you didn't ask for this, ignore this email.`,
  };
}

// ---------------- Billing (Phase 4) ----------------

export function paymentFailedEmail(to: string, planName: string, billingUrl: string): Email {
  return {
    about: "the email about their failed renewal",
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
    about: "the email that their plan has stopped",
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
  const until = endDate ? `You can watch your modules until ${endDate}, and you won't be charged again. The time you've already paid for isn't refunded.` : "You won't be charged again.";
  return {
    about: "the email about their cancelled plan",
    to,
    subject: `Your plan is cancelled · ${brand}`,
    html: layout("Your plan is cancelled", `Your ${planName} plan has been cancelled. ${until} You can buy a plan again ${endDate ? "after that" : "any time"}, and your progress stays saved.`, { label: "Open billing", url: billingUrl }),
    text: `Your ${planName} plan has been cancelled. ${until}\nBilling: ${billingUrl}`,
  };
}
