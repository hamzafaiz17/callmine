import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { defaultAiProvider } from '@/lib/services/ai';

const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS() {
    return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

/** POST /api/widget/{token}/chat — public chat endpoint for embedded website widget. */
export async function POST(request, { params }) {
    try {
        const { token } = await params;
        const widget = await prisma.websiteWidget.findUnique({
            where: { public_token: token },
        });

        if (!widget || !widget.enabled) {
            return NextResponse.json({ message: 'Widget not found or disabled.' }, { status: 404, headers: CORS_HEADERS });
        }

        const body = await request.json().catch(() => ({}));
        const message = String(body?.message || '').trim();
        if (!message) {
            return NextResponse.json({ message: 'Message is required.' }, { status: 422, headers: CORS_HEADERS });
        }

        const provider = await defaultAiProvider();
        if (!provider) {
            return NextResponse.json(
                { reply: 'Thanks for reaching out! Our AI assistant is currently unavailable.' },
                { headers: CORS_HEADERS },
            );
        }

        const agent = widget.agent_id
            ? await prisma.agent.findFirst({
                  where: { id: widget.agent_id, deleted_at: null },
              })
            : null;

        const parts = [
            String(agent?.system_prompt || '').trim() ||
                `You are a helpful website chat assistant for "${widget.title}".`,
            'Keep replies concise, friendly, and clear (1-3 sentences).',
        ];

        if (agent) {
            const kb = await prisma.knowledgeBaseItem.findMany({
                where: { agent_id: agent.id, status: 'ready', content: { not: null } },
                orderBy: { id: 'asc' },
                take: 5,
                select: { content: true },
            });
            const contents = kb.map((k) => k.content).filter(Boolean);
            if (contents.length) {
                parts.push(`Reference knowledge:\n${contents.join('\n---\n').slice(0, 4000)}`);
            }
        }

        const history = Array.isArray(body?.history) ? body.history.slice(-10) : [];
        let prompt = `${parts.join('\n\n')}\n\n`;
        for (const turn of history) {
            if (!turn?.text) continue;
            prompt += `${turn.role === 'assistant' ? 'Assistant: ' : 'Visitor: '}${String(turn.text).slice(0, 1000)}\n`;
        }
        prompt += `Visitor: ${message.slice(0, 2000)}\nAssistant:`;

        const result = await provider.complete(prompt, {
            temperature: agent?.temperature ? Number(agent.temperature) : 0.7,
            max_tokens: 250,
            timeout: 30,
        });

        const reply = String(result?.text || '').trim() || 'How else can I help you?';
        return NextResponse.json({ reply }, { headers: CORS_HEADERS });
    } catch (error) {
        console.error('Widget chat failed:', error);
        return NextResponse.json(
            { reply: 'Sorry, something went wrong. Please try again.' },
            { status: 500, headers: CORS_HEADERS },
        );
    }
}
