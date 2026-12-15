import { createTransport } from 'nodemailer';
import { cashSummary } from '../src/commerce/cod.js';

const recipient = 'rebiyaismail86@gmail.com';
const adminUrl = 'https://restyle-ai-gamma.vercel.app/admin';
const pkr = new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR' });
export const orderEmailKinds = ['placed', 'collected'];

export function orderMailMessage(orderId, order, kind) {
  const cash = cashSummary(order);
  const label = kind === 'collected' ? 'Cash collected' : 'New cash-on-delivery order';
  const detail = [
    label,
    'Order: ' + orderId,
    'Payment method: Cash on delivery',
    '',
    ...(order.items || []).map(item => item.name + ' × ' + item.quantity + ' — ' + pkr.format(item.price * item.quantity)),
    '',
    'Items subtotal: ' + pkr.format(cash.subtotal),
    'Delivery fee: ' + (cash.deliveryFee === null ? 'Confirm with the customer before dispatch' : pkr.format(cash.deliveryFee)),
    'Cash due: ' + (cash.outstanding === null ? 'To be confirmed with delivery fee' : pkr.format(cash.outstanding)),
    'Cash received: ' + pkr.format(cash.received),
    '',
    'See the private admin order record for delivery details:',
    adminUrl + '?order=' + encodeURIComponent(orderId)
  ];
  return {
    from: { name: 'ReStyle AI Orders', address: recipient },
    to: recipient,
    subject: 'ReStyle AI | ' + label + ' | ' + orderId.slice(0, 8),
    text: detail.join('\n'),
    messageId: '<restyle-' + kind + '-' + orderId + '@restyle-ai-gamma.vercel.app>'
  };
}

export async function sendOrderEmail(db, orderId, kind) {
  const password = process.env.ORDER_GMAIL_APP_PASSWORD?.replace(/\s+/g, '');
  if (!password) return 'pending';
  const ref = db.collection('orders').doc(orderId);
  let claimed = false;
  try {
    const order = await db.runTransaction(async transaction => {
      const snapshot = await transaction.get(ref);
      const data = snapshot.data();
      if (!data) return null;
      const existing = data.notifications?.[kind];
      if (!existing || existing.status === 'sent' || existing.leaseUntil > Date.now()) return null;
      transaction.update(ref, {
        ['notifications.' + kind]: {
          status: 'sending', leaseUntil: Date.now() + 90_000, attempts: (existing.attempts || 0) + 1
        }
      });
      return data;
    });
    if (!order) return 'unchanged';
    claimed = true;
    const mail = createTransport({
      host: 'smtp.gmail.com', port: 465, secure: true,
      auth: { user: recipient, pass: password },
      connectionTimeout: 6000, greetingTimeout: 5000, socketTimeout: 6000
    });
    await mail.sendMail(orderMailMessage(orderId, order, kind));
    claimed = false;
    await ref.update({
      ['notifications.' + kind + '.status']: 'sent',
      ['notifications.' + kind + '.leaseUntil']: 0,
      ['notifications.' + kind + '.sentAt']: new Date()
    });
    return 'sent';
  } catch {
    // Checkout already committed. Only release the retry lease when SMTP did not complete.
    if (claimed) await ref.update({
      ['notifications.' + kind + '.status']: 'failed',
      ['notifications.' + kind + '.leaseUntil']: 0
    }).catch(() => {});
    return 'failed';
  }
}
