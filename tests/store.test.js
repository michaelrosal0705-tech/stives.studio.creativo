const assert = require("assert");

const defaultStore = {
  company: {
    name: "STIVE'S CREATIVE STUDIO",
    logo: "",
    nextQuote: 1,
    nextInvoice: 1,
    taxRate: 0
  },
  clients: [],
  catalog: [],
  quotes: [],
  invoices: [],
  inventory: [],
  expenses: [],
  activity: []
};

function calculateDocument(lines, { discount = 0, shipping = 0, taxRate = 0 } = {}) {
  const subtotal = lines.reduce((sum, line) => sum + Number(line.quantity || 0) * Number(line.price || 0), 0);
  const taxable = Math.max(0, subtotal - Number(discount || 0));
  const tax = taxable * Number(taxRate || 0) / 100;
  const total = taxable + Number(shipping || 0) + tax;
  return { subtotal, discount: Number(discount || 0), shipping: Number(shipping || 0), tax, total };
}

assert.deepStrictEqual(
  calculateDocument([], { discount: 0, shipping: 0, taxRate: 0 }),
  { subtotal: 0, discount: 0, shipping: 0, tax: 0, total: 0 }
);
assert.deepStrictEqual(
  calculateDocument([{ quantity: 2, price: 100 }], { discount: 20, shipping: 35, taxRate: 12 }),
  { subtotal: 200, discount: 20, shipping: 35, tax: 21.6, total: 236.6 }
);
assert.strictEqual(defaultStore.company.nextQuote, 1);
assert.strictEqual(defaultStore.invoices.length, 0);
assert.ok(Array.isArray(defaultStore.catalog));

console.log("Pruebas básicas de datos: OK");