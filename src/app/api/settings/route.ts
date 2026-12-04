import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/mongodb';
import StoreSettings from '@/lib/models/StoreSettings';
import User from '@/lib/models/User';
import { getAdminFromRequest, signAdminToken } from '@/lib/adminAuth';
import { ensureSeeded } from '@/lib/seed';
import { resolveSmtpConfig } from '@/lib/email';

export async function GET(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    await connectDB();
    await ensureSeeded();

    let settings = await StoreSettings.findOne({ key: 'global' })
      .select('+stripeSecretKey +smtpPass')
      .lean();
    if (!settings) {
      await StoreSettings.create({ key: 'global' });
      settings = await StoreSettings.findOne({ key: 'global' })
        .select('+stripeSecretKey +smtpPass')
        .lean();
    }

    const smtpStatus = await resolveSmtpConfig();
    const hasDbStripeSecret = Boolean(settings?.stripeSecretKey?.trim());
    const hasDbSmtpPass = Boolean(settings?.smtpPass?.trim());
    const safeSettings = settings
      ? { ...settings, stripeSecretKey: undefined, smtpPass: undefined }
      : {};

    return NextResponse.json({
      success: true,
      data: {
        ...safeSettings,
        smtpConfigured: smtpStatus.isReady,
        smtpPassConfigured: hasDbSmtpPass,
        effectiveSmtpUser: smtpStatus.smtpUser,
        envEmailPassConfigured: Boolean(process.env.EMAIL_PASS?.trim()),
        stripeSecretConfigured: Boolean(process.env.STRIPE_SECRET_KEY || hasDbStripeSecret),
        stripePublishableKey:
          settings?.stripePublishableKey || process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '',
        adminEmail: admin.email,
        adminName: admin.name,
      },
    });
  } catch (error) {
    console.error('GET /api/settings error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load settings' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    await connectDB();
    const body = await request.json();

    // Handle admin email and/or password change if requested
    if (body.adminNewPassword || body.adminNewEmail) {
      if (!body.adminCurrentPassword) {
        return NextResponse.json({ success: false, error: 'Current admin password is required' }, { status: 400 });
      }
      const adminUser = await User.findById(admin.id).select('+password');
      if (!adminUser) {
        return NextResponse.json({ success: false, error: 'Admin user not found' }, { status: 404 });
      }
      const valid = await bcrypt.compare(body.adminCurrentPassword, adminUser.password);
      if (!valid) {
        return NextResponse.json({ success: false, error: 'Current password is incorrect' }, { status: 400 });
      }
      if (body.adminNewEmail) {
        const nextEmail = String(body.adminNewEmail).trim().toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(nextEmail)) {
          return NextResponse.json({ success: false, error: 'Please enter a valid email address' }, { status: 400 });
        }
        if (nextEmail !== adminUser.email) {
          const emailTaken = await User.exists({ email: nextEmail, _id: { $ne: adminUser._id } });
          if (emailTaken) {
            return NextResponse.json({ success: false, error: 'Email address is already in use' }, { status: 400 });
          }
          adminUser.email = nextEmail;
        }
      }
      if (body.adminNewPassword) {
        if (body.adminNewPassword.length < 6) {
          return NextResponse.json({ success: false, error: 'New password must be at least 6 characters' }, { status: 400 });
        }
        adminUser.password = body.adminNewPassword;
      }
      await adminUser.save();
      const refreshedToken = signAdminToken({
        id: adminUser._id.toString(),
        email: adminUser.email,
        name: adminUser.name,
        role: 'admin',
      });
      const res = NextResponse.json({
        success: true,
        message: 'Admin credentials updated',
        adminEmail: adminUser.email,
        adminName: adminUser.name,
      });
      res.cookies.set('admin_token', refreshedToken, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
      });
      return res;
    }

    const {
      _id,
      key,
      stripeSecretConfigured,
      smtpConfigured,
      smtpPassConfigured,
      effectiveSmtpUser,
      envEmailPassConfigured,
      ...allowedFields
    } = body;
    void _id;
    void key;
    void stripeSecretConfigured;
    void smtpConfigured;
    void smtpPassConfigured;
    void effectiveSmtpUser;
    void envEmailPassConfigured;

    if (allowedFields.smtpPort !== undefined) {
      const portNum = Number(allowedFields.smtpPort);
      if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
        return NextResponse.json({ success: false, error: 'SMTP port must be between 1 and 65535' }, { status: 400 });
      }
      allowedFields.smtpPort = portNum;
    }
    if (typeof allowedFields.smtpUser === 'string' && allowedFields.smtpUser.trim()) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(allowedFields.smtpUser.trim())) {
        return NextResponse.json({ success: false, error: 'SMTP user must be a valid email address' }, { status: 400 });
      }
      allowedFields.smtpUser = allowedFields.smtpUser.trim();
    }
    if (typeof allowedFields.smtpFrom === 'string' && allowedFields.smtpFrom.trim()) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(allowedFields.smtpFrom.trim())) {
        return NextResponse.json({ success: false, error: 'Sender/Reply-To address must be a valid email address' }, { status: 400 });
      }
      allowedFields.smtpFrom = allowedFields.smtpFrom.trim();
    }
    if (typeof allowedFields.smtpPass !== 'string' || !allowedFields.smtpPass.trim()) {
      delete allowedFields.smtpPass;
    }

    const updated = await StoreSettings.findOneAndUpdate(
      { key: 'global' },
      { $set: allowedFields },
      { upsert: true, new: true }
    ).lean();

    const safeUpdated = updated ? { ...updated, stripeSecretKey: undefined, smtpPass: undefined } : updated;
    return NextResponse.json({ success: true, data: safeUpdated });
  } catch (error) {
    console.error('PUT /api/settings error:', error);
    return NextResponse.json({ success: false, error: 'Failed to save settings' }, { status: 500 });
  }
}
