import { expect, it } from 'vitest';
import { bmiOf, bmiStatus } from './bmi';

it('gives the BMI and its status at each limit', () => {
  // At 100 cm the BMI is the same number as the weight.
  const at = (kg: number) => bmiStatus(bmiOf(100, kg)!, 30, null);
  expect(bmiOf(170, 65)).toBe(22.5);
  expect([bmiStatus(18.4, null, null), bmiStatus(18.5, 18, 'FEMALE')]).toEqual(['Underweight', 'Normal']);
  expect([at(22.9), at(22.96), at(23), at(27.4), at(27.5)]).toEqual(['Normal', 'Overweight', 'Overweight', 'Overweight', 'Obesity']);
});

it('gives nothing until both numbers make sense', () => {
  expect([bmiOf(null, 65), bmiOf(170, null), bmiOf(17, 65), bmiOf(170, 6)]).toEqual([null, null, null, null]);
});

it('uses age and gender under 18 only', () => {
  expect([bmiStatus(24, 16, 'MALE'), bmiStatus(24, 16, 'FEMALE'), bmiStatus(24, 18, 'MALE'), bmiStatus(24, 18, 'FEMALE')]).toEqual(['Overweight', 'Normal', 'Overweight', 'Overweight']);
  expect([bmiStatus(22, 13, 'MALE'), bmiStatus(22, 17, 'MALE'), bmiStatus(22, 16, null)]).toEqual(['Overweight', 'Normal', null]);
});
