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

export function pickComparison(lengthMm) {
  if (!Number.isFinite(lengthMm) || lengthMm <= 0) return null;
  return comparisons.reduce((nearest, option) => (
    Math.abs(option.lengthMm - lengthMm) < Math.abs(nearest.lengthMm - lengthMm) ? option : nearest
  ));
}
