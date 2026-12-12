export const seatTypeOf = (seat) =>
  String(seat.seat_type || "STANDARD").toUpperCase();

export const seatLabel = (seat) =>
  `Row ${seat.seat_row} seat ${seat.seat_col}, ${seatTypeOf(seat)}, $${Number(seat.price || 0).toFixed(2)}, ${
    seat.status === "AVAILABLE" ? "available" : "booked"
  }`;

export function groupSeatsByRow(seats) {
  const rows = {};
  seats.forEach((seat) => {
    const key = seat.seat_row;
    if (!rows[key]) rows[key] = [];
    rows[key].push(seat);
  });
  Object.keys(rows).forEach((key) => {
    rows[key].sort((a, b) => Number(a.seat_col) - Number(b.seat_col));
  });
  return Object.keys(rows).sort().map((key) => ({ row: key, seats: rows[key] }));
}

export function findBestAvailable(seats, count) {
  const rows = groupSeatsByRow(seats);
  const candidates = [];
  for (const row of rows) {
    const sorted = [...row.seats].sort((a, b) => Number(a.seat_col) - Number(b.seat_col));
    for (let i = 0; i <= sorted.length - count; i++) {
      const group = sorted.slice(i, i + count);
      if (group.every((seat) => seat.status === "AVAILABLE")) {
        const middle = (Number(group[0].seat_col) + Number(group[count - 1].seat_col)) / 2;
        const allNumbers = sorted.map((seat) => Number(seat.seat_col));
        const rowMiddle = (Math.min(...allNumbers) + Math.max(...allNumbers)) / 2;
        const rowIndex = rows.findIndex((r) => r.row === row.row);
        const rowDistance = Math.abs(rowIndex - (rows.length - 1) / 2);
        candidates.push({
          seats: group,
          score: rowDistance * 100 + Math.abs(middle - rowMiddle),
        });
      }
    }
  }
  candidates.sort((a, b) => a.score - b.score);
  if (candidates.length) return { seats: candidates[0].seats, exact: true };

  let closest = [];
  for (const row of rows) {
    const available = row.seats.filter((seat) => seat.status === "AVAILABLE");
    if (available.length > closest.length) closest = available;
  }
  return {
    seats: closest.slice(0, count),
    exact: false,
  };
}

export function hasSingleSeatGap(seats, selectedIds) {
  for (const row of groupSeatsByRow(seats)) {
    for (let i = 1; i < row.seats.length - 1; i++) {
      const prev = row.seats[i - 1];
      const gap = row.seats[i];
      const next = row.seats[i + 1];
      if (
        selectedIds.includes(gap.show_seat_id) &&
        !selectedIds.includes(prev.show_seat_id) &&
        !selectedIds.includes(next.show_seat_id)
      ) {
        return true;
      }
    }
  }
  return false;
}
