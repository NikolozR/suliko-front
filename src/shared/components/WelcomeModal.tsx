"use client";
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/features/ui/components/ui/dialog';
import { Button } from '@/features/ui/components/ui/button';
import { Copy, CheckCircle, Upload, Type } from 'lucide-react';
import Image from 'next/image';
import { Link } from '@/i18n/navigation';
import WelcomeAnimation from './WelcomeAnimation';

interface WelcomeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const WelcomeModal: React.FC<WelcomeModalProps> = ({ isOpen, onClose }) => {
  const t = useTranslations('WelcomeModal');
  const [emailCopied, setEmailCopied] = useState(false);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(t('email'));
      setEmailCopied(true);
      setTimeout(() => setEmailCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy email:', err);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md mx-auto p-6">
        <div className="flex justify-center">
          <Image src="/Suliko_logo_black.svg" alt="Suliko" width={148} height={38} priority className="h-9 w-auto dark:hidden" />
          <Image src="/Suliko_logo_white.svg" alt="Suliko" width={148} height={38} priority className="hidden h-9 w-auto dark:block" />
        </div>
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-center text-accent-text mb-2">
            {t('title')}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 text-foreground leading-relaxed">
          <WelcomeAnimation />

          <p className="text-center text-sm text-muted-foreground">{t('howItWorks')}</p>

          <p className="text-center font-semibold text-green-700 dark:text-green-400">{t('freePages')}</p>

          
          <div>
            <p className="mb-2 text-sm">{t('reportIssues')}</p>
            <div className="flex items-center gap-2 p-3 bg-slate-50 dark:bg-slate-800 rounded-lg border">
              <span className="flex-1 font-mono text-sm">{t('email')}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={copyEmail}
                className="flex items-center gap-1"
                disabled={emailCopied}
              >
                {emailCopied ? (
                  <>
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span className="text-green-600">{t('emailCopied')}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    {t('copyEmail')}
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
        
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button asChild onClick={onClose} className="sm:px-6">
            <Link href="/document">
              <Upload className="h-4 w-4" />
              {t('ctaDocument')}
            </Link>
          </Button>
          <Button asChild variant="outline" onClick={onClose} className="sm:px-6">
            <Link href="/text">
              <Type className="h-4 w-4" />
              {t('ctaText')}
            </Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default WelcomeModal; 