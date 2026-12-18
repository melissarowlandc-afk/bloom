export const comparisons = [
  { art: 'nickel', lengthMm: 2, phrase: 'a nickel is thick' },
  { art: 'eraser', lengthMm: 6.5, phrase: 'a pencil eraser is wide' },
  { art: 'brick', lengthMm: 8, phrase: 'a small toy brick is wide' },
  { art: 'aaa', lengthMm: 10.5, phrase: 'a triple-A battery is wide' },
  { art: 'die', lengthMm: 16, phrase: 'a game die is wide' },
  { art: 'penny', lengthMm: 19, phrase: 'a penny is wide' },
  { art: 'quarter', lengthMm: 24, phrase: 'a quarter is wide' },
  { art: 'clip', lengthMm: 33, phrase: 'a paper clip' },
  { art: 'golf', lengthMm: 43, phrase: 'a golf ball is wide' },
  { art: 'aa', lengthMm: 50, phrase: 'an AA battery' },
  { art: 'balm', lengthMm: 67, phrase: 'a tube of lip balm' },
  { art: 'card', lengthMm: 86, phrase: 'the long side of a credit card' },
  { art: 'mouse', lengthMm: 110, phrase: 'a computer mouse' },
  { art: 'can', lengthMm: 122, phrase: 'a soda can is tall' },
];

const weightComparisons = [
  { art: 'baseball', weightG: 145, phrase: 'a baseball' },
  { art: 'softball', weightG: 185, phrase: 'a softball' },
  { art: 'sodacan', weightG: 370, phrase: 'a full can of soda' },
  { art: 'soccer', weightG: 430, phrase: 'a soccer ball' },
  { art: 'basketball', weightG: 600, phrase: 'a basketball' },
  { art: 'waterbottle', weightG: 1000, phrase: 'a full 1-liter water bottle' },
  { art: 'apples', weightG: 1360, phrase: 'a 3-pound bag of apples' },
  { art: 'sugar', weightG: 1810, phrase: 'a 4-pound bag of sugar' },
  { art: 'flour', weightG: 2270, phrase: 'a 5-pound bag of flour' },
  { art: 'soda3l', weightG: 3100, phrase: 'a full 3-liter bottle of soda' },
  { art: 'milk', weightG: 3900, phrase: 'a gallon of milk' },
];

function nearestComparison(options, measurement, value) {
  if (!Number.isFinite(value) || value <= 0) return null;
  return options.reduce((nearest, option) => (
    Math.abs(option[measurement] - value) < Math.abs(nearest[measurement] - value) ? option : nearest
  ));
}

export function pickComparison(lengthMm) {
  return nearestComparison(comparisons, 'lengthMm', lengthMm);
}

export function sizeComparison({ lengthMm, weightG }) {
  const length = pickComparison(lengthMm);
  if (length) return { kind: 'length', comparison: length };
  const weight = nearestComparison(weightComparisons, 'weightG', weightG);
  return weight ? { kind: 'weight', comparison: weight } : null;
}

export function comparisonText({ kind, comparison }) {
  return kind === 'length'
    ? `Sprout is about as long as ${comparison.phrase}`
    : `Sprout weighs about as much as ${comparison.phrase}`;
}
