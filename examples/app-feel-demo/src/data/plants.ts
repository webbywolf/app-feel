/** Invented sample content for the demo. */
export type Plant = {
  id: string;
  name: string;
  place: string;
  everyDays: number;
  note: string;
};

export const PLANTS: Plant[] = [
  { id: 'p1', name: 'Boston fern', place: 'Hallway shelf', everyDays: 3, note: 'Likes wet soil and no direct sun.' },
  { id: 'p2', name: 'Rubber plant', place: 'Living room window', everyDays: 9, note: 'Wipe the leaves once a month.' },
  {
    id: 'p3',
    name: 'Variegated string of hearts with a very long name that must wrap',
    place: 'Kitchen, top of the fridge',
    everyDays: 12,
    note: 'Let the soil dry fully between waterings.',
  },
  { id: 'p4', name: 'Basil', place: 'Balcony box', everyDays: 1, note: 'Pinch the tops to keep it bushy.' },
  { id: 'p5', name: 'Snake plant', place: 'Bedroom corner', everyDays: 18, note: 'Survives low light.' },
  { id: 'p6', name: 'Peace lily', place: 'Desk', everyDays: 5, note: 'Drooping leaves mean it is thirsty.' },
];

export function scheduleText(plant: Plant): string {
  return plant.everyDays === 1
    ? `${plant.place} · water every day`
    : `${plant.place} · water every ${plant.everyDays} days`;
}
