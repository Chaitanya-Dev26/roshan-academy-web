// What went wrong, in plain English. Every sentence is here, once: Admin → Problems shows it with the student's name,
// and the emails (Sentry) say "A student" instead. Pure, so that every text can be checked in a test.

/** What the sentences need to know. Never put a name, an email, a phone number or card details in here: it's sent to Sentry. */
export type Details = {
  /** e.g. "Starter · Monthly" */
  plan?: string;
  paise?: number;
  /** How they paid: "UPI", "card"… */
  method?: string;
  /** Why it failed, as a whole sentence */
  reason?: string;
  /** What Razorpay did instead of helping, after the word "Razorpay": "didn't answer" */
  answer?: string;
  /** What it's about when it isn't a plan, e.g. "PhonePe" or the title of a video */
  what?: string;
  /** Our name for a page (lib/places.ts), e.g. "Billing page" */
  page?: string;
  /** Who it was, when it wasn't a student */
  by?: "admin" | "visitor";
  /** What to do, when that depends on the reason */
  fix?: string;
  count?: number;
  /** Answer before this day, e.g. "3 Jan 2027" */
  until?: string;
  /** The student's own decision or mistake (cancelled, wrong code), so it says nothing about the website */
  own?: boolean;
};

export type Words = {
  title: string;
  happened: string;
  /** What the student sees meanwhile */
  sees?: string;
  todo: string;
};

type Problem = {
  /** Someone has to look: we send an email, and it stays under "Needs you" until it's solved. The others are only in the admin. */
  needsYou: boolean;
  /** One email a day for everyone together, because the cause is the same for all of them */
  shared?: true;
  words: (d: Details, who: string) => Words;
};

const inr = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
/** "₹999 for Starter · Monthly" */
const price = (d: Details) => [d.paise ? inr(d.paise) : "", d.plan ?? ""].filter(Boolean).join(" for ") || "a plan";
/** “How the market works” */
const titled = (d: Details) => (d.what ? `“${d.what}”` : "a sub module");
const person = (d: Details, who: string) => (d.by === "admin" ? "An admin" : d.by === "visitor" ? "A visitor who isn't logged in" : who);
const answered = (d: Details) => `Razorpay ${d.answer ?? "didn't answer"}`;

// What the pages really say, so that you can recognise it when a student sends you a screenshot
const CHECKING = "“We're checking your payment with Razorpay. If money was taken, your plan shows up here within a few minutes. Please don't pay again.”";
const TRY_LATER = "“Razorpay isn't answering right now. Nothing was charged. Please try again in a minute.”";

export const problems = {
  // ------------------------------------------------------------ paying
  "paid-no-answer": {
    needsYou: true,
    words: (d, who) => ({
      title: `${who} paid, but Razorpay isn't answering. Their plan isn't open yet.`,
      happened: `They finished paying ${price(d)}. The website then asked Razorpay for a minute if the money arrived, but ${answered(d)}.`,
      sees: CHECKING,
      todo: "Nothing for now: the plan opens by itself when Razorpay answers again. If this is still open in an hour, look for the payment in Razorpay and give the student access by hand.",
    }),
  },
  "paid-unconfirmed": {
    needsYou: true,
    words: (d, who) => ({
      title: `${who} paid, but Razorpay hasn't confirmed it yet. Their plan isn't open.`,
      happened: `They paid ${price(d)}, and after a minute Razorpay still says “not confirmed”. With UPI this can take a few minutes.`,
      sees: CHECKING,
      todo: "Wait 10 minutes: the plan usually opens by itself. If this is still open then, look for the payment in Razorpay. If the money arrived, give the student access by hand.",
    }),
  },
  "paid-unknown": {
    needsYou: true,
    words: (d) => ({
      title: "Someone paid for a plan that the website doesn't know.",
      happened: `Razorpay says ${price(d)} was paid on this website, but the plan isn't in our database. That happens when the student's account was deleted.`,
      todo: "Look for the payment in Razorpay. Cancel the plan there, so that nobody is charged again, and refund it if the student can't use it.",
    }),
  },
  "paid-other-key": {
    needsYou: true,
    shared: true,
    words: (d, who) => ({
      title: `${who} paid and has access, but Razorpay signed the payment with another key.`,
      happened: `Razorpay signs every payment with our secret key. The signature for ${price(d)} doesn't match the key that the website uses. The website asked Razorpay directly: the payment is real, so the plan is open.`,
      sees: "Nothing unusual.",
      todo: "If the key was changed in the last 24 hours: nothing. If not, look in Razorpay under API Keys which keys are active.",
    }),
  },
  "two-plans": {
    needsYou: true,
    words: (d, who) => ({
      title: `${who} is paying for ${d.count && d.count > 2 ? d.count : "two"} plans at the same time.`,
      happened: "They have more than one running plan in Razorpay, and each of them is charged again when it renews.",
      todo: "Open the student and see which plans they have. Cancel and refund the one they don't want in Razorpay.",
    }),
  },
  "buy-no-answer": {
    needsYou: true,
    shared: true,
    words: (d, who) => ({
      title: `${who} wanted to buy a plan, but Razorpay isn't answering. Nothing was charged.`,
      happened: `They pressed the pay button for ${price(d)}. The website couldn't open the payment, because ${answered(d)}.`,
      sees: TRY_LATER,
      todo: "Nothing if it happens once. If it goes on, look at status.razorpay.com.",
    }),
  },
  "buy-refused": {
    needsYou: true,
    shared: true,
    words: (d, who) => ({
      title: `${who} wanted to buy a plan, but Razorpay refused. Nothing was charged.`,
      happened: `They pressed the pay button for ${price(d)}, but ${answered(d)}.`,
      sees: TRY_LATER,
      todo: "Tell your developer. Probably nobody can buy this plan until it's fixed.",
    }),
  },
  "razorpay-keys": {
    needsYou: true,
    words: () => ({
      title: "Razorpay doesn't accept the website's keys. Nobody can buy a plan.",
      happened: "Razorpay says that the key or its secret is wrong. That happens when the key was changed or deleted in Razorpay.",
      sees: TRY_LATER,
      todo: "Put the current key and secret from Razorpay into Vercel, then deploy again.",
    }),
  },
  "many-failed": {
    needsYou: true,
    words: (d) => ({
      title: "Several students couldn't pay in the last hour.",
      happened: `${d.count ?? "Several"} different students tried to pay and it didn't work. That's unusual, so something may be wrong at Razorpay or on the website.`,
      todo: "Look at the reasons under Problems → Good to know. Then look at status.razorpay.com, and try a payment yourself.",
    }),
  },
  "payment-failed": {
    needsYou: false,
    words: (d, who) => ({
      title: `${who}'s ${d.method ? `${d.method} ` : ""}payment failed.`,
      happened: `${d.reason ?? "Razorpay didn't say why."} They wanted to pay ${price(d)}.`,
      sees: "The reason in Razorpay's window, and a button to try again.",
      todo: "Nothing. They can try again or pay another way.",
    }),
  },
  "window-blocked": {
    needsYou: false,
    words: (d, who) => ({
      title: `${who} couldn't open the payment window. Nothing was charged.`,
      happened: `They pressed the pay button for ${price(d)}, but Razorpay's window didn't load in their browser. The usual reasons are an ad blocker or a bad connection.`,
      sees: "“Couldn't open the payment window. Check your connection and try again.”",
      todo: "Nothing. If they write to you, ask them to turn off their ad blocker or to try another browser.",
    }),
  },

  // ------------------------------------------------------------ a running plan
  "cancel-no-answer": {
    needsYou: true,
    words: (d, who) => ({
      title: `${who} wanted to cancel, but Razorpay isn't answering. Their plan is still running.`,
      happened: `They pressed “Cancel plan” for ${d.plan ?? "their plan"}, but ${answered(d)}.`,
      sees: "“Razorpay couldn't cancel this plan right now. Please try again in a minute.”",
      todo: "Nothing if they try again. If this is still open tomorrow, cancel the plan in Razorpay by hand, so that they aren't charged again.",
    }),
  },
  "cancel-unknown": {
    needsYou: true,
    words: (d, who) => ({
      title: `${who} wants to cancel, but the website can't stop their plan. Please cancel it in Razorpay by hand.`,
      happened: `Razorpay doesn't know ${d.plan ? `their plan (${d.plan})` : "their plan"} with the keys that the website uses now. It was probably bought with other keys.`,
      sees: "“We couldn't cancel this plan. Please contact us and we'll do it for you.”",
      todo: "Log in to Razorpay, search for the number that starts with sub_ below, and cancel it.",
    }),
  },
  "refund-still-running": {
    needsYou: true,
    words: (d, who) => ({
      title: `${who} got their money back, but their plan is still running in Razorpay. They could be charged again.`,
      happened: `The payment for ${price(d)} went back, so their access has ended. The website then tried to stop the plan, but ${answered(d)}.`,
      todo: "Cancel the plan in Razorpay by hand. The website also tries again whenever the student opens Billing.",
    }),
  },
  "dispute-open": {
    needsYou: true,
    words: (d, who) => ({
      title: `${who} told their bank that a payment was wrong. The bank may take the money back.`,
      happened: `It's about ${price(d)}. Razorpay calls this a dispute.`,
      todo: `Open Disputes in Razorpay and answer${d.until ? ` before ${d.until}` : " soon"}. Without an answer, the bank takes the money back.`,
    }),
  },
  "dispute-lost": {
    needsYou: false,
    words: (d, who) => ({
      title: `${who} got their money back from the bank.`,
      happened: `The dispute about ${price(d)} is lost, so their access has ended and the plan is stopped.`,
      todo: "Nothing.",
    }),
  },
  "renewal-failed": {
    needsYou: false,
    words: (d, who) => ({
      title: `${who}'s renewal failed. Razorpay is trying again.`,
      happened: `${d.reason ? `${d.reason} ` : ""}It's about ${price(d)}. Razorpay tries again for a few days, and they can keep watching for 3 days.`,
      sees: "An email from us, and “Your last payment didn't go through” in Billing.",
      todo: "Nothing.",
    }),
  },
  "renewal-stopped": {
    needsYou: false,
    words: (d, who) => ({
      title: `${who}'s plan has stopped, because the renewal failed several times.`,
      happened: `${d.reason ? `${d.reason} ` : ""}Razorpay couldn't charge ${price(d)} and has stopped trying. They can't watch their modules any more.`,
      sees: "An email from us that says how to pay again.",
      todo: "Nothing. If you want to keep them, write to them.",
    }),
  },

  // ------------------------------------------------------------ Razorpay itself
  "webhook-secret": {
    needsYou: true,
    words: () => ({
      title: "Razorpay's messages are being refused, because the webhook secret is wrong.",
      happened: "Razorpay tells the website about every payment, renewal and refund. These messages are refused now, because the secret in Razorpay isn't the same as the one in Vercel.",
      sees: "Mostly nothing. But if someone closes the page right after paying, their plan only opens when they come back to Billing.",
      todo: "Set the same secret in Razorpay under Webhooks and in Vercel (RAZORPAY_WEBHOOK_SECRET), then deploy again.",
    }),
  },
  "webhook-incomplete": {
    needsYou: false,
    words: (d) => ({
      title: "The website couldn't finish a message from Razorpay. Razorpay will send it again.",
      happened: `It was about ${d.what ?? "a plan"}. The website asks Razorpay about every message to be sure, and this time ${answered(d)}.`,
      todo: "Nothing. Razorpay repeats it for 24 hours.",
    }),
  },
  "bill-unreadable": {
    needsYou: false,
    words: (d, who) => ({
      title: `${who}'s last payment may be missing from the list.`,
      happened: `The website couldn't read the bill, because ${answered(d)}. Their plan isn't affected.`,
      todo: "Nothing. The website looks again when they open Billing.",
    }),
  },
  "billing-no-answer": {
    needsYou: false,
    words: (d, who) => ({
      title: "Razorpay isn't answering, so a Billing page may be out of date.",
      happened: `${who} opened Billing. The website couldn't ask Razorpay for news, because ${answered(d)}, so it shows what it knew before.`,
      todo: "Nothing. It's right again as soon as Razorpay answers.",
    }),
  },
  "pay-method-down": {
    needsYou: true,
    words: (d) => ({
      title: `${d.what ?? "UPI"} payments aren't working at Razorpay right now.`,
      happened: `Razorpay says that ${d.what ?? "UPI"} payments are failing for everyone. It's not your website.`,
      sees: "A warning in Razorpay's window, or their payment fails.",
      todo: `Nothing. Students can still pay by ${d.what === "Card" ? "UPI" : "card"}. This closes by itself when Razorpay says that it's over.`,
    }),
  },
  "pay-method-problems": {
    needsYou: false,
    words: (d) => ({
      title: `Payments with ${d.what ?? "one UPI app"} are having problems right now.`,
      happened: `Razorpay says that some payments with ${d.what ?? "one UPI app"} are failing. It's not your website.`,
      sees: "A warning in Razorpay's window, or their payment fails.",
      todo: "Nothing. Every other way to pay still works.",
    }),
  },

  // ------------------------------------------------------------ videos
  "bunny-down": {
    needsYou: true,
    shared: true,
    words: (d) => ({
      title: "The video service (Bunny) isn't working right now. New videos can't be uploaded.",
      happened: `The website asked Bunny about a video, but Bunny ${d.answer ?? "didn't answer"}.`,
      sees: "Usually nothing: videos that are ready keep playing.",
      todo: "Try again in 10 minutes. If it goes on, look at status.bunny.net and into your Bunny account (is it paid?). This closes by itself when Bunny works again.",
    }),
  },
  "bunny-keys": {
    needsYou: true,
    words: () => ({
      title: "Bunny doesn't accept the website's key. New videos can't be uploaded.",
      happened: "Bunny says that the key is wrong. That happens when the key was changed in Bunny.",
      sees: "Usually nothing: videos that are ready keep playing.",
      todo: "Copy the API key from Bunny (Stream → your library → API) into Vercel (BUNNY_STREAM_API_KEY), then deploy again.",
    }),
  },
  "video-failed": {
    needsYou: true,
    words: (d) => ({
      title: `The video for ${titled(d)} couldn't be prepared.`,
      happened: "It was uploaded, but Bunny couldn't turn it into a video that plays. Usually the file is damaged or in an unusual format.",
      sees: "“Video coming soon”, or still the old video if this one was to replace it.",
      todo: "Check that the file plays on your computer, then upload it again in Modules. MP4 works best.",
    }),
  },
  "video-missing": {
    needsYou: true,
    words: (d) => ({
      title: `Nobody can watch ${titled(d)}: its video isn't in Bunny any more.`,
      happened: "A student opened it and the video didn't start. The website then asked Bunny, which doesn't have this video. It was probably deleted there.",
      sees: "A black box with “404 Not Found” where the video should be.",
      todo: "Upload the video again in Modules.",
    }),
  },
  "videos-down": {
    needsYou: true,
    words: (d) => ({
      title: d.count ? "Videos don't start for several students." : "Bunny refuses to play the videos. Probably nobody can watch.",
      happened: d.count
        ? `${d.count} different students opened a video in the last hour and it didn't start.`
        : "A student opened a video and it didn't start. The website then tried it itself, and Bunny refused it too.",
      sees: "A video that keeps loading, or a black box with “403 Forbidden”.",
      todo: d.count
        ? "Open a video yourself. If it doesn't start for you either, look at status.bunny.net and into your Bunny account (is it paid?)."
        : "Look in Bunny under Security. Your website must be in the allowed domains, and the token key must be the same as in Vercel (BUNNY_STREAM_TOKEN_KEY).",
    }),
  },
  "video-not-starting": {
    needsYou: false,
    words: (d, who) => ({
      title: `A video didn't start for ${who === "A student" ? "a student" : who}.`,
      happened: `They opened ${titled(d)}, and after 25 seconds the player still wasn't there. Bunny does have the video, so the usual reasons are a slow connection or an ad blocker.`,
      sees: "An empty or loading player.",
      todo: "Nothing. If they write to you, ask them to reload the page, turn off their ad blocker or try another browser.",
    }),
  },
  "upload-stopped": {
    needsYou: false,
    words: (d) => ({
      title: `The upload of the video for ${titled(d)} stopped.`,
      happened: "The connection to Bunny broke off and several new tries didn't help.",
      sees: "“Video coming soon”, or still the old video if this one was to replace it.",
      todo: "Open the sub module and choose the same file again. It goes on where it stopped.",
    }),
  },

  // ------------------------------------------------------------ emails to students
  "email-failed": {
    needsYou: true,
    shared: true,
    words: (d, who) => ({
      title: `${who} didn't get ${d.what ?? "an email"}.`,
      happened: d.reason ?? "Resend, which sends our emails, didn't answer.",
      sees: "The website says that the email is on its way, but it never arrives.",
      todo: d.fix ?? "They can ask for it again on the website. If it goes on, look at resend-status.com.",
    }),
  },

  // ------------------------------------------------------------ logging in
  "login-down": {
    needsYou: true,
    words: () => ({
      title: "Logging in or signing up isn't working.",
      happened: "Someone tried it, and the website had an error of its own. It wasn't a wrong password.",
      sees: "“Something went wrong. Please try again.”",
      todo: "Try to log in yourself in a private window. If it doesn't work, tell your developer.",
    }),
  },
  "google-down": {
    needsYou: true,
    words: () => ({
      title: "Logging in with Google isn't working.",
      happened: "Someone chose their Google account, but the website and Google couldn't finish the login. That happens when the Google secret was changed or deleted.",
      sees: "“Google sign-in didn't complete. Please try again.”",
      todo: "Try it yourself in a private window. If it fails, compare the client secret in the Google Cloud Console with GOOGLE_CLIENT_SECRET in Vercel.",
    }),
  },
  "google-one": {
    needsYou: false,
    words: (d) => ({
      title: "Someone couldn't log in with Google.",
      happened: d.reason ?? "Google login works, but not for this account.",
      sees: "The login page, with a message that Google login didn't work for them.",
      todo: "Nothing. If they write to you and have an unfinished sign-up with the same email, ask your developer to remove it. Then Google works.",
    }),
  },

  // ------------------------------------------------------------ the website
  "page-crashed": {
    needsYou: true,
    words: (d, who) => ({
      title: `The ${d.page ?? "page"} crashed.`,
      happened: `${person(d, who)} opened it, and the website had an error.`,
      sees: "“Something went wrong”, with a button to try again.",
      todo: "Open the page yourself. If it works, it was probably a one-time thing. If not, tell your developer.",
    }),
  },
  "button-failed": {
    needsYou: true,
    words: (d, who) => ({
      title: `A button on the ${d.page ?? "website"} didn't work.`,
      happened: `${person(d, who)} pressed something there or sent a form, and the website had an error.`,
      sees: "A message that it didn't work, or “Something went wrong”.",
      todo: "Try it yourself on that page. If it fails for you too, tell your developer.",
    }),
  },
  "part-failed": {
    needsYou: true,
    words: (d) => ({
      title: `${d.what ?? "Something in the background"} didn't work.`,
      happened: "The website had an error that it didn't expect.",
      todo: "Nothing if it happens once. If it's still counting up tomorrow, tell your developer.",
    }),
  },
  "browser-error": {
    needsYou: false,
    words: (d, who) => ({
      title: `Something small went wrong on the ${d.page ?? "website"}.`,
      happened: `There was an error in the browser of ${d.by || who === "A student" ? person(d, "A student").replace(/^A/, "a") : who}. The page itself stayed open.`,
      sees: "Often nothing. Sometimes a button that doesn't react.",
      todo: "Nothing if it happens once. If it keeps counting up, tell your developer.",
    }),
  },
  "db-down": {
    needsYou: true,
    words: () => ({
      title: "The database isn't answering. Pages on the website fail until it's back.",
      happened: "The website couldn't reach its database (Neon), so a page or a button didn't work.",
      sees: "“Something went wrong. Please try again.” On the payment pages also: “If you've just paid, your payment isn't lost.”",
      todo: "Wait 5 minutes and open the website. If it still fails, look at neonstatus.com and into your Neon account.",
    }),
  },
} satisfies Record<string, Problem>;

export type ProblemKind = keyof typeof problems;
export const problemKinds = Object.keys(problems) as ProblemKind[];
export const isProblemKind = (kind: string): kind is ProblemKind => Object.hasOwn(problems, kind);

export const needsYou = (kind: ProblemKind) => problems[kind].needsYou;
/** The sentences about one problem. Without a name it's "A student", which is what leaves our server. */
export const wordsFor = (kind: ProblemKind, d: Details, name?: string | null): Words => (problems[kind] as Problem).words(d, name || "A student");

/** The email and the page in Sentry. `site` is our address, for the links that only an admin can open. */
export function emailText(kind: ProblemKind, d: Details, about: { userId?: string | null; technical?: string; site: string; test?: boolean }) {
  const w = wordsFor(kind, d);
  return [
    `${about.test ? "Test: " : ""}${w.title}`,
    "",
    `What happened: ${w.happened}`,
    ...(w.sees ? ["", `The student sees: ${w.sees}`] : []),
    "",
    `What to do: ${w.todo}`,
    "",
    ...(about.userId ? [`Who: ${about.site}/admin/students/${about.userId}`] : []),
    `All problems: ${about.site}/admin/problems`,
    ...(about.technical ? ["", `For the developer: ${about.technical}`] : []),
  ].join("\n");
}

// ---------------------------------------------------------------- what Razorpay says, in words

/** What a request to Razorpay that didn't work means. Status 0: no answer at all. */
export function razorpayAnswer(e: { status: number; description?: string }): string {
  if (e.status === 0) return "didn't answer";
  if (e.status === 401) return "didn't accept the website's keys";
  if (e.status === 429) return "says there were too many requests at once";
  if (e.status >= 500) return `answered with an error (${e.status})`;
  if (e.status < 300) return "sent an answer that can't be read";
  return e.description ? `refused: “${e.description.slice(0, 200)}”` : `refused (${e.status})`;
}

/** Why Resend didn't send an email, and what helps (https://resend.com/docs/api-reference/errors) */
export function emailTrouble(e: { name?: string; message?: string; statusCode?: number | null }): Pick<Details, "reason" | "fix"> {
  const [name, said, status] = [e.name ?? "", e.message ?? "", e.statusCode ?? 0];
  if (/testing emails|verify a domain|domain is not verified/i.test(said))
    return { reason: "Resend, which sends our emails, only sends them to your own address until your domain is connected.", fix: "Connect your domain in Resend. Until then, students can log in with Google." };
  if (/api_key/.test(name) || status === 401) return { reason: "Resend, which sends our emails, doesn't accept the website's key.", fix: "Make a new key in Resend, put it into Vercel (RESEND_API_KEY), then deploy again." };
  if (/quota/.test(name)) return { reason: "The emails in your Resend plan are used up.", fix: "Wait until tomorrow, or choose a bigger plan in Resend." };
  if (status === 429) return { reason: "Too many emails were sent at the same moment.", fix: "Nothing. They can ask for it again on the website." };
  if (status === 422 || status === 400) return { reason: "Resend refused the email. Usually the address isn't a real one.", fix: "Look at the address. If it has a typing mistake, the student has to sign up again." };
  return status >= 500 ? { reason: `Resend, which sends our emails, answered with an error (${status}).` } : {};
}

/** Why Google login ended without a login: nothing for us (they stopped, or waited too long), only this account, or broken for everyone */
export function googleTrouble(code: string): { kind: "google-one" | "google-down"; reason?: string } | null {
  if (/^(access_denied|state_|please_restart)/.test(code)) return null;
  if (/^(account_not_linked|unable_to_link_account|account_already_linked)/.test(code)) return { kind: "google-one", reason: "They already have an account with this email and a password, but never confirmed the email. So the website can't be sure that both belong to the same person." };
  if (/^email_/.test(code)) return { kind: "google-one", reason: "Google didn't share a confirmed email address of this account." };
  if (/^(banned|signup_disabled)/i.test(code)) return { kind: "google-one", reason: "This account is blocked on the website." };
  return { kind: "google-down" };
}

const OTP = "The code from their bank (OTP) was wrong or too late.";
const PIN = "The UPI PIN was wrong or isn't set up.";
const LATE = "It wasn't confirmed in time.";
const DECLINED = "Their bank declined it.";
const NO_AUTOPAY = "Their card or UPI app can't be used for automatic payments.";
const TECHNICAL = "Their bank or UPI app had a technical problem.";

/** Razorpay's reasons (https://razorpay.com/docs/errors/payments/list/). `own` = the student's own decision or mistake. */
const reasons: Record<string, { text: string; own?: true }> = {
  payment_cancelled: { text: "They stopped it themselves.", own: true },
  incorrect_otp: { text: OTP, own: true },
  otp_expired: { text: OTP, own: true },
  otp_attempts_exceeded: { text: OTP, own: true },
  authentication_failed: { text: OTP, own: true },
  incorrect_pin: { text: PIN, own: true },
  pin_attempts_exceeded: { text: PIN, own: true },
  pin_not_set: { text: PIN, own: true },
  incorrect_cvv: { text: "The CVV of the card was wrong.", own: true },
  card_expired: { text: "Their card has expired.", own: true },
  insufficient_funds: { text: "There wasn't enough money in their account.", own: true },
  transaction_limit_exceeded: { text: "It was over the limit that their bank allows.", own: true },
  payment_timed_out: { text: LATE },
  payment_collect_request_expired: { text: LATE },
  request_timed_out: { text: LATE },
  card_declined: { text: DECLINED },
  payment_declined: { text: DECLINED },
  debit_declined: { text: DECLINED },
  authorisation_declined_by_psp: { text: DECLINED },
  payment_risk_check_failed: { text: "Their bank stopped it as a protection against fraud." },
  card_not_enrolled: { text: "Their card isn't enabled for online payments." },
  card_disabled_for_online_payments: { text: "Their card isn't enabled for online payments." },
  debit_instrument_inactive: { text: "Their card or account is blocked." },
  debit_instrument_blocked: { text: "Their card or account is blocked." },
  recurring_payment_not_enabled: { text: NO_AUTOPAY },
  upi_autopay_not_supported_on_psp: { text: NO_AUTOPAY },
  mandate_creation_declined: { text: NO_AUTOPAY },
  mandate_creation_failed: { text: NO_AUTOPAY },
  mandate_creation_expired: { text: LATE },
  mandate_creation_timeout: { text: LATE },
  bank_technical_error: { text: TECHNICAL },
  bank_not_available: { text: TECHNICAL },
  gateway_technical_error: { text: TECHNICAL },
  upi_app_technical_error: { text: TECHNICAL },
  psp_app_not_available: { text: TECHNICAL },
};

/** Why a payment failed. A reason we don't know is shown in Razorpay's own words. */
export function failureReason(p: { error_reason?: string | null; error_description?: string | null }): Pick<Details, "reason" | "own"> {
  const known = reasons[p.error_reason ?? ""];
  if (known) return { reason: known.text, ...(known.own && { own: true }) };
  const said = p.error_description?.trim().slice(0, 200);
  // "Payment failed" says nothing that the title doesn't
  if (said && !/^payment (failed|was unsuccessful)\.?$/i.test(said)) return { reason: `Razorpay says: “${said}”` };
  return { reason: p.error_reason === "payment_failed" ? "Their bank or UPI app didn't let it through, without saying why." : "Razorpay didn't say why." };
}

const methods: Record<string, string> = { upi: "UPI", card: "card", netbanking: "net banking", emandate: "net banking", wallet: "wallet" };
export const methodName = (method: string | null | undefined) => (method ? (methods[method] ?? method) : undefined);

const apps: Record<string, string> = { google_pay: "Google Pay", phonepe: "PhonePe", paytm: "Paytm", bhim: "BHIM" };
const networks: Record<string, string> = { VISA: "Visa cards", MC: "Mastercard", RUPAY: "RuPay cards", AMEX: "American Express", DICL: "Diners Club cards" };
const banks: Record<string, string> = { SBIN: "SBI", HDFC: "HDFC Bank", ICIC: "ICICI Bank", UTIB: "Axis Bank", KKBK: "Kotak Bank", PUNB: "PNB" };

/**
 * Razorpay tells us when a way to pay has problems (https://razorpay.com/docs/api/payments/downtime/entity/).
 * Null when it's nothing to tell anyone about: small problems, and ways to pay that plans don't use.
 */
export function payMethodTrouble(d: { method: string; severity?: string | null; instrument?: Record<string, unknown> | null }): { kind: "pay-method-down" | "pay-method-problems"; what: string } | null {
  if (d.severity === "low") return null;
  const on = (key: string) => (typeof d.instrument?.[key] === "string" ? (d.instrument[key] as string) : "");
  const some = (what: string) => ({ kind: "pay-method-problems" as const, what });
  const all = (what: string) => ({ kind: "pay-method-down" as const, what });
  if (d.method === "upi") {
    const [handle, app] = [on("vpa_handle"), on("psp")];
    if (handle === "ALL" || app === "ALL" || (!handle && !app && !on("flow"))) return all("UPI");
    if (app) return some(apps[app] ?? app);
    return handle ? some(`UPI addresses that end in @${handle.replace(/^@/, "")}`) : null;
  }
  if (d.method === "card") {
    const [network, bank] = [on("network"), on("issuer")];
    if (network === "ALL" || (!network && !bank)) return all("Card");
    return some(network ? (networks[network] ?? `${network} cards`) : `cards from ${banks[bank] ?? bank}`);
  }
  return null;
}
