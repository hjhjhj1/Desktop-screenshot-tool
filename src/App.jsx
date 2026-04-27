import React, { useState, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import Home from './pages/Home'
import Editor from './pages/Editor'

function App() {
  const [initialImage, setInitialImage] = useState(null)

  useEffect(() => {
    const handleOpenEditor = (event, data) => {
      if (data && data.imageData) {
        setInitialImage(data.imageData)
      }
    }

    if (window.electronAPI) {
      window.electronAPI.openEditor(handleOpenEditor)
    }

    return () => {
      if (window.electronAPI) {
        window.electronAPI.removeListener('open-editor', handleOpenEditor)
      }
    }
  }, [])

  return (
    <Router>
      <div className="app-container">
        <Routes>
          <Route 
            path="/" 
            element={
              <Home 
                initialImage={initialImage} 
                onImageUsed={() => setInitialImage(null)} 
              />
            } 
          />
          <Route 
            path="/editor" 
            element={
              <Editor 
                initialImage={initialImage} 
                onImageUsed={() => setInitialImage(null)} 
              />
            } 
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </Router>
  )
}

export default App
