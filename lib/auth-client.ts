import { createAuthClient } from "better-auth/react";
import { adminClient } from "better-auth/client/plugins";

// Same-origin: no baseURL needed, requests go to /api/auth/*
export const authClient = createAuthClient({
  plugins: [adminClient()],
});
