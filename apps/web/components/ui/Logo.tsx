import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

/** The wheel mark (Service-Grid-3) beside the wordmark. */
export function Logo({ className, size = "md" }: { className?: string; size?: "md" | "lg" }) {
  const t = useTranslations("common.ui");
  return (
    <Link
      href="/"
      aria-label={t("logoHome")}
      className={cn("group inline-flex items-center gap-2.5", className)}
    >
      <Image
        src="/image/Service-Grid-3.png"
        alt=""
        width={size === "lg" ? 44 : 34}
        height={size === "lg" ? 44 : 34}
        className="transition-transform duration-500 ease-out group-hover:rotate-[60deg]"
        priority
      />
      <span className="font-display leading-none">
        <span className={cn("block font-bold text-orange-500", size === "lg" ? "text-3xl" : "text-2xl")}>FIXXY</span>
        <span className={cn("block font-medium text-steel-200", size === "lg" ? "text-sm" : "text-[0.6875rem]")}>MOTORSERVICE</span>
      </span>
    </Link>
  );
}
