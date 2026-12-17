import { NotFoundError } from "@/lib/http/errors";
import {
  cardCatalogQuerySchema,
  type CardCatalogItem,
  type CardCategoryDto,
  type CardDetailDto,
  type RarityDto,
} from "@/modules/cards/domain/types";
import { cardsRepository } from "@/modules/cards/infrastructure/cards.repository";

export async function listCatalogCardsService(rawParams: Record<string, unknown>): Promise<{
  items: CardCatalogItem[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}> {
  const query = cardCatalogQuerySchema.parse(rawParams);
  const { items, total } = await cardsRepository.listCatalogCards(query);
  const totalPages = Math.max(1, Math.ceil(total / query.pageSize));

  return {
    items,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages,
    },
  };
}

export async function getCardDetailService(cardId: string): Promise<CardDetailDto> {
  const card = await cardsRepository.getCardDetailById(cardId);
  if (!card) {
    throw new NotFoundError("Carta no encontrada");
  }
  return card;
}

export async function getCatalogMetadataService(): Promise<{
  categories: CardCategoryDto[];
  rarities: RarityDto[];
}> {
  const [categories, rarities] = await Promise.all([
    cardsRepository.listActiveCategories(),
    cardsRepository.listActiveRarities(),
  ]);
  return { categories, rarities };
}
