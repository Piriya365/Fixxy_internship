import en_common from "@/messages/en/common.json";
import en_home from "@/messages/en/home.json";
import en_services from "@/messages/en/services.json";
import en_shop from "@/messages/en/shop.json";
import en_cart from "@/messages/en/cart.json";
import en_booking from "@/messages/en/booking.json";
import en_auth from "@/messages/en/auth.json";
import en_account from "@/messages/en/account.json";
import en_admin from "@/messages/en/admin.json";
import en_status from "@/messages/en/status.json";
import en_about from "@/messages/en/about.json";
import th_common from "@/messages/th/common.json";
import th_home from "@/messages/th/home.json";
import th_services from "@/messages/th/services.json";
import th_shop from "@/messages/th/shop.json";
import th_cart from "@/messages/th/cart.json";
import th_booking from "@/messages/th/booking.json";
import th_auth from "@/messages/th/auth.json";
import th_account from "@/messages/th/account.json";
import th_admin from "@/messages/th/admin.json";
import th_status from "@/messages/th/status.json";
import th_about from "@/messages/th/about.json";
import type { Locale } from "./routing";

/** One JSON file per area and locale, so each area's text can be edited on its own. */
const en = { common: en_common, home: en_home, services: en_services, shop: en_shop, cart: en_cart, booking: en_booking, auth: en_auth, account: en_account, admin: en_admin, status: en_status, about: en_about };
const th = { common: th_common, home: th_home, services: th_services, shop: th_shop, cart: th_cart, booking: th_booking, auth: th_auth, account: th_account, admin: th_admin, status: th_status, about: th_about };

export type Messages = typeof en;
export const MESSAGES: Record<Locale, Messages> = { en, th: th as Messages };
