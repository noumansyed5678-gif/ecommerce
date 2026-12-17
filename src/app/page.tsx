import BottomNav from "@/components/BottomNav";
import HomeView from "./HomeView";

// Pages wait for the sign-in check in AuthProvider, so they can't be instant.
export const instant = false;

export default function Home() {
  return (
    <>
      <HomeView />
      <BottomNav />
    </>
  );
}
