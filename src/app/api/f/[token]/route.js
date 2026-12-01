import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { FORM_STATUS } from '@/lib/domain/forms';

const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS() {
    return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

/** POST /api/f/{token} — public form submission endpoint. */
export async function POST(request, { params }) {
    try {
        const { token } = await params;
        const form = await prisma.form.findFirst({
            where: { public_token: token, deleted_at: null },
        });

        if (!form || form.status !== FORM_STATUS.ACTIVE) {
            return NextResponse.json({ message: 'Form not found.' }, { status: 404, headers: CORS_HEADERS });
        }

        const body = await request.json().catch(() => ({}));
        const fields = Array.isArray(form.fields) ? form.fields : [];
        const errors = {};
        const submitted = {};

        for (const field of fields) {
            const key = field?.key;
            if (!key) continue;
            const raw = body?.[key];
            const val = raw === undefined || raw === null ? '' : String(raw).trim();
            if (field.required && val === '') {
                errors[key] = [`${field.label || key} is required.`];
            }
            submitted[key] = val;
        }

        if (Object.keys(errors).length > 0) {
            return NextResponse.json({ message: 'Validation failed.', errors }, { status: 422, headers: CORS_HEADERS });
        }

        await prisma.formSubmission.create({
            data: {
                client_id: form.client_id,
                form_id: form.id,
                data: submitted,
                created_at: new Date(),
                updated_at: new Date(),
            },
        });

        return NextResponse.json({ ok: true, message: 'Thank you! Your submission has been received.' }, { headers: CORS_HEADERS });
    } catch (error) {
        console.error('Public form submission failed:', error);
        return NextResponse.json({ message: 'Failed to submit form.' }, { status: 500, headers: CORS_HEADERS });
    }
}
