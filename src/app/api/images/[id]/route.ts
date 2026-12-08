import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import UploadedImage from '@/lib/models/UploadedImage';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return new NextResponse('Not found', { status: 404 });
    }

    await connectDB();
    const doc = await UploadedImage.findById(id).select('data contentType').lean();
    if (!doc || !doc.data) {
      return new NextResponse('Not found', { status: 404 });
    }

    const rawData = doc.data as unknown as Buffer | { buffer: ArrayBuffer };
    const bytes = Buffer.isBuffer(rawData)
      ? new Uint8Array(rawData)
      : new Uint8Array(rawData.buffer || (rawData as unknown as ArrayBuffer));
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': doc.contentType || 'image/jpeg',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (error) {
    console.error('GET /api/images/[id] error:', error);
    return new NextResponse('Failed to load image', { status: 500 });
  }
}
