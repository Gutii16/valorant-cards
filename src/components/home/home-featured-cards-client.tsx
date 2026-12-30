"use client";

import * as React from "react";
import { CollectibleCard } from "@/components/cards/collectible-card";
import { CardInspectModal } from "@/components/cards/card-inspect-modal";
import type { CardCatalogItem } from "@/modules/cards/domain/types";

export function HomeFeaturedCardsClient({ cards }: { cards: CardCatalogItem[] }) {
  const [selected, setSelected] = React.useState<CardCatalogItem | null>(null);

  return (
    <>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {cards.map((card, idx) => (
          <CollectibleCard
            key={card.id}
            card={card}
            slotNumber={idx + 1}
            quantity={1}
            onSelect={() => setSelected(card)}
          />
        ))}
      </div>

      <CardInspectModal
        entry={
          selected
            ? {
                collectionId: "",
                collectionSlug: "",
                collectionName: "Catálogo GutaCrew",
                card: selected,
                slotNumber: 1,
                discovered: true,
                quantity: 1,
                duplicates: 0,
                firstAcquiredAt: null,
              }
            : null
        }
        onClose={() => setSelected(null)}
      />
    </>
  );
}
