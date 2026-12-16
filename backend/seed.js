const tasks = (items) =>
  '<ul data-type="taskList">' +
  items
    .map(([label, done]) => '<li data-type="taskItem" data-checked="' + !!done + '"><p>' + label + '</p></li>')
    .join('') +
  '</ul>'
export const seed = [
  [
    'A weekend in Kyoto',
    'Travel',
    1,
    'hills',
    `<p>Two slow days in Kyoto. A little less planning, a little more wandering. Leave room for the unexpected.</p>
  <h2>Saturday · Higashiyama</h2>${tasks([['Walk through the torii gates at Fushimi Inari', true], ['Find a quiet spot for matcha in Gion'], ['Catch the sunset at Kiyomizu-dera']])}
  <h2>Sunday · Arashiyama</h2><p>Start early at the bamboo grove, then take the long way along the river. Bring the film camera and a spare roll.</p>`,
  ],
  [
    'Design principles',
    'Work',
    1,
    '',
    '<p>Good design gives people fewer decisions to make. Start with the smallest useful interaction.</p><h2>Before shipping</h2><ul><li>Can someone use this with a keyboard?</li><li>Does it work on a small screen?</li><li>Can mistakes be undone?</li></ul>',
  ],
  [
    'Books to read',
    'Personal',
    0,
    '',
    '<p>Some recommendations from friends for the next few months.</p>' +
      tasks([
        ['The Creative Act — Rick Rubin'],
        ['The Art of Travel — Alain de Botton'],
        ['The Design of Everyday Things — Don Norman'],
      ]),
  ],
  [
    'Studio standup',
    'Work',
    0,
    '',
    '<p>Review the new onboarding flow and confirm the launch checklist with the team.</p><h2>Next steps</h2><p>Schedule a walkthrough for Thursday. Collect the last round of feedback.</p>',
  ],
  [
    'The art of slowing down',
    'Ideas',
    0,
    '',
    '<p>What if the best part of a routine is the space it leaves empty?</p><p>Try a morning walk without headphones. Write down three things that usually go unnoticed.</p>',
  ],
  [
    'Film photography',
    'Personal',
    0,
    '',
    '<p>Experiment with warm afternoon light and interesting shadows. Try one roll entirely in black and white.</p>',
  ],
  [
    'Lisbon city guide',
    'Travel',
    0,
    '',
    '<p>Tile façades, steep streets and a view of the river from the hilltop. Save time for a tram ride.</p>',
  ],
  [
    'A tiny weekend project',
    'Ideas',
    0,
    '',
    '<p>Build a pocket field guide for recognizing trees by their leaves.</p>',
  ],
]
