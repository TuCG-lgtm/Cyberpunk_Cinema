// Google Maps links built from a location (no API key needed).
const hasCoords = (l) => l.lat != null && l.lng != null;
const queryOf = (l) =>
  hasCoords(l) ? `${l.lat},${l.lng}` : encodeURIComponent(`${l.name?.[0] || ""} ${l.address?.[0] || ""} ${l.city || ""}`.trim());

export const embedUrl = (l) => `https://maps.google.com/maps?q=${queryOf(l)}&z=15&output=embed`;
export const openUrl = (l) => l.mapUrl || `https://www.google.com/maps/search/?api=1&query=${queryOf(l)}`;
export const directionsUrl = (l) => `https://www.google.com/maps/dir/?api=1&destination=${queryOf(l)}`;
