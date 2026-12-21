export const seed = 117;
export const owner = ([a, b]) =>
  !a && !b ? 3 : Math.abs(a - b) <= 1 ? 2 : Number(b > a);
export function finish(gains) {
  const held = [0, 1].map(
    (side) => gains.filter((g) => owner(g) === side).length,
  );
  return held[0] === held[1] ? null : Number(held[0] < held[1]);
}
export const fresh = () => ({
  week: 1,
  gains: Array.from({ length: 20 }, () => [0, 0]),
  last: [],
  visits: [],
});
export const reasons = [
  "Injured",
  "Suspended",
  "In exile",
  "Already travelling",
];
export function blocked(person, empty = false) {
  if (!Number.isInteger(person) || person < 0 || person >= 8)
    throw Error("Unknown wrestler");
  return person < 4 && !empty ? "" : reasons[person % 4];
}
export const fits = ({ market, person }) => market % 4 === person;
export function resolve(s, picks, empty = [false, false]) {
  const { week, last } = s;
  if (week > 12) throw Error("Season over");
  const road = week % 2 === 0;
  const choices = road
    ? picks
    : [
        { market: [8, 13, 8, 4, 15, 2][week >> 1] },
        { market: [9, 10, 9, 4, 11, 19][week >> 1] },
      ];
  const gains = s.gains.map((pair) => pair.slice());
  const clash =
    road && choices[0] != null && choices[0].market === choices[1]?.market;
  // Independent seeded nights. A dead heat goes to the rotating closing act.
  const night = ({ market, person }, side) =>
    ((seed + week * 17 + market * 7 + person * 13 + side * 29) % 11) +
    Number(fits({ market, person }));
  let winner = null;
  if (clash) {
    const margin = night(choices[0], 0) - night(choices[1], 1);
    winner = margin === 0 ? (week / 2) % 2 : Number(margin < 0);
  }
  const events = [];
  for (const side of [0, 1]) {
    const pick = choices[side];
    if (road && empty[side] && pick === null) continue;
    if (
      !pick ||
      !gains[pick.market] ||
      (road && blocked(pick.person, empty[side]))
    )
      throw Error("Invalid trip");
    const amount = !road
      ? 1
      : clash && side !== winner
        ? 0
        : (3 + Number(fits(pick)) - Number(last[side] === pick.market)) *
          (clash ? 2 : 1);
    gains[pick.market][side] += amount;
    events.push({ ...pick, week, side, amount });
  }
  return {
    week: week + 1,
    gains,
    last: road ? choices.map((c) => c?.market) : last,
    visits: [...s.visits, ...events],
    clash,
    winner,
    champion: week === 12 ? finish(gains) : undefined,
  };
}
export function sample(
  week,
  route = [
    [13, 10],
    [3, 2],
    [15, 8],
    [12, 11],
    [6, 7],
    [0, 1],
  ],
) {
  let s = fresh();
  const log = [s];
  while (s.week < week) {
    s = resolve(
      s,
      route[s.week / 2 - 1]?.map((market, person) => ({ market, person })),
    );
    log.push(s);
  }
  return log;
}
