// The part of the Philippines that the first page shows, from Palawan to Bicol.
const WEST = 116.7, NORTH = 14.95, SCALE = 100;
export const WIDE = 770, HIGH = 680;
export const spot = (lat, lon) => [(lon - WEST) * SCALE * .978, (NORTH - lat) * SCALE];
// Where each field's name stands. These are areas and not addresses.
export const HUB = { name: 'Lipa City', at: spot(13.94, 121.16) };
export const FIELDS = [
  { name: 'Cavite', at: spot(14.28, 120.87), text: [-14, -6, 'end'] }, { name: 'South-Central Luzon', at: spot(14.2, 121.42), text: [14, -10, 'start'] },
  { name: 'Southern Luzon', at: spot(13.2, 123.6), text: [0, 34, 'middle'] }, { name: 'Mindoro Island', at: spot(12.9, 121.1), text: [-16, 34, 'end'] }, { name: 'Palawan', at: spot(9.95, 118.72), text: [18, 24, 'start'] },
];
