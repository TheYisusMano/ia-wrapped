'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useI18n } from '@/components/i18n-provider';
import { Button } from '@/components/ui/button';

export function CopyCommandButton({ text }: { text: string }) {
  const { locale } = useI18n();
  const [copied, setCopied] = useState(false);

  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={() => {
        navigator.clipboard?.writeText(text).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }}
    >
      {copied ? <Check className="text-[#8fd65b]" /> : <Copy />}
      <span>{copied ? (locale === 'en' ? 'Copied' : 'Copiado') : locale === 'en' ? 'Copy' : 'Copiar'}</span>
    </Button>
  );
}
