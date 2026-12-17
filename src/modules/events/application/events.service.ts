import { idempotencyKeySchema } from "@/modules/economy/application/economy.service";
import {
  claimEventRewardSchema,
  type EventOverviewDto,
} from "@/modules/events/domain/types";
import { eventsRepository } from "@/modules/events/infrastructure/events.repository";

export async function listEventsService(userId: string | null): Promise<EventOverviewDto[]> {
  return eventsRepository.listEvents(userId);
}

export async function claimEventRewardService(params: {
  userId: string;
  eventIdOrSlug: string;
  rawBody: unknown;
  rawIdempotencyKey: string | null;
}) {
  const { rewardId } = claimEventRewardSchema.parse(params.rawBody);
  const idempotencyKey = idempotencyKeySchema.parse(params.rawIdempotencyKey);
  return eventsRepository.claimEventRewardAtomically({
    userId: params.userId,
    eventIdOrSlug: params.eventIdOrSlug,
    rewardId,
    idempotencyKey,
  });
}
