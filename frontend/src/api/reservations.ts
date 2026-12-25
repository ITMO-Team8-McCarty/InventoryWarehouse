import type { Reservation, ReservationStatus, PageQuery } from '../types/product';
import { json, page } from './http';

export interface ReservationQuery extends PageQuery {
  product_id?: number;
  status?: ReservationStatus;
}

export function getReservations(query: ReservationQuery = {}) {
  return page<Reservation>('reservations', query);
}

export function createReservation(productId: number, quantity: number) {
  return json<Reservation>('products/' + productId + '/reservations', 'POST', { quantity });
}

export function closeReservation(reservationId: number, status: 'cancelled' | 'fulfilled') {
  return json<Reservation>('reservations/' + reservationId, 'PATCH', { status });
}
