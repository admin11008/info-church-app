import type { ChurchEvent, Incharge, Participant } from '../types';
import { formatFullDate } from './format';

function csvCell(val: string | number): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportEventSummaryCsv(
  event: ChurchEvent,
  incharges: Incharge[],
  participants: Participant[]
) {
  const activeIncharges = incharges.filter((i) => !i.isRemoved);
  const activeParticipants = participants.filter((p) => !p.isRemoved);
  const groups = [...event.ageGroups].sort((a, b) => a.order - b.order);

  const lines: string[] = [];
  lines.push([csvCell(`Event: ${event.title}`), csvCell(`Date: ${event.date}`), csvCell(`Category: ${event.category}`)].join(','));
  lines.push('');

  // Header
  lines.push(['Incharge', ...groups.map((g) => g.label), 'Total'].map(csvCell).join(','));

  const groupTotals = new Map<string, number>();
  groups.forEach((g) => groupTotals.set(g.id, 0));
  let grandTotal = 0;

  for (const inc of activeIncharges) {
    const rowCounts = groups.map((g) => {
      const count = activeParticipants.filter(
        (p) => p.inchargeId === inc.id && p.ageGroupId === g.id
      ).length;
      groupTotals.set(g.id, (groupTotals.get(g.id) || 0) + count);
      return count;
    });
    const rowTotal = rowCounts.reduce((a, b) => a + b, 0);
    grandTotal += rowTotal;
    lines.push([inc.name, ...rowCounts, rowTotal].map(csvCell).join(','));
  }

  lines.push(
    ['TOTAL', ...groups.map((g) => groupTotals.get(g.id) || 0), grandTotal].map(csvCell).join(',')
  );
  lines.push('');
  lines.push('DETAILED PARTICIPANT LIST');
  lines.push(
    ['Incharge', 'Group / Zion', 'Participant Name', 'Status', 'Added By', 'Added At', 'Removed By', 'Removed At']
      .map(csvCell)
      .join(',')
  );

  const incMap = new Map(incharges.map((i) => [i.id, i.name]));
  const grpMap = new Map(groups.map((g) => [g.id, g.label]));

  for (const p of participants) {
    lines.push(
      [
        incMap.get(p.inchargeId) || 'Unknown',
        grpMap.get(p.ageGroupId) || 'Unknown',
        p.name,
        p.isRemoved ? 'Removed' : 'Active',
        p.createdBy?.name || '',
        formatFullDate(p.createdAt),
        p.removedBy?.name || '',
        p.isRemoved ? formatFullDate(p.removedBy?.at) : '',
      ]
        .map(csvCell)
        .join(',')
    );
  }

  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'event';
  a.href = url;
  a.download = `info-${safeName}-${event.date || 'export'}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
