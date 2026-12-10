import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/ui/page-header";

/** Stand-in for pages that later phases build. `titleKey` is a key under the `nav` namespace. */
export function ComingSoon({ titleKey }: { titleKey: string }) {
  const tn = useTranslations("nav");
  const t = useTranslations("shell");
  return <PageHeader title={tn(titleKey)} description={t("comingSoon")} />;
}
