import { createAuthClient } from "better-auth/react";
import { adminClient } from "better-auth/client/plugins";

// Same-origin: no baseURL needed, requests go to /api/auth/*
export const authClient = createAuthClient({
  plugins: [adminClient()],
  fetchOptions: {
    // Without a connection fetch throws, and the form would wait forever. This way it gets an answer it can show.
    customFetchImpl: (url, init) => fetch(url, init).catch(() => Response.json({ message: "That didn't work. Check your connection and try again." }, { status: 503 })),
  },
});
