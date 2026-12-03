import type { ProductInput } from "@fixxy/shared";
import { COL, toTimestamp, type Firestore } from "../firebase/firestore.js";
import { toProduct } from "../products/product.mapper.js";

type SeedProduct = Required<Omit<ProductInput, "originalPrice">> & { originalPrice?: number };

/**
 * Starter catalogue. Image paths point at files in apps/web/public/image/ (served by the web app).
 * Oil, tyre, battery and accessory items reuse the generic car image until real product photos exist.
 */
export const SEED_PRODUCTS: readonly SeedProduct[] = [
  { name: "Rear Brake Pad Set", brand: "Bosch", category: "parts", price: 1290, imageUrl: "/image/product_3.png", description: "Low-dust ceramic rear brake pads, quiet and consistent bite. Includes wear indicator and fitting clips.", isSale: false, stock: 24 },
  { name: "Engine Mount (Right)", brand: "Lemforder", category: "parts", price: 2450, originalPrice: 2900, imageUrl: "/image/product_1_1.png", description: "OEM-quality hydraulic engine mount. Reduces vibration at idle and under load.", isSale: true, stock: 8 },
  { name: "Clutch Release Bearing", brand: "LuK", category: "parts", price: 890, imageUrl: "/image/product_2.png", description: "Precision clutch release bearing for smooth, quiet pedal feel and long service life.", isSale: false, stock: 15 },
  { name: "Timing Belt Tensioner", brand: "INA", category: "parts", price: 1650, imageUrl: "/image/product_4.png", description: "Spring-loaded timing belt tensioner pulley. Replace together with the timing belt.", isSale: false, stock: 12 },
  { name: "Rear Coil Spring", brand: "Sachs", category: "parts", price: 1980, imageUrl: "/image/product_5.png", description: "Rear coil spring restoring factory ride height and handling. Sold individually.", isSale: false, stock: 3 /* low stock on purpose */ },
  { name: "V-Ribbed Serpentine Belt", brand: "Gates", category: "parts", price: 420, imageUrl: "/image/product_6.png", description: "Multi-rib drive belt for alternator, A/C and power steering. EPDM compound resists cracking.", isSale: false, stock: 40 },
  { name: "Hydraulic Clutch Release Bearing", brand: "Valeo", category: "parts", price: 1150, imageUrl: "/image/product-01.png", description: "Concentric hydraulic release bearing with integrated seal. Direct OEM replacement.", isSale: false, stock: 10 },
  { name: "Fully Synthetic Engine Oil 5W-30 (4 L)", brand: "Castrol", category: "oil-fluids", price: 1390, originalPrice: 1690, imageUrl: "/image/Mazda-RX-7-Transparent-PNG.png", description: "Fully synthetic 5W-30 for petrol and diesel engines. Excellent protection and fuel economy.", isSale: true, stock: 30 },
  { name: "Brake Fluid DOT 4 (1 L)", brand: "Bosch", category: "oil-fluids", price: 290, imageUrl: "/image/Mazda-RX-7-Transparent-PNG.png", description: "High boiling point DOT 4 brake fluid. Recommended replacement every two years.", isSale: false, stock: 60 },
  { name: "Iridium Spark Plug (set of 4)", brand: "NGK", category: "electrical", price: 1240, imageUrl: "/image/Mazda-RX-7-Transparent-PNG.png", description: "Iridium spark plugs for easier starting, stable idle and longer replacement intervals.", isSale: false, stock: 18 },
  { name: "Maintenance-Free Car Battery 12V 60Ah", brand: "GS", category: "electrical", price: 3200, imageUrl: "/image/Mazda-RX-7-Transparent-PNG.png", description: "Sealed maintenance-free battery with high cold-cranking power. 12-month warranty.", isSale: false, stock: 9 },
  { name: "Touring Tyre 205/55 R16", brand: "Michelin", category: "tires-wheels", price: 3490, imageUrl: "/image/Mazda-RX-7-Transparent-PNG.png", description: "Comfortable, quiet touring tyre with strong wet grip and long tread life. Price per tyre.", isSale: false, stock: 16 },
  { name: "All-Weather Rubber Floor Mats (set of 4)", brand: "Autoboss", category: "accessories", price: 790, imageUrl: "/image/Mazda-RX-7-Transparent-PNG.png", description: "Universal-fit deep-groove floor mats that trap water and mud. Easy to rinse clean.", isSale: false, stock: 22 },
];

export interface SeedResult {
  /** products that are (dry-run) or were (apply) created */
  toInsert: string[];
  /** products already present (matched by name + brand) and left untouched */
  existing: string[];
  applied: boolean;
}

/** Dry-run unless `apply` is true. Never modifies or deletes existing products. */
export async function seedProducts(db: Firestore, options: { apply: boolean; now?: Date }): Promise<SeedResult> {
  const present = new Set((await db.collection(COL.products).get()).docs.map((d) => {
    const p = toProduct({ id: d.id, data: d.data() });
    return `${p.name}\u0000${p.brand}`;
  }));
  const key = (p: SeedProduct): string => `${p.name}\u0000${p.brand}`;
  const toInsert = SEED_PRODUCTS.filter((p) => !present.has(key(p)));
  const existing = SEED_PRODUCTS.filter((p) => present.has(key(p))).map((p) => p.name);

  if (options.apply) {
    const ts = toTimestamp(options.now ?? new Date());
    for (const p of toInsert) {
      await db.collection(COL.products).doc().create({
        name: p.name,
        brand: p.brand,
        category: p.category,
        price: p.price,
        originalPrice: p.originalPrice ?? null,
        imageUrl: p.imageUrl,
        image: p.imageUrl, // legacy field
        description: p.description,
        isSale: p.isSale,
        stock: p.stock,
        createdAt: ts,
        updatedAt: ts,
      });
    }
  }
  return { toInsert: toInsert.map((p) => p.name), existing, applied: options.apply };
}
