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
      <span>
        {copied
          ? pickLabel(locale, 'Copiado', 'Copied', 'Copiado')
          : pickLabel(locale, 'Copiar', 'Copy', 'Copiar')}
      </span>
    </Button>
  );
}

function pickLabel(locale: string, es: string, en: string, pt: string) {
  return locale === 'en' ? en : locale === 'pt' ? pt : es;
}
