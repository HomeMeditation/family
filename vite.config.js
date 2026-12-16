import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Сайт живе за адресою https://homemeditation.github.io/family/
export default defineConfig({ base: '/family/', plugins: [react()], server: { port: 8125 } });
