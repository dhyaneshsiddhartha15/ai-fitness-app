import { BadGatewayException, Injectable, NotFoundException } from '@nestjs/common';

export interface BarcodeProduct {
  barcode: string;
  name: string;
  brand: string;
  servingSizeG: number | null;
  per100g: { calories: number; proteinG: number; carbsG: number; fatG: number };
  imageUrl: string | null;
}

interface OffResponse {
  status?: number;
  product?: {
    product_name?: string;
    product_name_en?: string;
    brands?: string;
    serving_quantity?: number | string;
    image_front_small_url?: string;
    nutriments?: Record<string, number | string | undefined>;
  };
}

const num = (v: unknown): number => {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : 0;
};

/** Open Food Facts product lookup (public API, no key). */
@Injectable()
export class OpenFoodFactsService {
  private readonly cache = new Map<string, { at: number; product: BarcodeProduct }>();

  async lookup(barcode: string): Promise<BarcodeProduct> {
    const hit = this.cache.get(barcode);
    if (hit && Date.now() - hit.at < 24 * 3_600_000) return hit.product;
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=product_name,product_name_en,brands,serving_quantity,nutriments,image_front_small_url`;
    let res: Response;
    try {
      res = await fetch(url, {
        headers: { 'User-Agent': 'FitDream/1.0 (fitness app)' },
        signal: AbortSignal.timeout(8_000),
      });
    } catch {
      throw new BadGatewayException('Food database is not reachable right now');
    }
    if (res.status === 404)
      throw new NotFoundException({ message: 'Product not found', code: 'BARCODE_NOT_FOUND' });
    if (!res.ok) throw new BadGatewayException('Food database error');
    const body = (await res.json()) as OffResponse;
    if (body.status !== 1 || !body.product)
      throw new NotFoundException({ message: 'Product not found', code: 'BARCODE_NOT_FOUND' });
    const p = body.product;
    const n = p.nutriments ?? {};
    const kcal = num(n['energy-kcal_100g']) || Math.round(num(n['energy_100g']) / 4.184);
    const product: BarcodeProduct = {
      barcode,
      name: (p.product_name || p.product_name_en || 'Unknown product').slice(0, 80),
      brand: (p.brands ?? '').split(',')[0].trim().slice(0, 60),
      servingSizeG: num(p.serving_quantity) || null,
      per100g: {
        calories: kcal,
        proteinG: num(n['proteins_100g']),
        carbsG: num(n['carbohydrates_100g']),
        fatG: num(n['fat_100g']),
      },
      imageUrl: p.image_front_small_url ?? null,
    };
    this.cache.set(barcode, { at: Date.now(), product });
    return product;
  }
}
