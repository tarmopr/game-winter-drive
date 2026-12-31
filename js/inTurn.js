export const inTurn = (list, count) => list[count % list.length];

// The first one is only for the first time.
export const firstThenOthers = ([first, ...others], count) => (count ? inTurn(others, count - 1) : first);
