import { notFound } from 'next/navigation';
import prisma from '@/lib/prisma';
import { FORM_STATUS } from '@/lib/domain/forms';
import { plain } from '@/lib/serialize';
import PublicForm from '@/components/PublicForm';

export const dynamic = 'force-dynamic';

/** GET /f/{token} — public embeddable form page. */
export default async function Page({ params }) {
    const { token } = await params;

    const form = await prisma.form.findFirst({
        where: { public_token: token, deleted_at: null },
    });

    if (!form || form.status !== FORM_STATUS.ACTIVE) {
        notFound();
    }

    return (
        <main className="min-h-screen bg-neutral-50 px-4 py-10">
            <PublicForm
                token={form.public_token}
                name={form.name}
                description={form.description}
                fields={plain(Array.isArray(form.fields) ? form.fields : [])}
            />
        </main>
    );
}
