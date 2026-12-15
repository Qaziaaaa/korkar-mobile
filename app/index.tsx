import { Redirect } from "expo-router";
import { getActivePortalRole, getAccessToken } from "@/lib/auth-storage";

export default function Index() {
  const role = getActivePortalRole();
  const token = role ? getAccessToken(role) : null;

  if (token && role === "WORKER") {
    return <Redirect href="/(worker)/dashboard" />;
  }
  return <Redirect href="/(customer)/dashboard" />;
}

