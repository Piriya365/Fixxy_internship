"use client";

/**
 * The one icon set: Phosphor (MIT), regular weight, which draws at 1.5px on a 24px icon and so matches
 * the 1.5px linework of the UI. Call sites import from here, never from the package, so swapping
 * a glyph (or the set) is a one-file change. Named imports only, so unused icons are tree-shaken.
 */
import {
  ArrowRight,
  Calendar,
  Car,
  CarBattery,
  Check,
  Clock,
  DoorOpen,
  Engine,
  Eye,
  Fan,
  Gauge,
  Lightbulb,
  List,
  MagnifyingGlass,
  Minus,
  Moon,
  Package,
  Phone,
  Plus,
  ShieldCheck,
  ShoppingCart,
  SteeringWheel,
  Sun,
  Tire,
  Trash,
  User,
  Wrench,
  X,
  type Icon as PhosphorIcon,
  type IconWeight,
} from "@phosphor-icons/react";
import type { SVGProps } from "react";
import type { ServiceSlug } from "@fixxy/shared";

export type IconProps = Omit<SVGProps<SVGSVGElement>, "ref" | "color"> & {
  /** Pixel size; `width`/`height` still work so older call sites are unchanged. Default 20. */
  size?: number | string;
  weight?: IconWeight;
};

function wrap(Glyph: PhosphorIcon, displayName: string) {
  function Wrapped({ size, width, height, weight = "regular", ...rest }: IconProps) {
    return <Glyph weight={weight} size={size ?? width ?? height ?? 20} aria-hidden {...rest} />;
  }
  Wrapped.displayName = displayName;
  return Wrapped;
}

export const CartIcon = wrap(ShoppingCart, "CartIcon");
export const SearchIcon = wrap(MagnifyingGlass, "SearchIcon");
export const MenuIcon = wrap(List, "MenuIcon");
export const PlusIcon = wrap(Plus, "PlusIcon");
export const MinusIcon = wrap(Minus, "MinusIcon");
export const CheckIcon = wrap(Check, "CheckIcon");
export const CloseIcon = wrap(X, "CloseIcon");
export const ArrowIcon = wrap(ArrowRight, "ArrowIcon");
export const TrashIcon = wrap(Trash, "TrashIcon");
export const EyeIcon = wrap(Eye, "EyeIcon");
export const PhoneIcon = wrap(Phone, "PhoneIcon");
export const UserIcon = wrap(User, "UserIcon");
export const ShieldIcon = wrap(ShieldCheck, "ShieldIcon");
export const GaugeIcon = wrap(Gauge, "GaugeIcon");
export const CalendarIcon = wrap(Calendar, "CalendarIcon");
export const ClockIcon = wrap(Clock, "ClockIcon");
export const WrenchIcon = wrap(Wrench, "WrenchIcon");
export const CarIcon = wrap(Car, "CarIcon");
export const PackageIcon = wrap(Package, "PackageIcon");
export const SunIcon = wrap(Sun, "SunIcon");
export const MoonIcon = wrap(Moon, "MoonIcon");
export const LightsIcon = wrap(Lightbulb, "LightsIcon");
export const DoorIcon = wrap(DoorOpen, "DoorIcon");

export const EngineIcon = wrap(Engine, "EngineIcon");
export const SteeringIcon = wrap(SteeringWheel, "SteeringIcon");
export const BatteryIcon = wrap(CarBattery, "BatteryIcon");
export const TireIcon = wrap(Tire, "TireIcon");
export const CoolingIcon = wrap(Fan, "CoolingIcon");

/** Phosphor has no brake glyph: a drilled disc drawn in the same style (256 grid, 16-unit stroke). */
export function BrakeIcon({ size, width, height, weight: _weight, ...rest }: IconProps) {
  const px = size ?? width ?? height ?? 20;
  return (
    <svg
      viewBox="0 0 256 256"
      width={px}
      height={px}
      fill="none"
      stroke="currentColor"
      strokeWidth={16}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...rest}
    >
      <circle cx="128" cy="128" r="88" />
      <circle cx="128" cy="128" r="28" />
      <circle cx="128" cy="76" r="6" />
      <circle cx="173" cy="102" r="6" />
      <circle cx="173" cy="154" r="6" />
      <circle cx="128" cy="180" r="6" />
      <circle cx="83" cy="154" r="6" />
      <circle cx="83" cy="102" r="6" />
      <path d="M214 96a92 92 0 0 1 0 64" />
    </svg>
  );
}
BrakeIcon.displayName = "BrakeIcon";

const SERVICE_ICONS: Record<ServiceSlug, (props: IconProps) => React.JSX.Element> = {
  brake: BrakeIcon,
  engine: EngineIcon,
  tire: TireIcon,
  cooling: CoolingIcon,
  battery: BatteryIcon,
  steering: SteeringIcon,
};

/** The glyph for a service, from the shared catalog's slug. */
export function ServiceIcon({ slug, ...props }: IconProps & { slug: ServiceSlug }) {
  const Glyph = SERVICE_ICONS[slug];
  return <Glyph {...props} />;
}
