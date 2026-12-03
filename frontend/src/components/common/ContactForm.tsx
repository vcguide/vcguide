"use client";

import { CheckCircle2, Mail, Send, ShieldAlert } from "lucide-react";
import React, { useState } from "react";
import { useTranslation } from "@/context/TranslationContext";

interface ContactFormProps {
  emails: {
    support: string;
    commercial: string;
    privacy: string;
    dmca: string;
  };
}

type ContactDepartment = "support" | "commercial" | "privacy" | "dmca";

export function ContactForm({ emails }: ContactFormProps) {
  const { language } = useTranslation();
  const isEn = language.startsWith("en");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [department, setDepartment] = useState<ContactDepartment>("commercial");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const selectedRecipient = emails[department];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);

    try {
      const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "")
        .trim()
        .replace(/\/+$/, "");
      const endpoint = apiBase
        ? `${apiBase}/v1/public/contact`
        : "/v1/public/contact";

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "Accept-Language": language,
        },
        body: JSON.stringify({
          name,
          email,
          department,
          subject,
          message,
          honeypot,
        }),
      });

      const body = (await res.json().catch(() => null)) as {
        message?: string;
        detail?: string;
      } | null;

      if (!res.ok) {
        setFeedback({
          kind: "error",
          text:
            body?.detail ??
            (isEn
              ? `Could not send automatically. Please email ${selectedRecipient} directly.`
              : `Não foi possível enviar automaticamente. Escreva direto para ${selectedRecipient}.`),
        });
        return;
      }

      setFeedback({
        kind: "success",
        text:
          body?.message ??
          (isEn
            ? `Message sent to ${selectedRecipient}.`
            : `Mensagem enviada para ${selectedRecipient}.`),
      });
      setSubject("");
      setMessage("");
    } catch {
      setFeedback({
        kind: "error",
        text: isEn
          ? `Network error. Please email ${selectedRecipient} directly.`
          : `Erro de conexão. Envie diretamente para ${selectedRecipient}.`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-4 rounded-xl border border-white/15 bg-black/35 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Mail className="size-4 text-sky-300" />
          <h3 className="font-gta text-sm font-extrabold tracking-wider text-white uppercase">
            {isEn ? "Send a Direct Message" : "Enviar Mensagem Direta"}
          </h3>
        </div>
        <a
          href={`mailto:${selectedRecipient}`}
          className="font-mono text-xs text-sky-300 underline hover:text-white"
        >
          {selectedRecipient}
        </a>
      </div>

      {/* Anti-spam honeypot hidden from humans */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="vcg-contact-website">Website</label>
        <input
          id="vcg-contact-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-white/80">
            {isEn ? "Your Name" : "Seu Nome"}
          </span>
          <input
            type="text"
            required
            minLength={2}
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={isEn ? "John Doe" : "Seu nome"}
            className="w-full rounded-lg border border-white/15 bg-[#120d24] px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-sky-400/60 focus:outline-none"
          />
        </label>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-white/80">
            {isEn ? "Your E-mail" : "Seu E-mail"}
          </span>
          <input
            type="email"
            required
            maxLength={180}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@exemplo.com"
            className="w-full rounded-lg border border-white/15 bg-[#120d24] px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-sky-400/60 focus:outline-none"
          />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-white/80">
            {isEn ? "Department" : "Setor / Destinatário"}
          </span>
          <select
            value={department}
            onChange={(e) =>
              setDepartment(e.target.value as ContactDepartment)
            }
            className="w-full rounded-lg border border-white/15 bg-[#120d24] px-3 py-2 text-xs text-white focus:border-sky-400/60 focus:outline-none"
          >
            <option value="commercial">
              {isEn
                ? `Advertising & Partnerships (${emails.commercial})`
                : `Comercial & Anúncios (${emails.commercial})`}
            </option>
            <option value="support">
              {isEn
                ? `General Support (${emails.support})`
                : `Suporte Geral (${emails.support})`}
            </option>
            <option value="privacy">
              {isEn
                ? `Privacy / LGPD (${emails.privacy})`
                : `Privacidade / LGPD (${emails.privacy})`}
            </option>
            <option value="dmca">DMCA ({emails.dmca})</option>
          </select>
        </label>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-white/80">
            {isEn ? "Subject" : "Assunto"}
          </span>
          <input
            type="text"
            required
            minLength={4}
            maxLength={140}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={
              isEn
                ? "Partnership, bug report, feedback..."
                : "Anúncio, parceria, sugestão..."
            }
            className="w-full rounded-lg border border-white/15 bg-[#120d24] px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-sky-400/60 focus:outline-none"
          />
        </label>
      </div>

      <label className="block space-y-1 text-xs">
        <span className="font-semibold text-white/80">
          {isEn ? "Message" : "Mensagem"}
        </span>
        <textarea
          required
          minLength={10}
          maxLength={3000}
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={
            isEn
              ? "Write your message here..."
              : "Escreva os detalhes da sua solicitação ou proposta..."
          }
          className="w-full rounded-lg border border-white/15 bg-[#120d24] px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-sky-400/60 focus:outline-none"
        />
      </label>

      {feedback && (
        <div
          className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
            feedback.kind === "success"
              ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-100"
              : "border-amber-400/40 bg-amber-500/15 text-amber-100"
          }`}
        >
          {feedback.kind === "success" ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-300" />
          ) : (
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-300" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-white/50">
          {isEn
            ? "Protected against spam (limit: 5 messages/hour)."
            : "Protegido contra spam (limite: 5 envios/hora)."}
        </span>
        <button
          type="submit"
          disabled={submitting}
          className="font-gta inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-extrabold tracking-wider text-[#141026] uppercase transition hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Send className="size-3.5" />
          {submitting
            ? isEn
              ? "Sending..."
              : "Enviando..."
            : isEn
              ? "Send Message"
              : "Enviar Mensagem"}
        </button>
      </div>
    </form>
  );
}
