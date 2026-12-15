function timeInMinutes(value) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value ?? ''));
  return match ? Number(match[1]) * 60 + Number(match[2]) : Number.POSITIVE_INFINITY;
}

export function sortTimelineItems(items) {
  if (!Array.isArray(items)) return [];

  return items
    .map((item, index) => ({ item, index, minutes: timeInMinutes(item?.time) }))
    .sort((left, right) => left.minutes - right.minutes || left.index - right.index)
    .map(({ item }) => item);
}
