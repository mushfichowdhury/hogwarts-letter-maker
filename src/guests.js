// One guest per line; anything after a comma is an address line.
export function parseGuests(names) {
  const list = names
    .split('\n')
    .map((line) => line.split(',').map((part) => part.trim()).filter(Boolean))
    .filter((parts) => parts.length);
  return list.length ? list : [['Your guest']];
}
