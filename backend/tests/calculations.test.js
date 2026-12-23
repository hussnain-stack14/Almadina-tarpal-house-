import { test, expect } from "vitest";
import { randomUUID } from "node:crypto";
Object.assign(process.env, {
  MONGODB_URI: "mongodb://localhost/test",
  JWT_SECRET: randomUUID(),
  ORIGIN: "http://localhost:3000",
});
const { balance, average } = await import("../src/posting.js");
const { measure } = await import("../src/work.js");
test("weighted issue rounds half up and final issue consumes remainder", () => {
  expect(average(101, 2, 1)).toBe(51);
  expect(average(50, 1, 1)).toBe(50);
  expect(() => average(50, 1, 2)).toThrow();
});
test("reject unequal or fractional journal amounts", () => {
  expect(() => balance([{ debit: 1, credit: 0 }])).toThrow();
  expect(() => balance([{ debit: 0.1, credit: 0.1 }])).toThrow();
  expect(() =>
    balance([
      { debit: 100, credit: 0 },
      { debit: 0, credit: 100 },
    ]),
  ).not.toThrow();
});
test("quote dimensions and discount bounds", () => {
  const input = {
    length: 200,
    width: 150,
    unit: "cm",
    rate: 15000,
    quantity: 2,
    discount: 250,
    charges: 100,
    tax: 50,
  };
  expect(measure(input)).toEqual({
    squareMeters: 6,
    material: 90000,
    total: 89900,
  });
  expect(() => measure({ ...input, discount: 90101 })).toThrow();
  expect(() => measure({ ...input, length: -100 })).toThrow();
});
