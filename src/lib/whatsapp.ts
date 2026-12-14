import type { Order } from '../types/store';
import { formatBRL, normalizeWhatsapp } from './validation';

export function buildOrderWhatsAppMessage(order: Order): string {
  const itemLines = order.items
    .map(
      (item, idx) =>
        `${idx + 1}. *${item.name}* (SKU: ${item.sku})\n` +
        `   Tam: ${item.size} · Cor: ${item.color} · Qtd: ${item.quantity}\n` +
        `   Unit.: ${formatBRL(item.unitPrice)} · Subtotal: ${formatBRL(item.unitPrice * item.quantity)}`
    )
    .join('\n');

  const addressLine = [
    `${order.street}, nº ${order.number}`,
    order.complement ? order.complement : null,
    order.neighborhood,
    `${order.city} - ${order.state}`,
    `CEP: ${order.cep}`,
  ]
    .filter(Boolean)
    .join(' · ');

  const lines = [
    `*FREESTYLE BRANDS — Novo Pedido ${order.orderNumber}*`,
    `Cultura Indiana · Liberdade que transcende sua essência!`,
    ``,
    `*Cliente:* ${order.customerName}`,
    `*WhatsApp:* ${order.customerWhatsapp}`,
    `*Entrega:* ${addressLine}`,
    ``,
    `*Itens do Pedido:*`,
    itemLines,
    ``,
    `*Subtotal:* ${formatBRL(order.subtotal)}`,
    `*Frete (${order.shippingService}):* ${order.shippingCost === 0 ? 'Retirada em Loja (R$ 0,00)' : formatBRL(order.shippingCost)}`,
  ];

  if (order.discount > 0) {
    lines.push(
      `*Desconto${order.couponCode ? ` (${order.couponCode})` : ''}:* -${formatBRL(order.discount)}`
    );
  }

  lines.push(`*Total da Compra:* ${formatBRL(order.total)}`);
  lines.push(``);
  lines.push(`Aguardo a confirmação para concluir o pagamento. Obrigada!`);

  return lines.join('\n');
}

export function buildWhatsAppUrl(storeWhatsapp: string, text: string): string {
  const normalized = normalizeWhatsapp(storeWhatsapp);
  const target = normalized || '5586999990000';
  return `https://wa.me/${target}?text=${encodeURIComponent(text)}`;
}
