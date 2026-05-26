import { apiService } from './apiService.js';

function normalizeQuery(query = {}) {
  return {
    destination: (query.destination || '').trim(),
    checkIn: (query.checkIn || '').trim(),
    checkOut: (query.checkOut || '').trim(),
    adults: Math.max(1, Number(query.adults) || 1),
  };
}

async function searchHotels(query) {
  const payload = normalizeQuery(query);
  const params = new URLSearchParams();
  if (payload.destination) params.set('destination', payload.destination);
  if (payload.checkIn) params.set('checkIn', payload.checkIn);
  if (payload.checkOut) params.set('checkOut', payload.checkOut);
  if (payload.adults) params.set('adults', String(payload.adults));
  return apiService.get(`/ai/hotels?${params.toString()}`);
}

export const serpApiService = {
  searchHotels,
};
