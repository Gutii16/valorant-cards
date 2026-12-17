import { NotFoundError } from "@/lib/http/errors";
import { queryAlbumEntries } from "@/modules/collections/domain/album";
import {
  albumQuerySchema,
  type AlbumPageResponse,
  type CollectionDetailDto,
  type CollectionOverview,
} from "@/modules/collections/domain/types";
import { collectionsRepository } from "@/modules/collections/infrastructure/collections.repository";

export async function listPublicCollectionsService(
  userId: string | null,
): Promise<CollectionOverview[]> {
  const { collections } = await collectionsRepository.listCollectionsWithSlots(userId);
  return collections;
}

export async function getCollectionDetailService(
  idOrSlug: string,
  userId: string | null,
): Promise<CollectionDetailDto> {
  const detail = await collectionsRepository.getCollectionDetail(idOrSlug, userId);
  if (!detail) {
    throw new NotFoundError("Colección no encontrada");
  }
  return detail;
}

export async function getPersonalAlbumService(
  userId: string,
  rawQuery: Record<string, unknown>,
): Promise<AlbumPageResponse> {
  const query = albumQuerySchema.parse(rawQuery);
  const { collections, slots } = await collectionsRepository.listCollectionsWithSlots(userId);
  const result = queryAlbumEntries(slots, query);

  return {
    collections,
    ...result,
  };
}
