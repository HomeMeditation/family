import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { init } from './sync.js';
import * as P from './push.js';
import * as V from './vault.js';
import './styles.css';

init();
P.init();
V.init();

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);

if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {});
// Просимо браузер не очищати дані застосунку, коли бракує місця.
navigator.storage?.persist?.().catch(() => {});
