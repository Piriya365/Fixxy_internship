// Service catalog moved from the old Vue Home.vue serviceDetails object.
export interface ServiceInfo {
  slug: ServiceSlug;
  title: string;
  icon: string;
  description: string;
  symptoms: string;
  included: string[];
  priceRange: string;
  duration: string;
}

export const SERVICE_SLUGS = ["brake","engine","tire","cooling","battery","steering"] as const;
export type ServiceSlug = (typeof SERVICE_SLUGS)[number];

export const SERVICES: readonly ServiceInfo[] = [
  {
    "slug": "brake",
    "title": "Brake Repair & Service",
    "icon": "/image/Icon-6b.png",
    "description": "Your brakes are the most critical safety system of your vehicle. Brake pads, rotors, calipers, and fluid wear down under intense heat and friction.",
    "symptoms": "Squealing or grinding noise when braking, soft or spongy brake pedal, pulling to one side, or dashboard brake warning light active.",
    "included": [
      "Comprehensive brake system safety inspection",
      "Premium brake pads replacement (front or rear)",
      "Rotor resurfacing or replacement matching OEM specifications",
      "Complete brake fluid flush and system bleeding",
      "Caliper clean, lubricate, and inspection"
    ],
    "priceRange": "฿1,200 - ฿4,500",
    "duration": "1 - 2 Hours"
  },
  {
    "slug": "engine",
    "title": "Engine Diagnostics & Repair",
    "icon": "/image/Icon-5b.png",
    "description": "The engine is the heart of your vehicle. Engine issues can stem from spark plugs, oxygen sensors, ignition coils, or vacuum leaks.",
    "symptoms": "Check engine light active, rough idling, engine stalling, loss of acceleration power, or unusual tailpipe smoke.",
    "included": [
      "Full computer diagnostics test to read engine fault codes",
      "Spark plugs and ignition coils inspection & replacement",
      "Coolant or oil leak search and gasket sealing",
      "Air filter and cabin filter checks",
      "Performance tuning and diagnostic code reset"
    ],
    "priceRange": "฿1,500 - ฿8,000",
    "duration": "2 - 5 Hours"
  },
  {
    "slug": "tire",
    "title": "Tire Service & Wheel Alignment",
    "icon": "/image/Icon-4b.png",
    "description": "Tires connect your car to the road. Proper tread depth, alignment, and balancing ensure vehicle safety, handling, and fuel efficiency.",
    "symptoms": "Uneven tire tread wear, steering wheel vibration at high speeds, vehicle pulling left or right on flat straight road.",
    "included": [
      "Flat tire leak check and tire patching",
      "Computerized 4-wheel alignment calibration",
      "Tire rotation to distribute tread wear evenly",
      "Dynamic tire balancing",
      "Tire pressure adjustments matching factory ratings"
    ],
    "priceRange": "฿300 (Patching) to ฿3,500+ (per new tire)",
    "duration": "30 - 60 Minutes"
  },
  {
    "slug": "cooling",
    "title": "Cooling System & Radiator Service",
    "icon": "/image/Icon-3b.png",
    "description": "An overheated engine can cause permanent engine block damage. The cooling system regulates engine temperature to prevent overheating.",
    "symptoms": "Dashboard temperature needle in the red, sweet smell (coolant leak), steam from under the hood, or low coolant dashboard indicator.",
    "included": [
      "Radiator and pressure cap safety inspection",
      "Cooling system leak test under pressure",
      "Coolant flush & refill with premium rust-inhibiting coolant",
      "Radiator hose and thermostat checks & replacement",
      "Cooling fan operation check"
    ],
    "priceRange": "฿800 - ฿3,200",
    "duration": "1 - 1.5 Hours"
  },
  {
    "slug": "battery",
    "title": "Battery & Electrical System Repair",
    "icon": "/image/Icon-2b.png",
    "description": "Batteries store the electrical power needed to start your engine and run electronic accessories like headlights, screens, and radio.",
    "symptoms": "Slow engine crank, dim headlights, battery warning light on dashboard, corrosion on battery terminals, or battery older than 3 years.",
    "included": [
      "Battery load capacity and voltage testing",
      "Alternator output checks & starter motor inspection",
      "Corrosive deposit cleaning from battery terminals & connectors",
      "New battery installation with warranty",
      "Electrical system check for parasitic drain"
    ],
    "priceRange": "฿2,200 - ฿4,500 (includes battery unit)",
    "duration": "20 - 40 Minutes"
  },
  {
    "slug": "steering",
    "title": "Steering & Suspension Repair",
    "icon": "/image/Icon-1b.png",
    "description": "The steering and suspension systems collaborate to keep your ride smooth and your vehicle handling under control.",
    "symptoms": "Stiff steering wheel, screeching noise when turning, car pulling to one side, steering wheel vibration, or loose steering feel.",
    "included": [
      "Power steering pump and fluid leak inspection",
      "Tie-rod ends, ball joints, and control arms wear check",
      "Shock absorbers and struts leak & bouncing test",
      "Power steering fluid flush & refill",
      "Steering gear box lubrication & adjustment"
    ],
    "priceRange": "฿1,800 - ฿6,500",
    "duration": "1.5 - 3 Hours"
  }
];

export function isServiceSlug(value: unknown): value is ServiceSlug {
  return typeof value === "string" && (SERVICE_SLUGS as readonly string[]).includes(value);
}
