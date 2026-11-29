import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './p4-a.css';
import './p4-b.css';
import './p4-c.css';
import './theme-playmat.css';
import './theme-universal.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
