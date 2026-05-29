import { storage } from "@/src/utils/storage";

export type Filters = {
  category: string;
  minPay: number;
  location: string;
  sort: "newest" | "price_desc" | "price_asc";
  premiumOnly: boolean;
};

export const DEFAULT_FILTERS: Filters = {
  category: "all", minPay: 0, location: "", sort: "newest", premiumOnly: false,
};

export async function loadFilters(): Promise<Filters> {
  const raw = await storage.getItem<any>("jobFilters", null as any);
  return raw && typeof raw === "object" ? { ...DEFAULT_FILTERS, ...raw } : { ...DEFAULT_FILTERS };
}

export async function saveFilters(f: Filters): Promise<void> {
  await storage.setItem("jobFilters", f);
}
