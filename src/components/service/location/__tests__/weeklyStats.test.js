import {buildWeeklyStatsUpdate} from '../weeklyStats';

const T0 = Date.UTC(2026, 10, 9, 8);   // a Monday
const point = (i, lat, extra = {}) =>
  ({latitude: lat, longitude: 44.51, speed: 14, timestamp: T0 + i * 15000, ...extra});
const run = (locationUpdates, extra = {}) => buildWeeklyStatsUpdate({
  weeklyStat: {distance: [], hours: []}, currentWeekDistance: 0, currentWeekHours: 0,
  previousPoint: null, locationUpdates, minSpeedKmh: 10,
  referenceTimestamp: locationUpdates.at(-1).timestamp, ...extra});

test('normal driving is credited', () => {
  const drive = Array.from({length: 25}, (_, i) => point(i, 40.18 + i * 0.0018));
  expect(run(drive).currentWeekDistance).toBeCloseTo(4.8, 1);
});

test('a position jump while parked credits nothing', () => {
  const parked = [point(0, 40.18, {speed: 0}), point(1, 40.19, {speed: 0}), point(2, 40.18, {speed: 0})];
  expect(run(parked).currentWeekDistance).toBe(0);
});

test('a 5 km jump in 15 seconds credits nothing', () => {
  expect(run([point(0, 40.18), point(1, 40.225)]).currentWeekDistance).toBe(0);
});

test('a skipped week leaves an empty slot', () => {
  const weeklyStat = {
    distance: [120, 90, 70, 50].map((value) => ({value})),
    hours: [6, 5, 4, 3].map((value) => ({value})),
    _meta: {weekKey: '2026-10-26'}};
  const result = run([point(0, 40.18), point(1, 40.1818)],
    {weeklyStat, currentWeekDistance: 120, currentWeekHours: 6});
  expect(result.weeklyStat.distance.slice(1).map((item) => item.value)).toEqual([0, 120, 90]);
});
