// Customer-readable order documents do not carry acquisition costs or operating expenses.
export async function readOrderFinancials(db, documents) {
  const collection = db.collection('orderFinancials');
  const refs = documents.filter(doc => doc.get('hasPrivateFinancials') === true).map(doc => collection.doc(doc.id));
  const batches = [];
  for (let index = 0; index < refs.length; index += 250) {
    batches.push(db.getAll(...refs.slice(index, index + 250)));
  }
  const snapshots = (await Promise.all(batches)).flat();
  return new Map(snapshots.map(doc => [doc.id, doc.data()]));
}

export function orderFinancialData(order, financials) {
  return {
    shippingCost: financials?.shippingCost ?? order.shippingCost ?? 0,
    orderExpense: financials?.orderExpense ?? order.orderExpense ?? 0,
    items: (order.items || []).map((item, index) => ({
      ...item, cost: financials?.lineCosts?.[index] ?? item.cost ?? 0
    }))
  };
}
