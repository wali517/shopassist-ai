import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Return from '@/lib/models/Return';
import Order from '@/lib/models/Order';
import { getAdminFromRequest } from '@/lib/adminAuth';
import { sendReturnEmail } from '@/lib/email';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    await connectDB();
    const { id } = await params;
    const ret = await Return.findById(id).populate('order').populate('user', 'name email').lean();
    if (!ret) {
      return NextResponse.json({ success: false, error: 'Return not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: ret });
  } catch (error) {
    console.error('GET /api/returns/[id] error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch return' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    await connectDB();
    const { id } = await params;
    const { status, refundStatus, adminNote } = await request.json();

    const ret = await Return.findById(id);
    if (!ret) {
      return NextResponse.json({ success: false, error: 'Return not found' }, { status: 404 });
    }

    if (status) {
      ret.status = status;
      ret.statusHistory.push({
        status,
        timestamp: new Date(),
        note: adminNote || `Status updated to ${status}`,
      });
    }
    if (refundStatus) {
      ret.refundStatus = refundStatus;
      if (refundStatus === 'completed' && !ret.refundReference) {
        ret.refundReference = `MOCK-REF-${Date.now().toString().slice(-6)}`;
      }
    }
    if (adminNote !== undefined) ret.adminNote = adminNote;

    await ret.save();

    if (status === 'refunded' || refundStatus === 'completed') {
      await Order.findByIdAndUpdate(ret.order, {
        status: 'refunded',
        paymentStatus: 'refunded',
        refundAmount: ret.refundAmount,
        refundReference: ret.refundReference,
        $push: {
          statusHistory: {
            status: 'refunded',
            timestamp: new Date(),
            note: `Mock refund ${ret.refundReference} completed by Admin`,
          },
        },
      });
    }

    let emailStatus = null;
    if (ret.customerEmail) {
      emailStatus = await sendReturnEmail({
        email: ret.customerEmail,
        customerName: ret.customerName || 'Customer',
        orderNumber: ret.orderNumber,
        returnNumber: ret.returnNumber,
        refundReference: ret.refundReference,
        refundAmount: ret.refundAmount,
        status: ret.status,
        adminNote: ret.adminNote,
      });
    }

    return NextResponse.json({ success: true, data: ret, emailStatus });
  } catch (error) {
    console.error('PUT /api/returns/[id] error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update return' }, { status: 500 });
  }
}
