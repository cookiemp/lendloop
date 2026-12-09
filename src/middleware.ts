import { clerkMiddleware } from "@clerk/nextjs/server";

// Public catalog at "/" is intentionally unauthenticated and backed by
// Convex's minimized `tools.listPublic` query. All protected mutations and
// queries enforce auth + RBAC server-side inside Convex via Clerk JWT.
export default clerkMiddleware();

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
