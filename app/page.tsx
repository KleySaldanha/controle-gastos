'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/features/auth/auth-provider';

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const target = user ? '/dashboard' : '/login';
  useEffect(() => {
    if (!loading) router.replace(target);
  }, [loading, router, target]);
  return <main><Link href={target}>Abrir Controle de Gastos</Link></main>;
}
