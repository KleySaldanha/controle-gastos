import next from 'eslint-config-next/core-web-vitals';
import ts from 'eslint-config-next/typescript';
const config = [...next, ...ts, { ignores: ['.next/**','out/**','.validation/**','next-env.d.ts','.legacy-vite/**'] }];
export default config;
