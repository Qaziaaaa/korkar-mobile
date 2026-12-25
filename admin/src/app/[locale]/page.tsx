import { redirect } from "@/i18n/navigation";

export default function HomePage() {
  redirect({ href: "/admin/dashboard", locale: "en" });
}