import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { Product } from "@fixxy/shared";
import { CLOCK, type Clock } from "../common/clock.js";
import { toTimestamp, type DocumentData } from "../firebase/firestore.js";
import type { ListProductsQueryDto } from "./dto/list-products-query.dto.js";
import type { ProductInputDto, ProductUpdateDto } from "./dto/product-input.dto.js";
import type { StockAdjustDto } from "./dto/stock-adjust.dto.js";
import { DEFAULT_IMAGE_URL, toProduct } from "./product.mapper.js";
import { ProductsRepository } from "./products.repository.js";
import { isServedImageUrl } from "./product-image.js";

/** Fields an admin edit writes (never stock). `image` mirrors `imageUrl` so the legacy app keeps working. */
function editFields(dto: ProductUpdateDto): DocumentData {
  const originalPrice = dto.originalPrice ?? null;
  if (originalPrice !== null && originalPrice <= dto.price) {
    throw new BadRequestException("originalPrice must be greater than price");
  }
  const imageUrl = dto.imageUrl ?? DEFAULT_IMAGE_URL;
  return {
    name: dto.name,
    brand: dto.brand,
    category: dto.category,
    price: dto.price,
    originalPrice,
    imageUrl,
    image: imageUrl,
    description: dto.description ?? "",
    isSale: dto.isSale ?? false,
  };
}

const compareText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

@Injectable()
export class ProductsService {
  constructor(
    private readonly repo: ProductsRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async list(filters: ListProductsQueryDto): Promise<Product[]> {
    let items = (await this.repo.listAll()).map(toProduct);

    const q = filters.q?.trim().toLowerCase();
    if (q) items = items.filter((p) => [p.name, p.brand, p.description].some((f) => f.toLowerCase().includes(q)));
    if (filters.category) items = items.filter((p) => p.category === filters.category);
    if (filters.brand) {
      const brand = filters.brand.toLowerCase();
      items = items.filter((p) => p.brand.toLowerCase() === brand);
    }
    if (filters.sale === true) items = items.filter((p) => p.isSale);

    const byNewest = (a: Product, b: Product): number => compareText(b.createdAt, a.createdAt) || compareText(a.id, b.id);
    const sorters: Record<string, (a: Product, b: Product) => number> = {
      price_asc: (a, b) => a.price - b.price || compareText(a.id, b.id),
      price_desc: (a, b) => b.price - a.price || compareText(a.id, b.id),
      name: (a, b) => compareText(a.name.toLowerCase(), b.name.toLowerCase()) || compareText(a.id, b.id),
    };
    return items.sort(sorters[filters.sort ?? ""] ?? byNewest);
  }

  async brands(): Promise<string[]> {
    const brands = (await this.repo.listAll()).map((d) => toProduct(d).brand).filter((b) => b !== "");
    return [...new Set(brands)].sort(compareText);
  }

  async get(id: string): Promise<Product> {
    const doc = await this.repo.findById(id);
    if (!doc) throw new NotFoundException("Product not found");
    return toProduct(doc);
  }

  /** The product as stored, image included as-is (the controller swaps inline images for a URL). */
  getStored(id: string): Promise<Product> {
    return this.get(id);
  }

  async create(dto: ProductInputDto): Promise<Product> {
    const now = toTimestamp(this.clock.now());
    const doc = await this.repo.create({ ...editFields(dto), stock: dto.stock, createdAt: now, updatedAt: now });
    return toProduct(doc);
  }

  /** PUT replaces everything except stock: omitted optional fields fall back to their defaults. */
  async update(id: string, dto: ProductUpdateDto): Promise<Product> {
    const fields = editFields(dto);
    // The form sends back the image URL it was given. For an inline image that is our own served URL:
    // keep the stored image rather than overwrite it with a link to itself.
    if (isServedImageUrl(dto.imageUrl, id)) {
      delete fields["imageUrl"];
      delete fields["image"];
    }
    const doc = await this.repo.update(id, { ...fields, updatedAt: toTimestamp(this.clock.now()) });
    if (!doc) throw new NotFoundException("Product not found");
    return toProduct(doc);
  }

  /** Relative stock change (receiving goods, write-offs). Never lets stock go below 0. */
  async adjustStock(id: string, dto: StockAdjustDto): Promise<Product> {
    const result = await this.repo.adjustStock(id, dto.delta, toTimestamp(this.clock.now()));
    if (result.kind === "ok") return toProduct(result.doc);
    if (result.kind === "missing") throw new NotFoundException("Product not found");
    const product = toProduct(result.doc);
    throw new ConflictException(
      `Cannot remove ${Math.abs(dto.delta)} units of "${product.name}": only ${product.stock} in stock`,
    );
  }

  async remove(id: string): Promise<{ id: string }> {
    if (!(await this.repo.delete(id))) throw new NotFoundException("Product not found");
    return { id };
  }
}
