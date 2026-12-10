"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { homePathFor, safeReturnPath } from "../auth.paths";
import { loginSchema } from "../auth.schemas";
import { authApi } from "../client/auth.api";

type LoginValues = { email: string; password: string };

/** Return paths may arrive with a locale prefix (from the proxy); the i18n router adds its own. */
function withoutLocalePrefix(path: string): string {
  return path.replace(/^\/(ar|en)(?=\/|$)/, "") || "/";
}

export function LoginForm({ next }: { next?: string | null }) {
  const t = useTranslations("auth");
  const router = useRouter();
  const queryClient = useQueryClient();

  const fields: FieldConfig<LoginValues>[] = [
    { type: "email", name: "email", label: t("fields.email"), autoComplete: "username" },
    { type: "password", name: "password", label: t("fields.password"), autoComplete: "current-password" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <CustomForm
        schema={loginSchema}
        defaultValues={{ email: "", password: "" }}
        fields={fields}
        submitEndpoint={authApi.login}
        submitLabel={t("login.submit")}
        actionsAlign="start"
        className="[&_[type=submit]]:w-full"
        onSuccess={(user) => {
          queryClient.clear();
          const safe = safeReturnPath(next);
          // Continue in the user's saved language, whatever language the login page was in.
          router.replace(safe ? withoutLocalePrefix(safe) : homePathFor(user.role), {
            locale: user.preferredLanguage,
          });
          router.refresh();
        }}
      />
      <div className="flex flex-col gap-2 text-center text-sm text-muted-foreground">
        <Link href="/forgot-password" className="font-medium text-primary hover:underline">
          {t("login.forgot")}
        </Link>
        <p>
          {t("login.noAccount")}{" "}
          <Link href="/register" className="font-medium text-primary hover:underline">
            {t("login.registerLink")}
          </Link>
        </p>
      </div>
    </div>
  );
}
