import { Resend } from 'resend';
import { NextRequest, NextResponse } from 'next/server';
import { EMAIL_PATTERN, clientIp, escapeHtml, isRateLimited, oneLine } from '@/lib/emailSafe';

export async function POST(request: NextRequest) {
  if (isRateLimited(clientIp(request))) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }
  try {
    // Check if API key is configured
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.error('RESEND_API_KEY is not configured');
      return NextResponse.json(
        { error: 'Email service is not configured. Please contact the administrator.' },
        { status: 500 }
      );
    }

    // Log that API key is found (but don't log the actual key for security)

    // Initialize Resend client
    const resend = new Resend(apiKey);

    const body = await request.json();
    const raw = (body ?? {}) as Record<string, unknown>;
    if (typeof raw.email !== 'string' || typeof raw.subject !== 'string' || typeof raw.message !== 'string') {
      return NextResponse.json({ error: 'Missing required fields: email, subject, message' }, { status: 400 });
    }
    const email = oneLine(raw.email).slice(0, 200);
    const subject = oneLine(raw.subject).slice(0, 200);
    const message = raw.message.slice(0, 5000);
    if (!EMAIL_PATTERN.test(email)) {
      return NextResponse.json({ error: 'Invalid email' }, { status: 400 });
    }

    // Validate required fields
    if (!email || !subject || !message) {
      return NextResponse.json(
        { error: 'Missing required fields: email, subject, message' },
        { status: 400 }
      );
    }

    // Get the from email - use verified domain or default onresend.com for testing
    const fromEmail = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';
    const toEmail = process.env.RESEND_TO_EMAIL || 'Info@suliko.ge';

    // Send email using Resend
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [toEmail],
      replyTo: email,
      subject: `Support Request: ${subject}`,
      html: `
        <h2>New Support Request</h2>
        <p><strong>From:</strong> ${escapeHtml(email)}</p>
        <p><strong>Subject:</strong> ${escapeHtml(subject)}</p>
        <hr>
        <p><strong>Message:</strong></p>
        <p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>
      `,
      text: `
New Support Request

From: ${email}
Subject: ${subject}

Message:
${message}
      `,
    });

    if (error) {
      console.error('Resend error:', error);
      return NextResponse.json(
        { error: 'Failed to send email' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, message: 'Email sent successfully', id: data?.id },
      { status: 200 }
    );
  } catch (error) {
    console.error('Contact form error:', error);
    return NextResponse.json(
      { error: 'Failed to process request' },
      { status: 500 }
    );
  }
}
