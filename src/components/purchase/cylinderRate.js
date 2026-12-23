// Per cylinder buying: the plant rate is typed for the 11.8 kg cylinder, other weights follow by kg
export const BASE_KG = 11.8;

export const rateForWeight = (baseRate, weight) =>
  (Number(baseRate) > 0 && Number(weight) > 0 ? Math.round((Number(baseRate) * Number(weight)) / BASE_KG) : '');
