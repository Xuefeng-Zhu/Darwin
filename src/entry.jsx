import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
const query = new URLSearchParams(location.search)
if (import.meta.env.MODE === 'hosted' && (query.has('legacy') || query.has('case'))) {
  import('../hosted/legacy/main.jsx')
} else if (query.has('legacy') || query.has('run')) {
  import('./main.jsx')
} else {
  import('./Workspace.jsx').then(({ default: Workspace }) =>
    createRoot(document.getElementById('root')).render(<Workspace />),
  )
}
