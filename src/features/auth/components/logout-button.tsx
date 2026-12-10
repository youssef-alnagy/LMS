"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useLogout } from "../hooks/use-logout";

export function LogoutButton() {
  const t = useTranslations();
  const logout = useLogout();

  return (
    <Button
      variant="outline"
      leftIcon={<LogOut className="size-4" aria-hidden />}
      loading={logout.isPending}
      onClick={() => logout.mutate({})}
    >
      {t("auth.logout.label")}
    </Button>
  );
}
