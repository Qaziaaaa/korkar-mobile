import { Redirect } from "expo-router";
import { getActivePortalRole, getAccessToken } from "@/lib/auth-storage";
import { getCachedActiveAsapJob } from "@/lib/post-job-draft";

export default function Index() {
  const role = getActivePortalRole();
  const token = role ? getAccessToken(role) : null;

  if (token && role === "WORKER") {
    return <Redirect href="/(worker)/dashboard" />;
  }
  if (token && role === "CUSTOMER") {
    if (getCachedActiveAsapJob()?.jobId) {
      return <Redirect href="/(customer)/post-job" />;
    }
    return <Redirect href="/(customer)/dashboard" />;
  }
  return <Redirect href="/(auth)/login" />;
}

