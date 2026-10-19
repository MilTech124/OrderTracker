import { formatAddress } from './googleMapsLink.js';
import { formatClock, formatDistance, formatDuration } from './format.js';
import { plural } from './pl.js';

// Buduje tekst do udostępnienia trasy (Web Share / schowek / WhatsApp).
// options.title — tytuł trasy, options.driverName — kierowca, options.summary — {distanceMeters,
// totalSec, startAt, endsAt} z planera. Przystanki z `plannedArrivalAt` dostają szacowaną godzinę.
// Linki Google Maps są dzielone na etapy (limit punktów po stronie Google), reszta tekstu nie.
export function buildShareText(stages, stops, { title, driverName, summary } = {}) {
  const total = stops.length;
  const multiStage = stages.length > 1;
  let text = title ? `🚚 ${title}` : '🚚 Trasa dostawy';
  text += ` — ${total} ${plural(total, 'przystanek', 'przystanki', 'przystanków')}`;
  if (multiStage) text += ` (${stages.length} ${plural(stages.length, 'etap', 'etapy', 'etapów')} w Google Maps)`;
  if (summary?.distanceMeters != null || summary?.totalSec != null) {
    const parts = [];
    if (summary.distanceMeters != null) parts.push(formatDistance(summary.distanceMeters));
    if (summary.totalSec != null) parts.push(`ok. ${formatDuration(summary.totalSec)} z pobytem`);
    if (summary.startAt && summary.endsAt) parts.push(`${formatClock(summary.startAt)}–${formatClock(summary.endsAt)}`);
    text += `\n⏱ ${parts.join(' · ')}`;
  }
  if (driverName) text += `\n👤 Kierowca: ${driverName}`;
  if (stages.at(-1)?.returnsToBase) text += '\n↩ Trasa kończy się powrotem do siedziby';
  text += '\n\n';
  stages.forEach((stage, idx) => {
    if (multiStage) text += `📍 Etap ${idx + 1}/${stages.length} (przystanki ${stage.from}–${stage.to}):\n`;
    stage.stops.forEach((stop, i) => {
      const num = stage.from + i;
      const name = [stop.firstName, stop.lastName].filter(Boolean).join(' ');
      const addr = formatAddress(stop);
      const eta = stop.plannedArrivalAt ? `~${formatClock(stop.plannedArrivalAt)} ` : '';
      text += `${num}. ${eta}${name ? name + ' — ' : ''}${addr || stop.title}\n`;
    });
    text += `\n🗺️ Nawigacja:\n${stage.url}\n`;
    if (idx < stages.length - 1) text += '\n';
  });
  return text.trim();
}
