import { getTranslations } from "next-intl/server";
import { translateError } from "./error-message";

/** Server components: `const errorText = await getErrorMessage();` */
export async function getErrorMessage(): Promise<(error: unknown) => string> {
  const t = await getTranslations("common.errors");
  return (error) => translateError(error, t as unknown as Parameters<typeof translateError>[1]);
}
