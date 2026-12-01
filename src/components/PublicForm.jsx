'use client';

import { useState } from 'react';

const inputCls =
    'w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500';

export default function PublicForm({ token, name, description, fields = [] }) {
    const [values, setValues] = useState(() => {
        const init = {};
        for (const f of fields) {
            if (f?.key) init[f.key] = '';
        }
        return init;
    });
    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [serverError, setServerError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setErrors({});
        setServerError('');

        try {
            const res = await fetch(`/api/f/${encodeURIComponent(token)}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(values),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                if (data?.errors) setErrors(data.errors);
                setServerError(data?.message || 'Unable to submit form.');
                return;
            }
            setSubmitted(true);
        } catch {
            setServerError('Network error. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    if (submitted) {
        return (
            <div className="mx-auto max-w-lg rounded-2xl border border-neutral-200 bg-white p-8 text-center shadow-sm">
                <h2 className="text-xl font-semibold text-neutral-900">Thank you!</h2>
                <p className="mt-2 text-sm text-neutral-600">Your submission has been received.</p>
            </div>
        );
    }

    return (
        <form
            onSubmit={handleSubmit}
            className="mx-auto max-w-lg rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm space-y-4"
        >
            <div>
                <h1 className="text-xl font-semibold text-neutral-900">{name}</h1>
                {description && <p className="mt-1 text-sm text-neutral-500">{description}</p>}
            </div>

            {serverError && (
                <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</div>
            )}

            {fields.map((field) => {
                const key = field.key;
                const val = values[key] ?? '';
                const setVal = (v) => setValues((prev) => ({ ...prev, [key]: v }));
                const fieldErr = errors[key]?.[0];

                return (
                    <div key={key}>
                        <label className="mb-1 block text-sm font-medium text-neutral-700">
                            {field.label || key}
                            {field.required && <span className="ml-0.5 text-red-500">*</span>}
                        </label>
                        {field.type === 'textarea' ? (
                            <textarea
                                rows={3}
                                className={inputCls}
                                value={val}
                                required={!!field.required}
                                onChange={(e) => setVal(e.target.value)}
                            />
                        ) : field.type === 'select' ? (
                            <select
                                className={inputCls}
                                value={val}
                                required={!!field.required}
                                onChange={(e) => setVal(e.target.value)}
                            >
                                <option value="">Select…</option>
                                {(field.options || []).map((opt) => (
                                    <option key={opt} value={opt}>
                                        {opt}
                                    </option>
                                ))}
                            </select>
                        ) : (
                            <input
                                type={
                                    field.type === 'phone'
                                        ? 'tel'
                                        : field.type === 'email' || field.type === 'number'
                                          ? field.type
                                          : 'text'
                                }
                                className={inputCls}
                                value={val}
                                required={!!field.required}
                                onChange={(e) => setVal(e.target.value)}
                            />
                        )}
                        {fieldErr && <p className="mt-1 text-xs text-red-600">{fieldErr}</p>}
                    </div>
                );
            })}

            <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
                {submitting ? 'Submitting…' : 'Submit'}
            </button>
        </form>
    );
}
