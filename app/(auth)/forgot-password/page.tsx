import { redirect } from "next/navigation";

// Forgot password now lives inside the login page, swapping in place of the form
export default function ForgotPasswordPage() {
  redirect("/login?forgot=1");
}
