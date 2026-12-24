// Makes up lines like "The Cupboard under the Stairs". Any room goes with any place.
const ROOMS = ['Cupboard', 'Smallest Bedroom', 'Draughty Attic', 'Box Room', 'Spare Room', 'Corner Bunk',
  'Cosy Nook', 'Lumpy Sofa', 'Creaky Loft', 'Best Armchair', 'Untidy Bedroom', 'Camp Bed'];
const PLACES = ['under the Stairs', 'behind the Bookcase', 'beside the Boiler', 'above the Kitchen', 'at the End of the Hall',
  'next to the Broom Cupboard', 'by the Fireplace', 'beneath the Eaves', 'over the Garage', 'past the Grandfather Clock',
  'facing the Garden', 'near the Biscuit Tin'];

const pick = (list, current) => {
  const others = list.filter((x) => !current.includes(x));
  return others[Math.floor(Math.random() * others.length)];
};

// Both halves always differ from the line being replaced.
export const conjureRoom = (current = '') => `The ${pick(ROOMS, current)} ${pick(PLACES, current)}`;
