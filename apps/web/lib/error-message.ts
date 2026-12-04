import { useTranslations } from "next-intl";
import { isApiError } from "./api";

type ErrorsT = (key: string, values?: Record<string, string | number>) => string;

/**
 * Message for a thrown value in the visitor's language. Errors this client writes itself (offline, 401...)
 * are translated; a message from the API is shown as the API sent it (the API speaks English).
 */
export function translateError(error: unknown, t: ErrorsT): string {
  if (isApiError(error) && error.code) return t(error.code, { status: error.status });
  if (error instanceof Error && error.message) return error.message;
  return t("generic");
}

/** `const errorText = useErrorMessage(); setError(errorText(err));` */
export function useErrorMessage(): (error: unknown) => string {
  const t = useTranslations("common.errors") as unknown as ErrorsT;
  return (error) => translateError(error, t);
}
