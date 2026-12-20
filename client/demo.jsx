import { createRoot } from 'react-dom/client';
import { Desk } from './Desk.jsx';
import { makeDemo, demoManager } from './demoStore.js';
import './style.css';

createRoot(document.querySelector('#root')).render(
  <Desk manager={demoManager} api={makeDemo()} reset={() => location.reload()}/>
);
