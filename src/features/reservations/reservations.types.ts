import type { ReservationStatus } from "@/enums";

export interface ReservationDto {
  id: number;
  book: { id: number; title: string; isbn: string };
  member: { id: number; fullName: string };
  reservedAt: string;
  expiresAt: string | null;
  status: ReservationStatus;
  /** 1-based FIFO position among PENDING reservations; null when not PENDING. */
  queuePosition: number | null;
}
