import type { Metadata } from "next";
import LoginView from "./LoginView";

// Pages wait for the sign-in check in AuthProvider, so they can't be instant.
export const instant = false;

export const metadata: Metadata = { title: "Sign in · Gym Tracker" };

export default function LoginPage() {
  return <LoginView />;
}
