-- Every query must return zero rows. Run them daily and alert on any row.
-- Agreement with the warehouse and the payment provider needs their reports as well.

-- check: stock_drift (stock on hand differs from the sum of movements)
SELECT s.sku, s.on_hand AS cached, coalesce(sum(m.quantity), 0) AS computed
FROM stock s LEFT JOIN stock_movement m ON m.sku = s.sku
GROUP BY s.sku, s.on_hand
HAVING s.on_hand <> coalesce(sum(m.quantity), 0);

-- check: reservation_drift (reserved stock differs from orders waiting for payment)
SELECT s.sku, s.reserved AS cached, coalesce(sum(l.quantity), 0) AS computed
FROM stock s
LEFT JOIN (order_line l JOIN shop_order o ON o.id = l.order_id AND o.status = 'PENDING_PAYMENT') ON l.sku = s.sku
GROUP BY s.sku, s.reserved
HAVING s.reserved <> coalesce(sum(l.quantity), 0);

-- check: order_total (an order differs from its lines)
SELECT o.id, o.total_minor, sum(l.paid_minor) AS lines
FROM shop_order o LEFT JOIN order_line l ON l.order_id = o.id
GROUP BY o.id, o.total_minor
HAVING o.total_minor IS DISTINCT FROM sum(l.paid_minor);

-- check: over_refund (more returned than was paid for the line)
SELECT l.order_id, l.sku, l.paid_minor, sum(r.amount_minor) AS refunded
FROM order_line l JOIN refund r ON r.order_id = l.order_id AND r.sku = l.sku
GROUP BY l.order_id, l.sku, l.paid_minor, l.quantity, l.returned_quantity
HAVING sum(r.amount_minor) > l.paid_minor OR sum(r.quantity) <> l.returned_quantity
    OR (l.returned_quantity = l.quantity AND sum(r.amount_minor) <> l.paid_minor);

-- check: coupon_drift (coupon uses differ from live orders)
SELECT c.code, c.uses AS cached, count(o.id) AS live_orders, count(u.order_id) AS recorded_uses
FROM coupon c
LEFT JOIN shop_order o ON o.coupon_code = c.code AND o.status <> 'CANCELLED'
LEFT JOIN coupon_use u ON u.order_id = o.id
GROUP BY c.code, c.uses
HAVING c.uses <> count(o.id) OR c.uses <> count(u.order_id);
