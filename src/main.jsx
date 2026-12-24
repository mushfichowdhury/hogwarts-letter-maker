import { createRoot } from 'react-dom/client';
import App from './App';
import { restore } from './storage';
import './styles.css';

const start = (data) => createRoot(document.getElementById('root')).render(<App initial={restore(data?.S)} />);
const hot = window.claude?.hot;
if (hot?.ready) hot.ready(start);
else start(hot?.data);
