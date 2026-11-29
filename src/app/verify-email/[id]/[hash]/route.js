import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { handler } from '@/lib/guards';
import { currentUser } from '@/lib/auth';
import { emailVerificationHash, hasValidSignature } from '@/lib/auth/verification';
import config from '@/lib/config';

/** GET /verify-email/{id}/{hash} (signed). */
export const GET = handler(async (request, { params }) => {
    const { id, hash } = await params;

    if (!hasValidSignature(request.url)) {
        return NextResponse.redirect(config.app.urlFor('/verify-email?status=invalid'));
    }

    const user = await currentUser();
    if (!user) return NextResponse.redirect(config.app.urlFor('/login'));
    if (String(user.id) !== String(id)) return NextResponse.redirect(config.app.urlFor('/verify-email'));
    if (emailVerificationHash(user.email) !== hash) {
        return NextResponse.redirect(config.app.urlFor('/verify-email?status=invalid'));
    }

    if (!user.email_verified_at) {
        await prisma.user.update({
            where: { id: user.id },
            data: { email_verified_at: new Date(), updated_at: new Date() },
        });
    }

    return NextResponse.redirect(config.app.urlFor('/app/dashboard?verified=1'));
});
