export const orderTransitions = {
  Placed: ['Confirmed', 'Cancelled'],
  Confirmed: ['Dispatched', 'Cancelled'],
  Dispatched: ['Delivered', 'Cancelled'],
  Delivered: ['Returned'],
  Cancelled: [],
  Returned: []
};

export const validAmount = amount => Number.isSafeInteger(amount) && amount >= 0 && amount <= 100_000_000;

export function cashSummary(order) {
  const subtotal = Number(order.total) || 0;
  const needsQuote = order.deliveryFee === null;
  const deliveryFee = needsQuote ? null : (order.deliveryFee ?? 0);
  const payable = needsQuote ? null : subtotal + deliveryFee;
  const received = order.cashReceived ?? (['Delivered', 'Returned'].includes(order.status) ? (payable ?? subtotal) : 0);
  const refunded = order.cashRefunded ?? 0;
  const outstanding = ['Cancelled', 'Returned', 'Delivered'].includes(order.status) ? 0 : payable;
  const paymentStatus = order.status === 'Cancelled' ? 'Cancelled'
    : order.status === 'Returned' ? (received > refunded ? 'Refund due' : 'Refunded')
    : order.status === 'Delivered' ? 'Cash collected'
    : needsQuote ? 'Awaiting delivery quote'
    : 'Due on delivery';
  return { subtotal, deliveryFee, payable, received, refunded, outstanding, paymentStatus };
}

export function orderStatusPatch(order, { status, deliveryFee, cashReceived }) {
  const previous = order.status || 'Placed';
  if (!orderTransitions[previous]?.includes(status)) {
    throw Error('Invalid status transition: ' + previous + ' to ' + status);
  }
  const cash = cashSummary(order);
  const patch = { status };
  if (status === 'Confirmed') {
    if (!validAmount(deliveryFee) && (order.deliveryFee === null || deliveryFee !== undefined)) {
      throw Error('Enter the delivery fee agreed with the customer, or enter 0 for free delivery.');
    }
    patch.deliveryFee = deliveryFee ?? cash.deliveryFee;
  }
  if (status === 'Dispatched' && cash.payable === null) {
    throw Error('Confirm the delivery fee before dispatch.');
  }
  if (status === 'Delivered') {
    if (cash.payable === null || !Number.isSafeInteger(cashReceived) || cashReceived !== cash.payable) {
      throw Error('Record the full cash amount collected, including the agreed delivery fee.');
    }
    patch.cashReceived = cashReceived;
  }
  return patch;
}
