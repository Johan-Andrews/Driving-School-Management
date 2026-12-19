export function paiseToRupees(paise) {
  const num = Number(paise || 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
}

export function rupeesToPaise(rupees) {
  return Math.round(Number(rupees || 0) * 100);
}
