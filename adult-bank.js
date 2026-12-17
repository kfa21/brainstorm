/* =========================================================
   Brain Storm Adult IQ test — question bank (18+)
   75 harder questions in the same 5 categories as the kids
   test. Every test takes 5 from each category.
   ========================================================= */
(function () {
  'use strict';

  function AQ(cat, text, choices, correct) {
    const answer = choices.indexOf(correct);
    if (answer < 0) throw new Error('Correct answer is not in the choices: ' + text);
    return { cat: cat, q: text, choices: choices, answer: answer, fig: null };
  }

  /* =========================================================
     NUMBERS & MATHS
     ========================================================= */
  const ADULT_NUMBERS = [
    AQ('numbers', 'What is 15% of 240?', ['30', '32', '36', '40'], '36'),
    AQ('numbers', 'Which number comes next? 3, 7, 15, 31, ?', ['47', '55', '63', '64'], '63'),
    AQ('numbers', 'If 5x + 7 = 42, what is x?', ['5', '6', '7', '8'], '7'),
    AQ('numbers', 'A shirt costs $80. It is on sale for 25% off. What is the sale price?', ['$55', '$60', '$65', '$70'], '$60'),
    AQ('numbers', 'What is the next prime number after 29?', ['30', '31', '33', '35'], '31'),
    AQ('numbers', 'Which of these numbers is the largest?', ['7/8', '0.85', '5/6', '0.9'], '0.9'),
    AQ('numbers', 'The average of 12, 18 and x is 20. What is x?', ['24', '28', '30', '32'], '30'),
    AQ('numbers', 'A train travels 180 km in 2 hours 30 minutes. What is its average speed in km/h?', ['60', '66', '72', '90'], '72'),
    AQ('numbers', 'What is 2^5 + 3^2?', ['35', '39', '41', '43'], '41'),
    AQ('numbers', 'If 3 workers build a wall in 12 hours, how long will 4 workers take at the same rate?', ['8 hours', '9 hours', '10 hours', '16 hours'], '9 hours'),
    AQ('numbers', 'The ratio of boys to girls is 3:4. If there are 28 girls, how many boys are there?', ['18', '21', '24', '28'], '21'),
    AQ('numbers', 'A sum of money doubles in 10 years with simple interest. What is the yearly interest rate?', ['5%', '10%', '15%', '20%'], '10%'),
    AQ('numbers', 'Which number comes next? 2, 6, 12, 20, 30, ?', ['36', '40', '42', '46'], '42'),
    AQ('numbers', 'If a = 2 and b = -3, what is a^2 - b^2?', ['-5', '5', '13', '-13'], '-5'),
    AQ('numbers', 'What is 3/4 divided by 3/8?', ['1/2', '2', '3/2', '2/3'], '2')
  ];

  /* =========================================================
     LOGIC & PATTERNS
     ========================================================= */
  const ADULT_LOGIC = [
    AQ('logic', 'Some doctors are writers. All writers are readers. Which statement must be true?',
      ['Some doctors are readers', 'All doctors are readers', 'All readers are doctors', 'No doctor is a reader'],
      'Some doctors are readers'),
    AQ('logic', 'Which one does not belong: astronaut, engineer, surgeon, telescope?',
      ['astronaut', 'engineer', 'surgeon', 'telescope'], 'telescope'),
    AQ('logic', 'Book is to reading as fork is to what?', ['drawing', 'eating', 'cooking', 'writing'], 'eating'),
    AQ('logic', 'A is the brother of B. B is the mother of C. How is A related to C?',
      ['father', 'uncle', 'brother', 'grandfather'], 'uncle'),
    AQ('logic', 'Four people sit in a row. X is left of Y. Z is right of Y. W is left of X. Who is leftmost?',
      ['W', 'X', 'Y', 'Z'], 'W'),
    AQ('logic', 'Which number comes next? 1, 4, 9, 16, 25, ?', ['30', '35', '36', '49'], '36'),
    AQ('logic', 'If CAT is coded as 3-1-20, how is DOG coded?', ['4-14-7', '4-15-7', '4-15-8', '5-15-7'], '4-15-7'),
    AQ('logic', 'A clock shows 3:00. What is the angle between the hour and minute hands?',
      ['60 degrees', '90 degrees', '120 degrees', '180 degrees'], '90 degrees'),
    AQ('logic', 'If it rains, the game is cancelled. The game was not cancelled. What follows?',
      ['It rained', 'It did not rain', 'The game was played indoors', 'Nothing can be concluded'], 'It did not rain'),
    AQ('logic', 'A bat and a ball cost $1.10 in total. The bat costs $1.00 more than the ball. How much does the ball cost?',
      ['$0.05', '$0.10', '$0.15', '$1.00'], '$0.05'),
    AQ('logic', 'Which one does not belong: 2, 3, 5, 9?', ['2', '3', '5', '9'], '9'),
    AQ('logic', 'If yesterday was Thursday, what day will it be in 3 days?',
      ['Sunday', 'Monday', 'Tuesday', 'Wednesday'], 'Monday'),
    AQ('logic', 'A father is three times as old as his son. In 10 years he will be twice as old as his son. How old is the son now?',
      ['8', '10', '12', '15'], '10'),
    AQ('logic', 'All squares are rectangles and all rectangles have four sides. Which statement must be true?',
      ['All squares have four sides', 'All rectangles are squares', 'All four-sided shapes are squares', 'Some squares have three sides'],
      'All squares have four sides'),
    AQ('logic', 'Which letter comes next? B, D, G, K, ?', ['N', 'O', 'P', 'Q'], 'P')
  ];

  /* =========================================================
     SHAPES & SPACE
     ========================================================= */
  const ADULT_SHAPES = [
    AQ('shapes', 'A cube is painted red on all outside faces and cut into 27 equal smaller cubes. How many small cubes have exactly two red faces?',
      ['6', '8', '12', '16'], '12'),
    AQ('shapes', 'What is the angle between the hands of a clock at 6:00?',
      ['90 degrees', '120 degrees', '150 degrees', '180 degrees'], '180 degrees'),
    AQ('shapes', 'How many edges does a triangular prism have?', ['6', '8', '9', '12'], '9'),
    AQ('shapes', 'A triangle has two angles of 55 degrees and 65 degrees. What is the third angle?',
      ['50 degrees', '60 degrees', '70 degrees', '80 degrees'], '60 degrees'),
    AQ('shapes', 'How many lines of symmetry does a regular hexagon have?', ['2', '3', '4', '6'], '6'),
    AQ('shapes', 'A right triangle has legs of 6 cm and 8 cm. What is the length of the hypotenuse?',
      ['9 cm', '10 cm', '12 cm', '14 cm'], '10 cm'),
    AQ('shapes', 'How many small squares are needed to cover a 5 by 7 rectangle?', ['12', '24', '30', '35'], '35'),
    AQ('shapes', 'A circle has a radius of 5 cm. What is its diameter?', ['5 cm', '10 cm', '15 cm', '25 cm'], '10 cm'),
    AQ('shapes', 'Which solid shape has 5 faces, 8 edges and 5 vertices?',
      ['cube', 'square pyramid', 'triangular prism', 'cylinder'], 'square pyramid'),
    AQ('shapes', 'You walk 3 km north, then 4 km east. How far are you from the start in a straight line?',
      ['5 km', '6 km', '7 km', '12 km'], '5 km'),
    AQ('shapes', 'How many vertices does a cube have?', ['6', '8', '12', '24'], '8'),
    AQ('shapes', 'What is the sum of the interior angles of a pentagon?',
      ['360 degrees', '450 degrees', '540 degrees', '720 degrees'], '540 degrees'),
    AQ('shapes', 'A cylinder is cut by a plane parallel to its base. What shape is the cut face?',
      ['rectangle', 'circle', 'triangle', 'ellipse'], 'circle'),
    AQ('shapes', 'How many diagonals does a hexagon have?', ['6', '8', '9', '12'], '9'),
    AQ('shapes', 'A rectangular box measures 2 cm by 3 cm by 4 cm. What is its volume?',
      ['9 cubic cm', '12 cubic cm', '24 cubic cm', '36 cubic cm'], '24 cubic cm')
  ];

  /* =========================================================
     WORDS & LANGUAGE
     ========================================================= */
  const ADULT_WORDS = [
    AQ('words', 'Which word is closest in meaning to "candid"?', ['honest', 'secretive', 'rude', 'careful'], 'honest'),
    AQ('words', 'Which word is the opposite of "scarce"?', ['rare', 'abundant', 'costly', 'hidden'], 'abundant'),
    AQ('words', '"Ephemeral" is to "lasting" as "transparent" is to what?',
      ['clear', 'opaque', 'fragile', 'bright'], 'opaque'),
    AQ('words', 'What does "ubiquitous" mean?',
      ['found everywhere', 'very rare', 'extremely old', 'easily broken'], 'found everywhere'),
    AQ('words', 'Which word does not belong: laconic, terse, concise, verbose?',
      ['laconic', 'terse', 'concise', 'verbose'], 'verbose'),
    AQ('words', 'What does the prefix "anti-" mean in "antisocial"?', ['for', 'against', 'before', 'between'], 'against'),
    AQ('words', 'Which word correctly fills the gap: the new law will ___ everyone?',
      ['affect', 'effect', 'affects', 'effected'], 'affect'),
    AQ('words', 'Which word is a synonym for "meticulous"?', ['careless', 'careful', 'generous', 'hasty'], 'careful'),
    AQ('words', 'What does the idiom "to let the cat out of the bag" mean?',
      ['to reveal a secret', 'to lose a pet', 'to start a fight', 'to make a mistake'], 'to reveal a secret'),
    AQ('words', 'Which of these words is spelled correctly?', ['accommodate', 'accomodate', 'acommodate', 'accomadate'], 'accommodate'),
    AQ('words', 'Which word does not belong: taciturn, reticent, reserved, loquacious?',
      ['taciturn', 'reticent', 'reserved', 'loquacious'], 'loquacious'),
    AQ('words', 'What does "ambiguous" mean?',
      ['open to more than one meaning', 'completely clear', 'morally wrong', 'very loud'], 'open to more than one meaning'),
    AQ('words', 'In the sentence "She gave him a book", which word is the indirect object?',
      ['She', 'gave', 'him', 'book'], 'him'),
    AQ('words', 'Which word is closest in meaning to "resilient"?', ['fragile', 'tough', 'lazy', 'wealthy'], 'tough'),
    AQ('words', 'What does "per capita" mean?', ['per person', 'per year', 'for profit', 'by law'], 'per person')
  ];

  /* =========================================================
     MEMORY & OBSERVATION
     ========================================================= */
  const ADULT_MEMORY = [
    AQ('memory', 'The code is 4-9-1-7-3. What is the middle digit?', ['9', '1', '7', '3'], '1'),
    AQ('memory', 'The list is: maple, cedar, birch, spruce, oak. Which tree was NOT in the list?',
      ['maple', 'birch', 'pine', 'spruce'], 'pine'),
    AQ('memory', 'Read this sequence: 8, 3, 6, 1, 9. Which number is the second largest?',
      ['9', '8', '6', '3'], '8'),
    AQ('memory', 'How many times does the letter T appear in the word TRANSPORT?', ['1', '2', '3', '4'], '2'),
    AQ('memory', 'The list is: red, blue, green, yellow, black. Which colour is the fourth?',
      ['green', 'yellow', 'black', 'blue'], 'yellow'),
    AQ('memory', 'Which number is missing: 14, 17, __, 23, 26?', ['18', '19', '20', '21'], '20'),
    AQ('memory', 'The names are Aria, Noah, Mira, Leo. Which name was the third?',
      ['Noah', 'Mira', 'Leo', 'Aria'], 'Mira'),
    AQ('memory', 'The digits are 7 2 9 4 1 8. Which digit comes just after 9?', ['2', '9', '4', '1'], '4'),
    AQ('memory', 'How many times does the letter E appear in the word INDEPENDENCE?', ['2', '3', '4', '5'], '4'),
    AQ('memory', 'Which month comes three months after January?', ['March', 'April', 'May', 'June'], 'April'),
    AQ('memory', 'The numbers are 5, 11, 8, 14, 2. Which number is the second smallest?',
      ['2', '5', '8', '11'], '5'),
    AQ('memory', 'In the sentence "The quick brown fox jumps over the lazy dog", which word comes right after "brown"?',
      ['quick', 'fox', 'jumps', 'over'], 'fox'),
    AQ('memory', 'The pattern is circle, square, triangle, circle, square, triangle, circle. Which shape comes next?',
      ['circle', 'square', 'triangle', 'diamond'], 'square'),
    AQ('memory', 'The letters are M, T, W, T, F. Which letter comes next?', ['M', 'S', 'T', 'W'], 'S'),
    AQ('memory', 'Which item was last in this list: pencil, eraser, ruler, compass, notebook?',
      ['eraser', 'ruler', 'compass', 'notebook'], 'notebook')
  ];

  const IQ_ADULT_BANK = [].concat(ADULT_NUMBERS, ADULT_LOGIC, ADULT_SHAPES, ADULT_WORDS, ADULT_MEMORY);
  /* ids start at 1000 so they never clash with the kids bank */
  IQ_ADULT_BANK.forEach(function (q, i) { q.id = 1000 + i; });

  /* adult result bands */
  const IQ_ADULT_BANDS = [
    { min: 0.92, key: 'exceptional', name: 'Exceptional Thinker', emoji: '🏆',
      msg: 'Outstanding. You solved nearly every question.' },
    { min: 0.76, key: 'strong', name: 'Strong Reasoner', emoji: '💡',
      msg: 'Very good. You handled the harder questions well.' },
    { min: 0.56, key: 'solid', name: 'Solid Reasoner', emoji: '🧩',
      msg: 'Good result. You got more than half right.' },
    { min: 0.36, key: 'developing', name: 'Developing Thinker', emoji: '🌱',
      msg: 'A fair start. Try again and watch your score grow.' },
    { min: 0, key: 'starting', name: 'Getting Started', emoji: '🧭',
      msg: 'You finished the whole test. Try again to improve your score.' }
  ];

  function iqAdultBand(score, total) {
    const ratio = total ? (Number(score) || 0) / total : 0;
    for (let i = 0; i < IQ_ADULT_BANDS.length; i++) {
      if (ratio >= IQ_ADULT_BANDS[i].min) return IQ_ADULT_BANDS[i];
    }
    return IQ_ADULT_BANDS[IQ_ADULT_BANDS.length - 1];
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      IQ_ADULT_BANK: IQ_ADULT_BANK,
      IQ_ADULT_BANDS: IQ_ADULT_BANDS,
      iqAdultBand: iqAdultBand
    };
  }
  if (typeof window !== 'undefined') {
    window.IQ_ADULT_BANK = IQ_ADULT_BANK;
    window.IQ_ADULT_BANDS = IQ_ADULT_BANDS;
    window.iqAdultBand = iqAdultBand;
  }
})();
