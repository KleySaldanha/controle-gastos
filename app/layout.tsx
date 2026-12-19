import type { Metadata } from 'next';
import '@fontsource-variable/manrope/index.css';
import './globals.css';
import { AppProviders } from '@/providers/app-providers';

export const metadata: Metadata = {
  title: 'Controle de Gastos',
  icons: { icon: { url: '/controle-gastos/favicon.svg', type: 'image/svg+xml' } },
  description: 'Gestão financeira pessoal',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
