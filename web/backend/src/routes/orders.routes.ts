import { Hono } from 'hono';
import { prisma } from '../config/db';
import crypto from 'crypto-js';
import { io } from '../index';
import { authMiddleware } from '../middlewares/auth.middleware';
import { calculateOrderCheckout } from '../services/order.service';
import { createDokuPayment } from '../services/doku.service';
import { createNotification } from './notifications.routes';
import { sendOrderSuccessEmail } from '../services/email.service';

const ordersRoutes = new Hono<{ Variables: { user: any } }>();

// Ambil riwayat pesanan (Untuk fitur Tiket Saya & Admin) - Protected by authMiddleware
ordersRoutes.get('/', authMiddleware, async (c) => {
  try {
    const authUser = c.get('user');
    const customerId = c.req.query('customerId');
    
    let whereClause: any = {};
    if (authUser.role === 'CUSTOMER') {
      // Customer hanya boleh melihat pesanannya sendiri
      whereClause = { customerId: authUser.id };
    } else if (customerId) {
      whereClause = { customerId };
    }

    const orders = await prisma.order.findMany({
      where: whereClause,
      include: {
        customer: true, // INCLUDE CUSTOMER DATA
        tickets: {
          include: {
            seat: true,
            category: {
              include: { event: true }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    // Transformasi format agar sesuai dengan ekspektasi Frontend (eventTitle, categoryName, dsb)
    // Karena kita tidak menyimpan eventTitle di Order, kita perlu merelasikannya. 
    // Wait, Ticket -> Seat -> Category -> Event
    const formattedOrders = await Promise.all(orders.map(async (ord) => {
      let eventTitle = 'Unknown Event';
      let eventId = null;
      let venueName = '';
      let latitude: number | null = null;
      let longitude: number | null = null;
      let eventDate = '';

      if (ord.tickets.length > 0 && ord.tickets[0].category && ord.tickets[0].category.event) {
        const event = ord.tickets[0].category.event;
        eventTitle = event.title;
        eventId = event.id;
        venueName = event.venueName;
        latitude = event.latitude ?? null;
        longitude = event.longitude ?? null;
        eventDate = event.eventDate.toISOString();
      }

      return {
        ...ord,
        customerName: ord.customer?.fullName || 'Unknown Customer',
        customerEmail: ord.customer?.email || 'Unknown Email',
        totalAmount: Number(ord.totalAmount),
        eventId,
        eventTitle,
        venueName,
        latitude,
        longitude,
        eventDate,
        tickets: ord.tickets.map(t => ({
          id: t.id,
          ticketCode: t.ticketCode,
          seatNumber: t.seat?.seatNumber || 'Festival (Tanpa Kursi)',
          categoryName: t.category?.name || 'Unknown',
          status: t.status,
          checkedInAt: t.checkedInAt ? t.checkedInAt.toISOString() : null,
          checkedInByAdmin: t.checkedInByAdmin
        }))
      };
    }));

    return c.json({ data: formattedOrders });
  } catch (error) {
    console.error('Get Orders Error:', error);
    return c.json({ error: 'Gagal memuat pesanan' }, 500);
  }
});

// GET all refund requests (Admin & Superadmin)
ordersRoutes.get('/refunds', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    if (user.role !== 'ADMIN' && user.role !== 'SUPERADMIN') {
      return c.json({ error: 'Akses ditolak. Hanya Admin/Superadmin.' }, 403);
    }

    const refunds = await prisma.refund.findMany({
      include: {
        order: {
          include: {
            customer: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = refunds.map((r) => ({
      id: r.id,
      orderId: r.orderId,
      orderNumber: r.order?.orderNumber || '-',
      customerName: r.order?.customer?.fullName || 'Unknown',
      customerEmail: r.order?.customer?.email || '-',
      amount: Number(r.order?.totalAmount || 0),
      reason: r.reason,
      status: r.status,
      processedBy: r.processedBy,
      createdAt: r.createdAt,
    }));

    return c.json({ success: true, data: formatted });
  } catch (error: any) {
    console.error('Get Refunds Error:', error);
    return c.json({ error: 'Gagal memuat daftar refund' }, 500);
  }
});

// Approve Refund (Admin & Superadmin)
ordersRoutes.put('/refunds/:refundId/approve', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    if (user.role !== 'ADMIN' && user.role !== 'SUPERADMIN') {
      return c.json({ error: 'Akses ditolak.' }, 403);
    }

    const refundId = c.req.param('refundId');
    const refund = await prisma.refund.findUnique({
      where: { id: refundId },
      include: { order: { include: { tickets: true } } },
    });

    if (!refund) return c.json({ error: 'Permintaan refund tidak ditemukan' }, 404);
    if (refund.status !== 'REQUESTED') {
      return c.json({ error: 'Permintaan refund sudah diproses sebelumnya' }, 400);
    }

    await prisma.refund.update({
      where: { id: refundId },
      data: { status: 'APPROVED', processedBy: user.id },
    });

    await prisma.order.update({
      where: { id: refund.orderId },
      data: { status: 'CANCELLED' },
    });

    for (const ticket of refund.order.tickets) {
      await prisma.ticket.update({
        where: { id: ticket.id },
        data: { status: 'CANCELLED' },
      });
      if (ticket.seatId) {
        await prisma.seat.update({
          where: { id: ticket.seatId },
          data: { status: 'AVAILABLE', lockedUntil: null, lockedByUserId: null },
        });
      }
    }

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'APPROVE_REFUND',
        entityId: refundId,
        metadata: { orderId: refund.orderId, orderNumber: refund.order.orderNumber },
      },
    }).catch(() => {});

    io.emit('refunds_updated', { action: 'approve', refundId });
    io.emit('orders_updated', { action: 'refund_approved', orderId: refund.orderId });
    io.emit('events_updated', { action: 'seat_released' });
    io.emit('audit_logs_updated');

    return c.json({ success: true, message: 'Refund disetujui dan kursi dikembalikan ke katalog' });
  } catch (error: any) {
    console.error('Approve Refund Error:', error);
    return c.json({ error: 'Gagal menyetujui refund' }, 500);
  }
});

// Reject Refund (Admin & Superadmin)
ordersRoutes.put('/refunds/:refundId/reject', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    if (user.role !== 'ADMIN' && user.role !== 'SUPERADMIN') {
      return c.json({ error: 'Akses ditolak.' }, 403);
    }

    const refundId = c.req.param('refundId');
    const refund = await prisma.refund.findUnique({
      where: { id: refundId },
      include: { order: true },
    });

    if (!refund) return c.json({ error: 'Permintaan refund tidak ditemukan' }, 404);
    if (refund.status !== 'REQUESTED') {
      return c.json({ error: 'Permintaan refund sudah diproses sebelumnya' }, 400);
    }

    await prisma.refund.update({
      where: { id: refundId },
      data: { status: 'REJECTED', processedBy: user.id },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'REJECT_REFUND',
        entityId: refundId,
        metadata: { orderId: refund.orderId, orderNumber: refund.order.orderNumber },
      },
    }).catch(() => {});

    io.emit('refunds_updated', { action: 'reject', refundId });
    io.emit('audit_logs_updated');

    return c.json({ success: true, message: 'Permintaan refund ditolak' });
  } catch (error: any) {
    console.error('Reject Refund Error:', error);
    return c.json({ error: 'Gagal menolak refund' }, 500);
  }
});

// Get Order by ID - Protected by authMiddleware
ordersRoutes.get('/:id', authMiddleware, async (c) => {
  try {
    const authUser = c.get('user');
    const orderId = c.req.param('id');
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        customer: true,
        tickets: {
          include: {
            seat: true,
            category: { include: { event: true } }
          }
        }
      }
    });

    if (!order) return c.json({ error: 'Pesanan tidak ditemukan' }, 404);
    if (authUser.role === 'CUSTOMER' && order.customerId !== authUser.id) {
      return c.json({ error: 'Akses ditolak untuk pesanan ini' }, 403);
    }

    let eventTitle = 'Unknown Event';
    let venueName = '';
    let eventDate = '';
    if (order.tickets.length > 0 && order.tickets[0].category && order.tickets[0].category.event) {
      const event = order.tickets[0].category.event;
      eventTitle = event.title;
      venueName = event.venueName;
      eventDate = event.eventDate.toISOString();
    }

    const formattedOrder = {
      ...order,
      customerName: order.customer?.fullName || 'Unknown',
      eventTitle,
      venueName,
      eventDate,
      tickets: order.tickets.map(t => ({
        id: t.id,
        ticketCode: t.ticketCode,
        seatNumber: t.seat?.seatNumber || 'Festival (Tanpa Kursi)',
        categoryName: t.category?.name || 'Unknown',
        status: t.status
      }))
    };

    return c.json({ data: formattedOrder });
  } catch (error) {
    console.error('Get Order By ID Error:', error);
    return c.json({ error: 'Gagal memuat detail pesanan' }, 500);
  }
});

// Return URL dari Payment Gateway (Mencegah blank screen di Vite karena POST request)
ordersRoutes.all('/return/:id', (c) => {
  const orderId = c.req.param('id');
  return c.redirect(`http://localhost:5173/payment-proof/${orderId}`);
});

// Checkout & Request Doku Payment URL
ordersRoutes.post('/checkout', authMiddleware, async (c) => {
  try {
    const body = await c.req.json();
    const { eventId, customerName, customerEmail, tickets, paymentMethod } = body;
    
    // Get customerId from authenticated user if not in body
    const user = c.get('user');
    const customerId = body.customerId || user?.id;

    if (!customerId) {
      return c.json({ success: false, message: 'ID Pelanggan tidak ditemukan' }, 400);
    }
    
    if (!tickets || tickets.length === 0 || tickets.length > 5) {
      return c.json({ success: false, message: 'Jumlah tiket tidak valid (1-5)' }, 400);
    }

    // Logika perhitungan order dipindah ke service
    const checkoutResult = await calculateOrderCheckout(eventId, tickets);
    if (checkoutResult.error !== null) {
      return c.json({ success: false, message: checkoutResult.error }, checkoutResult.code as any);
    }

    const { orderNumber, totalAmount, processedTickets } = checkoutResult;

    let mappedPaymentMethod = 'DOKU_VA'; // Default gateway
    let paymentChannel = paymentMethod || 'DOKU_CHECKOUT';

    if (paymentMethod === 'MANUAL_TRANSFER') mappedPaymentMethod = 'MANUAL_TRANSFER';
    else if (paymentMethod === 'DOKU_QRIS') mappedPaymentMethod = 'DOKU_QRIS';
    else if (['MANDIRI_VA', 'BCA_VA', 'BRI_VA', 'BNI_VA', 'DOKU_VA'].includes(paymentMethod)) mappedPaymentMethod = 'DOKU_VA';
    else if (['SHOPEEPAY', 'OVO', 'DANA'].includes(paymentMethod)) mappedPaymentMethod = 'DOKU_EWALLET';

    const order = await prisma.order.create({
      data: {
        orderNumber: orderNumber!,
        customerId,
        totalAmount: totalAmount!,
        status: 'PENDING',
        paymentMethod: mappedPaymentMethod as any,
        paymentChannel,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000), // 5 menit
        tickets: {
          create: processedTickets
        }
      },
      include: { tickets: true }
    });

    let dokuUrl = null;
    if (mappedPaymentMethod !== 'MANUAL_TRANSFER') {
      const dokuRes = await createDokuPayment(order, Number(totalAmount));
      if (dokuRes.success) {
        dokuUrl = dokuRes.paymentUrl;
      }
    }

    await createNotification(
      'Pesanan Baru',
      `Pesanan ${order.orderNumber} dari ${customerName || 'Customer'} senilai Rp ${Number(totalAmount).toLocaleString('id-ID')}`,
      'ORDER',
      ['ADMIN', 'SUPERADMIN']
    ).catch(() => {});

    io.emit('new_order', {
      ...order,
      customerName: customerName || 'Customer',
      customerEmail: customerEmail || '',
      totalAmount: Number(order.totalAmount),
    });
    io.emit('orders_updated', { action: 'create', orderId: order.id });
    io.emit('events_updated', { action: 'seat_locked', eventId });
    io.emit('new_notification');

    return c.json({
      success: true,
      message: 'Berhasil membuat pesanan',
      order,
      paymentUrl: dokuUrl
    });
  } catch (error: any) {
    console.error('Checkout error:', error);
    return c.json({ success: false, message: error.message }, 500);
  }
});

// Mobile Return URL (Bridge HTTPS yang aman untuk DOKU, lalu redirect otomatis kembali ke app Expo)
ordersRoutes.all('/mobile-return/:id', (c) => {
  const rawRedirect = c.req.query('redirect') || '';
  const safeRedirect =
    rawRedirect.startsWith('exp://') ||
    rawRedirect.startsWith('visceral://') ||
    rawRedirect.startsWith('http://') ||
    rawRedirect.startsWith('https://')
      ? rawRedirect
      : '';

  return c.html(`
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Kembali ke VISCERAL.CO</title>
        <style>
          body { background: #14110F; color: #FFFFFF; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; font-family: -apple-system, BlinkMacSystemFont, sans-serif; text-align: center; padding: 24px; margin: 0; }
          .card { background: #201C19; border: 1px solid #2A2520; border-radius: 24px; padding: 32px 24px; max-width: 360px; width: 100%; }
          .icon { font-size: 48px; margin-bottom: 16px; }
          h2 { color: #C89B3C; margin: 0 0 10px; font-size: 22px; }
          p { color: #9E9893; line-height: 1.5; font-size: 14px; margin: 0 0 24px; }
          .btn { display: inline-block; width: 100%; box-sizing: border-box; background: #C89B3C; color: #14110F; font-weight: 800; text-decoration: none; padding: 14px 20px; border-radius: 14px; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="icon">✅</div>
          <h2>Pembayaran Diproses</h2>
          <p>Terima kasih! Pembayaran Anda sedang dikonfirmasi. Ketuk tombol di bawah atau tutup jendela ini untuk melihat tiket Anda di aplikasi.</p>
          ${safeRedirect ? `<a class="btn" href="${safeRedirect.replace(/"/g, '&quot;')}">Kembali ke Aplikasi</a>` : ''}
        </div>
        ${
          safeRedirect
            ? `<script>setTimeout(function(){ window.location.href = ${JSON.stringify(safeRedirect)}; }, 350);</script>`
            : ''
        }
      </body>
    </html>
  `);
});

// Generate Doku URL on demand
ordersRoutes.post('/:id/generate-doku', authMiddleware, async (c) => {
  try {
    const orderId = c.req.param('id');
    const body = await c.req.json().catch(() => ({}));
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) return c.json({ success: false, message: 'Pesanan tidak ditemukan' }, 404);

    // DOKU membutuhkan callback_url HTTP/HTTPS yang valid (bukan custom scheme exp:// atau visceral://)
    const proto = c.req.header('x-forwarded-proto') || 'https';
    const host = c.req.header('x-forwarded-host') || c.req.header('host');
    const inferredBase = host ? `${proto}://${host}` : 'https://wisdom-detection-uncharted.ngrok-free.dev';
    const publicBase = (process.env.API_URL || inferredBase).replace(/\/$/, '');

    const rawReturnUrl = typeof body.returnUrl === 'string' ? body.returnUrl : '';
    const isHttpReturn = rawReturnUrl.startsWith('http://') || rawReturnUrl.startsWith('https://');
    const mobileCallbackUrl = isHttpReturn
      ? rawReturnUrl
      : `${publicBase}/api/orders/mobile-return/${order.id}${
          rawReturnUrl ? `?redirect=${encodeURIComponent(rawReturnUrl)}` : ''
        }`;

    const dokuRes = await createDokuPayment(order, Number(order.totalAmount), mobileCallbackUrl);
    if (dokuRes.success) {
      return c.json({ success: true, dokuUrl: dokuRes.paymentUrl });
    } else {
      return c.json({ success: false, message: dokuRes.message }, 500);
    }
  } catch (error: any) {
    return c.json({ success: false, message: error.message }, 500);
  }
});

const normalizeDokuChannel = (raw?: string | null, fallback?: string | null): string => {
  const val = String(raw || fallback || 'DOKU_CHECKOUT').toUpperCase().trim();
  const mapping: Record<string, string> = {
    EMONEY_DANA: 'DANA',
    DANA: 'DANA',
    EMONEY_SHOPEEPAY: 'SHOPEEPAY',
    SHOPEEPAY: 'SHOPEEPAY',
    EMONEY_OVO: 'OVO',
    OVO: 'OVO',
    QRIS: 'DOKU_QRIS',
    DOKU_QRIS: 'DOKU_QRIS',
    VIRTUAL_ACCOUNT_BCA: 'BCA_VA',
    BCA_VA: 'BCA_VA',
    VIRTUAL_ACCOUNT_BANK_MANDIRI: 'MANDIRI_VA',
    VIRTUAL_ACCOUNT_MANDIRI: 'MANDIRI_VA',
    MANDIRI_VA: 'MANDIRI_VA',
    VIRTUAL_ACCOUNT_BRI: 'BRI_VA',
    BRI_VA: 'BRI_VA',
    VIRTUAL_ACCOUNT_BNI: 'BNI_VA',
    BNI_VA: 'BNI_VA',
  };
  return mapping[val] || val;
};

// Doku Webhook Callback (Dipanggil oleh server Doku)
ordersRoutes.post('/doku-webhook', async (c) => {
  try {
    const requestIdHeader = c.req.header('Request-Id');
    const bodyText = await c.req.text();
    const bodyJson = JSON.parse(bodyText);

    if (bodyJson.order && bodyJson.order.invoice_number) {
      const invoice = bodyJson.order.invoice_number;
      const originalInvoice = invoice.split('_R')[0];

      const order = await prisma.order.findUnique({
        where: { orderNumber: originalInvoice },
        include: { tickets: true }
      });

      if (!order || order.status !== 'PENDING') {
        return c.json({ message: 'OK' }, 200);
      }

      const detectedChannel = normalizeDokuChannel(
        bodyJson.channel?.id ||
          bodyJson.transaction?.channel ||
          bodyJson.payment?.channel ||
          bodyJson.service?.id,
        order.paymentChannel || order.paymentMethod
      );

      const txStatus = String(
        bodyJson.transaction?.status || bodyJson.payment?.status || 'SUCCESS'
      ).toUpperCase();

      const isFailedOrExpired = ['FAILED', 'EXPIRED', 'CANCELLED', 'VOID', 'DENY'].includes(txStatus);
      const isPending = ['PENDING', 'IN_PROGRESS'].includes(txStatus);

      if (isPending) {
        return c.json({ message: 'OK' }, 200);
      }

      if (isFailedOrExpired) {
        const nextStatus = txStatus === 'EXPIRED' ? 'EXPIRED' : 'CANCELLED';

        await prisma.order.update({
          where: { id: order.id },
          data: {
            status: nextStatus,
            dokuReferenceId: bodyJson.transaction?.doku_transaction_id || requestIdHeader,
            paymentChannel: detectedChannel,
          },
        });

        await prisma.ticket.updateMany({
          where: { orderId: order.id },
          data: { status: 'CANCELLED' },
        });

        const seatIds = order.tickets.map((t) => t.seatId).filter((id): id is string => Boolean(id));
        if (seatIds.length > 0) {
          await prisma.seat.updateMany({
            where: { id: { in: seatIds } },
            data: { status: 'AVAILABLE', lockedUntil: null, lockedByUserId: null },
          });
        }

        await createNotification(
          'Pembayaran Gagal / Kedaluwarsa',
          `Pesanan ${order.orderNumber} berstatus ${nextStatus} dari DOKU. Kursi telah dilepas kembali.`,
          'ORDER',
          ['ADMIN', 'SUPERADMIN']
        ).catch(() => {});

        io.emit('orders_updated', { action: 'doku_failed', orderId: order.id, status: nextStatus });
        io.emit('events_updated', { action: 'seat_released' });
        io.emit('new_notification');
        return c.json({ message: 'OK' }, 200);
      }

      // Status SUCCESS / PAID / SETTLEMENT -> Setujui pesanan otomatis & tandai kursi SOLD
      await prisma.order.update({
        where: { id: order.id },
        data: { 
          status: 'PAID',
          dokuReferenceId: bodyJson.transaction?.doku_transaction_id || requestIdHeader,
          paymentChannel: detectedChannel
        }
      });

      for (const ticket of order.tickets) {
        await prisma.ticket.update({
          where: { id: ticket.id },
          data: { status: 'ACTIVE' }
        });
        
        if (ticket.seatId) {
          await prisma.seat.update({
            where: { id: ticket.seatId },
            data: { status: 'SOLD', lockedByUserId: order.customerId, lockedUntil: null }
          });
        }
      }

      // Create notification for all admins
      const admins = await prisma.user.findMany({
        where: { role: { in: ['ADMIN', 'SUPERADMIN'] } }
      });
      if (admins.length > 0) {
        await prisma.notification.createMany({
          data: admins.map(admin => ({
            userId: admin.id,
            title: 'Pesanan Lunas',
            message: `Pesanan ${order.orderNumber} telah dibayar senilai Rp ${Number(order.totalAmount).toLocaleString('id-ID')}`,
            type: 'ORDER'
          }))
        });
      }

      io.emit('order_paid', order);
      io.emit('orders_updated', { action: 'doku_paid', orderId: order.id });
      io.emit('events_updated', { action: 'seat_sold' });
      io.emit('new_notification');
      sendOrderSuccessEmail(order.id).catch(() => {});
      return c.json({ message: 'OK' }, 200);
    }

    return c.json({ message: 'OK' }, 200);
  } catch (error) {
    console.error('Webhook error:', error);
    return c.json({ error: 'Internal Server Error' }, 500);
  }
});

// DEV ONLY: Endpoint untuk simulasi pembayaran berhasil (bypass DOKU Webhook)
ordersRoutes.post('/:id/simulate-pay', async (c) => {
  try {
    const orderId = c.req.param('id');
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { tickets: true }
    });

    if (order && order.status === 'PENDING') {
      await prisma.order.update({
        where: { id: order.id },
        data: { 
          status: 'PAID',
          dokuReferenceId: 'SIMULATED_DOKU_ID',
          paymentChannel: 'SIMULATION'
        }
      });

      for (const ticket of order.tickets) {
        await prisma.ticket.update({
          where: { id: ticket.id },
          data: { status: 'ACTIVE' }
        });
        
        if (ticket.seatId) {
          await prisma.seat.update({
            where: { id: ticket.seatId },
            data: { status: 'SOLD', lockedByUserId: order.customerId }
          });
        }
      }

      // Reload order with updated status
      const updatedOrder = await prisma.order.findUnique({ where: { id: orderId } });
      io.emit('order_paid', updatedOrder);
      sendOrderSuccessEmail(order.id).catch(() => {});
      
      return c.json({ success: true, message: 'Simulasi Lunas Berhasil' });
    }
    return c.json({ success: false, message: 'Order sudah lunas atau tidak ditemukan' }, 400);
  } catch (error: any) {
    return c.json({ success: false, message: error.message }, 500);
  }
});

// Manual Approve Order (Oleh Admin / Superadmin) - Protected by authMiddleware
ordersRoutes.put('/:id/approve', authMiddleware, async (c) => {
  try {
    const authUser = c.get('user');
    if (authUser.role !== 'ADMIN' && authUser.role !== 'SUPERADMIN') {
      return c.json({ success: false, message: 'Akses ditolak.' }, 403);
    }

    const orderId = c.req.param('id');
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { tickets: true }
    });

    if (!order) return c.json({ success: false, message: 'Pesanan tidak ditemukan' }, 404);

    if (order.status === 'PENDING') {
      await prisma.order.update({
        where: { id: order.id },
        data: { status: 'PAID' }
      });

      for (const ticket of order.tickets) {
        await prisma.ticket.update({
          where: { id: ticket.id },
          data: { status: 'ACTIVE' }
        });
        
        if (ticket.seatId) {
          await prisma.seat.update({
            where: { id: ticket.seatId },
            data: { status: 'SOLD', lockedByUserId: order.customerId }
          });
        }
      }

      // Create notification for all admins
      const admins = await prisma.user.findMany({
        where: { role: { in: ['ADMIN', 'SUPERADMIN'] } }
      });
      if (admins.length > 0) {
        await prisma.notification.createMany({
          data: admins.map(admin => ({
            userId: admin.id,
            title: 'Pesanan Lunas',
            message: `Pesanan ${order.orderNumber} telah dibayar senilai Rp ${Number(order.totalAmount).toLocaleString('id-ID')}`,
            type: 'ORDER'
          }))
        });
      }

      io.emit('order_paid', order);
      io.emit('orders_updated', { action: 'approve', orderId: order.id });
      io.emit('events_updated', { action: 'seat_sold' });
      io.emit('new_notification');
      io.emit('audit_logs_updated');
      sendOrderSuccessEmail(order.id).catch(() => {});
      return c.json({ success: true, message: 'Pesanan berhasil disetujui (PAID)' });
    }

    return c.json({ success: false, message: 'Pesanan sudah lunas atau dibatalkan' }, 400);
  } catch (error: any) {
    console.error('Approve error:', error);
    return c.json({ success: false, message: error.message }, 500);
  }
});

// Reject / Cancel Order (Oleh Admin / Superadmin)
ordersRoutes.put('/:id/reject', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    if (user.role !== 'ADMIN' && user.role !== 'SUPERADMIN') {
      return c.json({ success: false, message: 'Akses ditolak.' }, 403);
    }

    const orderId = c.req.param('id');
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { tickets: true }
    });

    if (!order) return c.json({ success: false, message: 'Pesanan tidak ditemukan' }, 404);
    if (order.status !== 'PENDING') {
      return c.json({ success: false, message: 'Hanya pesanan PENDING yang dapat ditolak' }, 400);
    }

    await prisma.order.update({
      where: { id: order.id },
      data: { status: 'CANCELLED' }
    });

    for (const ticket of order.tickets) {
      await prisma.ticket.update({
        where: { id: ticket.id },
        data: { status: 'CANCELLED' }
      });
      if (ticket.seatId) {
        await prisma.seat.update({
          where: { id: ticket.seatId },
          data: { status: 'AVAILABLE', lockedUntil: null, lockedByUserId: null }
        });
      }
    }

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'REJECT_ORDER',
        entityId: order.id,
        metadata: { orderId: order.id, orderNumber: order.orderNumber }
      }
    }).catch(() => {});

    io.emit('orders_updated', { action: 'reject', orderId: order.id });
    io.emit('events_updated', { action: 'seat_released' });
    io.emit('audit_logs_updated');

    return c.json({ success: true, message: 'Pesanan berhasil ditolak (CANCELLED)' });
  } catch (error: any) {
    console.error('Reject order error:', error);
    return c.json({ success: false, message: error.message }, 500);
  }
});

// Upload Proof Endpoint - Protected by authMiddleware
ordersRoutes.put('/:id/proof', authMiddleware, async (c) => {
  try {
    const authUser = c.get('user');
    const orderId = c.req.param('id');
    const body = await c.req.json();

    const existing = await prisma.order.findUnique({ where: { id: orderId } });
    if (!existing) return c.json({ success: false, message: 'Pesanan tidak ditemukan' }, 404);
    if (authUser.role === 'CUSTOMER' && existing.customerId !== authUser.id) {
      return c.json({ success: false, message: 'Akses ditolak.' }, 403);
    }
    
    await prisma.order.update({
      where: { id: orderId },
      data: { paymentProof: body.proofUrl }
    });

    io.emit('orders_updated', { action: 'proof_uploaded', orderId });
    
    return c.json({ success: true, message: 'Bukti diunggah' });
  } catch (error: any) {
    return c.json({ success: false, message: error.message }, 500);
  }
});

// Request Refund by Customer
ordersRoutes.post('/:id/refund', authMiddleware, async (c) => {
  try {
    const orderId = c.req.param('id');
    const user = c.get('user');
    const { reason } = await c.req.json();

    const order = await prisma.order.findUnique({
      where: { id: orderId }
    });

    if (!order || order.customerId !== user.id) {
      return c.json({ success: false, message: 'Pesanan tidak valid' }, 400);
    }

    if (order.status !== 'PAID') {
      return c.json({ success: false, message: 'Hanya pesanan PAID yang bisa di-refund' }, 400);
    }

    // Buat refund request
    const refund = await prisma.refund.create({
      data: {
        orderId: order.id,
        reason: reason || 'Permintaan customer'
      }
    });

    // Notify Admins
    await createNotification(
      'Request Refund Baru',
      `User ${user.fullName} meminta refund untuk Order ${order.orderNumber}`,
      'REFUND',
      ['ADMIN', 'SUPERADMIN']
    );

    io.emit('refunds_updated', { action: 'create', refundId: refund.id });
    io.emit('new_notification');

    return c.json({ success: true, refund });
  } catch (error: any) {
    return c.json({ success: false, message: error.message }, 500);
  }
});

export default ordersRoutes;


