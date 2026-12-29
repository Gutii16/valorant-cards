import type { CardCategoryCode, RarityCode } from "./rarities";

export interface CardCurrencyTag {
  label: string;
  currency: "VP" | "KC" | "EXCLUSIVE" | "FREE";
  amount: number | null;
  obtainability: string;
}

/**
 * Extracts official VALORANT VP or Kingdom Credits (KC) cost and obtainability
 * from card metadata, with sensible tier-based fallbacks.
 */
export function getCardCurrencyInfo(params: {
  categoryCode: CardCategoryCode | string;
  rarityCode: RarityCode | string;
  metadata?: Record<string, unknown> | null;
}): CardCurrencyTag | null {
  const meta = params.metadata ?? {};
  if (meta.noPrice === true) {
    return null;
  }
  const unobtainable = meta.unobtainable === true || meta.obtainability === "UNOBTAINABLE";
  const costVp = typeof meta.costVp === "number" && meta.costVp > 0 ? meta.costVp : null;
  const costKc = typeof meta.costKc === "number" && meta.costKc > 0 ? meta.costKc : null;

  if (unobtainable) {
    return {
      label: "No obtenible",
      currency: "EXCLUSIVE",
      amount: null,
      obtainability: "Exclusiva / Ya no se puede conseguir en tienda",
    };
  }

  if (costVp !== null) {
    const tierText = typeof meta.tier === "string" ? meta.tier : "";
    const isBundleAccessory =
      params.categoryCode !== "WEAPON_SKINS" || tierText.toLowerCase().includes("pack de tienda");
    return {
      label: `${costVp.toLocaleString("es-ES")} VP`,
      currency: "VP",
      amount: costVp,
      obtainability: isBundleAccessory ? "Paquete de Tienda (VP)" : "Tienda de VALORANT (VP)",
    };
  }

  if (costKc !== null) {
    return {
      label: `${costKc.toLocaleString("es-ES")} KC`,
      currency: "KC",
      amount: costKc,
      obtainability: "Tienda de Accesorios (Kingdom Credits)",
    };
  }

  // Fallback estimates for legacy cards without explicit metadata
  if (params.categoryCode === "WEAPON_SKINS") {
    const vpByRarity: Record<string, number> = {
      COMMON: 875,
      UNCOMMON: 1275,
      RARE: 1775,
      EPIC: 2175,
      LEGENDARY: 2475,
    };
    const vp = vpByRarity[params.rarityCode] ?? 1275;
    return {
      label: `${vp.toLocaleString("es-ES")} VP`,
      currency: "VP",
      amount: vp,
      obtainability: "Tienda de VALORANT (VP)",
    };
  }

  if (
    params.categoryCode === "PLAYER_CARDS" ||
    params.categoryCode === "SPRAYS" ||
    params.categoryCode === "GUN_BUDDIES" ||
    params.categoryCode === "TITLES"
  ) {
    if (params.rarityCode === "LEGENDARY") {
      return {
        label: "No obtenible",
        currency: "EXCLUSIVE",
        amount: null,
        obtainability: "Exclusiva / Evento limitado",
      };
    }
    const kcByCategory: Record<string, number> = {
      PLAYER_CARDS: 4500,
      SPRAYS: 5000,
      GUN_BUDDIES: 5500,
      TITLES: 2500,
    };
    const kc = kcByCategory[params.categoryCode] ?? 4000;
    return {
      label: `${kc.toLocaleString("es-ES")} KC`,
      currency: "KC",
      amount: kc,
      obtainability: "Tienda de Accesorios (Kingdom Credits)",
    };
  }

  if (params.categoryCode === "FLEX") {
    return {
      label: "No obtenible",
      currency: "EXCLUSIVE",
      amount: null,
      obtainability: "Pase / Paquete limitado (no disponible por KC)",
    };
  }

  return null;
}
