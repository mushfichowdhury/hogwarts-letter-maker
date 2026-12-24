export const SHAPES = { Story: [1080, 1920], Square: [1080, 1080], Wide: [1920, 1080] };

export const WAX = { Crimson: '#a81f2d', Emerald: '#1f6b45', Sapphire: '#27478f', Gold: '#b9862a' };

export const PRESETS={
'School letter':{school:'Hogwarts School',sub:'of Witchcraft and Wizardry',body:'Dear {name},\n\nWe are delighted to tell you that a place has been kept for you at Hogwarts School of Witchcraft and Wizardry.\n\nTerm begins on the first of September. Please bring a wand, a cauldron and a good warm cloak. You may also bring an owl, a cat or a toad.\n\nKindly send your reply by owl before the end of July.\n\nYours sincerely,',sign:'M. McGonagall',role:'Deputy Headmistress'},
'Birthday':{school:'Hogwarts School',sub:'Office of Birthdays and Merriment',body:'Dear {name},\n\nYou are invited to a most magical birthday party on Saturday at three o’clock.\n\nThere will be potion mixing, a wand workshop and rather a lot of cake. Robes are welcome, and pointed hats are encouraged.\n\nPlease send your owl by Wednesday so that we may set a place for you at the long table.\n\nWith great excitement,',sign:'The Birthday Wizard',role:'Keeper of the Cake'},
'Yule feast':{school:'Hogwarts School',sub:'The Great Hall Yule Feast',body:'Dear {name},\n\nThe candles are lit, the trees are up, and your place at the Yule Feast is waiting.\n\nJoin us at seven o’clock for roast dinner, crackers and hot spiced cider by the fire. Wear your finest robes or your loudest jumper.\n\nReply by return of owl, and tell us if there is anything you cannot eat.\n\nWarmest wishes of the season,',sign:'Your hosts',role:'Keepers of the Feast'}};

export const DEFAULTS = {
  names: 'Maya Thornbury, The Attic Bedroom, 12 Willow Lane\nOliver Finch, The Room Under the Stairs\nPriya Nair',
  who: 0,
  wax: 'Crimson',
  shape: 'Story',
  ...PRESETS['School letter'],
};
