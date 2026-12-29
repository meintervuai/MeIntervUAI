import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import { AturanBahasa } from './i18n'
import { ErrorBoundaryAplikasi } from './components/ui/ErrorBoundaryAplikasi'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundaryAplikasi>
      <AturanBahasa>
        <App />
      </AturanBahasa>
    </ErrorBoundaryAplikasi>
  </React.StrictMode>,
)
