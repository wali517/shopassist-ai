import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import UploadedImage from '@/lib/models/UploadedImage';
import { getAdminFromRequest } from '@/lib/adminAuth';

const MAX_BYTES = 5 * 1024 * 1024; // 5MB

export async function POST(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const contentTypeHeader = request.headers.get('content-type') || '';
    let buffer: Buffer;
    let contentType = 'image/jpeg';
    let filename = 'upload.jpg';

    if (contentTypeHeader.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file');
      if (!file || !(file instanceof File)) {
        return NextResponse.json({ success: false, error: 'Image file is required' }, { status: 400 });
      }
      if (!file.type.startsWith('image/')) {
        return NextResponse.json({ success: false, error: 'Only image files are allowed' }, { status: 400 });
      }
      if (file.size > MAX_BYTES) {
        return NextResponse.json({ success: false, error: 'Image exceeds 5MB limit' }, { status: 400 });
      }
      buffer = Buffer.from(await file.arrayBuffer());
      contentType = file.type;
      filename = file.name || 'upload.jpg';
    } else {
      const body = await request.json();
      const dataUrl = String(body?.dataUrl || '');
      const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (!match) {
        return NextResponse.json({ success: false, error: 'Invalid image payload' }, { status: 400 });
      }
      contentType = match[1];
      buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > MAX_BYTES) {
        return NextResponse.json({ success: false, error: 'Image exceeds 5MB limit' }, { status: 400 });
      }
      filename = String(body?.filename || 'upload.jpg');
    }

    const doc = await UploadedImage.create({
      data: buffer,
      contentType,
      filename,
      size: buffer.length,
    });

    return NextResponse.json({
      success: true,
      url: `/api/images/${doc._id.toString()}`,
    });
  } catch (error) {
    console.error('POST /api/upload error:', error);
    return NextResponse.json({ success: false, error: 'Failed to upload image' }, { status: 500 });
  }
}
