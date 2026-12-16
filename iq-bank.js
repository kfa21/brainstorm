/* =========================================================
   Brain Storm IQ test — question bank
   110+ questions in 5 categories. Pictures are inline SVG,
   drawn by the helpers below, so no image files are needed.
   ========================================================= */

/* ---------------- picture helpers ---------------- */
const IQ_COLORS = {
  purple: '#7c3aed', pink: '#ec4899', amber: '#f59e0b', teal: '#14b8a6',
  blue: '#0ea5e9', green: '#22c55e', red: '#ef4444', grey: '#94a3b8',
  ink: '#221a3b', pale: '#ede9fe', line: '#c4b5fd'
};

function iqFig(inner, w, h) {
  return '<svg class="fig" viewBox="0 0 ' + w + ' ' + h + '" xmlns="http://www.w3.org/2000/svg" ' +
         'role="img" aria-label="picture" focusable="false">' + inner + '</svg>';
}

function iqStarPoints(cx, cy, big, small, n) {
  const pts = [];
  const total = n * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? big : small;
    const a = (Math.PI / n) * i - Math.PI / 2;
    pts.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1));
  }
  return pts.join(' ');
}

/* one shape, with its top-left corner at x,y */
function iqShape(kind, x, y, size, color) {
  const c = color || IQ_COLORS.purple;
  const half = size / 2;
  if (kind === 'circle') return '<circle cx="' + (x + half) + '" cy="' + (y + half) + '" r="' + half + '" fill="' + c + '"/>';
  if (kind === 'square') return '<rect x="' + x + '" y="' + y + '" width="' + size + '" height="' + size + '" rx="' + Math.round(size * 0.12) + '" fill="' + c + '"/>';
  if (kind === 'triangle') return '<polygon points="' + (x + half) + ',' + y + ' ' + (x + size) + ',' + (y + size) + ' ' + x + ',' + (y + size) + '" fill="' + c + '"/>';
  if (kind === 'diamond') return '<polygon points="' + (x + half) + ',' + y + ' ' + (x + size) + ',' + (y + half) + ' ' + (x + half) + ',' + (y + size) + ' ' + x + ',' + (y + half) + '" fill="' + c + '"/>';
  if (kind === 'star') return '<polygon points="' + iqStarPoints(x + half, y + half, half, half * 0.46, 5) + '" fill="' + c + '"/>';
  return '';
}

/* a row of shapes, used for pattern questions */
function iqRow(list) {
  const step = 64;
  const size = 44;
  let inner = '';
  list.forEach((item, i) => {
    inner += iqShape(item[0], 10 + i * step, 10, size, item[1]);
  });
  return iqFig(inner, list.length * step, size + 20);
}

/* a grid of shapes, used for counting questions */
function iqShapeGrid(list, cols) {
  const n = cols || 4;
  const size = 34, gap = 12;
  const rows = Math.ceil(list.length / n);
  const w = n * size + (n - 1) * gap;
  const h = rows * size + (rows - 1) * gap;
  let inner = '<rect x="-10" y="-10" width="' + (w + 20) + '" height="' + (h + 20) + '" rx="14" fill="#faf7ff"/>';
  list.forEach((kind, i) => {
    const r = Math.floor(i / n), c = i % n;
    const color = { star: IQ_COLORS.amber, circle: IQ_COLORS.blue, triangle: IQ_COLORS.teal, square: IQ_COLORS.pink, diamond: IQ_COLORS.purple }[kind];
    inner += iqShape(kind, c * (size + gap), r * (size + gap), size, color);
  });
  return iqFig(inner, w + 20, h + 20);
}

/* clock face: hour + minute hands */
function iqClock(hour, minute) {
  const add = (n) => String(n);
  let inner = '<circle cx="100" cy="100" r="94" fill="#ffffff" stroke="#e6dcff" stroke-width="8"/>';
  for (let i = 0; i < 12; i++) {
    const long = i % 3 === 0;
    inner += '<line x1="100" y1="' + (long ? 16 : 20) + '" x2="100" y2="28" stroke="' + (long ? '#c4b5fd' : '#ddd3f7') +
             '" stroke-width="' + (long ? 6 : 3) + '" stroke-linecap="round" transform="rotate(' + (i * 30) + ' 100 100)"/>';
  }
  [[12, 100, 48], [3, 158, 108], [6, 100, 172], [9, 42, 108]].forEach(pos => {
    inner += '<text x="' + pos[1] + '" y="' + pos[2] + '" text-anchor="middle" font-size="23" font-weight="700" fill="#4c1d95" font-family="system-ui, sans-serif">' + add(pos[0]) + '</text>';
  });
  const hourAngle = ((hour % 12) + minute / 60) * 30;
  const minuteAngle = minute * 6;
  inner += '<line x1="100" y1="100" x2="100" y2="56" stroke="#4c1d95" stroke-width="9" stroke-linecap="round" transform="rotate(' + hourAngle + ' 100 100)"/>';
  inner += '<line x1="100" y1="100" x2="100" y2="34" stroke="#ec4899" stroke-width="6" stroke-linecap="round" transform="rotate(' + minuteAngle + ' 100 100)"/>';
  inner += '<circle cx="100" cy="100" r="7" fill="#4c1d95"/>';
  return iqFig(inner, 200, 200);
}

/* a bar split into parts, with some parts shaded */
function iqFraction(shaded, parts) {
  const w = 300, h = 64, seg = w / parts;
  let inner = '';
  for (let i = 0; i < parts; i++) {
    inner += '<rect x="' + (i * seg) + '" y="0" width="' + seg + '" height="' + h + '" fill="' + (i < shaded ? '#7c3aed' : '#ede9fe') + '" stroke="#c4b5fd" stroke-width="3"/>';
  }
  return iqFig(inner, w, h);
}

/* 3x3 dot pattern, cells filled in purple */
const IQ_GRID = 3;
function iqDotCells(cells) {
  return cells.slice().sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
}
function iqDots(cells, n) {
  const g = n || IQ_GRID;
  const cell = 30, gap = 5;
  const on = {};
  iqDotCells(cells).forEach(c => { on[c[0] + ',' + c[1]] = true; });
  let inner = '';
  for (let r = 0; r < g; r++) {
    for (let c = 0; c < g; c++) {
      inner += '<rect x="' + (c * (cell + gap)) + '" y="' + (r * (cell + gap)) + '" width="' + cell + '" height="' + cell +
               '" rx="6" fill="' + (on[r + ',' + c] ? '#7c3aed' : '#eee7ff') + '"/>';
    }
  }
  const w = g * cell + (g - 1) * gap;
  return iqFig(inner, w, w);
}
function iqMirrorH(cells, n) {
  const g = (n || IQ_GRID) - 1;
  return iqDotCells(cells.map(c => [c[0], g - c[1]]));
}
function iqRotateCW(cells, n) {
  const g = (n || IQ_GRID) - 1;
  return iqDotCells(cells.map(c => [c[1], g - c[0]]));
}

/* arrow, pointing right or left */
function iqArrow(dir) {
  const inner = '<polygon points="20,42 62,42 62,26 94,52 62,78 62,62 20,62" fill="#7c3aed"/>';
  const rot = dir === 'left' ? 180 : dir === 'up' ? -90 : dir === 'down' ? 90 : 0;
  return iqFig('<g transform="rotate(' + rot + ' 57 52)">' + inner + '</g>', 114, 104);
}

/* shape count pictures */
function iqBigTriangle() {
  let inner = '<polygon points="100,10 190,170 10,170" fill="#ede9fe" stroke="#7c3aed" stroke-width="5"/>';
  inner += '<line x1="55" y1="90" x2="145" y2="90" stroke="#7c3aed" stroke-width="5"/>';
  inner += '<line x1="55" y1="90" x2="100" y2="170" stroke="#7c3aed" stroke-width="5"/>';
  inner += '<line x1="145" y1="90" x2="100" y2="170" stroke="#7c3aed" stroke-width="5"/>';
  return iqFig(inner, 200, 180);
}
function iqSquareGrid(rows, cols) {
  const cell = 54, w = cols * cell, h = rows * cell;
  let inner = '<rect x="0" y="0" width="' + w + '" height="' + h + '" fill="#ede9fe"/>';
  for (let r = 0; r <= rows; r++) inner += '<line x1="0" y1="' + (r * cell) + '" x2="' + w + '" y2="' + (r * cell) + '" stroke="#7c3aed" stroke-width="5"/>';
  for (let c = 0; c <= cols; c++) inner += '<line x1="' + (c * cell) + '" y1="0" x2="' + (c * cell) + '" y2="' + h + '" stroke="#7c3aed" stroke-width="5"/>';
  return iqFig(inner, w, h);
}
function iqHexagon() {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 3 * i - Math.PI / 2;
    pts.push((100 + 80 * Math.cos(a)).toFixed(1) + ',' + (100 + 80 * Math.sin(a)).toFixed(1));
  }
  return iqFig('<polygon points="' + pts.join(' ') + '" fill="#e0f2fe" stroke="#0ea5e9" stroke-width="6"/>', 200, 200);
}
function iqNet() {
  const s = 46;
  const pos = [[1, 0], [1, 1], [0, 1], [2, 1], [1, 2], [1, 3]];
  let inner = '';
  pos.forEach(p => {
    inner += '<rect x="' + (p[0] * s) + '" y="' + (p[1] * s) + '" width="' + s + '" height="' + s +
             '" fill="#ede9fe" stroke="#7c3aed" stroke-width="4"/>';
  });
  return iqFig(inner, 3 * s, 4 * s);
}

/* angles */
function iqAngle(kind) {
  const cx = 40, cy = 130, r = 90;
  const deg = { right: 90, acute: 45, obtuse: 130, straight: 180 }[kind];
  const rad = deg * Math.PI / 180;
  const x2 = cx + r * Math.cos(-rad), y2 = cy + r * Math.sin(-rad);
  let inner = '<path d="M ' + cx + ' ' + cy + ' L ' + (cx + r) + ' ' + cy + '" stroke="#7c3aed" stroke-width="6" stroke-linecap="round"/>';
  inner += '<line x1="' + cx + '" y1="' + cy + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="#7c3aed" stroke-width="6" stroke-linecap="round"/>';
  inner += '<circle cx="' + cx + '" cy="' + cy + '" r="6" fill="#7c3aed"/>';
  return iqFig(inner, cx + r + 20, 150);
}

/* ---------------- question maker ----------------
   Q() finds the correct answer by text, so a wrong index is impossible. */
function Q(cat, text, choices, correct, fig) {
  const answer = choices.indexOf(correct);
  if (answer < 0) throw new Error('Correct answer is not in the choices: ' + text);
  return { cat: cat, q: text, choices: choices, answer: answer, fig: fig || null };
}

/* =========================================================
   NUMBERS & MATHS
   ========================================================= */
const IQ_NUMBERS = [
  Q('numbers', 'What is 7 + 8?', ['13', '14', '15', '16'], '15'),
  Q('numbers', 'What is half of 36?', ['14', '16', '18', '24'], '18'),
  Q('numbers', 'What is 100 − 37?', ['63', '67', '73', '83'], '63'),
  Q('numbers', 'What is 9 × 9?', ['72', '81', '89', '99'], '81'),
  Q('numbers', 'What is 45 ÷ 5?', ['7', '8', '9', '11'], '9'),
  Q('numbers', 'What is 6 + 7 × 2?', ['20', '26', '16', '24'], '20'),
  Q('numbers', 'Which number comes next? 2, 4, 8, 16, ?', ['18', '24', '32', '36'], '32'),
  Q('numbers', 'Which number comes next? 100, 90, 81, 73, ?', ['64', '65', '66', '67'], '66'),
  Q('numbers', 'What is 2,847 rounded to the nearest 100?', ['2,700', '2,800', '2,900', '3,000'], '2,800'),
  Q('numbers', 'How many minutes are in 1 hour 45 minutes?', ['85', '95', '105', '145'], '105'),
  Q('numbers', 'How many seconds are in 3 minutes?', ['120', '150', '180', '300'], '180'),
  Q('numbers', 'What is 3/4 of 20?', ['10', '12', '15', '16'], '15'),
  Q('numbers', 'What is 20% of 50?', ['5', '10', '15', '25'], '10'),
  Q('numbers', 'Which of these numbers is odd?', ['14', '22', '27', '36'], '27'),
  Q('numbers', 'Which number is halfway between 20 and 50?', ['30', '35', '40', '45'], '35'),
  Q('numbers', 'Which number is the biggest?', ['0.09', '0.19', '0.5', '0.9'], '0.9'),
  Q('numbers', 'What is 1/2 + 1/4?', ['1/6', '2/6', '3/4', '1/8'], '3/4'),
  Q('numbers', 'What is 1000 − 468?', ['522', '532', '542', '568'], '532'),
  Q('numbers', 'A dozen is 12. How many are in 3 dozen?', ['24', '30', '36', '42'], '36'),
  Q('numbers', 'The three angles of a triangle add up to how many degrees?', ['90', '180', '270', '360'], '180'),
  Q('numbers', 'What time does this clock show?', ['3:30', '4:30', '3:15', '6:15'], '3:30', iqClock(3, 30)),
  Q('numbers', 'Which time is on this clock?', ['9:15', '3:45', '8:15', '9:45'], '9:15', iqClock(9, 15)),
  Q('numbers', 'What fraction of the bar is shaded?', ['1/2', '2/3', '3/4', '4/5'], '3/4', iqFraction(3, 4)),
  Q('numbers', 'Which fraction of this bar is shaded?', ['1/4', '2/5', '1/2', '3/4'], '2/5', iqFraction(2, 5))
];

/* =========================================================
   LOGIC & PATTERNS
   ========================================================= */
const IQ_LOGIC_PATTERN = iqRow([
  ['circle', IQ_COLORS.purple], ['square', IQ_COLORS.amber],
  ['circle', IQ_COLORS.purple], ['square', IQ_COLORS.amber],
  ['circle', IQ_COLORS.purple]
]);
const IQ_LOGIC_ANSWERS = {
  square: iqRow([['square', IQ_COLORS.amber]]),
  circle: iqRow([['circle', IQ_COLORS.purple]]),
  triangle: iqRow([['triangle', IQ_COLORS.teal]]),
  star: iqRow([['star', IQ_COLORS.pink]])
};

const IQ_LOGIC = [
  Q('logic', 'Look at the letters: A, B, C, A, B, C, A, ? Which letter comes next?', ['A', 'B', 'C', 'D'], 'B'),
  Q('logic', 'All birds have wings. A robin is a bird. What does a robin have?', ['wings', 'four legs', 'no eyes', 'a shell'], 'wings'),
  Q('logic', 'Today is Tuesday. What day is it in 3 days?', ['Thursday', 'Friday', 'Saturday', 'Monday'], 'Friday'),
  Q('logic', 'Ben is taller than Sam. Sam is taller than Lucy. Who is the shortest?', ['Ben', 'Sam', 'Lucy', 'We cannot tell'], 'Lucy'),
  Q('logic', 'Three of these shapes are flat. Which one does not belong?', ['square', 'circle', 'triangle', 'cube'], 'cube'),
  Q('logic', 'Which number comes next? 1, 1, 2, 3, 5, 8, ?', ['10', '11', '13', '15'], '13'),
  Q('logic', 'Three of these are fruits. Which one does not belong?', ['apple', 'banana', 'carrot', 'grape'], 'carrot'),
  Q('logic', '2 pencils cost $1. How much do 6 pencils cost?', ['$2', '$3', '$4', '$5'], '$3'),
  Q('logic', 'You are in a race and you pass the person in 2nd place. What place are you in now?', ['1st', '2nd', '3rd', '4th'], '2nd'),
  Q('logic', 'All fish live in water. A goldfish is a fish. Where does a goldfish live?', ['in water', 'in a tree', 'in sand', 'underground'], 'in water'),
  Q('logic', 'Some flowers are red. A rose is a flower. Can we be sure that this rose is red?',
    ['Yes, always', 'No, we cannot be sure', 'Only in summer', 'Only if it is big'], 'No, we cannot be sure'),
  Q('logic', 'Which number comes next? 3, 6, 12, 24, ?', ['30', '36', '42', '48'], '48'),
  Q('logic', 'Which letter comes next? Z, Y, X, W, ?', ['V', 'U', 'T', 'S'], 'V'),
  Q('logic', 'Anna has 2 brothers. Each brother has 1 sister. How many sisters are there in the family?', ['1', '2', '3', '4'], '1'),
  Q('logic', 'A = 1, B = 2, C = 3. What is C + A?', ['3', '4', '5', '6'], '4'),
  Q('logic', 'Three of these are animals. Which one does not belong?', ['dog', 'cat', 'cow', 'table'], 'table'),
  Q('logic', 'You fold a sheet of paper in half, then in half again. How many layers does it have now?', ['2', '3', '4', '8'], '4'),
  Q('logic', 'A brick is heavier than a book. A book is heavier than a cup. Which is the lightest?', ['brick', 'book', 'cup', 'We cannot tell'], 'cup'),
  Q('logic', 'A shape has 4 sides that are all the same length and 4 square corners. What shape is it?', ['square', 'triangle', 'circle', 'pentagon'], 'square'),
  Q('logic', 'The list is 4, __, 12, 16. Which number is missing?', ['6', '7', '8', '9'], '8'),
  Q('logic', 'Look at the pattern. Which shape comes next?',
    [IQ_LOGIC_ANSWERS.square, IQ_LOGIC_ANSWERS.circle, IQ_LOGIC_ANSWERS.triangle, IQ_LOGIC_ANSWERS.star],
    IQ_LOGIC_ANSWERS.square, IQ_LOGIC_PATTERN),
  Q('logic', 'The robot walks 1 step for each beep. It hears 3 beeps. How many steps does it walk?', ['2', '3', '4', '5'], '3'),
  Q('logic', 'Mia is 3 years older than Leo. Leo is 7. How old is Mia?', ['9', '10', '11', '12'], '10')
];

/* =========================================================
   SHAPES & SPACE
   ========================================================= */
/* mirror and rotation patterns, built from the same cells */
const IQ_CELLS = [[0, 0], [1, 0], [2, 0], [2, 1]];
const IQ_MIRROR_RIGHT = iqDots(iqMirrorH(IQ_CELLS));
const IQ_MIRROR_ORIG = iqDots(IQ_CELLS);
const IQ_MIRROR_ROT = iqDots(iqRotateCW(IQ_CELLS));
const IQ_MIRROR_TURN = iqDots(iqRotateCW(iqRotateCW(IQ_CELLS)));

const IQ_ROT_CELLS = [[0, 0], [0, 1], [1, 1]];
const IQ_ROT_RIGHT = iqDots(iqRotateCW(IQ_ROT_CELLS));
const IQ_ROT_ORIG = iqDots(IQ_ROT_CELLS);
const IQ_ROT_MIRROR = iqDots(iqMirrorH(IQ_ROT_CELLS));
const IQ_ROT_TWICE = iqDots(iqRotateCW(iqRotateCW(IQ_ROT_CELLS)));

/* arrow options, built once so the correct one is the right answer for sure */
const IQ_ARROW_RIGHT = iqArrow('right');
const IQ_ARROW_LEFT = iqArrow('left');
const IQ_ARROW_UP = iqArrow('up');
const IQ_ARROW_DOWN = iqArrow('down');

/* bigger pattern: growing groups of triangles */
const IQ_SHAPE_PATTERN = iqRow([
  ['triangle', IQ_COLORS.blue], ['circle', IQ_COLORS.pink],
  ['triangle', IQ_COLORS.blue], ['circle', IQ_COLORS.pink],
  ['triangle', IQ_COLORS.blue]
]);
const IQ_SHAPE_NEXT = {
  circle: iqRow([['circle', IQ_COLORS.pink]]),
  triangle: iqRow([['triangle', IQ_COLORS.blue]]),
  square: iqRow([['square', IQ_COLORS.green]]),
  star: iqRow([['star', IQ_COLORS.amber]])
};

/* odd one out: three triangles and one square */
const IQ_ODD_TRI = iqFig(iqShape('triangle', 8, 8, 40, IQ_COLORS.teal), 56, 56);
const IQ_ODD_SQ = iqFig(iqShape('square', 8, 8, 40, IQ_COLORS.teal), 56, 56);

/* counting picture, answer counted by code, not by hand */
const IQ_COUNT_GRID = ['star', 'circle', 'star', 'triangle', 'square', 'star', 'circle', 'star',
  'triangle', 'star', 'circle', 'square'];
const IQ_STAR_COUNT = IQ_COUNT_GRID.filter(k => k === 'star').length;

const IQ_SHAPES = [
  Q('shapes', 'How many triangles can you count in this picture?', ['3', '4', '5', '6'], '5', iqBigTriangle()),
  Q('shapes', 'How many squares can you count in this picture, big ones too?', ['3', '4', '5', '6'], '5', iqSquareGrid(2, 2)),
  Q('shapes', 'This net folds into which solid shape?', ['Cube', 'Cylinder', 'Cone', 'Sphere'], 'Cube', iqNet()),
  Q('shapes', 'Which picture shows the mirror image of this pattern?',
    [IQ_MIRROR_RIGHT, IQ_MIRROR_ORIG, IQ_MIRROR_ROT, IQ_MIRROR_TURN], IQ_MIRROR_RIGHT, IQ_MIRROR_ORIG),
  Q('shapes', 'Which picture shows this pattern turned 90° clockwise?',
    [IQ_ROT_RIGHT, IQ_ROT_ORIG, IQ_ROT_MIRROR, IQ_ROT_TWICE], IQ_ROT_RIGHT, IQ_ROT_ORIG),
  Q('shapes', 'How many sides does this shape have?', ['5', '6', '7', '8'], '6', iqHexagon()),
  Q('shapes', 'Which shape does not belong?', [IQ_ODD_TRI, IQ_ODD_SQ, IQ_ODD_TRI, IQ_ODD_TRI], IQ_ODD_SQ),
  Q('shapes', 'Which shape comes next in the pattern?',
    [IQ_SHAPE_NEXT.circle, IQ_SHAPE_NEXT.triangle, IQ_SHAPE_NEXT.square, IQ_SHAPE_NEXT.star],
    IQ_SHAPE_NEXT.circle, IQ_SHAPE_PATTERN),
  Q('shapes', 'Which arrow shows the mirror image of this arrow?',
    [IQ_ARROW_LEFT, IQ_ARROW_RIGHT, IQ_ARROW_UP, IQ_ARROW_DOWN], IQ_ARROW_LEFT, IQ_ARROW_RIGHT),
  Q('shapes', 'A cube has how many flat faces?', ['4', '5', '6', '8'], '6'),
  Q('shapes', 'Which solid shape has 8 corners?', ['cube', 'cylinder', 'cone', 'sphere'], 'cube'),
  Q('shapes', 'Which shape has no straight sides?', ['circle', 'square', 'triangle', 'hexagon'], 'circle'),
  Q('shapes', 'You cut a square in half along its diagonal. What two shapes do you get?',
    ['two triangles', 'two squares', 'two circles', 'two rectangles'], 'two triangles'),
  Q('shapes', 'A flat shape has 5 sides. What is it called?', ['pentagon', 'hexagon', 'octagon', 'square'], 'pentagon'),
  Q('shapes', 'Which capital letter has a line of symmetry, so both halves match?', ['A', 'F', 'G', 'R'], 'A'),
  Q('shapes', 'You face north and turn right twice. Which way do you face now?', ['north', 'east', 'south', 'west'], 'south'),
  Q('shapes', 'How many stars are in this picture?', ['3', '4', '5', '6'], String(IQ_STAR_COUNT), iqShapeGrid(IQ_COUNT_GRID, 4)),
  Q('shapes', 'Which picture shows a right angle?', [iqAngle('right'), iqAngle('acute'), iqAngle('obtuse'), iqAngle('straight')], iqAngle('right')),
  Q('shapes', 'A cylinder has how many flat circular faces?', ['1', '2', '3', '4'], '2'),
  Q('shapes', 'Which shape has 8 sides?', ['octagon', 'hexagon', 'pentagon', 'triangle'], 'octagon'),
  Q('shapes', 'How many diamonds are in this picture?', ['2', '3', '4', '5'], '4',
    iqShapeGrid(['diamond', 'star', 'circle', 'diamond', 'square', 'diamond', 'star', 'diamond', 'circle'], 3)),
  Q('shapes', 'How many small squares make up the net of a cube?', ['4', '6', '8', '12'], '6'),
  Q('shapes', 'You look at a cube from the front. How many square faces can you see?', ['1', '2', '3', '6'], '1'),
  Q('shapes', 'Which shape is the same as a box of cereal?', ['rectangular box', 'cylinder', 'sphere', 'cone'], 'rectangular box')
];

/* =========================================================
   WORDS & LANGUAGE
   ========================================================= */
const IQ_WORDS = [
  Q('words', 'Which word means the same as "happy"?', ['glad', 'angry', 'tired', 'hungry'], 'glad'),
  Q('words', 'Which word is the opposite of "begin"?', ['start', 'end', 'open', 'jump'], 'end'),
  Q('words', 'What is the plural of "child"?', ['childs', 'childes', 'children', 'child'], 'children'),
  Q('words', 'Which word rhymes with "light"?', ['night', 'lamp', 'tree', 'book'], 'night'),
  Q('words', 'Which word is the opposite of "early"?', ['soon', 'fast', 'late', 'slow'], 'late'),
  Q('words', 'Which of these words is a verb, a doing word?', ['jump', 'table', 'blue', 'quickly'], 'jump'),
  Q('words', 'Which word belongs in the gap: the cat sat ___ the mat?', ['on', 'at', 'of', 'to'], 'on'),
  Q('words', 'What does "enormous" mean?', ['very big', 'very small', 'very loud', 'very fast'], 'very big'),
  Q('words', 'Which word is spelled correctly?', ['becuase', 'becouse', 'because', 'becaus'], 'because'),
  Q('words', 'Which word means the same as "quick"?', ['fast', 'slow', 'quiet', 'heavy'], 'fast'),
  Q('words', 'Which of these is a compound word, made of two words joined?', ['sunflower', 'garden', 'flower', 'yellow'], 'sunflower'),
  Q('words', 'What does the prefix "un-" mean in "unhappy"?', ['not', 'very', 'again', 'before'], 'not'),
  Q('words', 'Hot is to cold as up is to what?', ['down', 'top', 'high', 'over'], 'down'),
  Q('words', 'Which word does not belong?', ['red', 'blue', 'big', 'green'], 'big'),
  Q('words', 'Which of these words is a noun, a naming word?', ['table', 'run', 'quickly', 'happy'], 'table'),
  Q('words', 'What is the plural of "box"?', ['boxs', 'boxes', 'boxies', 'box'], 'boxes'),
  Q('words', 'Which word means the same as "story"?', ['tale', 'song', 'game', 'picture'], 'tale'),
  Q('words', 'Which word rhymes with "cat"?', ['hat', 'dog', 'sun', 'bed'], 'hat'),
  Q('words', 'Which word is the opposite of "above"?', ['below', 'beside', 'around', 'between'], 'below'),
  Q('words', 'Which word is the longest?', ['cat', 'elephant', 'dog', 'cow'], 'elephant'),
  Q('words', 'Which word belongs in the gap: she ___ to school every day?', ['go', 'goes', 'going', 'gone'], 'goes'),
  Q('words', 'Which word comes first in the dictionary?', ['apple', 'banana', 'cherry', 'date'], 'apple'),
  Q('words', 'What does the prefix "re-" mean in "rewrite"?', ['again', 'not', 'before', 'under'], 'again')
];

/* =========================================================
   MEMORY & OBSERVATION
   ========================================================= */
const IQ_MEM_GRID = ['star', 'circle', 'star', 'square', 'triangle', 'star', 'circle', 'star',
  'diamond', 'star', 'square', 'circle'];
const IQ_MEM_STARS = IQ_MEM_GRID.filter(k => k === 'star').length;

const IQ_MEM_MOST = ['circle', 'circle', 'star', 'circle', 'star', 'square', 'circle', 'star'];

const IQ_MEM_PATTERN = iqRow([
  ['star', IQ_COLORS.amber], ['square', IQ_COLORS.pink],
  ['diamond', IQ_COLORS.purple], ['square', IQ_COLORS.pink],
  ['star', IQ_COLORS.amber]
]);
const IQ_MEM_NEXT = {
  square: iqRow([['square', IQ_COLORS.pink]]),
  star: iqRow([['star', IQ_COLORS.amber]]),
  diamond: iqRow([['diamond', IQ_COLORS.purple]]),
  circle: iqRow([['circle', IQ_COLORS.blue]])
};

const IQ_MEM_SIZES = iqFig(
  iqShape('circle', 4, 44, 24, IQ_COLORS.blue) +
  iqShape('circle', 34, 34, 34, IQ_COLORS.teal) +
  iqShape('circle', 72, 26, 42, IQ_COLORS.amber) +
  iqShape('circle', 122, 16, 52, IQ_COLORS.purple),
  186, 92
);

const IQ_MEMORY = [
  Q('memory', 'How many stars can you see in this picture?', ['4', '5', '6', '7'], String(IQ_MEM_STARS), iqShapeGrid(IQ_MEM_GRID, 4)),
  Q('memory', 'Which shape appears most often in this picture?', ['circle', 'star', 'square', 'triangle'], 'circle', iqShapeGrid(IQ_MEM_MOST, 4)),
  Q('memory', 'Which month comes after June?', ['May', 'July', 'August', 'April'], 'July'),
  Q('memory', 'Which day comes after Sunday?', ['Monday', 'Saturday', 'Friday', 'Tuesday'], 'Monday'),
  Q('memory', 'How many times does the letter "a" appear in the word BANANA?', ['1', '2', '3', '4'], '3'),
  Q('memory', 'The list is: apple, pear, plum, fig. Which fruit was NOT in the list?',
    ['apple', 'orange', 'plum', 'fig'], 'orange'),
  Q('memory', 'The numbers are 4, 7, 2, 9. Which number comes just before 9?', ['4', '7', '2', '9'], '2'),
  Q('memory', 'In the picture, which shape appears twice?',
    [IQ_MEM_NEXT.circle, IQ_MEM_NEXT.star, iqRow([['triangle', IQ_COLORS.teal]]), IQ_MEM_NEXT.diamond],
    iqRow([['triangle', IQ_COLORS.teal]]),
    iqShapeGrid(['circle', 'star', 'triangle', 'diamond', 'triangle', 'square'], 3)),
  Q('memory', 'In the rainbow, which colour comes after green?', ['red', 'yellow', 'blue', 'violet'], 'blue'),
  Q('memory', 'The letters are A, B, C, __, E. Which letter is missing?', ['D', 'F', 'B', 'C'], 'D'),
  Q('memory', 'In the row 🍎 🍌 🍇 🍎 🥝, how many apples are there?', ['1', '2', '3', '4'], '2'),
  Q('memory', 'Which comes first when you get dressed?', ['socks', 'shoes', 'both together', 'a coat'], 'socks'),
  Q('memory', 'The colours are: river, mountain, valley, desert. Which was first?', ['river', 'mountain', 'valley', 'desert'], 'river'),
  Q('memory', 'Row A is 3 5 8 1. Row B is 3 5 6 1. Which number changed?', ['3', '5', '8', '1'], '8'),
  Q('memory', 'Which of these is NOT a season?', ['summer', 'winter', 'Monday', 'autumn'], 'Monday'),
  Q('memory', 'Which month has 30 days?', ['February', 'May', 'June', 'July'], 'June'),
  Q('memory', 'Which shape is in the middle of this pattern?',
    [IQ_MEM_NEXT.diamond, IQ_MEM_NEXT.square, IQ_MEM_NEXT.star, IQ_MEM_NEXT.circle], IQ_MEM_NEXT.diamond, IQ_MEM_PATTERN),
  Q('memory', 'Which circle in this picture is the biggest?', ['the first', 'the second', 'the third', 'the fourth'], 'the fourth', IQ_MEM_SIZES),
  Q('memory', 'Which animal does NOT have legs?', ['cat', 'fish', 'spider', 'horse'], 'fish'),
  Q('memory', 'The sequence is 2, 4, 6, 8. What is the third number?', ['2', '4', '6', '8'], '6'),
  Q('memory', 'Which item is in the wrong place in this list: Monday, Tuesday, Thursday, Wednesday?', ['Monday', 'Tuesday', 'Thursday', 'Wednesday'], 'Thursday'),
  Q('memory', 'Which shape is repeated in the picture?',
    [IQ_MEM_NEXT.star, IQ_MEM_NEXT.square, IQ_MEM_NEXT.circle, IQ_MEM_NEXT.diamond], IQ_MEM_NEXT.star, iqShapeGrid(['circle', 'star', 'triangle', 'circle', 'square', 'star', 'diamond', 'star'], 4)),
  Q('memory', 'Which hand of a clock is shorter?', ['the hour hand', 'the minute hand', 'both the same', 'there is no hand'], 'the hour hand'),
  Q('memory', 'How many circles can you see in this picture?', ['3', '4', '5', '6'], '5',
    iqShapeGrid(['circle', 'star', 'square', 'circle', 'circle', 'triangle', 'star', 'circle', 'square', 'circle', 'triangle', 'star'], 4))
];

const IQ_BANK = [].concat(IQ_NUMBERS, IQ_LOGIC, IQ_SHAPES, IQ_WORDS, IQ_MEMORY);
/* a stable id per question, so a test can prove it has no repeats */
IQ_BANK.forEach(function (q, i) { q.id = i; });

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { IQ_BANK: IQ_BANK };
}
