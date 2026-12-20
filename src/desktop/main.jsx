import React from 'react';
import ReactDOM from 'react-dom/client';
import { StoreProvider } from '../store/StoreProvider.jsx';
import DesktopApp from './DesktopApp.jsx';
import Widget, { Panel } from './Widget.jsx';
import '../index.css';
import './desktop.css';

// Misma entrada para la ventana principal y los widgets: manda el hash (#/widget/calendar, #/app/uni…)
const parts = window.location.hash.replace(/^#\/?/, '').split('/');
const isWidget = parts[0] === 'widget';
const isPanel = parts[0] === 'panel';
if (isWidget || isPanel) document.documentElement.classList.add('widget');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <StoreProvider>{isWidget ? <Widget id={parts[1]} /> : isPanel ? <Panel id={parts[1]} /> : <DesktopApp initialTab={parts[1]} />}</StoreProvider>
  </React.StrictMode>,
);
