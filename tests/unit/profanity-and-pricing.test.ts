import { describe, expect, it } from "vitest";
import { containsProfanity, PROFANITY_ERROR_MESSAGE } from "@/lib/security/profanity";
import { getCardCurrencyInfo } from "@/modules/cards/domain/pricing";
import { getSellableCopiesCount } from "@/modules/inventory/domain/types";

describe("Profanity Filter (Spanish + English + Leetspeak)", () => {
  it("detects explicit Spanish and English insults and slurs", () => {
    expect(containsProfanity("Eres un gilipollas")).toBe(true);
    expect(containsProfanity("que cabrón eres")).toBe(true);
    expect(containsProfanity("hijo de puta")).toBe(true);
    expect(containsProfanity("you are a fucking idiot")).toBe(true);
    expect(containsProfanity("m4ric0n")).toBe(true);
    expect(containsProfanity("p.u.t.a")).toBe(true);
  });

  it("allows clean VALORANT collector bios, titles and trade notes", () => {
    expect(containsProfanity("Main Jett y Sova en GutaCrew — Busco Vandal Kuronami")).toBe(false);
    expect(containsProfanity("Coleccionista Radiante de @gutaardo16_")).toBe(false);
    expect(containsProfanity("Te cambio mi Phantom Oni por la tarjeta Champions")).toBe(false);
    expect(containsProfanity("Ascendant 3 / Inmortal en Ascent y Bind")).toBe(false);
    expect(PROFANITY_ERROR_MESSAGE).toBe("Contenido ofensivo, texto no válido.");
    expect(getSellableCopiesCount({ quantity: 1, lockedQuantity: 0 })).toBe(1);
    expect(getSellableCopiesCount({ quantity: 1, lockedQuantity: 1 })).toBe(0);
    expect(getSellableCopiesCount({ quantity: 3, lockedQuantity: 1 })).toBe(2);
  });
});

describe("Card VP / Kingdom Credits Pricing Info", () => {
  it("formats official VP prices for weapon skins", () => {
    const info = getCardCurrencyInfo({
      categoryCode: "WEAPON_SKINS",
      rarityCode: "EPIC",
      metadata: {
        costVp: 2175,
        unobtainable: false,
      },
    });

    expect(info).not.toBeNull();
    expect(info?.currency).toBe("VP");
    expect(info?.amount).toBe(2175);
    expect(info?.label).toContain("VP");
  });

  it("formats Kingdom Credits for cards, sprays, buddies, titles and flex", () => {
    const info = getCardCurrencyInfo({
      categoryCode: "PLAYER_CARDS",
      rarityCode: "RARE",
      metadata: {
        costKc: 4500,
      },
    });

    expect(info).not.toBeNull();
    expect(info?.currency).toBe("KC");
    expect(info?.amount).toBe(4500);
    expect(info?.label).toContain("KC");
  });

  it("marks unobtainable items with No obtenible badge", () => {
    const info = getCardCurrencyInfo({
      categoryCode: "WEAPON_SKINS",
      rarityCode: "LEGENDARY",
      metadata: {
        costVp: 2675,
        unobtainable: true,
      },
    });

    expect(info).not.toBeNull();
    expect(info?.currency).toBe("EXCLUSIVE");
    expect(info?.label).toBe("No obtenible");
  });
});
